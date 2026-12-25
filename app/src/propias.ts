import * as T from 'three';
import { RASGO } from './casas-rasgos';
import { Edificios, type Edificio, type MaterialesEdificios } from './edificios';
import { conFrentes, type Frente } from './ediciones';
import { LIMITES, type CasaPropia, type Lugar, type Pared } from './casaPropia';
import { alturaPareja, distancia, franja, muroDe, type Plano } from './planos';

export * from './casaPropia';

/** Metros de suelo a nivel alrededor de una casa. */
export const MARGEN = 2.2;
const ALTO = 2.9, CUESTA = 0.7, ALERO = 0.5, ESCALON = 0.18; // metros; MARGEN: suelo a nivel alrededor
const entre = (v: number, a: number, b: number) => Math.min(Math.max(a, b), Math.max(a, v)), cm = (v: number) => Math.round(v * 100) / 100;

/** La misma casa con medidas que se puedan construir: el techo del ala nunca sube más que el del cuerpo, y el ala no se sale de él. */
export function enMedida(c: CasaPropia): CasaPropia {
  const largo = cm(entre(c.largo, ...LIMITES.largo)), fondo = cm(entre(c.fondo, LIMITES.fondo[0], Math.min(LIMITES.fondo[1], largo))), pisos = entre(Math.round(c.pisos), ...LIMITES.pisos), { ala: _, ...n } = c; if (c.base === 'rect') return { ...n, largo, fondo, pisos };
  const a = c.ala ?? { ancho: fondo * 0.8, largo: fondo * 0.7, corre: 0 }, ancho = cm(entre(a.ancho, LIMITES.ala[0], Math.min(fondo, largo - (c.base === 'T' ? 2 : 1.5)))), sobra = (largo - ancho) / 2, sale = cm(entre(a.largo, ...LIMITES.sale));
  return { ...n, largo, fondo, pisos, ala: { ancho, largo: sale, corre: cm(c.base === 'L' ? (a.corre < 0 ? -sobra : sobra) : entre(a.corre, -sobra + 1, sobra - 1)) } };
}
/** De metros de la casa (a lo largo, hacia atrás) a este y norte. */
export const aMundo = (c: Pick<CasaPropia, 'en' | 'giro'>, u: number, v: number): Lugar => { const k = Math.cos(c.giro), s = Math.sin(c.giro); return [c.en[0] + u * k - v * s, c.en[1] + u * s + v * k]; };
export const aCasa = (c: Pick<CasaPropia, 'en' | 'giro'>, e: number, n: number): Lugar => { const k = Math.cos(c.giro), s = Math.sin(c.giro), x = e - c.en[0], y = n - c.en[1]; return [x * k + y * s, y * k - x * s]; };

