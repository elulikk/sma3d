import * as T from 'three';
import { CLASES, armar, lado, lados, tela, tramos, vano, type TipoCerco } from '../src/cercos';
import type { Cerco, Ediciones, Lugar } from '../src/ediciones';
import { conCercos } from './historia';
import { tocaCerco, tocaSuelo } from './elegir';
import { cercar, imantar, conHuecos, conPorton, correrLado, correrPunto, correrTodo, repasar, repasarVecinos, variar, type Estilo } from './lote';
import type { Mundo } from './mundo';

/** Lo que se puede cercar: un edificio con detalle o una casa simple. */
export interface Cercable { id: string; en: Lugar; anillo: number[]; comercio?: boolean }
export type Modo = 'edificio' | 'cuadra' | 'mano';
/** Qué mueve una manija: un lado, un punto (`p0`, `p1`…), el portón o el cerco entero. */
type Que = number | 'porton' | 'todo' | `p${number}`;
interface Con {
  mundo: Mundo; ed: () => Ediciones; cambiar: (n: Ediciones, clave?: string) => void; avisar: (t: string, ms?: number) => void; dibujar: () => void; nuevoId: () => string;
  suelo: (x: number, y: number) => T.Vector3 | null; bajo: (x: number, y: number) => Cercable | null; todos: () => Cercable[]; elegir: (id: string | null) => void; vidrio: T.Material; rayo: (x: number, y: number) => T.Ray; /** Distancia hasta el edificio que se ve en un punto, o infinito. */ lejos: (x: number, y: number) => number;
}
const hacer = <K extends keyof HTMLElementTagNameMap>(que: K, props: Record<string, unknown> = {}, ...hijos: (Node | string)[]) => { const e = Object.assign(document.createElement(que), props); e.append(...hijos); return e; };
const ICONO: Record<Modo, string> = {
  edificio: '<path d="M14 22v-8l8-6 8 6v8z"/><path d="M4 26h36M4 32h36M6 23v13M14 26v10M22 26v10M30 26v10M38 23v13" class="t"/>',
  cuadra: '<path d="M5 19v-6l5-4 5 4v6zM17 19v-6l5-4 5 4v6zM29 19v-6l5-4 5 4v6z"/><path d="M2 25h40M2 31h40M4 22v13M14 25v10M22 25v10M30 25v10M40 22v13" class="t"/>',
  mano: '<path d="M6 32 16 14 28 24 38 8" class="t"/><circle cx="6" cy="32" r="3.5"/><circle cx="16" cy="14" r="3.5"/><circle cx="28" cy="24" r="3.5"/><circle cx="38" cy="8" r="3.5"/>',
};
const MODOS: [Modo, string, string][] = [['edificio', 'Un edificio', 'Hacé clic en un edificio y queda cercado. Con Mayúsculas vas juntando varios.'], ['cuadra', 'La cuadra', 'Hacé clic en un edificio y se cercan todos los de su cuadra.'], ['mano', 'A mano', 'Marcá el recorrido clic por clic. Se acomoda a escuadra, a la vereda y a otros cercos; con Alt, no. Doble clic o Enter termina; en el primer punto, cierra la vuelta.']];

