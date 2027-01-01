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
const PESADAS: Clave[] = ['calidadRender', 'sombras', 'agua', 'relieve', 'reflejos', 'oclusion', 'brillo', 'bruma', 'nubes', 'efectosClima', 'efectosHora', 'edificiosLejanos', 'detalleCasas', 'arbolesRealistas', 'bosqueLejano', 'arbolesUltra', 'banderines', 'arbustos', 'riscos', 'cordillera', 'caminos', 'orillas'];
const QUIETO = 600; // ms sin nada pendiente para darlo por listo: unas bajadas piden otras (el índice, después los modelos, después las teselas)
const RESTOS = 3500; // ms que se espera algo que se saltea o una sombra que no termina nunca, cuando todo lo demás ya está
const TARDA = 10000, RENDIRSE = 25000; // ms sin que avance nada: se ofrece entrar igual, y después se entra solo con lo que haya
const OFRECE = 20000; // ms en total: desde acá también se ofrece entrar igual, aunque siga avanzando
const TOPE = { portada: 45000, entrada: 90000, jugando: 30000 }; // ms en total: pase lo que pase, se entra. En la portada y jugando no hay botón a la vista, por eso menos
const AVISA = 700; // jugando: ms que algo tiene que estar faltando para decir «Cargando…»
/** Cuánto pesa en la barra cada cosa que falta. */
const PESOS = { bajadas: 0.35, manzanas: 0.25, materiales: 0.25, armado: 0.15 } as const;
export type Falta = Record<keyof typeof PESOS, number>;

export interface Mundo3D {
  render: T.WebGLRenderer; portero: Portero;
  dibujar(ahora: number): void; colocar(m: Modo): void; entrar(): void; adelantar(): void; avisar(t: string): void;
  /** Jugando, sin tapar: cuánto hay cerca que todavía no apareció. */
  pendiente(): number;
  /** Lo que falta para que lo que se ve esté listo, por tipo; `que`: con qué anda. `sombras`: mapas por rehacer; `alTerminar`: ya se puede con ellos. */
  faltan(): { falta: Falta; que: string }; sombras(): number; alTerminar(si: boolean): void;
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
  private viajando = false; private mirado = 0; private desdeFalta = 0;

  constructor() {
    $('elegir').hidden = false; this.escuchar(); $('igual').onclick = () => { this.rendirse = true; };
  }
  private rendirse = false;
  /** El botón de la portada anda desde el primer momento, antes de que haya nada. */
  private escuchar() { document.querySelectorAll<HTMLElement>('#elegir [data-modo]').forEach((b) => (b.onclick = () => this.elegir(b.dataset.modo as Modo))); }

