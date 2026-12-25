import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { validar, type Ediciones } from '../app/src/ediciones';
import { anotar, esMayor, git, motivo, versionEn } from './actualizador';
import { huella } from './servidor';

/*
 * Sube a la web los cambios guardados, y nada más: un commit sobre origin/main que toca solo ediciones.json. Se arma en un repositorio propio del
 * editor, sin carpeta de trabajo (%USERPROFILE%/SMA3D-Editor/publicar.git), así que la carpeta del proyecto, su rama y su índice no se tocan.
 * Usa el git y la sesión que ya tiene la compu; no pide ni guarda claves, y nunca fuerza. GitHub arma la página al recibir el cambio.
 */
export const ARCHIVO = 'app/public/datos/ediciones.json', PASOS_PUBLICAR = ['Revisar los cambios', 'Subirlos', 'Esperar que la web los muestre'] as const;
const RAMA = 'refs/remotes/origin/main', INTENTOS = 3;
class ErrorPublicar extends Error {}

/** `lista`: falta confirmar. `igual`: no hay nada nuevo para subir. `demora`: se subió, pero la web todavía no lo muestra. */
export interface EstadoPublicar { fase: 'nada' | 'mirando' | 'igual' | 'lista' | 'trabajando' | 'publicado' | 'demora'; resumen: string[]; /** De qué archivo y sobre qué publicado es el resumen: confirmar vale solo para eso. */ sello: string; pasos: readonly string[]; paso: number; error: string; web: string }

const cuantos = (n: number, uno: string, varios: string) => (n ? [`${n} ${n === 1 ? uno : varios}`] : []);
/** Qué cambia en la web, en palabras. */
export function resumir(antes: Ediciones, ahora: Ediciones): string[] {
  const dif = <V>(a: Record<string, V>, b: Record<string, V>) => ({ nuevos: Object.keys(b).filter((k) => !(k in a)), otros: Object.keys(b).filter((k) => k in a && JSON.stringify(a[k]) !== JSON.stringify(b[k])), menos: Object.keys(a).filter((k) => !(k in b)) });
  const porId = <V extends { id: string }>(l: V[] = []) => Object.fromEntries(l.map((x) => [x.id, x])), cosas = porId(ahora.cosas), e = dif(antes.edificios, ahora.edificios), c = dif(porId(antes.cosas), cosas), q = dif(porId(antes.cercos), porId(ahora.cercos));
  const son = (f: (x: Ediciones['cosas'][number]) => boolean) => c.nuevos.filter((k) => f(cosas[k])).length;
  return [...cuantos(e.nuevos.length + e.otros.length, 'edificio cambiado', 'edificios cambiados'), ...cuantos(son((x) => !x.de), 'árbol u objeto agregado', 'árboles u objetos agregados'), ...cuantos(son((x) => !!x.de && !!x.a) + c.otros.length, 'árbol u objeto movido o cambiado', 'árboles u objetos movidos o cambiados'),
    ...cuantos(son((x) => !x.a), 'árbol u objeto sacado', 'árboles u objetos sacados'), ...cuantos(q.nuevos.length, 'cerco nuevo', 'cercos nuevos'), ...cuantos(q.otros.length, 'cerco cambiado', 'cercos cambiados'),
    ...cuantos(e.menos.length + c.menos.length + q.menos.length, 'cambio que hoy está en la web se saca', 'cambios que hoy están en la web se sacan')];
}
/** La página que arma GitHub para ese repositorio, o vacío. */
export function paginaDe(origen: string): { web: string; api: string } {
  const [, d, r] = origen.match(/github\.com[/:]([\w-]+)\/([\w.-]+?)(?:\.git)?\/?$/) ?? []; return d ? { web: `https://${d.toLowerCase()}.github.io/${r}/`, api: `https://api.github.com/repos/${d}/${r}/actions/runs` } : { web: '', api: '' };
}
const enPalabras = (e: unknown) => {
  if (e instanceof ErrorPublicar) return e.message; const t = motivo(e);
  if (/could not resolve|unable to access|timed out|connection|tardó más/i.test(t)) return 'No se pudo llegar a GitHub. Fijate si hay internet y probá de nuevo.';
  if (/authentication|could not read username|permission|denied|403|401/i.test(t)) return 'GitHub no aceptó la cuenta de esta compu. Hay que volver a iniciar sesión en GitHub.';
  return `Algo falló: ${t.split(/[\r\n]/)[0].slice(0, 200)}`;
};

