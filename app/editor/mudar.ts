import * as T from 'three';
import type { Casa } from '../src/casas';
import type { Edificio } from '../src/edificios';
import { aplicarCasa, type CambioEdificio, type Cerco, type Ediciones, type Lugar } from '../src/ediciones';
import { acompanar, contornoMudado, limitar, llevar, marco, type Mudanza, type Traslado } from '../src/mudanza';
import { huella } from '../src/mudados';
import { alturaPareja } from '../src/planos';
import { conEdificio, conPuntos } from './historia';
import type { Pisa } from './lote';
import type { Mundo } from './mundo';

/** El terreno sin nada de lo que puso el editor, y con el alto de la vereda. */
export interface Terreno { natural(x: number, z: number): number; escalon(x: number, z: number): number }
const r2 = (v: number) => Math.round(v * 100) / 100, r3 = (v: number) => Math.round(v * 1000) / 1000;
const quieto = (t: Mudanza) => !t.corre?.some((v) => v) && !t.giro && !t.crece?.some((v) => v);

/** Los puntos de un contorno, cada `paso` metros. */
function borde(a: readonly number[], paso = 1): Lugar[] { const l: Lugar[] = []; for (let i = 0; i < a.length; i += 2) { const j = (i + 2) % a.length, d = Math.hypot(a[j] - a[i], a[j + 1] - a[i + 1]), n = Math.max(1, Math.ceil(d / paso)); for (let k = 0; k < n; k++) l.push([a[i] + ((a[j] - a[i]) * k) / n, a[i + 1] + ((a[j + 1] - a[i + 1]) * k) / n]); } return l; }

/** Le busca la altura al edificio donde quedó. Con poco desnivel apoya como estaba; con mucho, el suelo se pone a nivel. */
export function asentar(t: Traslado, vino: { piso: number; fondo: number }, s: Terreno): Traslado {
  const { era } = t; if (quieto(t)) return { era };
  const limpio: Traslado = { era, ...(t.corre?.some((v) => v) ? { corre: t.corre.map(r2) as Lugar } : {}), ...(t.giro ? { giro: r3(Math.atan2(Math.sin(t.giro), Math.cos(t.giro))) } : {}), ...(t.crece?.some((v) => v) ? { crece: t.crece } : {}) };
  const alto = ([x, y]: Lugar) => s.natural(x, -y) + s.escalon(x, -y), es = contornoMudado(limpio), l = borde(es).map(alto), hi = Math.max(...l), lo = Math.min(...l), hondo = vino.piso - vino.fondo;
  if (!limpio.corre && !limpio.giro && hi <= vino.piso + 0.3) return { ...limpio, piso: vino.piso, fondo: r2(Math.min(vino.fondo, lo - 0.4)) }; // en su lugar: la planta baja no cambia de altura
  if (hi - lo <= 0.6) { const aire = Math.min(0.6, Math.max(0.05, vino.piso - Math.max(...borde(era).map(alto)))), piso = r2(hi + aire); return { ...limpio, piso, fondo: r2(Math.min(lo - 0.4, piso - hondo)) }; }
  const h = huella(es), plano = r2(alturaPareja(h, s.natural)), [cx, cz] = h.rect[0]; return { ...limpio, plano, piso: r2(plano + s.escalon(cx, cz) + 0.18), fondo: r2(plano - 0.5) };
}

/** Qué hay debajo de un contorno que no debería. */
export function debajo(contorno: number[], pisa: Pisa): Set<string> {
  const m = marco(contorno), sale = new Set<string>(), mete = 0.35, dentro = (p: Lugar): Lugar => { const [s, t] = m.aca(...p); return m.alla(s * Math.max(0, 1 - mete / m.S), t * Math.max(0, 1 - mete / m.T)); };
  for (const p of [...borde(contorno), ...borde(contorno, 2).map(([x, y]): Lugar => [(x + m.centro[0]) / 2, (y + m.centro[1]) / 2]), m.centro]) { const [x, y] = dentro(p), q = pisa(x, y); if (q && q !== 'casa' && q !== 'cerco') sale.add(q); }
  return sale;
}
const DICE: Record<string, string> = { vecino: 'otro edificio', calle: 'la calle', vereda: 'la vereda', agua: 'el agua' };
export const decir = (q: Set<string>) => (q.size ? `Ahí pisa ${[...q].map((k) => DICE[k] ?? k).join(' y ')}.` : '');

