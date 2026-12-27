import * as T from 'three';
import { ANCHOS_ARROYO, type ArroyoPropio } from '../src/arroyosCambiados';
import { campoDe, medioDe, type CauceCambiado } from '../src/campoCauce';
import { alBorde, curva, curvaBase, largoDe } from '../src/caminoPropio';
import type { Ediciones, Lugar } from '../src/ediciones';
import { deslizador } from './cercar';
import type { Mundo } from './mundo';
import { LADOS, MATERIAL_LADO, bordeDe, cinta, conBorde, izquierda, nodoVisto, puntoEnMedio, type Lado } from './lados';
import { bordeTramo, conArroyo, conBordeTramo, conNodos, conTramo, corridoTramo, ensanchar, ensancharNodo, limitar, lugarEnTramo, moverNodo, medirLibre, sumarNodo, unirArroyo, type Libre, type TramoCauce } from './tramos';
import { MODOS, simplificar, type Modo } from './trazar';

interface Con {
  mundo: Mundo; ed: () => Ediciones; cambiar: (n: Ediciones, clave?: string) => void; avisar: (t: string, ms?: number) => void; dibujar: () => void; nuevoId: () => string;
  suelo: (x: number, y: number) => T.Vector3 | null; elegir: (id: string | null) => void; pintar: () => void; vidrio: T.Material;
}
export type Regado = { tramo: TramoCauce } | { arroyo: ArroyoPropio };
const hacer = <K extends keyof HTMLElementTagNameMap>(que: K, props: Record<string, unknown> = {}, ...hijos: (Node | string)[]) => { const e = Object.assign(document.createElement(que), props); e.append(...hijos); return e; };
const r2 = (v: number) => Math.round(v * 100) / 100, junto = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const QUE: Record<Modo, string> = { clic: 'Un clic por cada curva. Doble clic o Enter termina; Retroceso saca el último. Cerca de otro arroyo, la punta se une sola.', mano: 'Mantené apretado el botón y dibujá el recorrido. Al soltar queda hecho. Cerca de otro arroyo, la punta se une sola.' };

/** La herramienta Arroyos: dibujar uno nuevo, y las bolitas para mover y ensanchar los que hay. */
export class Regar {
  activa = false; modo: Modo = 'clic'; ancho = 3; alt = false; /** El nodo elegido. */ nodo: number | null = null;
  private puntos: Lugar[] = []; private dibuja = false; private raton: { x: number; y: number } | null = null; private espera = false; private que: Regado | null = null; private libres = new Map<string, Libre>();
  readonly fantasma = new T.Group(); readonly manijas = new T.Group(); private bola = new T.SphereGeometry(1, 16, 12);
  private colores = Object.fromEntries(Object.entries({ nodo: 0x35a7ff, elegido: 0xffffff, medio: 0x9fb0ae }).map(([k, color]) => [k, new T.MeshBasicMaterial({ color, toneMapped: false, fog: false })])) as unknown as Record<'nodo' | 'elegido' | 'medio', T.Material>;
  private agarre: { que: 'nodo' | 'medio' | 'borde'; k: number; lado: Lado; desde: Lugar; movio: boolean; c?: CauceCambiado; a?: ArroyoPropio } | null = null;
  constructor(private con: Con, private bandeja: HTMLElement) { con.mundo.encima.add(this.fantasma, this.manijas); }

