import * as T from 'three';
import { Piezas } from './piezas';
import type { Obra, Suelo } from './singulares';
import { ISLETA } from './plantados';
import { azarDe } from './suelos';

// Los Cipreses, El Bosque y Calbuco, por fotos del usuario (25/12/2026). Las posiciones salen de medir sobre las fotos: ±2 m.
// Todo en metros del mundo: (este, norte). El grupo va sin girar, con el origen en `CALBUCO`.
type P = [este: number, norte: number];
export const CALBUCO = { en: [1575, 550] as P, frente: 180 };

const SENDA: P[] = [[1589.2, 575], [1590.8, 574.8], [1591.7, 561.9], [1597.4, 537.7], [1598.3, 531.5], [1597.7, 526.1], [1593.7, 513]];
const LONA: P[] = [[1602.5, 562], [1604.5, 550], [1606.6, 541], [1607.6, 529], [1604.6, 516.5]];
export const PANELES: P[] = [[1547, 579.8], [1530, 579.2], [1518, 579.6], [1504, 580]];
const CORDON: P[] = [[1566, 532.6], [1571, 533.6], [1574.4, 532.8], [1576.4, 529.6], [1581.6, 516.6]];
const TRANQUERA: P[] = [[1569.5, 526.5], [1575.5, 521.5]];
/** Postes de alumbrado: dónde, y hacia qué rumbo sale el brazo. */
export const POSTES: [P, number][] = [[[1598.2, 586.6], 340], [[1606.8, 589.2], 60], [[1610.5, 577.5], 300], [[1583.6, 590.8], 170]];
const CURVOS: [P, number][] = [[[1597.2, 516.6], 250], [[1455.8, 600.8], 280]];
/** Piedras: lugar, radio y color. */
const PIEDRAS: [P, number, number][] = [
  [[1597.1, 587.1], 0.42, 0x77716c], [[1597.7, 586], 0.24, 0x8b8680], [[1598.9, 587.2], 0.26, 0x6f6a64], [[1599.3, 586.2], 0.16, 0x918c84],
  [[1624.6, 592.4], 1.25, 0x9d8780], [[1588.4, 564.8], 0.5, 0x6a6660], [[1588.1, 563.9], 0.3, 0x7d7871], [[1588.6, 563.1], 0.26, 0x88837b],
  [[1532.6, 582.4], 0.34, 0x9a8f86], [[1528.8, 582.7], 0.36, 0x8f867e], [[1526.6, 582.3], 0.24, 0xb8b2a8], [[1524, 582.6], 0.3, 0x94867c], [[1520.4, 582.4], 0.22, 0xa79f95], [[1516.8, 582.7], 0.3, 0x8a837b],
];