/** El contorno, en metros de la casa, dado vuelta a la izquierda: el frente es el lado de `v` más chico. */
export function contorno(c: CasaPropia): Lugar[] {
  const X = c.largo / 2, Y = c.fondo / 2; if (!c.ala || c.base === 'rect') return [[-X, -Y], [X, -Y], [X, Y], [-X, Y]];
  const l = c.ala.corre - c.ala.ancho / 2, r = c.ala.corre + c.ala.ancho / 2, F = -Y - c.ala.largo, izq = l < -X + 0.02, der = r > X - 0.02;
  return [...(izq ? [] : [[-X, -Y], [l, -Y]] as Lugar[]), [izq ? -X : l, F], [der ? X : r, F], ...(der ? [] : [[r, -Y], [X, -Y]] as Lugar[]), [X, Y], [-X, Y]];
}
/** El nombre de cada lado del contorno, en su orden. */
export function paredes(c: CasaPropia): Pared[] {
  const l = contorno(c), X = c.largo / 2, Y = c.fondo / 2, mid = (a: number, b: number) => Math.abs(a - b) < 0.015;
  return l.map((p, i) => { const q = l[(i + 1) % l.length]; if (mid(p[1], q[1])) return q[0] < p[0] ? 'atras' : !mid(p[1], -Y) ? 'ala' : l.length === 4 ? 'frente' : mid(p[0], -X) ? 'frente-izquierda' : 'frente-derecha'; return q[1] > p[1] ? (mid(p[0], X) ? 'derecha' : 'ala-derecha') : mid(p[0], -X) ? 'izquierda' : 'ala-izquierda'; });
}
type P3 = [number, number, number];
/** Techo, triángulos de pared bajo el techo y cenefas, con la altura desde el alero. Las aguas del ala entran en las del cuerpo hasta donde se cruzan, sin huecos ni sobras. */
export function techar(c: CasaPropia) {
  const X = c.largo / 2, Y = c.fondo / 2, o = ALERO, tejado: P3[][] = [], cierre: P3[][] = [], filo: [P3, P3][] = [], a = c.base === 'rect' ? undefined : c.ala, w = a ? a.ancho / 2 : 0, xc = a?.corre ?? 0, F = a ? -Y - a.largo : -Y;
  const tri = (p: P3, q: P3, r: P3) => { const area = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (Math.abs(area) > 1e-3) tejado.push(area > 0 ? [p, q, r] : [p, r, q]); };
  const abanico = (p: P3, l: P3[]) => { for (let i = 0; i + 1 < l.length; i++) tri(p, l[i], l[i + 1]); }, borde = (...l: P3[]) => { for (let i = 0; i + 1 < l.length; i++) if (Math.hypot(l[i][0] - l[i + 1][0], l[i][1] - l[i + 1][1]) > 0.02) filo.push([l[i], l[i + 1]]); };
  if (c.techo === 'plano') {
    const q = 0.25, z = 0.12, caja = (x0: number, y0: number, x1: number, y1: number) => abanico([x0, y0, z], [[x1, y0, z], [x1, y1, z], [x0, y1, z]]);
    caja(-X - q, -Y - q, X + q, Y + q); if (a) caja(xc - w - q, F - q, xc + w + q, -Y - q);
    const pts = contorno(c), n = pts.length, sale = pts.map((p, i): P3 => { const b = pts[(i + n - 1) % n], d = pts[(i + 1) % n], n1 = Math.hypot(p[0] - b[0], p[1] - b[1]), n2 = Math.hypot(d[0] - p[0], d[1] - p[1]); return [p[0] + q * ((p[1] - b[1]) / n1 + (d[1] - p[1]) / n2), p[1] - q * ((p[0] - b[0]) / n1 + (d[0] - p[0]) / n2), z]; });
    borde(...sale, sale[0]); return { tejado, cierre, filo, alto: z };
  }
  const h = CUESTA * Y, z0 = -CUESTA * o, faldon = c.techo === 'faldones', R = faldon ? X - Y : X + o; // hasta dónde llega la cumbrera
  const cumI: P3 = [-R, 0, h], cumD: P3 = [R, 0, h], no: P3 = [-X - o, Y + o, z0], ne: P3 = [X + o, Y + o, z0], so: P3 = [-X - o, -Y - o, z0], se: P3 = [X + o, -Y - o, z0];
  abanico(cumI, [ne, no]); tri(cumI, cumD, ne);
  if (a) { // el agua del frente deja lugar a la del ala: un triángulo con la punta donde la cumbrera del ala toca este techo
    const v: P3 = [xc, -Y + w, CUESTA * w], bi: P3 = [xc - w - o, -Y - o, z0], bd: P3 = [xc + w + o, -Y - o, z0], li: P3 = [xc - w - o, F - o, z0], ld: P3 = [xc + w + o, F - o, z0], punta: P3 = [xc, faldon ? F + w : F - o, CUESTA * w];
    abanico(v, [bd, se, cumD, cumI, so, bi]); abanico(v, [bi, li, punta]); abanico(v, [punta, ld, bd]);
    if (faldon) { tri(li, ld, punta); borde(li, ld); } else { cierre.push([[xc - w, F, 0], [xc + w, F, 0], [xc, F, CUESTA * w]]); borde(li, punta, ld); }
    borde(so, bi, li); borde(ld, bd, se);
  } else { abanico(cumI, [so, se, cumD]); borde(so, se); }
  borde(ne, no);
  if (faldon) { tri(cumI, no, so); tri(cumD, se, ne); borde(no, so); borde(se, ne); }
  else { cierre.push([[-X, Y, 0], [-X, -Y, 0], [-X, 0, h]], [[X, -Y, 0], [X, Y, 0], [X, 0, h]]); borde(no, cumI, so); borde(se, cumD, ne); }
  return { tejado, cierre, filo, alto: h };
}