  // ---------- dibujar uno nuevo
  usar(si: boolean) { this.activa = si; this.puntos = []; this.dibuja = false; this.limpiar(); this.bandeja.hidden = !si; if (si) this.pintar(); this.con.dibujar(); }
  pintar() {
    const n = this.puntos.length;
    this.bandeja.replaceChildren(...(n ? [] : [
      hacer('div', { className: 'modos', role: 'group', ariaLabel: 'Cómo dibujarlo' }, ...MODOS.map(([m, t, , icono]) => { const b = hacer('button', { type: 'button', onclick: () => { this.modo = m; this.descartar(); } }); b.innerHTML = `<svg viewBox="0 0 44 40" aria-hidden="true">${icono}</svg>`; b.append(hacer('span', {}, t)); b.setAttribute('aria-pressed', String(m === this.modo)); return b; })),
      hacer('div', { className: 'ajuste' }, deslizador(this.ancho, ANCHOS_ARROYO[0], ANCHOS_ARROYO[1], (v) => { this.ancho = v; this.previa(); }, 'Ancho'))]),
      hacer('p', {}, n > 1 && this.modo === 'clic' ? `${Math.round(largoDe(curva(this.hecho())))} m dibujados. Doble clic o Enter termina; Retroceso saca el último.` : QUE[this.modo]), ...(n ? [] : [hacer('p', {}, 'Para cambiar uno que ya está, hacé clic en su agua con Seleccionar.')]),
      ...(n > 1 && !this.dibuja ? [hacer('div', { className: 'botones' }, hacer('button', { type: 'button', className: 'fuerte', textContent: 'Terminar', onclick: () => this.terminar() }), hacer('button', { type: 'button', textContent: 'Descartar', onclick: () => this.descartar() }))] : []));
  }
  private descartar() { this.puntos = []; this.dibuja = false; this.limpiar(); this.pintar(); this.con.dibujar(); }
  private lugar(x: number, y: number): Lugar | null { const p = this.con.suelo(x, y); return p && [r2(p.x), r2(-p.z)]; }
  private unir(p: Lugar, salvo = ''): Lugar { return (!this.alt && unirArroyo(p, this.con.mundo.cauces(salvo))) || p; }
  private hecho(hasta?: Lugar): ArroyoPropio { return { id: 'previa', ancho: this.ancho, puntos: hasta ? [...this.puntos, hasta] : this.puntos }; }
  clic(x: number, y: number) {
    if (this.modo === 'mano') { this.con.avisar('Mantené apretado el botón y dibujá el recorrido.'); return; }
    const l = this.lugar(x, y), u = this.puntos.at(-1); if (!l) { this.con.avisar('Ahí no hay suelo cerca.'); return; } const p = this.unir(l); if (u && (junto(l, u) < 0.8 || junto(p, u) < 0.3)) return this.puntos.length > 1 ? this.terminar() : undefined; this.puntos.push(p); this.pintar(); this.previa();
  }
  empezar(x: number, y: number): boolean { if (!this.activa || this.modo !== 'mano') return false; const p = this.lugar(x, y); if (!p) return false; this.puntos = [this.unir(p)]; this.dibuja = true; this.pintar(); return true; }
  get trazando() { return this.dibuja; }
  soltarTrazo(cancela = false) {
    if (!this.dibuja) return; this.dibuja = false; const l = this.puntos; if (cancela || largoDe(l) < 4) { this.descartar(); if (!cancela) this.con.avisar('Mantené apretado el botón y dibujá el recorrido.'); return; }
    const c = this.con.mundo.camara.position, [x, y] = l[l.length >> 1]; let tope = Math.min(6, Math.max(0.5, Math.hypot(c.x - x, c.y - this.con.mundo.suelo(x, -y), c.z + y) * 0.01)); this.puntos = simplificar(l, tope); while (this.puntos.length > 200) this.puntos = simplificar(l, tope *= 1.5); this.terminar();
  }
  terminar() {
    const l = [...this.puntos]; if (l.length < 2) return this.descartar(); l[l.length - 1] = this.unir(l[l.length - 1]); const a: ArroyoPropio = { id: this.con.nuevoId(), ancho: this.ancho, puntos: l.filter((p, i) => !i || junto(p, l[i - 1]) > 0.3) }, f = a.puntos.length < 2 ? 'Es demasiado corto.' : this.con.mundo.fallaArroyo(a);
    if (f) { this.con.avisar(`${f} ${this.modo === 'clic' ? 'Retroceso saca el último punto.' : 'Probá por otro lado.'}`, 5000); if (this.modo === 'mano') this.descartar(); return; }
    this.puntos = []; this.limpiar(); this.pintar(); this.con.cambiar(conArroyo(this.con.ed(), a)); this.con.elegir(a.id); this.con.avisar(this.dice(a) || 'Arroyo hecho: corre para donde baja el terreno. Con las bolitas lo corregís; Ctrl+Z lo saca.');
  }
  private dice(a: ArroyoPropio) { const h = this.con.mundo.armado(a); return h?.cruza ? 'Arroyo hecho. Donde cruza una calle quedó un puente.' : ''; }
  tecla(k: string): boolean {
    if (this.dibuja) { if (k === 'Escape') this.soltarTrazo(true); return true; } if (!this.puntos.length) return false;
    if (k === 'Enter') { this.terminar(); return true; } if (k === 'Backspace' || k === 'Delete') { this.puntos.pop(); this.pintar(); this.previa(); return true; } if (k === 'Escape') { this.descartar(); return true; } return false;
  }
  pasar(x: number, y: number) {
    this.raton = { x, y }; if (this.dibuja) { const p = this.lugar(x, y), u = this.puntos.at(-1)!; if (p && junto(p, u) > 0.5) this.puntos.push(p); }
    if (this.espera) return; this.espera = true; requestAnimationFrame(() => { this.espera = false; if (this.activa && !this.agarre) this.previa(); });
  }
  private previa() {
    this.limpiar(); const p = this.raton && !this.dibuja ? this.lugar(this.raton.x, this.raton.y) : null, u = this.puntos.at(-1), hasta = p && this.unir(p);
    if (u && (this.dibuja || hasta && junto(hasta, u) > 0.3)) this.verLinea(this.hecho(this.dibuja ? undefined : hasta!)); else if (this.puntos.length > 1) this.verLinea(this.hecho());
    else if (hasta && this.activa) { const o = new T.Mesh(this.bola, this.con.vidrio); o.userData.comun = true; o.position.set(hasta[0], this.con.mundo.suelo(hasta[0], -hasta[1]), -hasta[1]); o.scale.set(this.ancho / 2, 0.15, this.ancho / 2); this.fantasma.add(o); }
    this.con.dibujar();
  }
  /** Una cinta de orilla a orilla. */
  private ver(es: readonly (readonly number[])[]) {
    const { mundo } = this.con, p: number[] = [], en = (x: number, y: number) => [x, mundo.suelo(x, -y) + 0.2, -y]; for (let i = 1; i < es.length; i++) { const a = es[i - 1], b = es[i], [q, r, s, t] = [en(a[0], a[1]), en(a[2], a[3]), en(b[0], b[1]), en(b[2], b[3])]; p.push(...q, ...r, ...s, ...s, ...r, ...t); }
    this.fantasma.add(new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)), this.con.vidrio));
  }
  private verLinea(a: ArroyoPropio) { const l = curva(a, Math.max(1, largoDe(a.puntos) / 300)); if (l.length > 1) this.ver(l.map(([x, y, w], i) => { const q = l[Math.max(0, i - 1)], r = l[Math.min(l.length - 1, i + 1)], d = junto(q, r) || 1, u = (-(r[1] - q[1]) / d) * w / 2, v = ((r[0] - q[0]) / d) * w / 2; return [x + u, y + v, x - u, y - v]; })); }
  limpiar() { for (const m of this.fantasma.children) if (!m.userData.comun) (m as T.Mesh).geometry.dispose(); this.fantasma.clear(); }

  // ---------- el elegido
  /** Una cinta de color en cada borde, para saber cuál se está tocando. */
  private bordes(es: readonly (readonly number[])[], solo?: Lado) { for (const lado of LADOS) if (solo === undefined || solo === lado) this.fantasma.add(cinta(es.map((q) => (lado ? [q[2], q[3]] : [q[0], q[1]])), lado, (x, z) => this.con.mundo.suelo(x, z), 0.3)); }
  /** Las orillas de un arroyo dibujado, como la línea de la vista previa. */
  private orillas(a: ArroyoPropio): number[][] { const l = curva(a, Math.max(1, largoDe(a.puntos) / 300)); return l.map(([x, y, w], i) => { const [u, v] = izquierda(l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]); return [x + (u * w) / 2, y + (v * w) / 2, x - (u * w) / 2, y - (v * w) / 2]; }); }
  /** El punto del medio del recorrido, donde van las bolitas que corren una orilla entera. */
  private enMedio(a: ArroyoPropio) {
    const b = curvaBase(a, 2), L = largoDe(b); let va = 0, i = 1; while (i < b.length - 1 && (va += junto(b[i], b[i - 1])) < L / 2) i++;
    const [x, y, w, iz, de] = b[i], izq = izquierda(b[i - 1], b[Math.min(b.length - 1, i + 1)]), m = (iz - de) / 2; return { base: [x, y] as Lugar, en: [x + izq[0] * m, y + izq[1] * m] as Lugar, ancho: w + iz + de, w, izq };
  }
  /** El tramo como está ahora, con sus nodos. */
  de(t: TramoCauce) { return conNodos(t, this.con.ed().cauces?.[t.clave]); }
  /** Deja medido hasta dónde se puede mover. */
  async medirTramo(t: TramoCauce) { this.libres.clear(); this.libres.set(t.clave, medirLibre(t, await this.con.mundo.estorbos(t.eje.filter((_, i) => i % 5 === 0).map(medioDe), 65))); }
  get listo() { return !!this.que && (!('tramo' in this.que) || this.libres.has(this.que.tramo.clave)); }
  private nodos(q: Regado): [number, number, number][] { if ('arroyo' in q) return q.arroyo.puntos.map((_, k) => { const n = nodoVisto(q.arroyo, k); return [...n.en, n.ancho]; }); const c = this.de(q.tramo); return c.nodos.map((n) => lugarEnTramo(c, n.s)); }
  marcar(q: Regado | null) {
    this.manijas.clear(); this.que = q; if (!q) { this.nodo = null; if (!this.activa || !this.puntos.length) this.limpiar(); return; } this.limpiar(); const l = this.nodos(q); if (this.nodo !== null && this.nodo >= l.length) this.nodo = null;
    const orillas = 'arroyo' in q ? this.orillas(q.arroyo) : campoDe(this.de(q.tramo)).es; this.ver(orillas); this.bordes(orillas); if (!this.listo) return;
    const pon = (x: number, y: number, m: T.Material, que: string, k: number, talla = 1, lado: Lado = 0) => { const o = new T.Mesh(this.bola, m); o.position.set(x, this.con.mundo.suelo(x, -y) + 0.4, -y); o.userData = { que, k, talla, lado }; this.manijas.add(o); };
    l.forEach(([x, y], k) => pon(x, y, k === this.nodo ? this.colores.elegido : this.colores.nodo, 'nodo', k));
    if ('arroyo' in q) for (let k = 0; k + 1 < l.length; k++) { const c = curva({ ancho: 1, puntos: q.arroyo.puntos.slice(Math.max(0, k - 1), k + 3) }, 2), m = [(l[k][0] + l[k + 1][0]) / 2, (l[k][1] + l[k + 1][1]) / 2], o = c.reduce((s, p) => (junto(p, m) < junto(s, m) ? p : s)); if (junto(l[k], l[k + 1]) > 4) pon(o[0], o[1], this.colores.medio, 'medio', k + 1, 0.65); }
    else { const c = this.de(q.tramo), S = [0, ...c.nodos.map((n) => n.s), q.tramo.largo]; for (let k = 0; k + 1 < S.length; k++) if (S[k + 1] - S[k] > 9) { const o = lugarEnTramo(c, (S[k] + S[k + 1]) / 2); pon(o[0], o[1], this.colores.medio, 'medio', k, 0.65); } }
    for (const lado of LADOS) { const [x, y] = this.manijaDe(q, this.nodo, lado); pon(x, y, MATERIAL_LADO[lado], 'borde', this.nodo ?? -1, this.nodo === null ? 1.2 : 1, lado); } this.medir();
  }
  /** Dónde va la bolita de una orilla: la del nodo elegido, o la del medio. */
  private manijaDe(q: Regado, k: number | null, lado: Lado): Lugar {
    if ('tramo' in q) { const c = this.de(q.tramo), { en, fuera } = bordeTramo(c, k === null ? q.tramo.largo / 2 : c.nodos[k].s, lado); return [en[0] + fuera[0] * 0.6, en[1] + fuera[1] * 0.6]; }
    const n = k === null ? this.enMedio(q.arroyo) : nodoVisto(q.arroyo, k), d = (n.ancho / 2 + 0.6) * (lado ? -1 : 1); return [n.en[0] + n.izq[0] * d, n.en[1] + n.izq[1] * d];
  }
  medir() { const { position: p } = this.con.mundo.camara; for (const o of this.manijas.children) o.scale.setScalar(Math.max(0.08, o.position.distanceTo(p) * 0.011 * this.con.mundo.estira) * o.userData.talla); }
  agarrar(r: T.Ray, x: number, y: number): boolean {
    let mejor: T.Object3D | null = null, d = 1.7; for (const o of this.manijas.children) { const t = r.distanceToPoint(o.position) / (o.scale.x / o.userData.talla); if (t < d) { d = t; mejor = o; } } const p = mejor && this.lugar(x, y); if (!mejor || !p || !this.que) return false;
    this.agarre = { que: mejor.userData.que, k: mejor.userData.k, lado: mejor.userData.lado, desde: p, movio: false }; return true;
  }
  get arrastra() { return !!this.agarre; }
  arrastrar(x: number, y: number) {
    const g = this.agarre, q = this.que, p = g && this.lugar(x, y); if (!g || !q || !p) return; if (!g.movio && junto(p, g.desde) < 0.15) return; g.movio = true; const j = g.k < 0 ? null : g.k;
    this.limpiar();
    if ('tramo' in q) {
      const c = this.de(q.tramo); let pide: CauceCambiado;
      if (g.que === 'borde') { // se corre esa orilla; la otra queda donde está
        const s = j === null ? q.tramo.largo / 2 : c.nodos[j].s, { en, fuera, corrido } = bordeTramo(c, s, g.lado), mas = (p[0] - en[0]) * fuera[0] + (p[1] - en[1]) * fuera[1] - 0.6; pide = conBordeTramo(c, j, g.lado, Math.round((corrido + mas) * 20) / 20);
      } else pide = g.que === 'medio' ? sumarNodo(c, g.k, p) : moverNodo(c, g.k, p);
      const r = this.limitar(q.tramo, c, pide); g.c = r.c; const es = campoDe(r.c).es; this.ver(es); this.bordes(es, g.que === 'borde' ? g.lado : undefined);
      this.con.avisar(r.porque || (g.que === 'borde' ? `Orilla: ${corridoTramo(r.c, j, g.lado).toFixed(2).replace('.', ',')} m` : ''), 1500);
    } else {
      let a = q.arroyo;
      if (g.que === 'borde') {
        const m = j === null ? this.enMedio(a) : null, [x, y] = m ? m.base : a.puntos[g.k], izq = m ? m.izq : nodoVisto(a, g.k).izq, w = m ? m.w : a.puntos[g.k][2] ?? a.ancho, v = ((p[0] - x) * izq[0] + (p[1] - y) * izq[1]) * (g.lado ? -1 : 1) - 0.6 - w / 2;
        a = conBorde(a, j, g.lado, Math.round(v * 20) / 20, ANCHOS_ARROYO); this.con.avisar(`Orilla: ${bordeDe(a, j, g.lado).toFixed(2).replace('.', ',')} m`, 1200);
      } else {
        const puntos = a.puntos.map((o) => [...o]); if (g.que === 'medio') puntos.splice(g.k, 0, puntoEnMedio(a, g.k - 1, p)); else { const v = !g.k || g.k === puntos.length - 1 ? this.unir(p, a.id) : p, n = nodoVisto(a, g.k); puntos[g.k] = [r2(v[0] - n.izq[0] * n.corre), r2(v[1] - n.izq[1] * n.corre), ...puntos[g.k].slice(2)]; }
        a = { ...a, puntos };
      }
      g.a = a; const es = this.orillas(a); this.ver(es); this.bordes(es, g.que === 'borde' ? g.lado : undefined);
    }
    for (const o of this.manijas.children) o.visible = false; this.con.dibujar();
  }
  limitar(t: TramoCauce, antes: CauceCambiado, pide: CauceCambiado) { const { mundo } = this.con; return limitar(antes, pide, this.libres.get(t.clave)!, mundo.tramos.cauce(t), mundo.alto); }
  ensanchar(t: TramoCauce, k: number) { const { mundo } = this.con, c = this.de(t); return this.nodo === null ? ensanchar(c, k, this.libres.get(t.clave)!, mundo.tramos.cauce(t), mundo.alto) : this.angostar(t, c, this.nodo, k); }
  private angostar(t: TramoCauce, c: CauceCambiado, i: number, k: number) { const { mundo } = this.con; return ensancharNodo(c, i, k, this.libres.get(t.clave)!, mundo.tramos.cauce(t), mundo.alto); }
  soltar(cancela = false) {
    const g = this.agarre, q = this.que; this.agarre = null; if (!g || !q) return; if (cancela || !g.movio) { if (!cancela && g.que !== 'borde') this.nodo = g.que === 'medio' ? null : this.nodo === g.k && g.que === 'nodo' ? null : g.k; this.marcar(q); this.con.pintar(); return this.con.dibujar(); }
    if (g.c && 'tramo' in q) { this.nodo = g.k >= 0 && g.c.nodos.length > g.k ? g.k : null; return this.con.cambiar(conTramo(this.con.ed(), q.tramo.clave, g.c)); }
    if (g.a) { const f = this.con.mundo.fallaArroyo(g.a); if (f) { this.con.avisar(f, 4000); this.marcar(q); return this.con.dibujar(); } this.nodo = g.k < 0 ? null : g.k; this.con.cambiar(conArroyo(this.con.ed(), g.a)); }
  }
  /** Saca el nodo elegido: en un tramo del mapa, el arroyo vuelve ahí a como venía. */
  sacarNodo() {
    const q = this.que, k = this.nodo; if (!q || k === null) return; this.nodo = null;
    if ('arroyo' in q) { if (q.arroyo.puntos.length < 3) return; const a = { ...q.arroyo, puntos: q.arroyo.puntos.filter((_, i) => i !== k) }, f = this.con.mundo.fallaArroyo(a); return f ? this.con.avisar(f, 4000) : this.con.cambiar(conArroyo(this.con.ed(), a)); }
    const c = this.de(q.tramo), r = this.limitar(q.tramo, c, { ...c, nodos: c.nodos.map((n, i) => (i === k ? { s: n.s, aire: n.aire, mueve: [0, 0] as Lugar, k: 1 } : n)) }); if (r.porque) this.con.avisar(r.porque, 3000); this.con.cambiar(conTramo(this.con.ed(), q.tramo.clave, r.c));
  }
  /** El arroyo dibujado que pasa por un lugar. */
  en(x: number, y: number, aire: number): ArroyoPropio | null { return (this.con.ed().arroyos ?? []).find((a) => alBorde(curva(a, 3), x, y) < aire) ?? null; }
}
