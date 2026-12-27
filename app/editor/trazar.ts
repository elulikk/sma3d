import * as T from 'three';
import { CADA_LIBRE, TIPOS_CAMINO, alBorde, curva, curvaBase, largoDe, type CaminoPropio, type TipoCamino } from '../src/caminoPropio';
import type { Ediciones, Lugar } from '../src/ediciones';
import type { Mundo as DatosMundo } from '../src/relieve';
import { deslizador } from './cercar';
import { conCamino } from './historia';
import { LADOS, MATERIAL_LADO, bordeDe, cinta, conBorde, izquierda, nodoVisto, punto, puntoEnMedio, type Lado } from './lados';
import type { Mundo } from './mundo';

export type Modo = 'clic' | 'mano';
interface Con {
  mundo: Mundo; ed: () => Ediciones; cambiar: (n: Ediciones, clave?: string) => void; avisar: (t: string, ms?: number) => void; dibujar: () => void; nuevoId: () => string;
  suelo: (x: number, y: number) => T.Vector3 | null; elegir: (id: string | null) => void; pintar: () => void; vidrio: T.Material;
}
const hacer = <K extends keyof HTMLElementTagNameMap>(que: K, props: Record<string, unknown> = {}, ...hijos: (Node | string)[]) => { const e = Object.assign(document.createElement(que), props); e.append(...hijos); return e; };
const r2 = (v: number) => Math.round(v * 100) / 100;
export const MODOS: [Modo, string, string, string][] = [
  ['clic', 'Clic a clic', 'Un clic por cada curva. Doble clic o Enter termina; Retroceso saca el último. Cerca de otra calle, la punta se une sola; con Alt, no.', '<path d="M6 32 16 14 28 24 38 8" class="t"/><circle cx="6" cy="32" r="3.5"/><circle cx="16" cy="14" r="3.5"/><circle cx="28" cy="24" r="3.5"/><circle cx="38" cy="8" r="3.5"/>'],
  ['mano', 'A mano alzada', 'Mantené apretado el botón y dibujá el recorrido. Al soltar queda hecho. Cerca de otra calle, la punta se une sola; con Alt, no.', '<path d="M4 31c7-20 11-20 14-11s8 12 12 0 6-12 10-12" class="t"/>'],
];
const camino = (color: string, dentro = '') => `<rect width="60" height="40" rx="4" fill="#66793f"/><path d="M12 40 25 0h10l13 40z" fill="${color}"/>${dentro}`, TIERRA = '#a48a66';
const barras = (y: number[], color: string, alto: number) => y.map((q) => { const m = 5 + (q / 40) * 13; return `<rect x="${30 - m}" y="${q}" width="${m * 2}" height="${alto * (0.5 + q / 60)}" fill="${color}"/>`; }).join('');
export const FOTO: Record<TipoCamino, string> = {
  asfalto: camino('#55585c'), hormigon: camino('#a9a8a2', '<path d="M22 10h16M18.500 21h23M14.500 33h31M30 0v40" stroke="#7f7e79" stroke-width="1.200"/>'), ripio: camino('#a3927a', '<path d="M24 12h1m9 4h1m-13 9h1m14 3h1m-19 6h1m10 2h1m-3-18h1" stroke="#6f6350" stroke-width="2.500" stroke-linecap="round"/>'),
  huella: camino('#66793f', `<path d="M14 40 25 0h3L22 40zM38 40 32 0h3l11 40z" fill="${TIERRA}"/>`), tierra: `<rect width="60" height="40" rx="4" fill="#66793f"/><path d="M23 40c-6-14 14-18 7-40h3c8 22-10 26-1 40z" fill="${TIERRA}"/>`,
  pisada: `<rect width="60" height="40" rx="4" fill="#66793f"/><path d="M27 40c-5-14 12-20 4-40" fill="none" stroke="#8d8455" stroke-width="3.500" stroke-dasharray="7 1.500"/>`,
  escalones: camino(TIERRA, barras([4, 11, 20, 31], '#5d4a36', 5)), tablones: camino('#6d5d4a', barras([0, 5, 10.5, 16.500, 23, 30.500], '#a58f72', 6.500)),
};
/** Las tarjetas con los tipos de camino. */
export function tiposDeCamino(actual: TipoCamino, alElegir: (t: TipoCamino) => void): HTMLElement {
  return hacer('div', { className: 'tarjetas caminos', role: 'group', ariaLabel: 'Tipo de camino' }, ...(Object.keys(TIPOS_CAMINO) as TipoCamino[]).map((t) => { const b = hacer('button', { type: 'button', onclick: () => alElegir(t) }); b.innerHTML = `<svg viewBox="0 0 60 40" aria-hidden="true">${FOTO[t]}</svg>`; b.append(hacer('span', {}, TIPOS_CAMINO[t].nombre)); b.setAttribute('aria-pressed', String(t === actual)); return b; }));
}
/** El mismo recorrido con otro tipo: si el ancho no entra en el nuevo, toma el suyo. */
export function conTipo(c: CaminoPropio, tipo: TipoCamino): CaminoPropio {
  const q = TIPOS_CAMINO[tipo], si = (w: number) => w >= q.min && w <= q.max, bien = si(c.ancho); return { ...c, tipo, ancho: bien ? c.ancho : q.ancho, puntos: c.puntos.map(([x, y, w, i = 0, d = 0]) => (bien && w !== undefined && si(w) && si(w + i + d) ? punto(c, x, y, w, i, d) : [x, y])) };
}
/** Cambia el ancho de todo; los nodos con ancho propio guardan la proporción. */
export function conAncho(c: CaminoPropio, ancho: number): CaminoPropio { const { min, max } = TIPOS_CAMINO[c.tipo], k = ancho / c.ancho; return { ...c, ancho, puntos: c.puntos.map(([x, y, w, i, d]) => (w === undefined ? [x, y] : punto(c, x, y, r2(Math.min(max, Math.max(min, w * k))), i, d))) }; }

