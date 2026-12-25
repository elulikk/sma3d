import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { Cancelada, ErrorActualizacion, PASOS, anotar, copiarMapa, descartar, editorEn, esMayor, instaladaEn, leerActual, mapaPara, preparar, traer, versionEn, type Novedad, type Publicada } from './actualizador';

/** La copia del mapa cuando el editor abrió sin ninguna: qué se está mirando y si ya hay otra para usar. Vacío: se mira una copia, todo bien. */
export type EstadoMapa = '' | 'falta' | 'copiando' | 'lista' | 'fallo';
/** Lo que ve la página. `lista`: está instalada y falta reiniciar. `fallida`: una que no abrió, y por eso se usa la de siempre. */
export interface EstadoActualizacion { instalada: string; fase: 'nada' | 'hay' | 'trabajando' | 'lista'; nueva: string; novedades: Novedad[]; pasos: readonly string[]; paso: number; avance: number; detalle: string; error: string; fallida: { version: string; motivo: string } | null; puedeVolver: boolean; /** La última búsqueda no llegó a origin/main. */ sinRespuesta: boolean; mapa: EstadoMapa }
const PRIMERA = 60e3, CADA = 3 * 3600e3;

/** Busca sola si hay versión nueva y la prepara cuando se la piden. La página solo dice «empezá», «cancelá» o «reiniciá»: qué se instala sale siempre de git. */
export class Actualizaciones {
  private raiz: string; private proyecto: string; private casa: string; private salir: () => void;
  private instalada: string; private enUso?: string; private publicada: Publicada | null = null; private fase: EstadoActualizacion['fase'] = 'nada'; private paso = 0; private avance = 0; private detalle = ''; private error = ''; private sinRespuesta = false; private corte: AbortController | null = null; private buscando: Promise<void> | null = null; private mapa: EstadoMapa; private copiando: Promise<void> | null = null;
  constructor(raiz: string, proyecto: string, casa: string, salir: () => void = () => process.exit(0), /** El editor abrió mirando la carpeta del proyecto, sin copia del mapa. */ sinCopia = false) {
    this.mapa = sinCopia ? 'falta' : '';
    this.raiz = resolve(raiz); this.proyecto = resolve(proyecto); this.casa = casa; this.salir = salir; this.instalada = versionEn(raiz);
    if (this.raiz === resolve(join(casa, 'versiones', this.instalada))) this.enUso = this.instalada;
  }
  vigilar(primera = PRIMERA, cada = CADA) { setTimeout(() => { void this.buscar(); setInterval(() => void this.buscar(), cada).unref(); }, primera).unref(); }
  estado(): EstadoActualizacion {
    const { fallida, actual, anterior } = leerActual(this.casa), otra = this.enUso && actual === this.enUso ? anterior : undefined;
    return { instalada: this.instalada, fase: this.fase, nueva: this.fase === 'nada' ? '' : this.publicada?.version ?? '', novedades: this.fase === 'nada' ? [] : (this.publicada?.novedades ?? []).filter((n) => esMayor(n.version, this.instalada)), pasos: PASOS, paso: this.paso, avance: this.avance, detalle: this.detalle, error: this.error, fallida: fallida ? { version: fallida.version, motivo: fallida.motivo } : null, puedeVolver: !!instaladaEn(this.casa, otra), sinRespuesta: this.sinRespuesta, mapa: this.mapa };
  }
  /** Sin internet o sin acceso no dice nada: queda en el registro y prueba la próxima vez. */
  buscar(): Promise<void> {
    if (this.fase === 'trabajando' || this.copiando) return Promise.resolve();
    return this.buscando ??= (async () => {
      try {
        await traer(this.proyecto); this.sinRespuesta = false; if (process.env.EDITOR_MAPA !== 'proyecto') await copiarMapa(this.casa, this.proyecto).catch((e) => anotar(this.casa, `mapa: ${e instanceof Error ? e.message : e}`)); // queda listo para la próxima vez que se abra; el que se está mirando no cambia
        const p = await editorEn(this.proyecto), { actual, fallida } = leerActual(this.casa); if ((this.fase as string) === 'trabajando') return;
        if (!p || !esMayor(p.version, this.instalada) || p.commit === fallida?.commit) { this.fase = 'nada'; return; }
        this.publicada = p; this.fase = actual && instaladaEn(this.casa, actual) && !esMayor(p.version, actual) ? 'lista' : 'hay';
      } catch (e) { this.sinRespuesta = true; anotar(this.casa, `buscar: ${e instanceof Error ? e.message : e}`); }
    })().finally(() => { this.buscando = null; if (this.mapa === 'falta' || this.mapa === 'fallo') this.copiar(); }); // sin copia, se prepara sola
  }
  /** Prepara la copia del mapa que faltó al abrir. Se usa recién al reiniciar. */
  copiar(): boolean {
    if (!this.mapa || this.mapa === 'lista' || this.copiando || this.fase === 'trabajando') return false; this.mapa = 'copiando';
    this.copiando = (async () => {
      try {
        await this.buscando; await traer(this.proyecto).catch((e) => anotar(this.casa, `mapa: ${e instanceof Error ? e.message : e}`)); // sin internet, alcanza con lo que ya está en la compu
        this.mapa = (await mapaPara(this.casa, this.proyecto, this.raiz, instaladaEn(this.casa, this.enUso)?.commit)) ? 'lista' : 'fallo';
      } catch (e) { this.mapa = 'fallo'; anotar(this.casa, `mapa: ${e instanceof Error ? e.message : e}`); }
    })().finally(() => { this.copiando = null; }); return true;
  }
  empezar(): boolean {
    if (this.fase !== 'hay' || !this.publicada) return false; const corte = this.corte = new AbortController(); this.fase = 'trabajando'; this.error = ''; this.paso = this.avance = 0; this.detalle = '';
    void (async () => {
      try { await this.buscando; await this.copiando; this.publicada = await preparar({ casa: this.casa, proyecto: this.proyecto, publicada: this.publicada!, enUso: this.enUso, cancelar: corte.signal, avisar: (paso, avance, detalle) => { this.paso = paso; this.avance = avance; this.detalle = detalle; } }); this.fase = 'lista'; anotar(this.casa, `${this.publicada.version} instalada`); }
      catch (e) { this.fase = 'hay'; if (e instanceof Cancelada) return; this.error = e instanceof ErrorActualizacion ? e.message : `No se pudo actualizar: ${e instanceof Error ? e.message : e}`; anotar(this.casa, `${this.publicada?.version}: ${this.error}`); }
      finally { this.corte = null; }
    })(); return true;
  }
  cancelar(): boolean { this.corte?.abort(); return !!this.corte; }
  /** Abre la versión instalada en lugar de esta. La levanta el lanzador del proyecto, que vuelve a la anterior si no contesta. */
  reiniciar(): boolean {
    if (this.fase !== 'lista' && (this.mapa !== 'lista' || this.fase === 'trabajando')) return false; this.relevar(); return true;
  }
  /** La página de esta versión no pudo abrir: se vuelve a la anterior. */
  async volver(): Promise<boolean> { if (!this.estado().puedeVolver) return false; await descartar(this.casa, this.enUso!, 'La ventana no pudo abrir.'); this.relevar(); return true; }
  private relevar() {
    spawn(process.execPath, [join(this.proyecto, 'editor/abrir.mjs'), '--sin-ventana', `--reinicio-de=${process.pid}`], { cwd: this.proyecto, detached: true, windowsHide: true, stdio: 'ignore', env: { ...process.env, EDITOR_CASA: this.casa } }).on('error', (e) => anotar(this.casa, `reiniciar: ${e.message}`)).unref();
    setTimeout(this.salir, 400);
  }
}
