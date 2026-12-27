import * as T from 'three';
import { ANCHOS, NODOS_CALLE, anchoEn, correEn, largo, sobre, tramo, type NodoAncho } from '../src/callesCambiadas';
import type { Ediciones, Lugar } from '../src/ediciones';
import { conAnchos, conBorde, type Cuadra, type Medida } from './cuadras';
import { LADOS, MATERIAL_LADO, cinta, type Lado } from './lados';
import type { Mundo } from './mundo';

/*
 * El ancho de una cuadra en cada lugar: sus nodos, hasta dónde llega cada uno, y las bolitas para tirar de ellos en el mapa.
 */
export interface Elegida { c: Cuadra; m: Medida }
const CADA = 25, JUNTOS = 5, r2 = (v: number) => Math.round(v * 100) / 100;
export const minimoDe = (m: Medida) => Math.min(m.era.cordon ? 4 : 3, m.era.ancho);
/** Los nodos de una cuadra: los guardados, o uno en cada esquina y otro cada 25 m. */
export function nodosDe({ c, m }: Elegida, ed: Ediciones): NodoAncho[] {
  const ya = ed.calles?.[c.clave]; if (ya?.nodos) return ya.nodos; const L = largo(c.puntos), a = c.bocas[0], b = L - c.bocas[1], n = Math.max(2, Math.round((b - a) / CADA)), ancho = ya?.ancho ?? m.era.ancho, corre = ya?.corre; return Array.from({ length: n + 1 }, (_, i) => ({ s: r2(a + ((b - a) * i) / n), ancho, ...(corre ? { corre } : {}) }));
}
/** Si con esos nodos entra en todos lados. */
export const entra = (m: Medida, nodos: NodoAncho[], desde = 0, hasta = Infinity) => m.topes.every((t) => t.s < desde || t.s > hasta || anchoEn({ ancho: 0, nodos }, t.s) + 2 * Math.abs(correEn({ nodos }, t.s)) <= t.tope + 0.01);
/** Lo más ancho que puede quedar un nodo, y qué lo frena. */
export function topeDe(m: Medida, nodos: NodoAncho[], i: number): { tope: number; porque: string } {
  const con = (ancho: number) => nodos.map((n, j) => (j === i ? { ...n, ancho } : n)), cerca = [nodos[i - 1]?.s ?? 0, nodos[i + 1]?.s ?? Infinity] as const, fin = Math.min(ANCHOS[1], Math.max(...m.topes.map((t) => t.tope))); if (entra(m, con(fin), ...cerca)) return { tope: fin, porque: m.era.cordon ? 'Más ancha no se puede: el terreno cede hasta ahí.' : '' };
  let a = nodos[i].ancho, b = fin; for (let k = 0; k < 12; k++) { const x = (a + b) / 2; if (entra(m, con(x), ...cerca)) a = x; else b = x; }
  return { tope: Math.floor(a * 10 + 1e-6) / 10, porque: 'Más ancha no se puede: el terreno cede hasta ahí.' };
}
export function conNodo(q: Elegida, nodos: NodoAncho[], i: number, ancho: number): { nodos: NodoAncho[]; porque: string } { const t = topeDe(q.m, nodos, i), v = r2(Math.min(t.tope, Math.max(minimoDe(q.m), 2.5 + 2 * Math.abs(nodos[i].corre ?? 0), ancho))); const l = nodos.map((n, j) => (j === i ? { ...n, ancho: v } : n)), pisa = q.m.topes.some((p) => anchoEn({ ancho: 0, nodos: l }, p.s) + 2 * Math.abs(correEn({ nodos: l }, p.s)) > p.roce + 0.01); return { nodos: l, porque: ancho > t.tope + 0.05 ? t.porque : pisa ? 'Ahí la calle pisa un edificio.' : '' }; }
/** Corre un nodo a lo largo, sin pasar a los vecinos. Si con su ancho no entra ahí, se achica. */
export function correrNodo(q: Elegida, nodos: NodoAncho[], i: number, s: number): NodoAncho[] {
  const a = i ? nodos[i - 1].s + JUNTOS : 0, b = i < nodos.length - 1 ? nodos[i + 1].s - JUNTOS : largo(q.c.puntos); if (a > b) return nodos; const l = nodos.map((n, j) => (j === i ? { ...n, s: r2(Math.min(b, Math.max(a, s))) } : n)); if (entra(q.m, l)) return l;
  const chico = l.map((n, j) => (j === i ? { ...n, ancho: Math.min(n.ancho, q.m.era.ancho) } : n)); if (!entra(q.m, chico)) return nodos; return conNodo(q, chico, i, nodos[i].ancho).nodos;
}
/** Otro nodo entre `i - 1` e `i`, con el ancho que ya hay ahí. */
export function sumarNodo(nodos: NodoAncho[], i: number, s: number): NodoAncho[] { const a = nodos[i - 1].s, b = nodos[i].s; if (b - a < 2 * JUNTOS || nodos.length >= NODOS_CALLE) return nodos; const q = Math.min(b - JUNTOS, Math.max(a + JUNTOS, s)); return [...nodos.slice(0, i), { s: r2(q), ancho: r2(anchoEn({ ancho: 0, nodos }, q)), ...(correEn({ nodos }, q) ? { corre: r2(correEn({ nodos }, q)) } : {}) }, ...nodos.slice(i)]; }