/** Saca los puntos de un trazo que no se apartan más de `tope` metros de la línea. */
export function simplificar(l: Lugar[], tope: number): Lugar[] {
  if (l.length < 3) return l; const [ax, ay] = l[0], [bx, by] = l[l.length - 1], u = bx - ax, v = by - ay; let k = 0, d = tope;
  l.forEach(([x, y], i) => { const t = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))), q = Math.hypot(ax + u * t - x, ay + v * t - y); if (q > d) { d = q; k = i; } });
  return k ? [...simplificar(l.slice(0, k + 1), tope).slice(0, -1), ...simplificar(l.slice(k), tope)] : [l[0], l[l.length - 1]];
}
type Tramo = [ax: number, ay: number, bx: number, by: number, medio: number];
/** Las calles y los caminos del mapa, de a tramos, para unir puntas. */
export const tramosDe = (vias: DatosMundo['vias']): Tramo[] => vias.flatMap(([tipo, ancho, , p]) => (tipo > 1 ? [] : Array.from({ length: Math.max(0, p.length / 2 - 1) }, (_, i): Tramo => [p[i * 2], p[i * 2 + 1], p[i * 2 + 2], p[i * 2 + 3], ancho / 2])));
/** Dónde se une una punta: un camino de autos, en el medio de la calle; un sendero, en el borde de su lado. Null si no hay nada cerca. */
export function empalme([x, y]: Lugar, tipo: TipoCamino, l: readonly Tramo[], aire = 2.5): Lugar | null {
  const { auto } = TIPOS_CAMINO[tipo]; let mejor: Lugar | null = null, d = aire;
  for (const [ax, ay, bx, by, m] of l) {
    if (auto && m < 1.5 || Math.min(ax, bx) - m - d > x || Math.max(ax, bx) + m + d < x || Math.min(ay, by) - m - d > y || Math.max(ay, by) + m + d < y) continue;
    const u = bx - ax, v = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))), px = ax + u * t, py = ay + v * t, r = Math.hypot(px - x, py - y), q = r - m; if (q >= d) continue; d = q;
    const k = auto || r < 0.01 ? 0 : Math.max(0, m - 0.15) / r; mejor = [r2(px + (x - px) * k), r2(py + (y - py) * k)];
  }
  return mejor;
}
/** Qué tiene de raro un camino, para avisar. Nunca lo impide. */
export function reparos(c: CaminoPropio, mundo: Pick<Mundo, 'pisa' | 'enPuente' | 'chunks' | 'relieve'>): string {
  const { auto } = TIPOS_CAMINO[c.tipo], l = curva(c, 3), pisa = mundo.pisa(undefined, []), hay = new Set<string>(); let manzana = 0;
  l.forEach(([x, y, w], i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (b[0] - a[0]) / d, v = (b[1] - a[1]) / d; for (const s of [-0.5, 0, 0.5]) hay.add(pisa(x - v * w * s, y + u * w * s)); if (mundo.enPuente([x, y])) hay.add('puente'); if (mundo.chunks.escalon(x, -y) > 0) manzana++; });
  const t: string[] = []; if (hay.has('vecino') || hay.has('casa')) t.push('pasa por encima de un edificio'); if (hay.has('agua')) t.push('cruza agua, y no lleva puente'); if (hay.has('puente')) t.push('toca un puente');
  if (auto) { const h = curva(c, 10).map(([x, y]) => mundo.relieve.natural(x, -y)); if (h.some((v, i) => i > 3 && Math.abs(v - h[i - 4]) > 9)) t.push('es muy empinado'); }
  if (manzana > 1 && c.tipo !== 'escalones' && c.tipo !== 'tablones') t.push('adentro de una manzana no se ve'); return t.length ? `Ojo: ${t.join('; ')}.` : '';
}