/** El suelo a nivel que le toca. */
export function planoDe(c: CasaPropia): Plano { return { ...huellaDe(c), y: c.y }; }
function huellaDe(c: CasaPropia): Omit<Plano, 'y'> {
  const de = (u: number, v: number, a: number, b: number): Plano['rect'][number] => { const [e, n] = aMundo(c, u, v); return [e, -n, a + MARGEN, b + MARGEN]; }, a = c.base === 'rect' ? undefined : c.ala;
  return { giro: c.giro, rect: [de(0, 0, c.largo / 2, c.fondo / 2), ...(a ? [de(a.corre, -(c.fondo + a.largo) / 2, a.ancho / 2, a.largo / 2)] : [])] };
}
/** Le busca la altura al suelo de una casa. `base`: el terreno sin ella. */
export const alNivel = (c: CasaPropia, base: (x: number, z: number) => number): CasaPropia => ({ ...c, y: alturaPareja(huellaDe(c), base) });

/** La casa como un edificio más, con el origen en `en` y `sube` metros sobre el suelo (el alto de la vereda, en una manzana): así usa las mismas paredes, ventanas, puertas y materiales. */
export function aEdificio(c: CasaPropia, sube = 0): Edificio {
  const k = Math.cos(c.giro), s = Math.sin(c.giro), g = ([u, v]: readonly number[]) => [u * k - v * s, u * s + v * k], g3 = (p: P3) => [...g(p), p[2]], pts = contorno(c), t = techar(c);
  const frente = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return { i, largo: q[0] - p[0], da: Math.abs(p[1] - q[1]) < 0.01 && q[0] > p[0], cuerpo: p[1] > -c.fondo / 2 - 0.01 }; }).filter((q) => q.da).sort((a, b) => +(b.cuerpo && b.largo >= 2.6) - +(a.cuerpo && a.largo >= 2.6) || b.largo - a.largo)[0];
  // Lo que se puso en el frente de un rectángulo pasa a la pared de la puerta si la base ahora es una L o una T
  const nombres = paredes(c), de: Record<string, Frente> = {}; for (const [n, f] of Object.entries(c.frentes ?? {})) { const k = nombres.indexOf(n as Pared); if (k >= 0) de[k] = { ...de[k], ...f }; else if (n === 'frente') de[frente.i] = { ...f, ...de[frente.i] }; }
  const puerta = de[frente.i], tapado = !!puerta?.galeria || !!puerta?.balcon?.some((p) => p === 1 && c.pisos > 1), e: Edificio = {
    id: c.id, nombre: '', piso: c.y + sube + ESCALON, fondo: c.y - 0.5, pisos: c.pisos, alto: ALTO, muro: c.muro, bajo: c.muro, color: c.color, color_bajo: c.color, techo: c.cubierta, tinte: c.color_cubierta, finales: [c.color, c.color_cubierta],
    anillos: [pts.flatMap(g)], caras: pts.map(() => 1), tejado: t.tejado.flatMap((q) => q.flatMap(g3)), cierre: t.cierre.flatMap((q) => q.flatMap(g3)), filo: t.filo.flatMap((q) => q.flatMap(g3)), forma: c.techo,
    casa: [frente.i, frente.largo / 2, c.techo === 'plano' ? RASGO.zocalo : (tapado ? 0 : RASGO.porche) | RASGO.chimenea | RASGO.zocalo, 0], // la galería o el balcón hacen de porche
  };
  if (Object.keys(de).length) e.detalle = conFrentes(e, de); return e;
}
/** Muros de piedra donde el desnivel es mucho para un talud: tramos de [x, z, abajo, arriba] en las dos puntas. `base`: el terreno sin la casa. */
export function contener(p: Plano, base: (x: number, z: number) => number): [number, number, number, number, number, number, number, number][] {
  const l: ReturnType<typeof contener> = [], c = Math.cos(p.giro), s = Math.sin(p.giro), F = 0.6;
  for (const [cx, cz, a, b] of p.rect) {
    const A = a + F, B = b + F, q = [[-A, -B], [A, -B], [A, B], [-A, B]];
    q.forEach((u, i) => {
      const v = q[(i + 1) % 4], largo = Math.hypot(v[0] - u[0], v[1] - u[1]), m = Math.ceil(largo), punto = (t: number) => { const x = u[0] + (v[0] - u[0]) * t, y = u[1] + (v[1] - u[1]) * t, X = cx + x * c + y * s, Z = cz - x * s + y * c, d = base(X, Z) - p.y; return { X, Z, d, m: muroDe(Math.abs(d)), fuera: distancia(p, X, Z) > F - 0.05 }; };
      for (let j = 0; j < m; j++) { const h = punto(j / m), k = punto((j + 1) / m); if (!h.fuera || !k.fuera || h.d * k.d < 0 || Math.max(h.m, k.m) < 0.2) continue; const z = (r: typeof h) => (r.d > 0 ? [p.y - 0.4, p.y + r.m + 0.15] : [p.y - r.m - 0.7, p.y + 0.12]) as [number, number]; l.push([h.X, h.Z, ...z(h), k.X, k.Z, ...z(k)]); }
    });
  }
  return l;
}