  /** Muestra en qué anda. `p`: cuánto de esa etapa, 0 a 1. La barra nunca retrocede. */
  etapa(cual: keyof typeof ETAPAS, p: number, detalle = '') {
    const [a, b, nombre] = ETAPAS[cual]; this.p = Math.max(this.p, a + (b - a) * Math.min(1, p));
    ($('barraCarga').firstElementChild as HTMLElement).style.width = `${(this.p * 100).toFixed(1)}%`; const ahora = performance.now();
    avanceIntro(this.p, nombre);
    if (detalle && ahora - this.dicho < 500) return; // que el cartel se llegue a leer
    this.dicho = ahora; this.nombre = nombre + detalle; this.decir();
  }
  private decir() { if (!this.adentro) $('estado').textContent = this.modo ? `Empezás apenas termine. ${this.nombre}…` : `${this.nombre}… Ya podés tocar «Iniciar».`; }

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
    if (!(await this.preparar(undefined, TOPE.portada)) || this.modo) return;
    this.destapar(); this.adelanta = true; $('elegir').querySelector<HTMLElement>('[data-modo]')?.focus({ preventScroll: true });
    $('barraCarga').classList.add('lista'); $('estado').textContent = 'El terreno real, 24 por 24 kilómetros.';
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
    if (this.revisar) { this.revisar = false; if (this.viajando || this.hayQuePreparar()) { void this.enVivo(); return; } this.quieta?.remove(); this.quieta = undefined; }
    this.m.dibujar(t);
    if (this.adelanta) this.m.adelantar();
    if (this.adentro && t - this.mirado > 250) { this.mirado = t; this.avisarFalta(t); }
  }
  /** El cartel chico de «Cargando…» mientras se juega. */
  private avisarFalta(t: number) {
    const n = this.m.pendiente(), cartel = $('preparando'); this.desdeFalta = n ? this.desdeFalta || t : 0;
    cartel.hidden = !(n && t - this.desdeFalta > AVISA); if (!cartel.hidden) cartel.textContent = 'Cargando…';
  }

  /** Dibuja con la imagen tapada hasta que no falte nada. Devuelve false si mientras tanto empezó otra preparación (se eligió otro modo). */
  private async preparar(alAvanzar = (p: number, detalle: string) => this.etapa('placa', p, detalle), tope: number = TOPE.entrada): Promise<boolean> {
    const yo = ++this.vuelta, { m } = this, inicio = performance.now(), mas: Partial<Falta> = {}; this.rendirse = false;
    let quietos = 0, menos = Infinity, ultimo = -1e9, avance = inicio, hechos = m.portero.hechos, listo = 0, restos = 0, vueltas = 0; this.borrador = true;
    m.dibujar(performance.now()); m.portero.recorrer();
    for (;;) {
      await espera(quietos ? 30 : 4); if (yo !== this.vuelta) return false;
      const ahora = performance.now(), { falta, que } = m.faltan(), salteados = m.portero.salteados ? 1 : 0, sombras = m.sombras();
      const antes = falta.bajadas + falta.manzanas + falta.materiales + falta.armado, f = antes * 2 + salteados + sombras;
      if (this.modo && this.modo !== 'volar') m.adelantar(); // el pasto y los árboles se piden desde ya, no cuando les toca crecer
      m.alTerminar(!antes);
      if (f < menos || m.portero.hechos !== hechos) avance = ahora;
      menos = f; hechos = m.portero.hechos;
      // La barra: de cada tipo, cuánto se hizo de lo más que llegó a faltar. Uno que todavía no pidió nada no cuenta como hecho al principio
      let p = 0; vueltas++;
      for (const k of Object.keys(PESOS) as (keyof Falta)[]) { const n = falta[k], max = (mas[k] = Math.max(mas[k] ?? 0, n)); p += PESOS[k] * (max ? 1 - n / max : vueltas > 20 ? 1 : 0); }
      alAvanzar(Math.min(0.99, p), `: ${antes ? que : 'últimos detalles'}`);
      restos = antes ? 0 : restos || ahora; // lo que se saltea o una sombra que no termina no pueden trabar la entrada
      const limpio = !antes && ((!salteados && !sombras) || ahora - restos > RESTOS);
      this.borrador = antes > 0; // lo último, ya como se va a ver
      listo = limpio ? listo || ahora : 0;
      if (limpio && ++quietos > 3 && ahora - listo >= QUIETO) { alAvanzar(1, ''); await this.placa(); return yo === this.vuelta; }
      if (!limpio) quietos = 0;
      if (ahora - avance > TARDA || ahora - inicio > OFRECE) $('igual').hidden = false;
      if (this.rendirse || ahora - avance > RENDIRSE || ahora - inicio > tope) { console.warn('se entra sin', falta); this.borrador = false; m.dibujar(ahora); m.avisar('Faltan algunas cosas: van a ir apareciendo'); return true; }
      if (falta.materiales && ahora - ultimo < 120) { cola.empezar(20); m.portero.seguir(); cola.correr(); continue; } // la placa está compilando: no se la distrae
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
    this.congelar(); this.revisar = true;
  }
  /** Justo antes de saltar a otro lugar: queda la imagen de este hasta que el otro esté armado. */
  viaje() {
    if (this.tapado || !this.adentro) return;
    this.congelar(); this.quieta!.classList.add('viaje'); this.viajando = this.revisar = true; this.que = 'el lugar';
  }
  private congelar() {
    if (this.quieta) return;
    this.m.dibujar(performance.now()); const l = this.m.render.domElement, q = document.createElement('canvas'); q.width = l.width; q.height = l.height;
    q.getContext('2d')!.drawImage(l, 0, 0); q.id = 'quieta'; l.after(q); this.quieta = q;
  }
  private hayQuePreparar() { const { portero } = this.m; portero.recorrer(); const { falta } = this.m.faltan(); return Object.values(falta).some((n) => n > 0); }
  private async enVivo() {
    this.tapado = cola.cargando = this.m.portero.tapado = true; this.m.render.setAnimationLoop(null);
    this.viajando = false; this.desdeFalta = 0;
    const cartel = $('preparando'), reloj = setTimeout(() => { cartel.hidden = false; }, 250); // si es un instante, ni se dice
    cartel.hidden = true; cartel.textContent = `Preparando ${this.que}…`;
    const bien = await this.preparar((p) => { cartel.textContent = `Preparando ${this.que}… ${Math.round(p * 100)} %`; }, TOPE.jugando);
    clearTimeout(reloj); cartel.hidden = true; this.que = 'la calidad'; if (!bien) return;
    this.destapar(); const q = this.quieta; this.quieta = undefined; if (q) { q.classList.add('irse'); setTimeout(() => q.remove(), 300); }
  }
}
