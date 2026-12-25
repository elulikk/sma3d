import { spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmdirSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { copyFile, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';

/*
 * Baja la versión nueva del editor y la deja lista mientras se sigue trabajando. Lo usan el servidor (actualizaciones.ts) y el lanzador
 * (abrir.mjs), que corre con Node solo: acá no va nada que Node no entienda sin compilar, ni imports de otros archivos del proyecto.
 *
 * El programa vive en %USERPROFILE%/SMA3D-Editor:
 *   actual.json                  qué versión se usa, cuál es la anterior y cuál falló
 *   versiones/<versión>/         el programa, sin el mapa; `instalado.json` se escribe al final: sin él, está a medio hacer
 *   dependencias/<huella>/       node_modules, compartido por las versiones con el mismo package-lock.json
 *   mapas/<huella>/              una copia completa del mapa publicado, que es la que se mira; `copia.json` dice qué tiene
 * ediciones.json sigue en la carpeta del proyecto. De ahí solo se usa git, y nunca su carpeta de trabajo, su rama ni su índice.
 */
export const PASOS = ['Bajar la versión nueva', 'Preparar las dependencias', 'Revisar que arranque', 'Instalar'] as const;
const TOPES = [0.35, 0.7, 0.98, 1], REMOTA = 'refs/remotes/origin/main', PROGRAMA = ['app', 'editor', 'package.json', 'package-lock.json', 'tsconfig.json'];
const SEG_GIT = 60, SEG_BAJAR = 600, SEG_NPM = 1200, SEG_ARRANQUE = 90;

export interface Novedad { version: string; fecha: string; titulo: string; cambios: string[] }
export interface Publicada { commit: string; version: string; novedades: Novedad[] }
export interface Actual { actual?: string; anterior?: string; fallida?: { version: string; commit: string; motivo: string } }
export interface Instalada { version: string; commit: string; dependencias: string }
export type Avisar = (paso: number, total: number, detalle: string) => void;
/** No se pudo, y el mensaje se le muestra a quien usa el editor. */
export class ErrorActualizacion extends Error {}
export class Cancelada extends Error {}

export const casaDelEditor = () => process.env.EDITOR_CASA || join(process.env.USERPROFILE || homedir(), 'SMA3D-Editor');
const esVersion = (v: unknown): v is string => typeof v === 'string' && /^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(v); // va en nombres de carpeta
export function esMayor(a: string, b: string): boolean { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; }
const json = (f: string) => { try { return JSON.parse(readFileSync(f, 'utf-8')); } catch { return null; } };
export const versionEn = (raiz: string): string => json(join(raiz, 'editor/cambios.json'))?.[0]?.version ?? '0.0.0';
export const carpetaDe = (casa: string, version: string) => { if (!esVersion(version)) throw new ErrorActualizacion(`«${version}» no es una versión.`); return join(casa, 'versiones', version); };
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
export function anotar(casa: string, texto: string) { try { mkdirSync(casa, { recursive: true }); appendFileSync(join(casa, 'actualizar.log'), `${new Date().toISOString()} ${texto}\n`); } catch { /* sin registro se sigue igual */ } }

export function leerActual(casa: string): Actual {
  const a = json(join(casa, 'actual.json')) ?? {}; return { ...(esVersion(a.actual) ? { actual: a.actual } : {}), ...(esVersion(a.anterior) ? { anterior: a.anterior } : {}), ...(a.fallida && esVersion(a.fallida.version) ? { fallida: a.fallida } : {}) };
}
/** De un solo paso: o queda el de antes o el nuevo, nunca uno a medio escribir. */
export async function escribirActual(casa: string, a: Actual) {
  mkdirSync(casa, { recursive: true }); const f = join(casa, 'actual.json'), n = `${f}.nuevo`; writeFileSync(n, `${JSON.stringify(a, null, 2)}\n`);
  for (let i = 0; ; i++) try { renameSync(n, f); return; } catch (e) { if (i > 20) throw e; await esperar(100); } // el antivirus puede tenerlo abierto un instante
}
/** Los datos de una versión completa, o null si no está o quedó a medio hacer. */
export function instaladaEn(casa: string, version?: string): Instalada | null {
  if (!esVersion(version)) return null; const c = carpetaDe(casa, version), i = json(join(c, 'instalado.json')); return i?.version === version && existsSync(join(c, 'node_modules/vite/bin/vite.js')) ? i : null;
}

// ---------- procesos
function matar(p: ChildProcess) { if (p.exitCode !== null || !p.pid) return; if (process.platform === 'win32') spawn('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).on('error', () => p.kill()); else p.kill('SIGKILL'); }
interface Correr { cwd?: string; env?: NodeJS.ProcessEnv; entrada?: string; segundos?: number; alLeer?: (t: string) => void; cancelar?: AbortSignal }
/** Corre un programa y devuelve lo que escribió. Sin consola de Windows y sin intérprete: cada argumento va tal cual. */
function correr(programa: string, args: string[], { cwd, env, entrada, segundos = SEG_GIT, alLeer, cancelar }: Correr = {}): Promise<string> {
  return new Promise((bien, mal) => {
    if (cancelar?.aborted) return mal(new Cancelada());
    const p = spawn(programa, args, { cwd, env: env ?? process.env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }), sale: Buffer[] = []; let error = '', tarde = false;
    const reloj = setTimeout(() => { tarde = true; matar(p); }, segundos * 1000), corta = () => matar(p); cancelar?.addEventListener('abort', corta);
    p.stdout.on('data', (b: Buffer) => { sale.push(b); alLeer?.(b.toString()); }); p.stderr.on('data', (b: Buffer) => { error = (error + b).slice(-4000); alLeer?.(b.toString()); });
    p.stdin.on('error', () => {}); p.stdin.end(entrada ?? '');
    const fin = (e: Error | null) => { clearTimeout(reloj); cancelar?.removeEventListener('abort', corta); if (cancelar?.aborted) mal(new Cancelada()); else if (e) mal(e); else bien(Buffer.concat(sale).toString('utf-8')); };
    p.on('error', (e) => fin(e)); p.on('close', (c) => fin(c === 0 ? null : new Error(tarde ? `tardó más de ${segundos} segundos` : error.trim().split(/[\r\n]+/).slice(-3).join(' ') || `terminó con ${c}`)));
  });
}
const SIN_PREGUNTAR = { GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASKPASS: '', SSH_ASKPASS: '', LC_ALL: 'C', LANGUAGE: 'en' };
export const git = (proyecto: string, args: string[], o: Correr = {}) => correr('git', ['-C', proyecto, '-c', 'core.autocrlf=false', '-c', 'core.longpaths=true', ...args], { ...o, env: { ...process.env, ...SIN_PREGUNTAR, ...o.env } });
export const motivo = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ---------- qué hay publicado
/** Trae origin/main sin tocar nada de lo que se está trabajando en la carpeta. */
export async function traer(proyecto: string, avisar?: (parte: number) => void, cancelar?: AbortSignal) {
  await git(proyecto, ['fetch', '--progress', '--no-tags', '--no-recurse-submodules', '--no-auto-maintenance', '--no-write-fetch-head', 'origin', `+refs/heads/main:${REMOTA}`],
    { segundos: SEG_BAJAR, cancelar, alLeer: (t) => { const m = [...t.matchAll(/Receiving objects:\s+(\d+)%/g)].at(-1); if (m) avisar?.(Number(m[1]) / 100); } });
}
/** Qué editor hay en un commit. Null si es de antes de que el editor se actualizara solo. */
export async function editorEn(proyecto: string, ref = REMOTA): Promise<Publicada | null> {
  const commit = (await git(proyecto, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])).trim(); if (!/^[0-9a-f]{40,64}$/.test(commit)) return null;
  if (!(await git(proyecto, ['ls-tree', '--name-only', commit, '--', 'editor/actualizador.ts'])).trim()) return null;
  const novedades: Novedad[] = JSON.parse(await git(proyecto, ['show', `${commit}:editor/cambios.json`])), version = novedades[0]?.version; return esVersion(version) ? { commit, version, novedades } : null;
}

// ---------- carpetas
const quitar = (f: string) => { try { unlinkSync(f); } catch { /* ya no está */ } };
/** Borra una carpeta. El enlace a las dependencias se suelta antes: lo que hay del otro lado es de todas las versiones. `rmSync` y `cpSync` no: en Windows fallan callados si la ruta tiene tildes o eñes. */
async function borrar(carpeta: string) {
  const m = join(carpeta, 'node_modules'); try { if (lstatSync(m).isSymbolicLink()) try { unlinkSync(m); } catch { rmdirSync(m); } } catch { /* no hay enlace */ }
  await rm(carpeta, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
}
const vivo = (pid: number) => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; } };
/** De a uno: dos ventanas abiertas a la vez no preparan la misma carpeta. */
async function conTurno<R>(casa: string, hacer: () => Promise<R>, cancelar?: AbortSignal): Promise<R> {
  const t = join(casa, 'preparando'); mkdirSync(casa, { recursive: true });
  for (let i = 0; ; i++) {
    try { writeFileSync(t, String(process.pid), { flag: 'wx' }); break; } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST' && (e as NodeJS.ErrnoException).code !== 'EPERM') throw e; }
    let pid = 0; try { pid = Number(readFileSync(t, 'utf-8')); } catch { continue; } if (pid && !vivo(pid)) { quitar(t); continue; }
    if (cancelar?.aborted) throw new Cancelada(); if (i > 600) throw new ErrorActualizacion('Otra ventana del editor está preparando una versión.'); await esperar(500);
  }
  try { return await hacer(); } finally { quitar(t); }
}

/** El programa de un commit en una carpeta, sin el mapa. Con un índice propio: el del proyecto no se toca. */
async function sacar(proyecto: string, commit: string, destino: string, cancelar?: AbortSignal) {
  await borrar(destino); mkdirSync(destino, { recursive: true }); const indice = join(destino, '.indice'), env = { GIT_INDEX_FILE: indice };
  const lista = (await git(proyecto, ['ls-tree', '-r', '-z', '--name-only', commit, '--', ...PROGRAMA], { cancelar })).split('\0').filter((f) => f && !f.startsWith('app/public/')); if (!lista.length) throw new Error('la versión está vacía');
  await git(proyecto, ['read-tree', commit], { env, cancelar }); await git(proyecto, ['checkout-index', '--force', '-z', '--stdin', `--prefix=${destino.replace(/\\/g, '/')}/`], { env, cancelar, entrada: `${lista.join('\0')}\0`, segundos: 120 });
  quitar(indice); const falta = lista.find((f) => !existsSync(join(destino, f))); if (falta) throw new Error(`falta ${falta}`);
}

// ---------- el mapa
/** `archivos`: cuánto pesa cada uno. Sirve para saber, al abrir, que la copia sigue entera. */
interface Copia { commit: string; formato: number; cuando: string; archivos: Record<string, number> }
const MAPA = ['app/public', 'editor/mapa.json', 'package.json'], EDICIONES = 'app/public/datos/ediciones.json';
const formatoDe = (t: unknown) => Number((t as { formato?: number } | null)?.formato) || 0;
async function entera(carpeta: string): Promise<Copia | null> {
  const c: Copia | null = json(join(carpeta, 'copia.json')); if (!c?.archivos) return null;
  try { for (const [f, n] of Object.entries(c.archivos)) if ((await stat(join(carpeta, f))).size !== n) return null; return c; } catch { return null; }
}
/**
 * Deja una copia del mapa de un commit y dice dónde quedó. Si ya hay una igual, usa esa: publicar cambios del editor no obliga a copiar de nuevo.
 * Se arma aparte y recién entera toma su nombre, así que a medio hacer no se usa nunca. No toca ninguna otra copia ni la carpeta del proyecto.
 */
export async function copiarMapa(casa: string, proyecto: string, ref = REMOTA, cancelar?: AbortSignal): Promise<string> {
  const commit = (await git(proyecto, ['rev-parse', '--verify', `${ref}^{commit}`], { cancelar })).trim(), arbol = (await git(proyecto, ['ls-tree', '-r', '-z', commit, '--', ...MAPA], { cancelar })).split('\0').filter((l) => l && !l.endsWith(`\t${EDICIONES}`)), lista = arbol.map((l) => l.slice(l.indexOf('\t') + 1));
  if (!lista.includes('app/public/datos/mundo.json') || !lista.includes('editor/mapa.json')) throw new Error('en ese commit no hay un mapa'); const mapas = join(casa, 'mapas'), destino = join(mapas, createHash('sha256').update(arbol.join('\n')).digest('hex').slice(0, 16)); if (await entera(destino)) return destino;
  const nueva = join(mapas, `.nueva-${process.pid}`); await borrar(nueva); mkdirSync(nueva, { recursive: true });
  try {
    const indice = join(nueva, '.indice'), env = { GIT_INDEX_FILE: indice }; await git(proyecto, ['read-tree', commit], { env, cancelar }); await git(proyecto, ['checkout-index', '--force', '-z', '--stdin', `--prefix=${nueva.replace(/\\/g, '/')}/`], { env, cancelar, entrada: `${lista.join('\0')}\0`, segundos: 180 }); quitar(indice);
    const archivos: Copia['archivos'] = {}; for (const f of lista) archivos[f] = (await stat(join(nueva, f))).size; // si falta uno, acá se corta
    writeFileSync(join(nueva, 'copia.json'), JSON.stringify({ commit, formato: formatoDe(json(join(nueva, 'editor/mapa.json'))), cuando: new Date().toISOString(), archivos } satisfies Copia)); await borrar(destino);
    for (let i = 0; ; i++) try { renameSync(nueva, destino); break; } catch (e) { if (i > 30) throw e; await esperar(100); } // el antivirus
    return destino;
  } catch (e) { await borrar(nueva).catch(() => {}); throw e; }
}
/**
 * El mapa que tiene que mirar un programa: el último publicado que haya en esta compu; si no lo entiende o no se pudo copiar, la última copia buena.
 * Vacío si no hay ninguna: ahí se mira la carpeta del proyecto. Se llama al abrir, sin ningún editor andando, y por eso puede borrar las viejas.
 */
export async function mapaPara(casa: string, proyecto: string, programa: string, commit?: string): Promise<string> {
  const mio = formatoDe(json(join(programa, 'editor/mapa.json'))), mapas = join(casa, 'mapas'), sirve = async (d: string) => { const c = await entera(d); return c && c.formato === mio ? c : null; }; let elegida = '';
  for (const ref of [REMOTA, commit]) { if (!ref || elegida) continue; try { if (formatoDe(JSON.parse(await git(proyecto, ['show', `${ref}:editor/mapa.json`]))) !== mio) continue; elegida = await copiarMapa(casa, proyecto, ref); } catch (e) { anotar(casa, `mapa: ${motivo(e)}`); } }
  const todas = (existsSync(mapas) ? readdirSync(mapas) : []).map((f) => join(mapas, f)), hechas = todas.map((d) => ({ d, cuando: String(json(join(d, 'copia.json'))?.cuando ?? '') })).filter((x) => x.cuando && !basename(x.d).startsWith('.')).sort((a, b) => (a.cuando < b.cuando ? 1 : -1));
  if (!elegida) for (const { d } of hechas) if (await sirve(d)) { elegida = d; break; }
  if (elegida) { const quedan = [elegida, hechas.find((x) => x.d !== elegida)?.d]; for (const d of todas) if (!quedan.includes(d) && !vivo(Number(basename(d).match(/^\.nueva-(\d+)$/)?.[1]) || 0)) await borrar(d).catch(() => {}); } else anotar(casa, 'mapa: sin copia, se mira el de la carpeta del proyecto');
  return elegida;
}

/** Copia de a poco, para que el servidor siga contestando. */
async function copiar(de: string, a: string, cancelar?: AbortSignal) {
  if (cancelar?.aborted) throw new Cancelada(); if (!(await stat(de)).isDirectory()) return copyFile(de, a);
  await mkdir(a, { recursive: true }); for (const f of await readdir(de)) await copiar(join(de, f), join(a, f), cancelar);
}
const huellaLock = (texto: string) => createHash('sha256').update(texto.replace(/\r/g, '')).digest('hex').slice(0, 16);
/** Si lo que hay en node_modules es lo que pide package-lock.json: puede haber quedado viejo. */
function alDia(raiz: string): boolean {
  const pide = json(join(raiz, 'package-lock.json'))?.packages, hay = json(join(raiz, 'node_modules/.package-lock.json'))?.packages; if (!pide || !hay || !existsSync(join(raiz, 'node_modules/vite/bin/vite.js'))) return false;
  return Object.entries(pide as Record<string, { version?: string; optional?: boolean }>).every(([k, p]) => !k || (hay[k] ? hay[k].version === p.version : p.optional));
}
/** Deja las dependencias de una versión y la enlaza a ellas. Si no cambiaron, no baja nada. */
async function dependencias(casa: string, proyecto: string, destino: string, avisar: (detalle: string) => void, cancelar?: AbortSignal): Promise<string> {
  const huella = huellaLock(readFileSync(join(destino, 'package-lock.json'), 'utf-8')), d = join(casa, 'dependencias', huella), listo = join(d, 'listo');
  if (!existsSync(listo)) {
    await borrar(d); mkdirSync(d, { recursive: true }); const suyo = join(proyecto, 'package-lock.json');
    if (existsSync(suyo) && huellaLock(readFileSync(suyo, 'utf-8')) === huella && alDia(proyecto)) {
      avisar('Copiando las que ya están en esta compu'); const de = realpathSync(join(proyecto, 'node_modules')); let nada = true;
      for (const f of readdirSync(de)) { if (f.startsWith('.') && f !== '.package-lock.json') continue; mkdirSync(join(d, 'node_modules'), { recursive: true }); await copiar(join(de, f), join(d, 'node_modules', f), cancelar); nada = false; }
      if (nada) throw new Error('la carpeta de dependencias está vacía');
    } else {
      avisar('Bajando las que cambiaron'); for (const f of ['package.json', 'package-lock.json']) copyFileSync(join(destino, f), join(d, f));
      const npm = process.env.EDITOR_NPM || join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'); if (!existsSync(npm)) throw new Error('no encontré npm junto a Node');
      await correr(process.execPath, [npm, 'ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: d, segundos: SEG_NPM, cancelar });
    }
    writeFileSync(listo, '');
  }
  symlinkSync(join(d, 'node_modules'), join(destino, 'node_modules'), 'junction'); return huella;
}

const puertoLibre = () => new Promise<number>((bien, mal) => { const s = createServer(); s.on('error', mal); s.listen(0, '127.0.0.1', () => { const { port } = s.address() as { port: number }; s.close(() => bien(port)); }); });
export const orden = (raiz: string) => [join(raiz, 'node_modules/vite/bin/vite.js'), '--config', join(raiz, 'editor/vite.config.ts')];
/** Levanta la versión nueva en otro puerto, sin permiso para guardar, y le pide todo su código: si algo no compila o no lee los cambios de ahora, no se instala. */
async function revisar(casa: string, proyecto: string, mapa: string, destino: string, version: string, avisar: (detalle: string) => void, cancelar?: AbortSignal) {
  const puerto = await puertoLibre(), base = `http://127.0.0.1:${puerto}`; let salida = '', cayo = false;
  const { EDITOR_SE_CIERRA: _, EDITOR_MAPA: __, ...env } = process.env, p = spawn(process.execPath, orden(destino), { cwd: destino, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...env, EDITOR_PUERTO: String(puerto), EDITOR_PROYECTO: proyecto, EDITOR_CASA: casa, EDITOR_REVISION: '1', ...(mapa ? { EDITOR_MAPA: mapa } : {}) } });
  const lee = (b: Buffer) => { salida = (salida + b).slice(-3000); }, fin = new Promise<void>((r) => { p.on('close', () => { cayo = true; r(); }); p.on('error', (e) => { salida += e.message; cayo = true; r(); }); }), limite = Date.now() + SEG_ARRANQUE * 1000; p.stdout.on('data', lee); p.stderr.on('data', lee);
  const pedir = async (u: string) => {
    for (let i = 0; ; i++) { if (cancelar?.aborted) throw new Cancelada(); const r = await fetch(base + u, { signal: AbortSignal.timeout(60000) }), t = await r.text(); if (r.ok) return t; if (r.status !== 504 || i > 20) throw new Error(`${u.split('?')[0]}: ${(t.match(/"message":"([^"]{1,300})/)?.[1] ?? t).split(/\\n|\n/)[0].slice(0, 200) || r.status}`); await esperar(250); } // 504: Vite todavía prepara las dependencias
  };
  try {
    avisar('Abriéndola aparte');
    for (let quien = null; !quien; ) {
      if (cancelar?.aborted) throw new Cancelada(); if (cayo) throw new Error(`no arrancó. ${salida.replace(/\x1b\[[\d;]*m/g, '').trim().split(/[\r\n]+/).slice(0, 4).join(' ').slice(0, 400)}`); if (Date.now() > limite) throw new Error('no contestó a tiempo');
      try { quien = JSON.parse(await (await fetch(`${base}/api/quien`, { signal: AbortSignal.timeout(2000) })).text()); } catch { await esperar(200); continue; }
      if (quien.app !== 'sma3d-editor' || quien.version !== version) throw new Error('contestó otro programa'); if (quien.mapa) throw new ErrorActualizacion(`La versión nueva no puede abrir el mapa de esta compu. ${quien.mapa}`);
    }
    avisar('Leyendo tus cambios'); await pedir('/api/ediciones'); await pedir('/editor.html'); avisar('Revisando el código');
    const vistos = new Set<string>(), cola = ['/editor/main.ts', '/src/main.ts'];
    for (let u = cola.pop(); u; u = cola.pop()) { if (vistos.has(u)) continue; vistos.add(u); const t = await pedir(u); if (/^\/(editor|src)\//.test(u)) for (const m of t.matchAll(/(?:from|import)\s*\(?\s*"(\/[^"]+)"/g)) cola.push(m[1]); }
  } finally { if (!cayo) { matar(p); await Promise.race([fin, esperar(8000)]); } }
}

// ---------- todo junto
export interface Pedido { casa: string; proyecto: string; publicada: Publicada; /** La versión de la copia que está abierta: es la que se sabe que anda, y queda de anterior. */ enUso?: string; avisar?: Avisar; cancelar?: AbortSignal; /** Si hace falta bajarla, o ya está en git. */ bajar?: boolean }
/** Prepara una versión y, si anda, la deja para el próximo arranque. Hasta el último renglón no cambia nada de lo que está en uso. */
export async function preparar({ casa, proyecto, publicada, enUso, avisar = () => {}, cancelar, bajar = true }: Pedido): Promise<Publicada> {
  return conTurno(casa, async () => {
    let paso = 0, p = publicada; const va = (parte: number, detalle = '') => { const de = paso ? TOPES[paso - 1] : 0; avisar(paso, de + (TOPES[paso] - de) * parte, detalle); };
    const hacer = async <R>(que: string, f: () => Promise<R>): Promise<R> => { try { return await f(); } catch (e) { if (e instanceof Cancelada || e instanceof ErrorActualizacion) throw e; throw new ErrorActualizacion(`${que}: ${motivo(e)}`); } };
    let destino = '';
    try {
      va(0);
      if (bajar) { await hacer('No se pudo bajar la versión nueva', async () => { await traer(proyecto, (n) => va(n * 0.8, `${Math.round(n * 100)} %`), cancelar); const n = await editorEn(proyecto); if (!n || !esMayor(n.version, versionEn(enUso ? carpetaDe(casa, enUso) : proyecto))) throw new Error('ya no figura una versión más nueva'); p = n; }); }
      const { actual, anterior } = leerActual(casa); if (p.version === enUso) throw new ErrorActualizacion('Esa versión ya es la que está en uso.');
      if (p.version === actual && instaladaEn(casa, actual)?.commit === p.commit) return p; // la preparó otra ventana mientras se esperaba el turno
      destino = carpetaDe(casa, p.version); await hacer('No se pudo preparar la versión nueva', () => sacar(proyecto, p.commit, destino, cancelar));
      paso = 1; va(0); const huella = await hacer('No se pudieron preparar las dependencias', () => dependencias(casa, proyecto, destino, (t) => va(0.2, t), cancelar));
      paso = 2; va(0); let k = 0; await hacer('La versión nueva no arranca', async () => revisar(casa, proyecto, process.env.EDITOR_MAPA === 'proyecto' ? '' : await copiarMapa(casa, proyecto, p.commit, cancelar).catch((e) => { if (e instanceof Cancelada) throw e; anotar(casa, `mapa: ${motivo(e)}`); return ''; }), destino, p.version, (t) => va(++k * 0.25, t), cancelar));
      paso = 3; va(0); await hacer('No se pudo instalar', async () => {
        writeFileSync(join(destino, 'instalado.json'), `${JSON.stringify({ version: p.version, commit: p.commit, dependencias: huella } satisfies Instalada, null, 2)}\n`);
        const antes = [enUso, actual, anterior].find((v) => v && v !== p.version && instaladaEn(casa, v)); await escribirActual(casa, { actual: p.version, ...(antes ? { anterior: antes } : {}) }); await limpiar(casa);
      });
      va(1); return p;
    } catch (e) { if (destino) try { if (!instaladaEn(casa, basename(destino)) || leerActual(casa).actual !== p.version) await borrar(destino); } catch { /* sin instalado.json no se usa, y la próxima vez se pisa */ } throw e; }
  }, cancelar);
}
/** Quedan la actual, la anterior y sus dependencias. Lo que no se pueda borrar porque está abierto queda para la próxima. */
async function limpiar(casa: string) {
  const { actual, anterior } = leerActual(casa), quedan = [actual, anterior].filter((v): v is string => !!v), deps = new Set(quedan.map((v) => instaladaEn(casa, v)?.dependencias));
  for (const [carpeta, sirve] of [['versiones', (f: string) => quedan.includes(f)], ['dependencias', (f: string) => deps.has(f)]] as const) { const d = join(casa, carpeta); if (existsSync(d)) for (const f of readdirSync(d)) if (!sirve(f)) try { await borrar(join(d, f)); } catch { /* en uso */ } }
}
/** La versión que falló deja de usarse y queda anotada, para no volver a ofrecerla. */
export async function descartar(casa: string, version: string, porque: string) {
  const a = leerActual(casa), i = instaladaEn(casa, version); anotar(casa, `${version} descartada: ${porque}`);
  if (a.actual === version) await escribirActual(casa, { ...(a.anterior && a.anterior !== version ? { actual: a.anterior } : {}), fallida: { version, commit: i?.commit ?? '', motivo: porque } });
}
/** La primera copia, con lo que ya está en git en esta compu: no baja nada. Null si no hay de dónde. */
export async function primeraCopia(casa: string, proyecto: string): Promise<string | null> {
  const { fallida } = leerActual(casa); let mejor: Publicada | null = null;
  for (const ref of [REMOTA, 'HEAD']) { const p = await editorEn(proyecto, ref).catch(() => null); if (p && p.commit !== fallida?.commit && (!mejor || esMayor(p.version, mejor.version))) mejor = p; }
  if (!mejor) return null; const ya = leerActual(casa).actual; if (instaladaEn(casa, ya)) return ya!; await preparar({ casa, proyecto, publicada: mejor, bajar: false }); return mejor.version;
}
