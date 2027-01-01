import type { Inicio } from './ediciones';
import type * as T from 'three';
import type { Clave } from './ajustes';
import { cola, respirar } from './cola';
import { avanceIntro, cerrarIntro } from './intro';
import type { Modo } from './jugador';
import type { Portero } from './portero';

/**
 * La entrada a la app, por etapas: bajar, armar, preparar la placa y recién ahí mostrar. Mientras tanto el lienzo está tapado y se puede ir
 * eligiendo cómo entrar. También tapa los cambios de calidad, con la última imagen quieta encima. No depende de los cuadros del navegador,
 * que con la pestaña oculta se detienen.
 */
const ETAPAS = { bajar: [0, 0.35, 'Bajando el terreno y el pueblo'], armar: [0.35, 0.45, 'Armando cerros y calles'], placa: [0.45, 1, 'Preparando la vista'] } as const;
/** Los ajustes que cambian sombreadores o traen modelos: estos se preparan antes de mostrarse. */
const PESADAS: Clave[] = ['calidadRender', 'sombras', 'agua', 'relieve', 'reflejos', 'oclusion', 'brillo', 'bruma', 'nubes', 'efectosClima', 'efectosHora', 'edificiosLejanos', 'detalleCasas', 'arbolesRealistas', 'bosqueLejano', 'arbolesUltra', 'banderines'];
const GRACIA = 2000; // ms que se espera lo de más lejos cuando lo de alrededor ya está: después se entra y lo demás llega jugando
const TARDA = 10000, RENDIRSE = 25000; // ms sin que avance nada: se avisa, y después se entra con lo que haya
const ENTRANDO: Record<Modo, string> = { caminar: 'Entrás caminando', volar: 'Entrás volando', auto: 'Entrás manejando', bici: 'Entrás en bici', lancha: 'Entrás en lancha', salto: 'Vas a saltar del avión', escoba: 'Vas a volar en escoba', hipogrifo: 'Vas a montar el hipogrifo' };

export interface Mundo3D {
  render: T.WebGLRenderer; portero: Portero;
  dibujar(ahora: number): void; colocar(m: Modo): void; entrar(): void; adelantar(): void; avisar(t: string): void;
  /** Lo que falta para poder entrar. `cerca`: lo que rodea al que mira, sin lo que no se entra; `que`: con qué anda. `sombras`: mapas por rehacer; `alTerminar`: ya se puede con ellos. */
  faltan(): { programas: number; resto: number; cerca: number; que: string }; sombras(): number; alTerminar(si: boolean): void;
}
const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const espera = (ms: number) => (document.hidden ? respirar() : new Promise<void>((r) => setTimeout(r, ms)));

export class Carga {
  /** Hay algo tapando la imagen: no se maneja ni se mide. */
  tapado = true;
  /** Lo que se dibuja no lo ve nadie: se hace chiquito, para que la placa se dedique a preparar. */
  borrador = false;
  /** Con la portada a la vista, se pide también lo que solo se ve de cerca. */
  adelanta = false;
  /** Qué se está preparando, para el cartel. */ que = 'la calidad';
  private m!: Mundo3D; private modo: Modo | null = null; private vuelta = 0; private p = 0; private nombre = ''; private dicho = 0; private revisar = false; private adentro = false;
  private quieta?: HTMLCanvasElement;

  constructor() {
    $('elegir').hidden = false; this.escuchar(); $('igual').onclick = () => { this.rendirse = true; };
  }
  private rendirse = false;
  /** Los botones de la portada andan desde el primer momento, antes de que haya nada. */
  /** El comienzo elegido con el editor: la portada lo dice, y si trae un modo, Enter entra con ese. */
  proponer(inicio?: Inicio) {
    if (!inicio) return; document.querySelectorAll('#elegir [data-modo]:not([data-modo=salto]) span').forEach((s) => { s.textContent = 'Desde el punto de inicio'; });
    const b = document.querySelector<HTMLElement>(`#elegir [data-modo=${inicio.modo ?? 'nada'}]`); if (b && !this.modo) { b.classList.add('propuesto'); b.focus({ preventScroll: true }); }
  }
  private escuchar() { document.querySelectorAll<HTMLElement>('#elegir [data-modo]').forEach((b) => (b.onclick = () => this.elegir(b.dataset.modo as Modo))); }