/** Una foto chica de cada tipo de cerco. */
function retratar(): Record<string, string> {
  const fotos: Record<string, string> = {}, render = new T.WebGLRenderer({ antialias: true, alpha: true }), escena = new T.Scene(), camara = new T.PerspectiveCamera(20, 1.35, 0.1, 100), sol = new T.DirectionalLight(0xfff2dc, 2.4), malla = tela();
  render.setSize(135, 100, false); sol.position.set(-2, 5, 6); escena.add(sol, new T.HemisphereLight(0xdfeaf2, 0x6b6250, 1.7)); camara.position.set(1.3, 2.4, 8.6); camara.lookAt(0, 0.85, 0); const liso = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, flatShading: true });
  try {
    for (const [tipo, q] of Object.entries(CLASES)) {
      const g = new T.Group(), partes = new Map<T.Material, { p: number[]; c: number[]; u: number[] }>(), color = new T.Color();
      armar({ id: '', puntos: [[-1.9, 0], [1.9, 0]], tipo: tipo as TipoCerco, alto: q.alto, color: q.colores[0] }, () => 0, (t, k, p, uv) => {
        const m = t === 'tela' ? malla : liso; let l = partes.get(m); if (!l) partes.set(m, (l = { p: [], c: [], u: [] })); color.set(t === 'piedra' ? '#8f897d' : k); p.forEach((v, i) => { l.p.push(v[0], v[2], -v[1]); l.c.push(color.r, color.g, color.b); l.u.push(uv[i][0], uv[i][1]); });
      });
      for (const [m, l] of partes) { const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(l.p, 3)); f.setAttribute('color', new T.Float32BufferAttribute(l.c, 3)); f.setAttribute('uv', new T.Float32BufferAttribute(l.u, 2)); f.computeVertexNormals(); g.add(new T.Mesh(f, m)); }
      escena.add(g); render.render(escena, camara); fotos[tipo] = render.domElement.toDataURL('image/png'); escena.remove(g); for (const m of g.children) (m as T.Mesh).geometry.dispose();
    }
  } finally { (malla as T.MeshLambertMaterial).map?.dispose(); malla.dispose(); liso.dispose(); render.dispose(); render.forceContextLoss(); }
  return fotos;
}
let fotos: Record<string, string> | null = null;
/** Las tarjetas con los tipos de cerco. */
export function tarjetas(actual: TipoCerco | null, alElegir: (t: TipoCerco) => void): HTMLElement {
  if (!fotos) try { fotos = retratar(); } catch (e) { console.warn('miniaturas', e); fotos = {}; }
  return hacer('div', { className: 'tarjetas', role: 'group', ariaLabel: 'Tipo de cerco' }, ...Object.entries(CLASES).map(([t, c]) => { const b = hacer('button', { type: 'button', onclick: () => alElegir(t as TipoCerco) }, ...(fotos![t] ? [hacer('img', { src: fotos![t], alt: '' })] : []), hacer('span', {}, c.nombre)); b.setAttribute('aria-pressed', String(t === actual)); return b; }));
}
/** Muestras de color, y una más para elegir cualquiera. */
export function muestras(colores: string[], actual: string, alElegir: (c: string, seguido?: boolean) => void): HTMLElement {
  const propio = !colores.includes(actual), otro = hacer('input', { type: 'color', value: actual, ariaLabel: 'Otro color', oninput: () => alElegir(otro.value, true) });
  return hacer('div', { className: 'colores', role: 'group', ariaLabel: 'Color' }, ...colores.map((c) => { const b = hacer('button', { type: 'button', title: c === '#ffffff' ? 'Natural' : c, ariaLabel: `Color ${c}`, onclick: () => alElegir(c) }); b.style.background = c; b.setAttribute('aria-pressed', String(c === actual)); return b; }), hacer('label', { className: propio ? 'otro puesto' : 'otro', title: 'Otro color' }, otro));
}
/** Deslizador de alto, con el número al lado. */
export function deslizador(v: number, min: number, max: number, alCambiar: (v: number) => void, nombre = 'Alto'): HTMLElement {
  const n = hacer('output', {}, `${v.toFixed(2).replace('.', ',')} m`), i = hacer('input', { type: 'range', min: String(min), max: String(max), step: '0.05', value: String(v), ariaLabel: nombre, oninput: () => { n.textContent = `${i.valueAsNumber.toFixed(2).replace('.', ',')} m`; alCambiar(i.valueAsNumber); } });
  return hacer('div', { className: 'desliza' }, hacer('span', {}, nombre), i, n);
}
export const estiloDe = (t: TipoCerco): Estilo => ({ tipo: t, alto: CLASES[t].alto, color: CLASES[t].colores[0] });