export interface OpcionesPublicar { web?: string; api?: string; /** Cada cuánto se mira la web, y hasta cuándo, en ms. */ cada?: number; tope?: number }
export class Publicador {
  private fase: EstadoPublicar['fase'] = 'nada'; private resumen: string[] = []; private sello = ''; private paso = 0; private error = ''; private web = ''; private api = '';
  private repo: string;
  constructor(private raiz: string, private proyecto: string, private casa: string, private o: OpcionesPublicar = {}) { this.repo = join(casa, 'publicar.git'); }
  estado(): EstadoPublicar { return { fase: this.fase, resumen: this.resumen, sello: this.sello, pasos: PASOS_PUBLICAR, paso: this.paso, error: this.error, web: this.web }; }
  private get ocupado() { return this.fase === 'mirando' || this.fase === 'trabajando'; }

  private local() {
    const f = join(this.proyecto, ARCHIVO); if (!existsSync(f)) throw new ErrorPublicar('Todavía no hay cambios guardados.');
    const texto = readFileSync(f, 'utf-8').replace(/\r\n/g, '\n'); try { return { texto, ediciones: validar(JSON.parse(texto)) }; } catch (e) { throw new ErrorPublicar(`El archivo de cambios tiene un error y así no se puede publicar: ${motivo(e)}`); }
  }
  /** Lo que hay en origin/main ahora. */
  private async publicado() {
    const origen = (await git(this.proyecto, ['remote', 'get-url', 'origin'])).trim(), p = paginaDe(origen); this.web = this.o.web ?? p.web; this.api = this.o.api ?? p.api;
    if (!existsSync(join(this.repo, 'HEAD'))) { mkdirSync(this.repo, { recursive: true }); await git(this.repo, ['init', '-q', '--bare']); }
    await git(this.repo, ['config', 'remote.origin.url', origen]);
    await git(this.repo, ['fetch', '-q', '--no-tags', '--depth=1', '--filter=blob:none', 'origin', `+refs/heads/main:${RAMA}`], { segundos: 300 });
    const commit = (await git(this.repo, ['rev-parse', RAMA])).trim(), leer = async (f: string) => ((await git(this.repo, ['ls-tree', '--name-only', commit, f])).trim() ? (await git(this.repo, ['show', `${commit}:${f}`])).replace(/\r\n/g, '\n') : null);
    const texto = await leer(ARCHIVO); let ediciones: Ediciones = { formato: 1, edificios: {}, cosas: [] }; if (texto) try { ediciones = validar(JSON.parse(texto)); } catch { throw new ErrorPublicar('Los cambios que hay en la web son de una versión más nueva. Actualizá el editor y probá de nuevo.'); }
    let version = '0.0.0'; try { version = JSON.parse((await leer('editor/cambios.json'))!)[0].version; } catch { /* sin editor en main: no se puede publicar */ }
    if (esMayor(versionEn(this.raiz), version)) throw new ErrorPublicar(`La web todavía no entiende lo que guarda esta versión del editor (${versionEn(this.raiz)}). Primero hay que publicar el programa.`);
    return { commit, texto: texto ?? '', ediciones };
  }
  private readonly sellar = (local: string, remoto: string) => `${huella(local)}-${huella(remoto)}`;

  /** Compara lo guardado con lo publicado. No sube nada. */
  async mirar(): Promise<boolean> {
    if (this.ocupado) return false; this.fase = 'mirando'; this.error = ''; this.paso = 0;
    try { const l = this.local(), p = await this.publicado(); this.sello = this.sellar(l.texto, p.texto); this.resumen = resumir(p.ediciones, l.ediciones); this.fase = l.texto === p.texto || !this.resumen.length ? 'igual' : 'lista'; }
    catch (e) { this.fallo(e); } return true;
  }
  /** Sube lo que se confirmó. Si después de confirmar cambió algo, de acá o de la web, no sube y vuelve a preguntar. */
  empezar(sello: unknown): boolean {
    if (this.fase !== 'lista' || sello !== this.sello) return false; this.fase = 'trabajando'; this.error = ''; this.paso = 0;
    void this.subir().catch((e) => this.fallo(e)); return true;
  }
  private fallo(e: unknown) { this.fase = 'nada'; this.error = enPalabras(e); anotar(this.casa, `publicar: ${motivo(e)}`); }