/** Los cuatro lados del rectángulo, donde está ahora: su medio y para dónde sale. En el orden de `crece`. */
export function paredes(t: Traslado): { en: Lugar; sale: Lugar }[] {
  const m = marco(t.era), [i, d, b, r] = t.crece ?? [0, 0, 0, 0], va = llevar(m, { ...t, crece: undefined }), s = (d - i) / 2, v = (r - b) / 2, o = va(...m.centro);
  return ([[-m.S - i, v, -1, 0], [m.S + d, v, 1, 0], [s, -m.T - b, 0, -1], [s, m.T + r, 0, 1]] as const).map(([a, c, u, w]) => { const n = va(...m.alla(u, w)); return { en: va(...m.alla(a, c)), sale: [n[0] - o[0], n[1] - o[1]] }; });
}
/** Cuánto hay que correr una pared para que apoye justo contra la vereda, la calle o el vecino que tiene a menos de `alcance` metros. */
export function iman({ en: [x, y], sale: [u, v] }: { en: Lugar; sale: Lugar }, pisa: Pisa, alcance = 1): number {
  const libre = (d: number) => { const q = pisa(x + u * d, y + v * d); return !q || q === 'casa' || q === 'cerco'; }; if (!libre(-alcance)) return 0;
  for (let d = -alcance; d <= alcance + 1e-6; d += 0.1) if (!libre(d)) return r2(d - 0.08); return 0;
}

/** Guarda dónde quedó un edificio, y lleva con él su cerco. `t` quieto: vuelve a como vino. */
export function conLugar(ed: Ediciones, id: string, en: Lugar, nombre: string, t: Traslado, repasa: (c: Cerco, contorno: number[]) => Cerco = (c) => c): Ediciones {
  const de = ed.edificios[id]?.cambios.lugar ?? { era: t.era }, n = conEdificio(ed, id, en, nombre, { lugar: quieto(t) && !ed.edificios[id]?.copia ? undefined : t, fuera: undefined }); if (!ed.cercos?.some((c) => c.casa === id && c.puntos.length)) return n;
  const va = acompanar(marco(t.era), de, t); return { ...n, cercos: ed.cercos.map((c) => (c.casa === id && c.puntos.length ? repasa(conPuntos(c, c.puntos.map(va)), contornoMudado(t)) : c)) };
}

interface Con { mundo: Mundo; ed: () => Ediciones; cambiar(n: Ediciones): void; dibujar(): void; repasar(c: Cerco, contorno: number[]): Cerco }
interface Quien { id: string; en: Lugar; nombre: string; era: number[]; piso: number; fondo: number; e?: Edificio; origen?: Lugar; casa?: Casa }
const BIEN = 0x6fe08a, MAL = 0xff4d3d;