const largos = (l: P[]) => { const s = [0]; for (let i = 1; i < l.length; i++) s.push(s[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); return s; };
/** Puntos cada `paso` metros a lo largo de una línea, con el rumbo del tramo. */
function pasos(l: P[], paso: number) {
  const s = largos(l), n = Math.max(1, Math.round(s[s.length - 1] / paso)), sale: { x: number; y: number; u: number; v: number }[] = [];
  for (let k = 0, i = 1; k <= n; k++) {
    const d = (s[s.length - 1] * k) / n; while (i < l.length - 1 && s[i] < d) i++;
    const f = (d - s[i - 1]) / (s[i] - s[i - 1]), u = (l[i][0] - l[i - 1][0]) / (s[i] - s[i - 1]), v = (l[i][1] - l[i - 1][1]) / (s[i] - s[i - 1]);
    sale.push({ x: l[i - 1][0] + (l[i][0] - l[i - 1][0]) * f, y: l[i - 1][1] + (l[i][1] - l[i - 1][1]) * f, u, v });
  }
  return sale;
}

/** Poste gris de dos tramos con luminaria LED chata, mirando a +z: para la calle y para el catálogo. */
export function posteLed(p: Piezas, lugar = new T.Matrix4()) {
  const g = new Piezas(), GRIS = 0xa9aeb2;
  g.suma('pintado', new T.CylinderGeometry(0.075, 0.075, 3.4, 8).translate(0, 1.7, 0), GRIS); g.suma('pintado', new T.CylinderGeometry(0.05, 0.05, 3.7, 8).translate(0, 5.2, 0), 0xb6bbbf);
  g.suma('pintado', new T.CylinderGeometry(0.085, 0.085, 0.08, 8).translate(0, 3.4, 0), 0x8e9497);
  g.caja('pintado', 0.05, 0.05, 1.5, 0, 6.98, 0.72, 0xb6bbbf); g.caja('pintado', 0.24, 0.06, 0.55, 0, 6.94, 1.55, 0xd3d6d8); g.luz(0, 6.88, 1.55, 13);
  p.incluir(g, lugar);
}

export function calbuco(suelo: Suelo): Obra {
  const g = new Piezas(), f = new Piezas(), [ox, oy] = CALBUCO.en, X = (x: number) => x - ox, Z = (y: number) => oy - y, alto = (x: number, y: number) => suelo(X(x), Z(y));
  const tri = (p: Piezas, color: number, v: number[]) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(v, 3)); q.computeVertexNormals(); p.suma('pintado', q, color); };
  const cuad = (l: number[], a: number[], b: number[], c: number[], d: number[]) => l.push(...a, ...b, ...c, ...a, ...c, ...d);
  const barra = (p: Piezas, color: number, a: number[], b: number[], w: number, h = w) => {
    const va = new T.Vector3(a[0], a[1], a[2]), d = new T.Vector3(b[0], b[1], b[2]).sub(va), L = d.length(), m = new T.Matrix4().lookAt(new T.Vector3(), d, new T.Vector3(0, 1, 0));
    p.suma('pintado', new T.BoxGeometry(w, h, L).applyMatrix4(m).translate(va.x + d.x / 2, va.y + d.y / 2, va.z + d.z / 2), color);
  };
  const en = (x: number, y: number, h = 0) => [X(x), alto(x, y) + h, Z(y)];
  /** Cinta apoyada en el piso, con canto a los dos lados. */
  const cinta = (l: P[], ancho: number, sube: number, color: number, junta = 0) => {
    const q = pasos(l, 1), v: number[] = [], w = ancho / 2;
    const fila = q.map((c, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L; return [w, -w].map((o) => { const x = c.x + nx * o, y = c.y + ny * o; return en(x, y, sube); }); });
    const bajo = (p: number[]) => [p[0], p[1] - sube - 0.12, p[2]];
    for (let i = 1; i < fila.length; i++) { const [a, b] = fila[i - 1], [c, d] = fila[i]; cuad(v, a, b, d, c); cuad(v, bajo(a), a, c, bajo(c)); cuad(v, b, bajo(b), bajo(d), d); }
    tri(g, color, v);
    if (junta) for (let i = junta; i < fila.length - 1; i += junta) barra(f, 0x8f8b82, [fila[i][0][0], fila[i][0][1] + 0.002, fila[i][0][2]], [fila[i][1][0], fila[i][1][1] + 0.002, fila[i][1][2]], 0.03, 0.012);
  };

  // la senda de hormigón claro que va al puente
  cinta(SENDA, 2.1, 0.05, 0xb9b4a9, 3);
  // el cordón amarillo gastado y, por el pasto, la veredita de losetas
  for (const [i, c] of pasos(CORDON, 1.2).entries()) { const d = pasos(CORDON, 1.2)[i + 1]; if (d) barra(g, azarDe(i, 3) > 0.3 ? 0xb99a45 : 0x9d947f, en(c.x, c.y, 0.05), en(d.x, d.y, 0.05), 0.16, 0.24); }
  for (const c of pasos(CORDON.map(([x, y]) => [x - 2.2, y - 0.9] as P), 0.95)) f.suma('pintado', new T.BoxGeometry(0.8, 0.06, 0.8).rotateY(Math.atan2(c.v, c.u)).translate(X(c.x), alto(c.x, c.y) + 0.04, Z(c.y)), azarDe(c.x, c.y) > 0.5 ? 0xaaa69a : 0x9b978c);

  { // isleta: pasto apenas abombado y cordón amarillo
    const { en: [cx, cy], a, b, rumbo } = ISLETA, r = (rumbo * Math.PI) / 180, N = 28, v: number[] = [], base = alto(cx, cy);
    const borde = (k: number, m: number, h: number) => { const t = (k / N) * 2 * Math.PI, p = Math.cos(t) * (a - m), q = Math.sin(t) * (b - m), x = cx + Math.sin(r) * p + Math.cos(r) * q, y = cy + Math.cos(r) * p - Math.sin(r) * q; return [X(x), alto(x, y) + h, Z(y)]; };
    for (let k = 0; k < N; k++) {
      const p = borde(k, 0.18, 0.13), q = borde(k + 1, 0.18, 0.13), c = [X(cx), base + 0.24, Z(cy)]; v.push(...c, ...q, ...p, ...c, ...p, ...q);
      barra(g, azarDe(k, 7) > 0.35 ? 0xc0a04a : 0xa39a86, borde(k, 0.08, 0.04), borde(k + 1, 0.08, 0.04), 0.17, 0.22);
    }
    tri(g, 0x5f7a34, v);
  }

  { // alambrado con lona verde: postes de hormigón y paños que cuelgan un poco
    const q = pasos(LONA, 2.6), v: number[] = [];
    q.forEach((c, i) => {
      g.caja('pintado', 0.12, 2.1, 0.12, X(c.x), alto(c.x, c.y) - 0.1, Z(c.y), 0xa3a097); const d = q[i + 1]; if (!d) return;
      const M = 4; for (let k = 0; k < M; k++) {
        const w = [k / M, (k + 1) / M].map((s) => { const x = c.x + (d.x - c.x) * s, y = c.y + (d.y - c.y) * s, cae = 0.13 * Math.sin(s * Math.PI) * (0.5 + azarDe(i, 5)), afuera = 0.07 * Math.sin(s * Math.PI * 3 + i); return { x: X(x + c.v * afuera), z: Z(y - c.u * afuera), y: alto(x, y), t: 1.82 - cae }; });
        const [l, m] = w; cuad(v, [l.x, l.y + 0.06, l.z], [m.x, m.y + 0.06, m.z], [m.x, m.y + m.t, m.z], [l.x, l.y + l.t, l.z]);
      }
      barra(f, 0x8d9498, en(c.x, c.y, 1.92), en(d.x, d.y, 1.92), 0.02);
    });
    const vuelta = Array.from({ length: v.length / 9 }, (_, i) => { const t = v.slice(i * 9, i * 9 + 9); return [...t.slice(0, 3), ...t.slice(6, 9), ...t.slice(3, 6)]; }).flat(); tri(g, 0x1f4a3c, [...v, ...vuelta]); // de los dos lados
  }

  // cerco de paneles ocre con marco negro, y los rosales de atrás
  for (let k = 1; k < PANELES.length; k++) {
    const q = pasos([PANELES[k - 1], PANELES[k]], 2.35);
    for (let i = 0; i + 1 < q.length; i++) {
      const c = q[i], d = q[i + 1], a = (s: number, h: number) => en(c.x + (d.x - c.x) * s, c.y + (d.y - c.y) * s, h), NEGRO = 0x23211f, giro = Math.atan2(c.v, c.u), L = Math.hypot(d.x - c.x, d.y - c.y);
      if (i % 2 === 0) g.caja('pintado', 0.11, 1.16, 0.11, X(c.x), alto(c.x, c.y) - 0.05, Z(c.y), NEGRO);
      barra(g, NEGRO, a(0, 1.02), a(1, 1.02), 0.05, 0.06); barra(g, NEGRO, a(0, 0.12), a(1, 0.12), 0.05, 0.05);
      for (let t = 0; t < 5; t++) { const s = 0.13 + (0.74 * (t + 0.5)) / 5, p = a(s, 0.57); g.suma('pintado', new T.BoxGeometry((L * 0.74) / 5 - 0.012, 0.84, 0.035).rotateY(giro).translate(p[0], p[1], p[2]), new T.Color(0xb9822e).multiplyScalar(0.92 + 0.14 * azarDe(i * 5 + t, k)).getHex()); }
      for (const s of [0.115, 0.885]) barra(f, NEGRO, a(s, 0.12), a(s, 1.02), 0.03);
      for (const s of [0.03, 0.06, 0.09, 0.91, 0.94, 0.97]) barra(f, 0x35332f, a(s, 0.14), a(s, 1), 0.012); // la malla de los costados
      if (azarDe(i, k * 9) < 0.62) {
        const x = c.x + c.v * 0.8, y = c.y - 0.9, h = alto(x, y), r = 0.45 + 0.25 * azarDe(i, k); g.suma('pintado', new T.IcosahedronGeometry(r, 1).scale(1, 1.25, 0.85).translate(X(x), h + r, Z(y)), 0x45602f);
        for (let b = 0; b < 7; b++) { const t = b * 2.4 + i; f.suma('pintado', new T.IcosahedronGeometry(0.13, 0).translate(X(x) + Math.cos(t) * r * 0.75, h + r * (1.5 + 0.6 * azarDe(b, i)), Z(y) + Math.sin(t) * r * 0.7), azarDe(b, i * 3) > 0.25 ? 0xeadfd6 : 0xc9637a); }
      }
    }
  }
  { const [x, y] = [1534.2, 581.9], h = alto(x, y); g.suma('pintado', new T.CylinderGeometry(0.42, 0.47, 0.42, 11).translate(X(x), h + 0.16, Z(y)), 0x7f6b50); g.suma('pintado', new T.CylinderGeometry(0.4, 0.4, 0.02, 11).translate(X(x), h + 0.375, Z(y)), 0xc2a97e); } // tocón

  for (const [[x, y], r, color] of PIEDRAS) { const q = new T.IcosahedronGeometry(r, r > 0.4 ? 2 : 1), p = q.getAttribute('position'); for (let i = 0; i < p.count; i++) { const k = 0.86 + 0.22 * azarDe(Math.round(p.getX(i) * 50) + x, Math.round(p.getY(i) * 50) + Math.round(p.getZ(i) * 50) * 1.7); p.setXYZ(i, p.getX(i) * k * 1.1, p.getY(i) * k * 0.78, p.getZ(i) * k * 0.92); } g.suma('pintado', q.rotateY(x * 3).translate(X(x), alto(x, y) + r * 0.42, Z(y)), color); }

  for (const [[x, y], rumbo] of POSTES) posteLed(g, new T.Matrix4().makeRotationY(Math.PI - (rumbo * Math.PI) / 180).setPosition(X(x), alto(x, y) - 0.05, Z(y)));
  for (const [[x, y], rumbo] of CURVOS) { // caño rojizo que se curva arriba
    const r = (rumbo * Math.PI) / 180, h = alto(x, y), en3 = (d: number, a: number) => new T.Vector3(X(x) + Math.sin(r) * d, h + a, Z(y) - Math.cos(r) * d);
    g.suma('pintado', new T.TubeGeometry(new T.CatmullRomCurve3([en3(0, -0.1), en3(0, 3), en3(0, 6), en3(0.25, 6.7), en3(1, 7.05), en3(2, 7.1)]), 18, 0.06, 6), 0x8a5a4a); const c = en3(2.2, 7.02); g.suma('pintado', new T.BoxGeometry(0.22, 0.12, 0.5).rotateY(-r).translate(c.x, c.y, c.z), 0xd8d8d2); g.luz(c.x, c.y - 0.1, c.z, 13);
  }

  { // pilar de hormigón con tapa, al lado del puente, y el banco de la senda
    const [x, y] = [1596.4, 515.2], h = alto(x, y); g.caja('pintado', 0.62, 1.25, 0.62, X(x), h - 0.1, Z(y), 0x9c958a); g.caja('pintado', 0.8, 0.12, 0.8, X(x), h + 1.15, Z(y), 0x857f75);
    const b = [1601.4, 527.6] as P, k = alto(...b), M = 0x7a5b40, giro = Math.PI / 2, pon = (w: number, a: number, d: number, dx: number, dy: number, dz: number, c: number) => g.suma('pintado', new T.BoxGeometry(w, a, d).translate(dx, dy, dz).rotateY(-giro).translate(X(b[0]), k, Z(b[1])), c);
    for (const z of [-0.16, 0, 0.16]) pon(1.8, 0.05, 0.13, 0, 0.45, z, M); for (const a of [0.66, 0.84]) pon(1.8, 0.12, 0.04, 0, a, -0.27, M); for (const s of [-0.7, 0.7]) { pon(0.09, 0.45, 0.4, s, 0.2, 0, 0x4a4038); pon(0.07, 0.55, 0.05, s, 0.65, -0.24, 0x4a4038); }
  }
  // tranquera de tronco
  for (const [i, [x, y]] of TRANQUERA.entries()) { g.suma('pintado', new T.CylinderGeometry(0.13, 0.15, 1.35, 8).translate(X(x), alto(x, y) + 0.6, Z(y)), 0x8b7a64); if (i) for (const h of [0.6, 1.08]) { const [a, b] = [en(...TRANQUERA[0], h), en(x, y, h)], c = new T.CatmullRomCurve3([new T.Vector3(...a as [number, number, number]), new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.05, (a[2] + b[2]) / 2), new T.Vector3(...b as [number, number, number])]); g.suma('pintado', new T.TubeGeometry(c, 6, 0.075, 7), 0xa08f78); } }
  return { gruesa: g, fina: f };
}

/** Donde no crece pasto ni hay matas: la senda y la isleta. En (este, norte), seguidos. */
export function pisosCalbuco(): number[][] {
  const lado = (s: number) => SENDA.map(([x, y], i) => { const a = SENDA[Math.max(0, i - 1)], b = SENDA[Math.min(SENDA.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - ((b[1] - a[1]) / L) * s, y + ((b[0] - a[0]) / L) * s]; });
  return [[...lado(1.15), ...lado(-1.15).reverse()].flat()];
}