interface Con { mundo: Mundo; ed: () => Ediciones; cambiar: (n: Ediciones, clave?: string) => void; avisar: (t: string, ms?: number) => void; dibujar: () => void; suelo: (x: number, y: number) => T.Vector3 | null; pintar: () => void; vidrio: T.Material }
/** Las bolitas de la cuadra elegida. */
export class Anchar {
  /** El nodo elegido. */ nodo: number | null = null; readonly manijas = new T.Group(); readonly fantasma = new T.Group(); private bola = new T.SphereGeometry(1, 16, 12); private que: Elegida | null = null;
  private colores = Object.fromEntries(Object.entries({ nodo: 0xff7a3c, elegido: 0xffffff, medio: 0x9fb0ae }).map(([k, color]) => [k, new T.MeshBasicMaterial({ color, toneMapped: false, fog: false })])) as unknown as Record<'nodo' | 'elegido' | 'medio', T.Material>;
  private agarre: { que: 'nodo' | 'medio' | 'borde'; k: number; lado: Lado; desde: Lugar; movio: boolean; nodos?: NodoAncho[] } | null = null;
  constructor(private con: Con) { con.mundo.encima.add(this.fantasma, this.manijas); }
  /** La cuadra elegida, o null. Con puente o ruta no hay bolitas: ahí el ancho no se cambia. */
  marcar(q: Elegida | null) {
    this.manijas.clear(); this.limpiar(); if (!q || q.c.clave !== this.que?.c.clave) this.nodo = null; this.que = q && !q.m.ruta && !q.m.puente ? q : null; if (!this.que) return;
    const l = nodosDe(this.que, this.con.ed()), { puntos } = this.que.c; if (this.nodo !== null && this.nodo >= l.length) this.nodo = null;
    const pon = (s: number, m: T.Material, que: string, k: number, talla = 1, costado = 0, lado: Lado = 0) => { const { p, u } = this.en(puntos, s), c = costado + correEn({ nodos: l }, s), x = p[0] - u[1] * c, y = p[1] + u[0] * c, o = new T.Mesh(this.bola, m); o.position.set(x, this.con.mundo.suelo(x, -y) + 0.4, -y); o.userData = { que, k, talla, lado }; this.manijas.add(o); };
    l.forEach((n, k) => pon(n.s, k === this.nodo ? this.colores.elegido : this.colores.nodo, 'nodo', k)); for (let k = 1; k < l.length; k++) if (l[k].s - l[k - 1].s > 2 * JUNTOS + 1) pon((l[k].s + l[k - 1].s) / 2, this.colores.medio, 'medio', k, 0.65);
    const s = this.nodo === null ? largo(puntos) / 2 : l[this.nodo].s, medio = anchoEn({ ancho: 0, nodos: l }, s) / 2 + 0.6; for (const lado of LADOS) pon(s, MATERIAL_LADO[lado], 'borde', this.nodo ?? -1, this.nodo === null ? 1.2 : 1, lado ? -medio : medio, lado); this.bordes(l); this.medir();
  }
  private en(p: readonly Lugar[], s: number): { p: Lugar; u: Lugar } { const L = largo(p), en = (t: number): Lugar => (t <= 0.01 ? p[0] : tramo(p, 0, Math.min(L, t)).at(-1)!), a = en(s - 1), b = en(s + 1), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { p: en(s), u: [(b[0] - a[0]) / d, (b[1] - a[1]) / d] }; }
  medir() { const { position: p } = this.con.mundo.camara; for (const o of this.manijas.children) o.scale.setScalar(Math.max(0.08, o.position.distanceTo(p) * 0.011 * this.con.mundo.estira) * o.userData.talla); }
  private limpiar() { for (const m of this.fantasma.children) (m as T.Mesh).geometry.dispose(); this.fantasma.clear(); }
  /** Los dos bordes de la calzada con esos nodos: izquierdo y derecho, cada dos metros. */
  private orillas(nodos: NodoAncho[]): [Lugar, Lugar][] {
    const { puntos } = this.que!.c, L = largo(puntos), n = Math.max(2, Math.ceil(L / 2)); return Array.from({ length: n + 1 }, (_, i) => { const s = (L * i) / n, { p, u } = this.en(puntos, s), w = anchoEn({ ancho: 0, nodos }, s) / 2, m = correEn({ nodos }, s); return [1, -1].map((k): Lugar => [p[0] - u[1] * (m + k * w), p[1] + u[0] * (m + k * w)]) as [Lugar, Lugar]; });
  }
  /** Una cinta de color en cada borde, para saber cuál se está tocando. */
  private bordes(nodos: NodoAncho[], solo?: Lado) { const l = this.orillas(nodos); for (const lado of LADOS) if (solo === undefined || solo === lado) this.fantasma.add(cinta(l.map((q) => q[lado]), lado, (x, z) => this.con.mundo.suelo(x, z), 0.35)); }
  private ver(nodos: NodoAncho[]) {
    this.limpiar(); const v: number[] = [], y = ([x, n]: Lugar) => [x, this.con.mundo.suelo(x, -n) + 0.25, -n], l = this.orillas(nodos).map(([i, d]) => [y(d), y(i)]);
    for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i]; v.push(...a, ...b, ...c, ...c, ...b, ...d); } this.fantasma.add(new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)), this.con.vidrio));
  }
  private lugar(x: number, y: number): Lugar | null { const p = this.con.suelo(x, y); return p && [p.x, -p.z]; }
  agarrar(r: T.Ray, x: number, y: number): boolean {
    let mejor: T.Object3D | null = null, d = 1.7; for (const o of this.manijas.children) { const t = r.distanceToPoint(o.position) / (o.scale.x / o.userData.talla); if (t < d) { d = t; mejor = o; } } const p = mejor && this.lugar(x, y); if (!mejor || !p || !this.que) return false;
    this.agarre = { que: mejor.userData.que, k: mejor.userData.k, lado: mejor.userData.lado, desde: p, movio: false }; return true;
  }
  get arrastra() { return !!this.agarre; }
  arrastrar(x: number, y: number) {
    const g = this.agarre, q = this.que, p = g && this.lugar(x, y); if (!g || !q || !p) return; if (!g.movio && Math.hypot(p[0] - g.desde[0], p[1] - g.desde[1]) < 0.15) return; g.movio = true;
    const l = nodosDe(q, this.con.ed()), { t, en, n } = sobre(q.c.puntos, ...p);
    if (g.que === 'borde') { // se corre ese borde; el otro queda donde está
      const j = g.k < 0 ? null : g.k, mitad = ((p[0] - en[0]) * n[0] + (p[1] - en[1]) * n[1]) * (g.lado ? -1 : 1) - 0.6, r = conBorde(q.m, l, j, g.lado, Math.round((mitad - q.m.era.ancho / 2) * 20) / 20, largo(q.c.puntos) / 2); g.nodos = r.nodos; this.con.avisar(r.porque || `Borde: ${r.queda.toFixed(2).replace('.', ',')} m`, 1500);
    } else g.nodos = g.que === 'medio' ? sumarNodo(l, g.k, t) : correrNodo(q, l, g.k, t);
    this.ver(g.nodos); this.bordes(g.nodos, g.que === 'borde' ? g.lado : undefined); for (const o of this.manijas.children) o.visible = false; this.con.dibujar();
  }
  soltar(cancela = false) {
    const g = this.agarre, q = this.que; this.agarre = null; if (!g || !q) return;
    if (!g.movio && !cancela && g.que === 'medio') { const l = nodosDe(q, this.con.ed()); g.nodos = sumarNodo(l, g.k, (l[g.k].s + l[g.k - 1].s) / 2); g.movio = true; }
    if (cancela || !g.movio || !g.nodos) { if (!cancela && g.que !== 'borde') this.nodo = this.nodo === g.k && g.que === 'nodo' ? null : g.k; this.marcar(q); this.con.pintar(); return this.con.dibujar(); }
    this.nodo = g.k < 0 ? null : g.k; this.guardar(g.nodos);
  }
  /** Cambia el ancho del nodo elegido. Devuelve qué lo frenó, o nada. */
  ancho(v: number, clave = ''): string { const q = this.que, k = this.nodo; if (!q || k === null) return ''; const r = conNodo(q, nodosDe(q, this.con.ed()), k, v); this.guardar(r.nodos, clave); return r.porque; }
  private guardar(nodos: NodoAncho[], clave = '') { this.con.cambiar(conAnchos(this.con.ed(), this.que!, nodos), clave); }
  /** Saca el nodo elegido: ahí el ancho pasa de un vecino al otro. */
  sacarNodo() { const q = this.que, k = this.nodo; if (!q || k === null) return; const l = nodosDe(q, this.con.ed()), n = l.filter((_, i) => i !== k); if (l.length < 3) return this.con.avisar('Tienen que quedar por lo menos dos puntos.'); if (!entra(q.m, n)) return this.con.avisar('Sin este punto la calle no se puede armar.'); this.nodo = null; this.guardar(n); }
}