/** Mover, girar y agrandar un edificio que ya estaba en el mapa. */
export class Mudador {
  quien: Quien | null = null; private grupo = new T.Group(); private suelta: (() => void) | null = null;
  private borde = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: BIEN, toneMapped: false, fog: false })); private manto = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  private manijas = new T.Group(); private bola = new T.SphereGeometry(1, 20, 14); private amarilla = new T.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false, fog: false });
  private agarre: { t: Traslado; k: number; desde: Lugar; y: number } | null = null; private ahora: Traslado | null = null; private mal = ''; private pisa: Pisa = () => ''; private antes = new Set<string>();
  constructor(private con: Con) { con.mundo.escena.add(this.grupo); con.mundo.encima.add(this.borde, this.manijas); this.grupo.visible = this.borde.visible = false; }

  /** Trae el edificio como vino. Devuelve si se puede mover. */
  async usar(id: string, en: Lugar, nombre: string): Promise<boolean> {
    if (this.quien?.id === id) return true; if (this.con.mundo.indice.hitos.edificios.some((h) => h.id === id)) { this.dejar(); return false; }
    const q = await this.buscar(id, en, nombre); if (q) this.quien = q; return !!q;
  }
  /** Un edificio como vino del mapa. Null si es un modelo hecho a mano, que no se mueve. */
  async buscar(id: string, en: Lugar, nombre: string): Promise<Quien | null> {
    const { mundo } = this.con; if (mundo.indice.hitos.edificios.some((h) => h.id === id)) return null;
    const ficha = this.con.ed().edificios[id], de = ficha?.copia ?? id; en = ficha?.en ?? en; const casa = mundo.casas?.cruda(de); if (casa) return { id, en, nombre, era: casa.anillo.map(r2), piso: casa.piso, fondo: casa.fondo, casa };
    const q = await mundo.crudoDe(de, en); if (!q) return null; const [ox, oy] = q.origen; return { id, en, nombre, era: q.e.anillos[0].map((v, i) => r2(v + (i % 2 ? oy : ox))), piso: q.e.piso, fondo: q.e.fondo, e: q.e, origen: q.origen };
  }
  dejar() { this.quien = null; this.marcar(false); this.esconder(); }
  get lugar(): Traslado | null { const q = this.quien; return q && (this.con.ed().edificios[q.id]?.cambios.lugar ?? { era: q.era }); }
  /** Dónde va el tirador: el centro del rectángulo, el piso y el giro. */
  get ancla(): { en: Lugar; y: number; giro: number } | null { const t = this.lugar; if (!t) return null; const m = marco(t.era); return { en: llevar(m, { ...t, crece: undefined })(...m.centro), y: t.piso ?? this.quien!.piso, giro: t.giro ?? 0 }; }

  /** Uno igual, en el lugar libre más cercano: primero al lado, después también en diagonal y más lejos. Null si no hay. */
  duplicar(id: string): Ediciones | null {
    const q = this.quien!, t = this.lugar!, { mundo } = this.con, ed = this.con.ed(), ficha = ed.edificios[q.id], pisa = mundo.pisa(undefined, ed.cercos ?? []), l = paredes(t), m = marco(contornoMudado(t)), s: Terreno = { natural: (x, z) => mundo.relieve.natural(x, z), escalon: (x, z) => mundo.chunks.escalon(x, z) };
    const ancho = (k: number) => Math.abs((l[k].en[0] - m.centro[0]) * l[k].sale[0] + (l[k].en[1] - m.centro[1]) * l[k].sale[1]) * 2;
    const va = (k: number, aire: number): Lugar => { const d = ancho(k) + aire; return [l[k].sale[0] * d, l[k].sale[1] * d]; }, suma = (a: Lugar, b: Lugar): Lugar => [a[0] + b[0], a[1] + b[1]];
    for (let aire = 1.5; aire < 220; aire += Math.max(1.5, aire * 0.12)) for (const p of [...[1, 0, 3, 2].map((k) => va(k, aire)), ...[[1, 3], [1, 2], [0, 3], [0, 2]].map(([a, b]) => suma(va(a, aire), va(b, aire)))]) {
      const c = t.corre ?? [0, 0], n = asentar({ ...t, corre: [c[0] + p[0], c[1] + p[1]] }, q, s); if (debajo(contornoMudado(n), pisa).size) continue;
      return { ...ed, edificios: { ...ed.edificios, [id]: { en: q.en, ...(q.nombre ? { nombre: q.nombre } : {}), copia: ficha?.copia ?? q.id, cambios: { ...ficha?.cambios, lugar: n } } } };
    }
    return null;
  }

  // ---------- las manijas
  marcar(si: boolean, t = this.lugar) {
    this.manijas.clear(); if (!si || !t) return; const y = (t.piso ?? this.quien!.piso) + 1.4;
    paredes(t).forEach((p, k) => { const o = new T.Mesh(this.bola, this.amarilla); o.position.set(p.en[0] + p.sale[0] * 0.9, y, -p.en[1] - p.sale[1] * 0.9); o.userData.que = k; this.manijas.add(o); }); this.medir();
  }
  medir() { const { position: p } = this.con.mundo.camara; for (const o of this.manijas.children) o.scale.setScalar(Math.max(0.12, o.position.distanceTo(p) * 0.012 * this.con.mundo.estira)); }
  sobre(r: T.Ray): T.Object3D | null { let mejor: T.Object3D | null = null, d = 1.6; for (const o of this.manijas.children) { const t = r.distanceToPoint(o.position) / o.scale.x; if (t < d) { d = t; mejor = o; } } return mejor; }
  private punto(r: T.Ray, y: number): Lugar | null { const p = r.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), new T.Vector3()); return p && p.distanceTo(r.origin) < 2000 ? [p.x, -p.z] : null; }
  get tira() { return !!this.agarre; }
  agarrar(r: T.Ray): boolean { const o = this.sobre(r), desde = o && this.punto(r, o.position.y); if (!o || !desde) return false; this.empezar(); this.agarre = { t: this.lugar!, k: o.userData.que, desde, y: o.position.y }; return true; }
  /** Antes de arrastrar: qué hay alrededor, y qué pisaba ya. */
  empezar(copia = false) { const q = this.quien!; this.pisa = this.con.mundo.pisa(copia ? undefined : q.id, []); this.antes = copia ? new Set() : debajo(contornoMudado(this.lugar!), this.pisa); this.ahora = null; }
  /** Termina de arrastrar una copia: el que estaba queda. Devuelve cómo quedan los cambios, o por qué no entra. */
  largarCopia(id: string): Ediciones | string {
    const n = this.ahora, q = this.quien, { mal } = this; this.ahora = null; this.mal = ''; this.esconder(); this.marcar(true); if (!n || !q) return ''; if (mal) return `${mal} No se duplicó.`;
    const ed = this.con.ed(), ficha = ed.edificios[q.id]; return { ...ed, edificios: { ...ed.edificios, [id]: { en: q.en, ...(q.nombre ? { nombre: q.nombre } : {}), copia: ficha?.copia ?? q.id, cambios: { ...ficha?.cambios, lugar: n } } } };
  }
  /** Tira de una pared. Devuelve qué mostrar. */
  tirar(r: T.Ray, suelto: boolean): string {
    const g = this.agarre, p = g && this.punto(r, g.y); if (!g || !p) return ''; const w = paredes(g.t)[g.k], m = marco(g.t.era), crece = [...(g.t.crece ?? [0, 0, 0, 0])], cuanto = Math.round(((p[0] - g.desde[0]) * w.sale[0] + (p[1] - g.desde[1]) * w.sale[1]) * 10) / 10;
    const con = (d: number) => { const n = [...crece]; n[g.k] += d; return limitar(m, n); }; let n = con(cuanto); if (!suelto) { const d = iman(paredes({ ...g.t, crece: n })[g.k], this.pisa); if (d) n = con(cuanto + d); }
    const t = { ...g.t, crece: n }, L = 2 * m.S + n[0] + n[1], A = 2 * m.T + n[2] + n[3], f = (v: number) => v.toFixed(1).replace('.', ','); return [`${f(L)} × ${f(A)} m`, this.previa(t)].filter(Boolean).join(' · ');
  }
  /** Para dónde mira cuando no está girado, en radianes. */
  get eje() { return marco(this.quien!.era).eje; }
  /** Lo lleva a un lugar, con un giro. */
  mover(en: Lugar, giro: number, suelto: boolean): string {
    const t = this.lugar!, m = marco(t.era), pon = (e: Lugar): Traslado => ({ ...t, corre: [e[0] - m.centro[0], e[1] - m.centro[1]], giro }); let n = pon(en);
    if (!suelto) for (const [a, b] of [[0, 1], [2, 3]]) { const l = paredes(n), da = iman(l[a], this.pisa), db = iman(l[b], this.pisa), k = !db || (da && Math.abs(da) < Math.abs(db)) ? a : b, d = k === a ? da : db; if (d) n = pon([n.corre![0] + m.centro[0] + l[k].sale[0] * d, n.corre![1] + m.centro[1] + l[k].sale[1] * d]); }
    return this.previa(n);
  }
  /** Muestra cómo quedaría, sin tocar nada: borde verde si entra, rojo si pisa algo. */
  private previa(t: Traslado): string {
    const { mundo } = this.con, q = this.quien!, n = asentar(t, q, { natural: (x, z) => mundo.relieve.natural(x, z), escalon: (x, z) => mundo.chunks.escalon(x, z) }), es = contornoMudado(n); this.ahora = n;
    const nuevos = new Set([...debajo(es, this.pisa)].filter((k) => k === 'vecino' || k === 'agua' || !this.antes.has(k))); this.mal = decir(nuevos); this.vaciar();
    const c: CambioEdificio = { ...this.con.ed().edificios[q.id]?.cambios, fuera: undefined, lugar: { ...n, piso: n.piso ?? q.piso } };
    if (q.e) { const h = mundo.mudados.armar(q.id, c, { e: q.e, origen: q.origen! }); this.grupo.add(h.grupo); this.suelta = () => h.obra.soltar(); } else { const g = mundo.casas!.mallaDe(aplicarCasa(q.casa!, c)); this.grupo.add(new T.Mesh(g, this.manto)); this.suelta = () => g.dispose(); }
    const y = (n.piso ?? q.piso) + 0.15, v: number[] = []; for (let i = 0; i < es.length; i += 2) { const j = (i + 2) % es.length; for (const h of [y, y + 0.08]) v.push(es[i], h, -es[i + 1], es[j], h, -es[j + 1]); }
    this.borde.geometry.dispose(); this.borde.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)); (this.borde.material as T.LineBasicMaterial).color.set(this.mal ? MAL : BIEN); this.grupo.visible = this.borde.visible = true; this.marcar(!!this.agarre, n); this.con.dibujar(); return this.mal;
  }
  private vaciar() { this.grupo.clear(); this.suelta?.(); this.suelta = null; }
  private esconder() { this.vaciar(); this.grupo.visible = this.borde.visible = false; this.con.dibujar(); }
  /** Termina de arrastrar. Si pisa algo no se deja caer, y devuelve por qué. */
  largar(cancela = false): string {
    const n = this.ahora, q = this.quien, mal = this.mal; this.agarre = null; this.ahora = null; this.mal = ''; this.esconder(); this.marcar(true); if (!n || !q || cancela) return ''; if (mal) return `${mal} Volvió a donde estaba.`;
    if (JSON.stringify(n) !== JSON.stringify(this.lugar)) this.con.cambiar(conLugar(this.con.ed(), q.id, q.en, q.nombre, n, this.con.repasar)); return '';
  }
}