/** La herramienta Caminos: su bandeja, dibujar el recorrido y las bolitas del camino elegido. */
export class Trazar {
  activa = false; modo: Modo = 'clic'; tipo: TipoCamino = 'ripio'; ancho: number = TIPOS_CAMINO.ripio.ancho; alt = false; /** El nodo elegido. */ nodo: number | null = null;
  private puntos: Lugar[] = []; private dibuja = false; private raton: { x: number; y: number } | null = null; private espera = false; private delMapa?: { de: DatosMundo; l: Tramo[] };
  readonly fantasma = new T.Group(); readonly manijas = new T.Group();
  private bola = new T.SphereGeometry(1, 16, 12); private colores = { nodo: new T.MeshBasicMaterial({ color: 0xff7a3c, toneMapped: false, fog: false }), elegido: new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }), medio: new T.MeshBasicMaterial({ color: 0x9fb0ae, toneMapped: false, fog: false }) };
  private agarre: { c: CaminoPropio; ahora: CaminoPropio; que: 'nodo' | 'medio' | 'borde'; k: number; lado: Lado; desde: Lugar; movio: boolean } | null = null;
  constructor(private con: Con, private bandeja: HTMLElement) { con.mundo.encima.add(this.fantasma, this.manijas); }

  // ---------- la bandeja
  usar(si: boolean) { this.activa = si; this.puntos = []; this.dibuja = false; this.limpiar(); this.bandeja.hidden = !si; if (si) this.pintar(); this.con.dibujar(); }
  pintar() {
    const q = TIPOS_CAMINO[this.tipo], n = this.puntos.length;
    this.bandeja.replaceChildren(...(n ? [] : [ // mientras se dibuja, la bandeja se achica y deja ver el mapa
      hacer('div', { className: 'modos', role: 'group', ariaLabel: 'Cómo dibujarlo' }, ...MODOS.map(([m, t, , icono]) => { const b = hacer('button', { type: 'button', onclick: () => { this.modo = m; this.descartar(); } }); b.innerHTML = `<svg viewBox="0 0 44 40" aria-hidden="true">${icono}</svg>`; b.append(hacer('span', {}, t)); b.setAttribute('aria-pressed', String(m === this.modo)); return b; })),
      tiposDeCamino(this.tipo, (t) => { this.tipo = t; this.ancho = TIPOS_CAMINO[t].ancho; this.pintar(); this.previa(); }), hacer('div', { className: 'ajuste' }, deslizador(this.ancho, q.min, q.max, (v) => { this.ancho = v; this.previa(); }, 'Ancho'))]),
      hacer('p', {}, n > 1 && this.modo === 'clic' ? `${Math.round(largoDe(curva(this.hecho())))} m dibujados. Doble clic o Enter termina; Retroceso saca el último.` : MODOS.find((m) => m[0] === this.modo)![2]),
      ...(n > 1 && !this.dibuja ? [hacer('div', { className: 'botones' }, hacer('button', { type: 'button', className: 'fuerte', textContent: 'Terminar', onclick: () => this.terminar() }), hacer('button', { type: 'button', textContent: 'Descartar', onclick: () => this.descartar() }))] : []));
  }
  private descartar() { this.puntos = []; this.dibuja = false; this.limpiar(); this.pintar(); this.con.dibujar(); }

  // ---------- dibujar
  private lugar(x: number, y: number): Lugar | null { const p = this.con.suelo(x, y); return p && [r2(p.x), r2(-p.z)]; }
  /** Los tramos donde puede empezar o terminar un camino, sin contar el que se está cambiando. */
  private tramos(salvo = ''): Tramo[] { return [...(this.delMapa?.de === this.con.mundo.datos ? this.delMapa : (this.delMapa = { de: this.con.mundo.datos, l: tramosDe(this.con.mundo.datos.vias) })).l, ...(this.con.ed().caminos ?? []).filter((c) => c.id !== salvo).flatMap((c) => { const l = curva(c, 4); return l.slice(1).map(([x, y, w], i): Tramo => [l[i][0], l[i][1], x, y, w / 2]); })]; }
  private unir(p: Lugar, tipo: TipoCamino, salvo = ''): Lugar { return (!this.alt && empalme(p, tipo, this.tramos(salvo))) || p; }
  private hecho(hasta?: Lugar): CaminoPropio { return { id: 'previa', tipo: this.tipo, ancho: this.ancho, puntos: hasta ? [...this.puntos, hasta] : this.puntos }; }
  clic(x: number, y: number) {
    if (this.modo === 'mano') { this.con.avisar('Mantené apretado el botón y dibujá el recorrido.'); return; }
    let p = this.lugar(x, y); const u = this.puntos.at(-1); if (!p) { this.con.avisar('Ahí no hay suelo cerca.'); return; } if (u && Math.hypot(p[0] - u[0], p[1] - u[1]) < 0.8) return this.puntos.length > 1 ? this.terminar() : undefined;
    p = this.unir(p, this.tipo); if (u && Math.hypot(p[0] - u[0], p[1] - u[1]) < 0.3) return this.puntos.length > 1 ? this.terminar() : undefined; this.puntos.push(p); this.pintar(); this.previa();
  }
  /** Empieza un trazo a mano alzada. */
  empezar(x: number, y: number): boolean { if (!this.activa || this.modo !== 'mano') return false; const p = this.lugar(x, y); if (!p) return false; this.puntos = [this.unir(p, this.tipo)]; this.dibuja = true; this.pintar(); return true; }
  get trazando() { return this.dibuja; }
  soltarTrazo(cancela = false) {
    if (!this.dibuja) return; this.dibuja = false; const l = this.puntos; if (cancela || largoDe(l) < 2) { this.descartar(); if (!cancela) this.con.avisar('Mantené apretado el botón y dibujá el recorrido.'); return; }
    const c = this.con.mundo.camara.position, [x, y] = l[Math.floor(l.length / 2)], lejos = Math.hypot(c.x - x, c.y - this.con.mundo.suelo(x, -y), c.z + y); let tope = Math.min(6, Math.max(0.35, lejos * 0.008)); this.puntos = simplificar(l, tope); while (this.puntos.length > 200) this.puntos = simplificar(l, tope *= 1.5); this.terminar();
  }
  terminar() {
    const l = this.puntos; this.puntos = []; this.limpiar(); if (l.length < 2) { this.pintar(); return this.con.dibujar(); } l[l.length - 1] = this.unir(l[l.length - 1], this.tipo); const n = l.filter((p, i) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 0.3); this.pintar();
    if (n.length < 2) { this.con.avisar('Es demasiado corto.'); return; } const c = this.guardar({ id: this.con.nuevoId(), tipo: this.tipo, ancho: this.ancho, puntos: n }); this.con.elegir(c.id); this.con.avisar(reparos(c, this.con.mundo) || 'Camino hecho. Con las bolitas lo corregís; Ctrl+Z lo saca.');
  }
  tecla(k: string): boolean {
    if (this.dibuja) { if (k === 'Escape') this.soltarTrazo(true); return true; } if (!this.puntos.length) return false;
    if (k === 'Enter') { this.terminar(); return true; } if (k === 'Backspace' || k === 'Delete') { this.puntos.pop(); this.pintar(); this.previa(); return true; } if (k === 'Escape') { this.descartar(); return true; } return false;
  }
  /** Al mover el cursor. */
  pasar(x: number, y: number) {
    this.raton = { x, y }; if (this.dibuja) { const p = this.lugar(x, y), u = this.puntos.at(-1)!; if (p && Math.hypot(p[0] - u[0], p[1] - u[1]) > 0.4) this.puntos.push(p); }
    if (this.espera) return; this.espera = true; requestAnimationFrame(() => { this.espera = false; if (this.activa && !this.agarre) this.previa(); });
  }
  private previa() {
    this.limpiar(); const p = this.raton && !this.dibuja ? this.lugar(this.raton.x, this.raton.y) : null, u = this.puntos.at(-1), hasta = p && this.unir(p, this.tipo);
    if (u && (this.dibuja || hasta && Math.hypot(hasta[0] - u[0], hasta[1] - u[1]) > 0.3)) this.ver(this.hecho(this.dibuja ? undefined : hasta!)); else if (this.puntos.length > 1) this.ver(this.hecho());
    else if (hasta && this.activa) { const o = new T.Mesh(this.bola, this.con.vidrio); o.userData.comun = true; o.position.set(hasta[0], this.con.mundo.suelo(hasta[0], -hasta[1]), -hasta[1]); o.scale.setScalar(this.ancho / 2); o.scale.y = 0.15; this.fantasma.add(o); } // dónde empezaría
    this.con.dibujar();
  }
  private ver(c: CaminoPropio) {
    const l = curva(c, Math.max(1, largoDe(c.puntos) / 400)), { mundo } = this.con; if (l.length < 2) return;
    const lados = l.map(([x, y, w], i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = (-(b[1] - a[1]) / d) * w / 2, v = ((b[0] - a[0]) / d) * w / 2; return [1, -1].map((s) => { const X = x + u * s, Y = y + v * s; return [X, mundo.suelo(X, -Y) + 0.12, -Y]; }); }), p: number[] = [];
    for (let i = 1; i < lados.length; i++) { const [a, b] = lados[i - 1], [d, e] = lados[i]; p.push(...a, ...b, ...d, ...d, ...b, ...e); } this.fantasma.add(new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)), this.con.vidrio));
  }
  /** Una cinta de color en cada borde, para saber cuál se está tocando. */
  private bordes(c: CaminoPropio, solo?: Lado) {
    const l = curva(c, Math.max(1, largoDe(c.puntos) / 400)); if (l.length < 2) return;
    for (const lado of LADOS) if (solo === undefined || solo === lado) this.fantasma.add(cinta(l.map(([x, y, w], i) => { const [u, v] = izquierda(l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]), m = (lado ? -w : w) / 2; return [x + u * m, y + v * m]; }), lado, (x, z) => this.con.mundo.suelo(x, z), Math.min(0.35, c.ancho / 4)));
  }
  /** El punto del medio del recorrido, donde van las bolitas que corren un borde entero. */
  private enMedio(c: CaminoPropio) {
    const b = curvaBase(c, 2), L = largoDe(b); let va = 0, i = 1; while (i < b.length - 1 && (va += Math.hypot(b[i][0] - b[i - 1][0], b[i][1] - b[i - 1][1])) < L / 2) i++;
    const [x, y, w, iz, de] = b[i], izq = izquierda(b[i - 1], b[Math.min(b.length - 1, i + 1)]), m = (iz - de) / 2; return { base: [x, y] as Lugar, en: [x + izq[0] * m, y + izq[1] * m] as Lugar, ancho: w + iz + de, w, izq };
  }
  limpiar() { for (const m of this.fantasma.children) if (!m.userData.comun) (m as T.Mesh).geometry.dispose(); this.fantasma.clear(); }

  // ---------- el camino elegido
  /** Lo marca y le pone las bolitas: naranjas en los nodos, grises para sumar uno, y una de cada color en cada borde: la del nodo elegido, o la de todo el camino. */
  marcar(c: CaminoPropio | null) {
    this.manijas.clear(); if (!c) { this.nodo = null; if (!this.activa || !this.puntos.length) this.limpiar(); return; } this.limpiar(); this.ver(c); this.bordes(c); if (this.nodo !== null && this.nodo >= c.puntos.length) this.nodo = null;
    const pon = (x: number, y: number, m: T.Material, que: string, k: number, talla = 1, lado: Lado = 0) => { const o = new T.Mesh(this.bola, m); o.position.set(x, this.con.mundo.suelo(x, -y) + 0.4, -y); o.userData = { que, k, talla, lado }; this.manijas.add(o); };
    c.puntos.forEach((_, k) => { const [x, y] = nodoVisto(c, k).en; pon(x, y, k === this.nodo ? this.colores.elegido : this.colores.nodo, 'nodo', k); }); for (let k = 0; k + 1 < c.puntos.length; k++) { const l = curva({ ancho: c.ancho, puntos: c.puntos.slice(Math.max(0, k - 1), k + 3) }, 2), a = c.puntos[k], b = c.puntos[k + 1], m: Lugar = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = l.reduce((s, p) => (Math.hypot(p[0] - m[0], p[1] - m[1]) < Math.hypot(s[0] - m[0], s[1] - m[1]) ? p : s)); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 3) pon(q[0], q[1], this.colores.medio, 'medio', k, 0.65); }
    const q = this.nodo === null ? this.enMedio(c) : nodoVisto(c, this.nodo), d = q.ancho / 2 + 0.6;
    for (const lado of LADOS) pon(q.en[0] + q.izq[0] * (lado ? -d : d), q.en[1] + q.izq[1] * (lado ? -d : d), MATERIAL_LADO[lado], 'borde', this.nodo ?? -1, this.nodo === null ? 1.2 : 1, lado); this.medir();
  }
  medir() { const { position: p } = this.con.mundo.camara; for (const o of this.manijas.children) o.scale.setScalar(Math.max(0.08, o.position.distanceTo(p) * 0.011 * this.con.mundo.estira) * o.userData.talla); }
  /** Agarra una bolita. Devuelve si había una. */
  agarrar(r: T.Ray, c: CaminoPropio, x: number, y: number): boolean {
    let mejor: T.Object3D | null = null, d = 1.7; for (const o of this.manijas.children) { const t = r.distanceToPoint(o.position) / (o.scale.x / o.userData.talla); if (t < d) { d = t; mejor = o; } } const p = mejor && this.lugar(x, y); if (!mejor || !p) return false;
    this.agarre = { c, ahora: c, que: mejor.userData.que, k: mejor.userData.k, lado: mejor.userData.lado, desde: p, movio: false }; return true;
  }
  get arrastra() { return !!this.agarre; }
  arrastrar(x: number, y: number) {
    const g = this.agarre, p = g && this.lugar(x, y); if (!g || !p) return; if (!g.movio && Math.hypot(p[0] - g.desde[0], p[1] - g.desde[1]) < 0.15) return; g.movio = true; const { c, k } = g, puntos = c.puntos.map((q) => [...q]), { min, max } = TIPOS_CAMINO[c.tipo];
    let ahora: CaminoPropio;
    if (g.que === 'borde') { // se corre ese borde; el otro queda donde está
      const j = k < 0 ? null : k, q = j === null ? this.enMedio(c) : null, [x, y] = q ? q.base : c.puntos[k], izq = q ? q.izq : nodoVisto(c, k).izq, w = q ? q.w : c.puntos[k][2] ?? c.ancho;
      const v = Math.round((((p[0] - x) * izq[0] + (p[1] - y) * izq[1]) * (g.lado ? -1 : 1) - 0.6 - w / 2) * 20) / 20; ahora = conBorde(c, j, g.lado, v, [min, max]); this.con.avisar(`Borde: ${bordeDe(ahora, j, g.lado).toFixed(2).replace('.', ',')} m`, 1200);
    } else {
      if (g.que === 'medio') puntos.splice(k + 1, 0, puntoEnMedio(c, k, p)); else { const punta = !k || k === c.puntos.length - 1, q = punta ? this.unir(p, c.tipo, c.id) : p, n = nodoVisto(c, k); puntos[k] = [r2(q[0] - n.izq[0] * n.corre), r2(q[1] - n.izq[1] * n.corre), ...c.puntos[k].slice(2)]; }
      ahora = { ...c, puntos };
    }
    g.ahora = ahora; this.limpiar(); this.ver(ahora); this.bordes(ahora, g.que === 'borde' ? g.lado : undefined); for (const o of this.manijas.children) o.visible = false; this.con.dibujar();
  }
  soltar(cancela = false) {
    const g = this.agarre; this.agarre = null; if (!g) return; if (cancela || !g.movio) { if (!cancela && g.que !== 'borde') this.nodo = g.que === 'medio' ? null : this.nodo === g.k && g.que === 'nodo' ? null : g.k; this.marcar(g.c); this.con.pintar(); return this.con.dibujar(); }
    this.nodo = g.que === 'medio' ? g.k + 1 : g.k < 0 ? null : g.k; const t = reparos(this.guardar(g.ahora), this.con.mundo); if (t) this.con.avisar(t);
  }
  /** Guarda un camino; mide de nuevo hasta dónde puede llegar su talud. */
  guardar(c: CaminoPropio, clave = ''): CaminoPropio {
    const { libre: _, ...n } = c, q: CaminoPropio = TIPOS_CAMINO[c.tipo].auto ? { ...n, libre: this.con.mundo.libre(n, CADA_LIBRE) } : n; this.con.cambiar(conCamino(this.con.ed(), q), clave && `${c.id} ${clave}`); return q;
  }
  sacarNodo(c: CaminoPropio) { if (this.nodo === null || c.puntos.length < 3) return; const k = this.nodo; this.nodo = null; this.guardar({ ...c, puntos: c.puntos.filter((_, i) => i !== k) }); }
  /** El camino que pasa por un lugar. */
  en(x: number, y: number, aire: number): CaminoPropio | null { let mejor: CaminoPropio | null = null, d = aire; for (const c of this.con.ed().caminos ?? []) { const q = alBorde(curva(c, 3), x, y); if (q < d) { d = q; mejor = c; } } return mejor; }
}