interface Puesta { c: CasaPropia; e: Edificio; plano: Plano; obra: Edificios; grupo: T.Group }
/** Las casas del editor, dibujadas y con su choque. */
export class Propias {
  readonly grupo = new T.Group(); private hechas = new Map<string, Puesta>(); planos: Plano[] = [];
  /** `base`: el terreno con los caminos y sin las casas. */
  constructor(private me: MaterialesEdificios, private base: (x: number, z: number) => number, private escalon: (x: number, z: number) => number = () => 0, private suelo?: T.Material) {}
  /** Una casa puesta, tal como quedó armada. */
  de(id: string) { return this.hechas.get(id); }
  get todas() { return this.hechas.values(); }
  /** Cambia las que cambiaron. Devuelve los planos que aparecen o se van. */
  editar(l: readonly CasaPropia[]): Plano[] {
    const quedan = new Set(l), tocados: Plano[] = [];
    for (const [id, h] of this.hechas) if (!quedan.has(h.c)) { this.hechas.delete(id); this.soltar(h); tocados.push(h.plano); }
    for (const c of l) if (!this.hechas.has(c.id)) { const h = this.armar(c); this.hechas.set(c.id, h); this.grupo.add(h.grupo); tocados.push(h.plano); }
    this.planos = [...this.hechas.values()].map((h) => h.plano); return tocados;
  }
  /** Rehace los muros después de cambiar el terreno de abajo. */
  apoyar() { const l = [...this.hechas.values()].map((h) => h.c); this.editar([]); this.editar(l); }
  /** Para la vista previa: la casa suelta, sin suelo ni choque. */
  armar(c: CasaPropia, conMuro = true): Puesta {
    const e = aEdificio(c, conMuro ? this.escalon(c.en[0], -c.en[1]) : 0), plano = planoDe(c), obra = new Edificios({ origen: c.en, edificios: [e] }, this.me), grupo = new T.Group(); grupo.add(obra.grupo); if (conMuro) for (const m of this.bordes(plano)) grupo.add(m); return { c, e, plano, obra, grupo };
  }
  /** Los muros de contención de un suelo a nivel, y el suelo pegado a ellos. */
  bordes(p: Plano): T.Mesh[] { return [this.muro(p), this.orilla(p)].filter((m): m is T.Mesh => !!m); }
  /** El suelo pegado al muro, con el material del terreno. */
  private orilla(p: Plano): T.Mesh | null {
    const v = this.suelo ? franja(p, this.base) : []; if (!v.length) return null; const g = new T.BufferGeometry(), corte = new Int8Array((v.length / 3) * 4); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    const n = g.getAttribute('normal'); for (let i = 0; i < n.count; i++) { corte[i * 4] = n.getX(i) * 127; corte[i * 4 + 1] = v[i * 3 + 1] > p.y + 0.1 ? 40 : 45; corte[i * 4 + 2] = n.getZ(i) * 127; } g.setAttribute('corte', new T.BufferAttribute(corte, 4, true));
    const m = new T.Mesh(g, this.suelo); m.receiveShadow = true; m.renderOrder = 5; return m;
  }
  private muro(p: Plano): T.Mesh | null {
    const l = contener(p, this.base); if (!l.length) return null; const pos: number[] = [], uv: number[] = [], G = 0.38; let s = 0;
    for (const [x, z, a0, a1, X, Z, b0, b1] of l) {
      const w = Math.hypot(X - x, Z - z) || 1, nx = ((Z - z) / w) * G, nz = (-(X - x) / w) * G, t = s; s += w;
      const pano = (q: number[][], u: number[][]) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); uv.push(u[i][0] / 3, u[i][1] / 2.9); } };
      for (const [dx, dz] of [[0, 0], [nx, nz]]) pano([[x + dx, a0, z + dz], [X + dx, b0, Z + dz], [X + dx, b1, Z + dz], [x + dx, a1, z + dz]], [[t, a0 - p.y], [s, b0 - p.y], [s, b1 - p.y], [t, a1 - p.y]]);
      pano([[x, a1, z], [X, b1, Z], [X + nx, b1, Z + nz], [x + nx, a1, z + nz]], [[t, 0], [s, 0], [s, G], [t, G]]);
      for (const [e, f, g, h] of [[x, z, a0, a1], [X, Z, b0, b1]]) pano([[e, g, f], [e + nx, g, f + nz], [e + nx, h, f + nz], [e, h, f]], [[0, 0], [G, 0], [G, h - g], [0, h - g]]);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, this.me.de('piedra')); m.castShadow = m.receiveShadow = true; return m;
  }
  soltar(h: Puesta) { this.grupo.remove(h.grupo); h.obra.soltar(); for (const m of h.grupo.children) if (m instanceof T.Mesh) m.geometry.dispose(); }
  en(x: number, z: number, margen = 0): CasaPropia | null { for (const h of this.hechas.values()) if (Math.abs(x - h.c.en[0]) < 50 && Math.abs(z + h.c.en[1]) < 50 && h.obra.en(x, z, margen)) return h.c; return null; }
  /** Si no se puede pasar: la casa y los muros altos. */
  choca(x: number, z: number): boolean {
    for (const { c, plano, obra } of this.hechas.values()) { if (Math.abs(x - c.en[0]) > 50 || Math.abs(z + c.en[1]) > 50) continue; if (obra.en(x, z, 0.35)) return true; const d = distancia(plano, x, z); if (d > 0.35 && d < 0.95 && muroDe(Math.abs(this.base(x, z) - plano.y)) > 0.7) return true; }
    return false;
  }
  /** Dónde no puede quedar un árbol, una mata ni una piedra. */
  ocupa(x: number, z: number, aire = 2): boolean { return this.planos.some((p) => Math.abs(x - p.rect[0][0]) < 60 && Math.abs(z - p.rect[0][1]) < 60 && distancia(p, x, z) < aire); }
}