  /** Muestra en qué anda. `p`: cuánto de esa etapa, 0 a 1. La barra nunca retrocede. */
  etapa(cual: keyof typeof ETAPAS, p: number, detalle = '') {
    const [a, b, nombre] = ETAPAS[cual]; this.p = Math.max(this.p, a + (b - a) * Math.min(1, p));
    ($('barraCarga').firstElementChild as HTMLElement).style.width = `${(this.p * 100).toFixed(1)}%`; const ahora = performance.now();
    avanceIntro(this.p, nombre);
    if (detalle && ahora - this.dicho < 500) return; // que el cartel se llegue a leer
    this.dicho = ahora; this.nombre = nombre + detalle; this.decir();
  }
  private decir() { if (!this.adentro) $('estado').textContent = this.modo ? `${ENTRANDO[this.modo]} apenas termine. ${this.nombre}…` : `${this.nombre}… Ya podés elegir cómo recorrerlo.`; }

  /** Hace algo sin lo que no se puede seguir; si falla, lo dice y deja probar otra vez. */
  async insistir<R>(fn: () => Promise<R>): Promise<R> {
    for (;;) try { return await fn(); } catch (e) {
      console.error(e); cerrarIntro(true); const b = $('reintentar'); $('estado').textContent = 'No se pudo bajar el terreno. Revisá la conexión.'; $('elegir').hidden = true; b.hidden = false;
      await new Promise<void>((r) => { b.onclick = () => r(); addEventListener('online', () => r(), { once: true }); }); // o solo, si vuelve la conexión
      b.hidden = true; $('elegir').hidden = false; this.p = 0;
    }
  }

  enganchar(m: Mundo3D) { this.m = m; $('bAjustes0').hidden = false; }