  private async subir() {
    const l = this.local(); let commit = '', antes = '';
    for (let i = 1; ; i++) {
      const p = await this.publicado(); if (commit && p.texto === l.texto) { commit = p.commit; break; } // se cortó al final, pero había llegado
      if (this.sellar(l.texto, p.texto) !== this.sello) throw new ErrorPublicar('Mientras tanto cambió el mapa. No se subió nada: mirá de nuevo el resumen.');
      if (p.commit === antes) throw new Error('main no avanzó y tampoco aceptó el cambio'); commit = await this.armar(p.commit, l.texto, this.resumen); this.paso = 1;
      try { await git(this.repo, ['-c', 'advice.pushUpdateRejected=false', 'push', '-q', 'origin', `${commit}:refs/heads/main`], { segundos: 300 }); break; } catch (e) { if (i >= INTENTOS || !/\[rejected\]|cannot lock ref/i.test(motivo(e))) { if (await this.llego(l.texto)) break; throw e; } }
      antes = p.commit;
    }
    anotar(this.casa, `publicado ${commit}`); await this.esperarWeb(commit, l.texto);
  }
  private async llego(texto: string) { try { return (await this.publicado()).texto === texto; } catch { return false; } }
  private async armar(padre: string, texto: string, resumen: string[]): Promise<string> {
    const indice = join(this.repo, `indice-${randomUUID()}`), env = { GIT_INDEX_FILE: indice }, dato = async (k: string, si: string) => (await git(this.proyecto, ['config', k]).catch(() => '')).trim() || si;
    try {
      const blob = (await git(this.repo, ['hash-object', '-w', '--stdin'], { entrada: texto })).trim(); await git(this.repo, ['read-tree', padre], { env }); await git(this.repo, ['update-index', '--add', '--cacheinfo', `100644,${blob},${ARCHIVO}`], { env });
      const arbol = (await git(this.repo, ['write-tree', '--missing-ok'], { env })).trim(), quien = ['-c', `user.name=${await dato('user.name', 'SMA 3D Editor')}`, '-c', `user.email=${await dato('user.email', 'editor@sma3d.invalid')}`];
      const c = (await git(this.repo, [...quien, 'commit-tree', arbol, '-p', padre], { entrada: `Mapa: cambios hechos con el editor\n\n${resumen.map((r) => `- ${r}`).join('\n')}\n` })).trim();
      const toca = (await git(this.repo, ['diff-tree', '-r', '--name-only', '--no-commit-id', padre, c])).trim(); if (toca !== ARCHIVO) throw new ErrorPublicar('El cambio tocaba algo más que el mapa, y no se subió.'); return c;
    } finally { rmSync(indice, { force: true }); }
  }
  /** Mira la página hasta que muestre lo que se subió. */
  private async esperarWeb(commit: string, texto: string) {
    this.paso = 2; if (!this.web) { this.fase = 'publicado'; return; } const { cada = 10e3, tope = 15 * 60e3 } = this.o, fin = Date.now() + tope, pedir = (u: string) => fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(15e3) }).catch(() => null);
    for (let i = 0; Date.now() < fin; i++) {
      const r = await pedir(`${this.web}datos/ediciones.json?v=${commit.slice(0, 12)}-${i}`); if (r?.ok && huella((await r.text().catch(() => '')).replace(/\r\n/g, '\n')) === huella(texto)) { this.fase = 'publicado'; return; }
      if (this.api && i % 6 === 5) { const x = await (await pedir(`${this.api}?head_sha=${commit}`))?.json().catch(() => null) as { workflow_runs?: { conclusion: string | null }[] } | null | undefined; if (x?.workflow_runs?.some((w) => w.conclusion === 'failure')) { this.fase = 'demora'; this.error = 'Los cambios quedaron subidos, pero GitHub no pudo armar la página. La web sigue como estaba.'; anotar(this.casa, `publicar: falló el armado de ${commit}`); return; } }
      await new Promise((s) => setTimeout(s, cada));
    }
    this.fase = 'demora'; this.error = 'Los cambios quedaron subidos, pero la web todavía no los muestra. Puede tardar un rato más.';
  }
}