/** El plano del cerco visto de arriba: cada lado se prende y se apaga con un clic. */
export function plano(c: Cerco, casa: number[] | null, alTocar: (lado: number) => void): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), todos = [...c.puntos, ...(casa ? Array.from({ length: casa.length / 2 }, (_, i): Lugar => [casa[i * 2], casa[i * 2 + 1]]) : [])];
  const xs = todos.map((p) => p[0]), ys = todos.map((p) => -p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), g = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 4), m = g * 0.12, pon = (que: string, a: Record<string, string | number>, padre: Element = s) => { const e = document.createElementNS(NS, que); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); padre.append(e); return e; };
  s.setAttribute('viewBox', `${x0 - m} ${y0 - m} ${Math.max(...xs) - x0 + 2 * m} ${Math.max(...ys) - y0 + 2 * m}`); s.setAttribute('class', 'plano'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Lados del cerco');
  if (casa) pon('polygon', { points: Array.from({ length: casa.length / 2 }, (_, i) => `${casa[i * 2]},${-casa[i * 2 + 1]}`).join(' '), class: 'casa' });
  for (let k = 0; k < lados(c); k++) {
    const l = lado(c, k), si = !c.sin?.includes(k), b = pon('g', { class: si ? 'lado' : 'lado no', role: 'checkbox', tabindex: 0, 'aria-checked': String(si), 'aria-label': `Lado de ${l.largo.toFixed(0)} metros` }) as SVGGElement;
    const linea = (a: Lugar, z: Lugar, cl: string, w: number) => pon('line', { x1: a[0], y1: -a[1], x2: z[0], y2: -z[1], class: cl, 'stroke-width': w }, b); linea(l.a, l.b, 'zona', g * 0.13); linea(l.a, l.b, 'trazo', g * 0.03);
    b.onclick = () => alTocar(k); b.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); alTocar(k); } };
  }
  const v = vano(c); if (v) { const l = lado(c, c.porton!.lado), [a, b] = [l.en(v[0]), l.en(v[1])]; pon('line', { x1: a[0], y1: -a[1], x2: b[0], y2: -b[1], class: 'porton', 'stroke-width': g * 0.045 }); }
  return s;
}