  /** El que entra eligió cómo. Si falta algo, se anota y entra solo al terminar. */
  elegir(modo: Modo) {
    if (this.adentro) return;
    this.modo = modo; document.querySelectorAll<HTMLElement>('#elegir [data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === modo)));
    this.decir(); if (this.m) void this.entrar(); // si todavía se está bajando o armando, sigue `portada`
  }

  /** Primera vista. */
  async portada() {
    if (this.modo) return this.entrar();
    if (!(await this.preparar()) || this.modo) return;
    this.destapar(); this.adelanta = true;
    $('barraCarga').classList.add('lista'); $('estado').textContent = 'El terreno real, 24 por 24 kilómetros. ¿Cómo querés recorrerlo?';
  }

  private async entrar() {
    this.tapar(); this.p = Math.min(this.p, 0.45); $('barraCarga').classList.remove('lista'); this.adelanta = false;
    this.m.colocar(this.modo!); if (!(await this.preparar())) return;
    this.adentro = true; this.m.entrar(); document.body.classList.remove('inicio'); this.destapar();
  }

  private tapar() { this.tapado = cola.cargando = this.m.portero.tapado = true; this.m.render.setAnimationLoop(null); document.body.classList.add('cargando'); }
  private destapar() {
    this.tapado = cola.cargando = this.m.portero.tapado = false; document.body.classList.remove('cargando'); $('igual').hidden = true;
    cerrarIntro();
    this.m.render.setAnimationLoop((t) => this.cuadro(t));
  }
  private cuadro(t: number) {
    if (this.revisar) { this.revisar = false; if (this.hayQuePreparar()) { void this.enVivo(); return; } this.quieta?.remove(); this.quieta = undefined; }
    this.m.dibujar(t);
    if (this.adelanta) this.m.adelantar();
  }

  /** Dibuja con la imagen tapada hasta que no falte nada. Devuelve false si mientras tanto empezó otra preparación (se eligió otro modo). */
  private async preparar(alAvanzar = (p: number, detalle: string) => this.etapa('placa', p, detalle)): Promise<boolean> {
    const yo = ++this.vuelta, { m } = this, inicio = performance.now(); this.rendirse = false;
    let quietos = 0, menos = Infinity, mas = 1, ultimo = -1e9, avance = inicio, hechos = m.portero.hechos, desde = 0; this.borrador = true;
    m.dibujar(performance.now()); m.portero.recorrer();
    for (;;) {
      await espera(quietos ? 0 : 4); if (yo !== this.vuelta) return false;
      const ahora = performance.now(), { programas, resto, cerca, que } = m.faltan(), antes = programas * 3 + resto + (m.portero.salteados ? 1 : 0), f = antes + m.sombras();
      desde = cerca ? 0 : desde || ahora; const basta = !!desde && ahora - desde > GRACIA; // lo de alrededor ya está: no se espera más por lo lejano
      if (this.modo && this.modo !== 'volar') m.adelantar(); // el pasto y los árboles se piden desde ya, no cuando les toca crecer
      m.alTerminar(!antes || basta);
      if (f < menos || m.portero.hechos !== hechos) avance = ahora;
      menos = f; hechos = m.portero.hechos; mas = Math.max(mas, f); alAvanzar(1 - f / mas, `: ${antes ? que : 'sombras'}`);
      if (f && !(basta && (!m.sombras() || ahora - desde > GRACIA + 1500))) { quietos = 0; this.borrador = true; } else this.borrador = false; // los últimos, ya como se van a ver
      if (!this.borrador && ++quietos > 3) { if (antes) m.avisar('Lo que está más lejos va a ir apareciendo'); await this.placa(); return yo === this.vuelta; }
      if (ahora - avance > TARDA) $('igual').hidden = false;
      if (this.rendirse || ahora - avance > RENDIRSE) { console.warn('se entra sin', m.faltan()); this.borrador = false; m.dibujar(ahora); m.avisar('Faltan algunas cosas: van a ir apareciendo'); return true; }
      if (programas && ahora - ultimo < 120) { cola.empezar(20); m.portero.seguir(); cola.correr(); continue; } // la placa está compilando: no se la distrae
      m.dibujar(ahora); m.portero.recorrer(); ultimo = performance.now();
    }
  }

  /** Espera a que la placa termine lo que ya se le mandó: si no, el primer cuadro a la vista carga con todo el atraso. */
  private async placa() {
    const gl = this.m.render.getContext() as WebGL2RenderingContext, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), hasta = performance.now() + 1500; if (!s) return;
    gl.flush(); while (performance.now() < hasta && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED) await espera(4);
    gl.deleteSync(s);
  }

  // ---------- cambios de calidad

  /** Justo antes de aplicar un cambio de ajustes: guarda la imagen de como estaba. */
  cambio(claves: Clave[]) {
    if (this.tapado || this.quieta || !claves.some((c) => PESADAS.includes(c))) return;
    this.m.dibujar(performance.now()); const l = this.m.render.domElement, q = document.createElement('canvas'); q.width = l.width; q.height = l.height;
    q.getContext('2d')!.drawImage(l, 0, 0); q.id = 'quieta'; l.after(q); this.quieta = q; this.revisar = true;
  }
  private hayQuePreparar() { const { portero } = this.m; portero.recorrer(); const { programas, resto } = this.m.faltan(); return programas + resto > 0; }
  private async enVivo() {
    this.tapado = cola.cargando = this.m.portero.tapado = true; this.m.render.setAnimationLoop(null);
    const cartel = $('preparando'), reloj = setTimeout(() => { cartel.hidden = false; }, 250); // si es un instante, ni se dice
    const bien = await this.preparar((p) => { cartel.textContent = `Preparando ${this.que}… ${Math.round(p * 100)} %`; });
    clearTimeout(reloj); cartel.hidden = true; this.que = 'la calidad'; if (!bien) return;
    this.destapar(); const q = this.quieta; this.quieta = undefined; if (q) { q.classList.add('irse'); setTimeout(() => q.remove(), 300); }
  }
}