/** La herramienta Cercos: su bandeja, sus tres modos y las manijas del cerco elegido. */
export class Cercar {
  /** Con Alt, los puntos a mano quedan donde se marcan. */
  alt = false;
  activa = false; modo: Modo = 'edificio'; estilo: Estilo = estiloDe('tablas'); variado = true;
  private juntos = new Map<string, Cercable>(); private puntos: Lugar[] = []; private toque = { x: 0, y: 0, t: -Infinity }; private raton: { x: number; y: number } | null = null; private espera = false; private previa = { clave: '', c: null as Cerco | null };
  readonly fantasma = new T.Group(); readonly manijas = new T.Group();
  private bola = new T.SphereGeometry(1, 16, 12); private colores = { si: new T.MeshBasicMaterial({ color: 0xff7a3c, toneMapped: false, fog: false }), no: new T.MeshBasicMaterial({ color: 0x9fb0ae, toneMapped: false, fog: false }), porton: new T.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false, fog: false }), punto: new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }), todo: new T.MeshBasicMaterial({ color: 0x6fe08a, toneMapped: false, fog: false }) };
  private agarre: { c: Cerco; que: Que; desde: Lugar; pantalla: Lugar; movio: boolean; ahora: Cerco } | null = null;
  constructor(private con: Con, private bandeja: HTMLElement) {
    con.mundo.encima.add(this.fantasma, this.manijas);
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.agarre) { e.preventDefault(); e.stopPropagation(); this.soltar(true); } }, true); for (const q of ['pointercancel', 'blur']) addEventListener(q, () => this.soltar(true));
  }

  // ---------- la bandeja
  usar(si: boolean) { this.activa = si; this.juntos.clear(); this.puntos = []; this.previa = { clave: '', c: null }; this.limpiar(); this.bandeja.hidden = !si; if (si) this.pintar(); this.con.dibujar(); }
  pintar() {
    const c = CLASES[this.estilo.tipo], q = (n: Partial<Estilo>) => { this.estilo = { ...this.estilo, ...n }; this.previa.clave = ''; }, n = this.juntos.size, ayuda = MODOS.find((m) => m[0] === this.modo)![2];
    const variado = hacer('input', { type: 'checkbox', checked: this.variado, onchange: () => { this.variado = variado.checked; } });
    this.bandeja.replaceChildren(
      hacer('div', { className: 'modos', role: 'group', ariaLabel: 'Qué cercar' }, ...MODOS.map(([m, t]) => { const b = hacer('button', { type: 'button', onclick: () => { this.modo = m; this.juntos.clear(); this.puntos = []; this.previa.clave = ''; this.limpiar(); this.pintar(); this.con.dibujar(); } }); b.innerHTML = `<svg viewBox="0 0 44 40" aria-hidden="true">${ICONO[m]}</svg>`; b.append(hacer('span', {}, t)); b.setAttribute('aria-pressed', String(m === this.modo)); return b; })),
      tarjetas(this.estilo.tipo, (t) => { this.estilo = estiloDe(t); this.previa.clave = ''; this.pintar(); }),
      hacer('div', { className: 'ajuste' }, deslizador(this.estilo.alto, c.min, c.max, (alto) => q({ alto })), muestras(c.colores, this.estilo.color, (color, seguido) => { q({ color }); if (!seguido) this.pintar(); }),
        ...(this.modo === 'cuadra' || n > 1 ? [hacer('label', { className: 'marca' }, variado, 'Que no queden todos iguales')] : [])),
      hacer('p', {}, this.puntos.length > 1 ? `${this.puntos.length} puntos marcados. Doble clic o Enter termina; Retroceso saca el último.` : ayuda),
      ...(n ? [hacer('div', { className: 'botones' }, hacer('button', { type: 'button', className: 'fuerte', textContent: n === 1 ? 'Cercarlo' : `Cercar los ${n}`, onclick: () => this.cercarJuntos() }), hacer('button', { type: 'button', textContent: 'Soltarlos', onclick: () => { this.juntos.clear(); this.limpiar(); this.pintar(); this.con.dibujar(); } }))]
        : this.puntos.length > 1 ? [hacer('div', { className: 'botones' }, hacer('button', { type: 'button', className: 'fuerte', textContent: 'Terminar', onclick: () => this.terminarMano() }), hacer('button', { type: 'button', textContent: 'Descartar', onclick: () => { this.puntos = []; this.limpiar(); this.pintar(); this.con.dibujar(); } }))] : []));
  }

  // ---------- cercar
  troncos(x: number, y: number, r = 45): [number, number, number][] { return [...(this.con.mundo.arboles?.puestosCerca(x, -y, r) ?? [])].map(({ p }) => [p.en[0], p.en[1], Math.min(0.6, 0.12 + p.alto * 0.012)]); }
  private hacerUno(b: Cercable, e: Estilo, cercos: readonly Cerco[]) { const otros = cercos.filter((c) => c.casa !== b.id); return cercar(this.con.nuevoId(), b, e, this.con.mundo.pisa(b.id, otros), this.troncos(...b.en), e.alto >= 1.3, this.con.mundo.cuadras.rumbo(b.en) ?? undefined); }
  /** Cerca una lista de una vez: cada uno ve los que ya se pusieron, y comparten la medianera. */
  private varios(l: Cercable[], elegirlo: boolean) {
    const nuevos: Cerco[] = [], casas = new Set(l.map((b) => b.id)), antes = (this.con.ed().cercos ?? []).filter((c) => !c.casa || !casas.has(c.casa)); let sin = 0;
    const puestos = new Map((this.con.ed().cercos ?? []).filter((c) => c.casa && c.puntos.length).map((c) => [c.casa!, c])); let ya = 0;
    for (const b of l) { const suyo = puestos.get(b.id); if (suyo) { ya++; nuevos.push({ ...suyo, ...(l.length > 1 && this.variado ? variar(this.estilo, b.id) : this.estilo) }); } } // el que ya tiene cerco conserva su recorrido, sus lados y su entrada
    for (const b of l) { if (puestos.has(b.id)) continue; const c = this.hacerUno(b, l.length > 1 && this.variado ? variar(this.estilo, b.id) : this.estilo, [...antes, ...nuevos]); c ? nuevos.push(c) : sin++; }
    if (!nuevos.length) { this.con.avisar(l.length === 1 ? 'Acá no entra un cerco: el edificio está pegado a la vereda y a los vecinos. Probá con «A mano».' : 'En esos edificios no entra ningún cerco.'); return; }
    this.previa = { clave: '', c: null }; this.limpiar(); this.con.cambiar(conCercos(this.con.ed(), nuevos)); this.con.elegir(elegirlo ? nuevos[0].id : null);
    if (l.length === 1 && ya) this.con.avisar('Ya tenía cerco: cambió el tipo, y el recorrido quedó igual.'); if (l.length > 1) this.con.avisar(`${nuevos.length} cercos puestos${sin ? `. En ${sin} no había lugar` : ''}. Ctrl+Z los saca.`);
  }
  uno(b: Cercable) { this.varios([b], true); }
  private cercarJuntos() { const l = [...this.juntos.values()]; this.juntos.clear(); this.varios(l, l.length === 1); this.pintar(); }
  /** Los de la misma calle y la misma manzana; donde no hay manzanas, los de esa calle a menos de 70 m. Los comercios con vidriera, no. */
  deLaCuadra(b: Cercable): Cercable[] {
    const { mundo } = this.con, calle = (q: Cercable) => mundo.calles.de(q.en, 60), suya = calle(b), manzana = mundo.manzanaDe(b.en);
    return this.con.todos().filter((q) => { const d = Math.hypot(q.en[0] - b.en[0], q.en[1] - b.en[1]); return q.id === b.id || d < (manzana < 0 ? 70 : 160) && !q.comercio && mundo.manzanaDe(q.en) === manzana && calle(q) === suya && (!!suya || d < 40); });
  }
  clic(x: number, y: number, juntar: boolean) {
    if (this.modo === 'mano') return this.punto(x, y); const c = juntar ? null : this.cercoEn(x, y); if (c) return this.con.elegir(c.id); const b = this.con.bajo(x, y); if (!b) { this.con.avisar('Hacé clic en un edificio.'); return; }
    if (this.modo === 'cuadra') return this.varios(this.deLaCuadra(b), false);
    if (juntar) { this.juntos.has(b.id) ? this.juntos.delete(b.id) : this.juntos.set(b.id, b); this.mostrarJuntos(); this.pintar(); this.con.dibujar(); return; }
    this.uno(b);
  }
  /** El cerco puesto que se ve bajo el cursor. */
  private cercoEn(x: number, y: number): Cerco | null {
    const r = this.con.rayo(x, y), suelo = (a: number, b: number) => this.con.mundo.suelo(a, b), fondo = (tocaSuelo(r, suelo) ?? 1500) + 1.2; let mejor: Cerco | null = null, d = Math.min(fondo, this.con.lejos(x, y)); // si adelante hay un edificio, gana el edificio
    for (const c of this.con.ed().cercos ?? []) { const t = c.puntos.length ? tocaCerco(r, c, suelo) : null; if (t !== null && t < d) { d = t; mejor = c; } } return mejor;
  }
  private mostrarJuntos() { this.limpiar(); for (const b of this.juntos.values()) { const h = 4, p: number[] = [], a = b.anillo; for (let i = 0; i < a.length; i += 2) { const j = (i + 2) % a.length, y0 = this.con.mundo.suelo(a[i], -a[i + 1]), q = [[a[i], y0, -a[i + 1]], [a[j], y0, -a[j + 1]], [a[j], y0 + h, -a[j + 1]], [a[i], y0 + h, -a[i + 1]]]; p.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); } this.suma(p); } }

  // ---------- a mano
  private aLugar(p: T.Vector3): Lugar { const q: Lugar = [Math.round(p.x * 100) / 100, Math.round(-p.z * 100) / 100], ed = this.con.ed().cercos ?? [], { mundo } = this.con; return this.alt ? q : imantar(q, this.puntos, ed, mundo.pisa(undefined, []), mundo.cuadras.rumbo(q)); }
  private punto(x: number, y: number) {
    const t = performance.now(), doble = t - this.toque.t < 500 && Math.hypot(x - this.toque.x, y - this.toque.y) < 7; this.toque = { x, y, t: doble ? -Infinity : t }; // por la pantalla y no por el lugar: el punto ya se corrió solo a escuadra y el segundo clic cae lejos de él
    if (doble && this.puntos.length) return this.puntos.length > 1 ? this.terminarMano() : undefined;
    const p = this.con.suelo(x, y); if (!p) { this.con.avisar('Ahí no hay suelo cerca.'); return; } const q = this.aLugar(p), u = this.puntos.at(-1), a = this.puntos[0];
    if (this.puntos.length > 2 && a && Math.min(Math.hypot(q[0] - a[0], q[1] - a[1]), Math.hypot(p.x - a[0], -p.z - a[1])) < 1) return this.terminarMano(true); if (u && Math.hypot(q[0] - u[0], q[1] - u[1]) < 0.4) return this.puntos.length > 1 ? this.terminarMano() : undefined;
    this.puntos.push(q); this.pintar(); this.previaMano(q);
  }
  private aMano(puntos: Lugar[], cerrado: boolean, id = 'previa'): Cerco { const [x, y] = puntos[Math.floor(puntos.length / 2)]; return conHuecos({ id, ...(cerrado ? { cerrado } : {}), puntos, ...this.estilo }, this.con.mundo.pisa(undefined, this.con.ed().cercos ?? []), this.troncos(x, y, 90)); }
  terminarMano(cerrado = false) {
    const l = this.puntos; this.puntos = []; this.limpiar(); this.pintar(); if (l.length < 2) return this.con.dibujar(); const c = this.aMano(l, cerrado, this.con.nuevoId());
    if (!armable(c)) { this.con.avisar('Ese recorrido cae todo sobre la calle, la vereda o un edificio.'); return; } this.con.cambiar(conCercos(this.con.ed(), [c])); this.con.elegir(c.id); if (c.huecos?.length) this.con.avisar('Se dejó abierto donde pisaba la vereda, la calle, un edificio o un tronco.');
  }
  private previaMano(hasta: Lugar) { this.limpiar(); const l = [...this.puntos]; const u = l.at(-1); if (u && Math.hypot(hasta[0] - u[0], hasta[1] - u[1]) > 0.3) l.push(hasta); const a = l[0], z = l.at(-1), cierra = l.length > 3 && a[0] === z![0] && a[1] === z![1]; if (l.length > 1) this.ver(cierra ? this.aMano(l.slice(0, -1), true) : this.aMano(l, false)); if (!this.puntos.length) l.push(hasta); // antes del primer clic, dónde va a caer
    l.forEach((p, i) => { const o = new T.Mesh(this.bola, i === l.length - 1 && i === this.puntos.length ? this.colores.porton : this.colores.si); o.position.set(p[0], this.con.mundo.suelo(p[0], -p[1]) + 0.15, -p[1]); o.scale.setScalar(Math.max(0.08, o.position.distanceTo(this.con.mundo.camara.position) * 0.007 * this.con.mundo.estira)); this.fantasma.add(o); }); this.con.dibujar(); }
  tecla(k: string): boolean {
    if (k === 'Enter' && this.puntos.length > 1) { this.terminarMano(); return true; } if (k === 'Enter' && this.juntos.size) { this.cercarJuntos(); return true; }
    if ((k === 'Backspace' || k === 'Delete') && this.puntos.length) { this.puntos.pop(); this.pintar(); const u = this.puntos.at(-1); if (u) this.previaMano(u); else { this.limpiar(); this.con.dibujar(); } return true; }
    if (k === 'Escape' && (this.puntos.length || this.juntos.size)) { this.puntos = []; this.juntos.clear(); this.limpiar(); this.pintar(); this.con.dibujar(); return true; } return false;
  }

  // ---------- la vista previa y las manijas
  private suma(p: number[]) { const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)); this.fantasma.add(new T.Mesh(g, this.con.vidrio)); }
  private ver(c: Cerco) { const p: number[] = []; armar(c, (e, n) => this.con.mundo.suelo(e, -n), (_t, _c, q) => { for (const v of q) p.push(v[0], v[2], -v[1]); }, true); this.suma(p); }
  limpiar() { for (const m of this.fantasma.children) if ((m as T.Mesh).geometry !== this.bola) (m as T.Mesh).geometry.dispose(); this.fantasma.clear(); }
  /** Al pasar el cursor, cómo quedaría. */
  pasar(x: number, y: number) {
    this.raton = { x, y }; if (this.espera) return; this.espera = true;
    requestAnimationFrame(() => {
      this.espera = false; if (!this.activa || !this.raton || this.agarre) return;
      if (this.modo === 'mano') { { const p = this.con.suelo(this.raton.x, this.raton.y); if (p) this.previaMano(this.aLugar(p)); } return; } if (this.juntos.size) return;
      const b = this.con.bajo(this.raton.x, this.raton.y), clave = b ? `${this.modo} ${b.id}` : ''; if (clave === this.previa.clave) return; this.limpiar(); this.previa = { clave, c: null };
      if (b && this.modo === 'edificio' && !(this.con.ed().cercos ?? []).some((c) => c.casa === b.id)) { const c = this.hacerUno(b, this.estilo, this.con.ed().cercos ?? []); if (c) this.ver(c); }
      else if (b && this.modo === 'cuadra') { this.juntos = new Map(this.deLaCuadra(b).map((q) => [q.id, q])); this.mostrarJuntos(); this.juntos.clear(); }
      this.con.dibujar();
    });
  }
  /** Las manijas de un cerco: arriba, una por lado y otra para el portón; en el piso, una por punto y, si es a mano, otra que lo lleva entero. */
  marcar(c: Cerco | null) {
    this.manijas.clear(); if (!c) return; const { mundo } = this.con, pon = (en: Lugar, m: T.Material, que: Que) => { const o = new T.Mesh(this.bola, m); o.position.set(en[0], mundo.suelo(en[0], -en[1]) + (que === 'porton' ? 0.7 : typeof que === 'number' ? c.alto + 0.55 : 0.15), -en[1]); o.userData.que = que; this.manijas.add(o); };
    for (let k = 0; k < lados(c); k++) { const l = lado(c, k); pon(l.en(l.largo / 2), c.sin?.includes(k) ? this.colores.no : this.colores.si, k); } const v = vano(c); if (v) pon(lado(c, c.porton!.lado).en((v[0] + v[1]) / 2), this.colores.porton, 'porton');
    c.puntos.forEach((p, i) => pon(p, this.colores.punto, `p${i}`)); if (!c.casa) { let en: Lugar; if (c.cerrado) en = [0, 1].map((j) => c.puntos.reduce((s, p) => s + p[j], 0) / c.puntos.length) as Lugar; else { const l = Array.from({ length: lados(c) }, (_, k) => lado(c, k)).reduce((a, b) => (b.largo > a.largo ? b : a)); en = l.en(l.largo / 2); } pon(en, this.colores.todo, 'todo'); }
    this.medir();
  }
  /** Del mismo tamaño en pantalla, de cerca o de lejos. */
  medir() { const { position: p } = this.con.mundo.camara; for (const o of this.manijas.children) o.scale.setScalar(Math.max(0.1, o.position.distanceTo(p) * (String(o.userData.que)[0] === 'p' && o.userData.que !== 'porton' ? 0.008 : 0.011) * this.con.mundo.estira)); }
  /** Agarra una manija. Devuelve si había una. */
  agarrar(r: T.Ray, c: Cerco, x: number, y: number): boolean {
    let mejor: T.Object3D | null = null, d = Infinity; for (const o of this.manijas.children) { const t = r.distanceToPoint(o.position) / o.scale.x; if (t < 1.6 && t < d) { d = t; mejor = o; } }
    const p = mejor && this.con.suelo(x, y); if (!mejor || !p) return false; this.agarre = { c, que: mejor.userData.que, desde: [p.x, -p.z], pantalla: [x, y], movio: false, ahora: c }; this.limpiar(); return true;
  }
  /** Si hay puntos o edificios marcados sin terminar. */
  get marcando() { return this.puntos.length > 0 || this.juntos.size > 0; }
  get arrastra() { return !!this.agarre; }
  arrastrar(x: number, y: number) {
    const g = this.agarre, p = g && this.con.suelo(x, y); if (!g || !p) return; const en: Lugar = [p.x, -p.z], { c } = g, dx = en[0] - g.desde[0], dy = en[1] - g.desde[1]; if (!g.movio && Math.hypot(x - g.pantalla[0], y - g.pantalla[1]) < 4) return; g.movio = true;
    if (g.que === 'porton') { // al lado más cercano al cursor, y a lo largo de él
      const { porton: _, ...sin } = c, w = c.porton!.ancho / 2; let k = c.porton!.lado, d = Infinity, s = c.porton!.en; // solo donde hay cerco y entra entero
      for (const t of tramos(sin)) { if (t.hasta - t.desde < 2 * w) continue; const l = lado(c, t.lado), q = Math.min(t.hasta - w, Math.max(t.desde + w, (en[0] - l.a[0]) * l.u[0] + (en[1] - l.a[1]) * l.u[1])), [a, b] = l.en(q), m = Math.hypot(a - en[0], b - en[1]); if (m < d) { d = m; k = t.lado; s = q; } }
      g.ahora = { ...c, porton: { ...c.porton!, lado: k, en: Math.round(s * 100) / 100 } };
    } else if (g.que === 'todo') g.ahora = this.rehuecar(correrTodo(c, dx, dy));
    else if (typeof g.que === 'string') { const i = Number(g.que.slice(1)), p = c.puntos[i]; g.ahora = this.rehuecar(correrPunto(c, i, this.iman(c, i, [p[0] + dx, p[1] + dy]))); }
    else { const l = lado(c, g.que), o: Lugar = [l.u[1], -l.u[0]]; g.ahora = this.rehuecar(correrLado(c, g.que, Math.round((dx * o[0] + dy * o[1]) * 20) / 20)); }
    this.limpiar(); this.ver(g.ahora); this.marcar(g.ahora); this.con.dibujar();
  }
  /** Dónde cae un punto que se arrastra: a escuadra con el de al lado y con la calle, y sobre los otros cercos. */
  private iman(c: Cerco, i: number, q: Lugar): Lugar {
    if (this.alt) return q; const n = c.puntos.length, { mundo } = this.con, de = c.cerrado || i > 1 ? [i - 2, i - 1] : i === 1 ? [i - 1] : [i + 2, i + 1], cerca = de.filter((k) => c.cerrado || k >= 0 && k < n).map((k) => c.puntos[(k + n) % n]);
    return imantar(q, cerca, (this.con.ed().cercos ?? []).filter((o) => o.id !== c.id), mundo.pisa(c.casa, []), mundo.cuadras.rumbo(q));
  }
  /** Termina de arrastrar. `cancela`: queda como estaba. */
  soltar(cancela = false) {
    const g = this.agarre; this.agarre = null; if (!g) return; this.limpiar(); if (cancela) { this.marcar(g.c); return this.con.dibujar(); }
    if (!g.movio) { if (typeof g.que === 'number') { this.alternar(g.c, g.que); this.con.avisar(g.c.sin?.includes(g.que) ? 'Lado puesto.' : 'Lado sacado. Otro clic en su bolita lo vuelve a poner.'); } else if (this.activa && this.modo === 'mano' && g.que !== 'porton') this.punto(...g.pantalla); return; } // con «A mano», desde la punta de uno sigue otro
    if (!armable(g.ahora)) { this.marcar(g.c); this.con.dibujar(); return this.con.avisar('Ahí el cerco no entra: todo cae sobre la calle o un edificio. Quedó como estaba.'); } this.guardar(g.ahora);
  }
  /** Vuelve a buscar qué pisa un cerco. */
  rehuecar(c: Cerco, contorno?: number[], otros: readonly Cerco[] = (this.con.ed().cercos ?? []).filter((q) => q.id !== c.id)) {
    if (!c.puntos.length) return c; const [x, y] = [0, 1].map((j) => c.puntos.reduce((s, p) => s + p[j], 0) / c.puntos.length), r = Math.max(...c.puntos.map((p) => Math.hypot(p[0] - x, p[1] - y))) + 2; // `en` puede ser de donde vino el edificio
    return repasar(c, this.con.mundo.pisa(c.casa, otros), this.troncos(x, y, r), contorno);
  }
  /** Cómo quedan los demás cercos cuando uno cambia de lugar o se va. */
  vecinos(n: Ediciones): Ediciones { const cercos = repasarVecinos(this.con.ed().cercos, n.cercos, (c, otros) => this.rehuecar(c, undefined, otros)); return cercos === n.cercos || !n.cercos ? n : { ...n, cercos: [...cercos] }; }
  guardar(c: Cerco, clave = '') { this.con.cambiar(conCercos(this.con.ed(), [c]), clave && `${c.id} ${clave}`); }
  alternar(c: Cerco, k: number) { const sin = new Set(c.sin); sin.has(k) ? sin.delete(k) : sin.add(k); const { sin: _, ...n } = c; this.guardar(sin.size ? { ...n, sin: [...sin].sort((a, b) => a - b) } : n); }
  porton(c: Cerco, como: 'no' | 'abierto' | 'cerrado') {
    if (como === 'no') { const { porton: _, ...n } = c; return this.guardar(n); } if (c.porton) { const { hoja: _, ...p } = c.porton; return this.guardar({ ...c, porton: como === 'cerrado' ? { ...p, hoja: true } : p }); }
    const { calles } = this.con.mundo, libres = Array.from({ length: lados(c) }, (_, k) => k).filter((k) => !c.sin?.includes(k)).map((k) => { const l = lado(c, k), [x, y] = l.en(l.largo / 2), o: Lugar = [x + l.u[1] * 5, y - l.u[0] * 5]; return { k, d: calles.de(o, 6) ? 0 : calles.de(o, 12) ? 1 : 2, largo: l.largo }; }).sort((a, b) => a.d - b.d || b.largo - a.largo);
    for (const { k } of libres) { const n = conPorton(c, k, como === 'cerrado'); if (n.porton) return this.guardar(n); } this.con.avisar('No hay un tramo con lugar para un portón.');
  }
}
const armable = (c: Cerco) => { let n = 0; armar(c, () => 0, () => { n++; }, true); return n > 0; };
