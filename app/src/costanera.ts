import * as T from 'three';
import { ADORNOS } from './adornos';
import { BAJADA, LAGO, PASEO, PLAYA_LAGO, TIERRA, cada, en, largoDe, type P } from './costaneraTraza';
import { Piezas } from './piezas';
import { type Lugar, type Obra, type Suelo } from './singulares';
import { SUELTOS } from './sueltos';
import { azarDe } from './suelos';
import { caja } from './ypf';

// La Costanera del Lácar, del portón de troncos al final de Roca hasta las letras junto al muelle. De capturas de Street View (2/2014 y 5/2026), solo
// miradas: los anchos y las posiciones son estimados. Con frente 180, x va al este y z al sur, como en la escena.
export const COSTANERA_PASEO: Lugar = { en: [-540, -285], frente: 180 };
const [E0, N0] = COSTANERA_PASEO.en, aca = ([e, n]: P): [number, number] => [e - E0, N0 - n];

// ---------- lo que se pone: qué, dónde y hacia qué rumbo mira ----------
export interface Cosa { tipo: string; en: P; rumbo: number; datos?: Record<string, unknown>; sube?: number }
const pone = (tipo: string, p: P, rumbo: number, datos?: Record<string, unknown>, sube = 0): Cosa => ({ tipo, en: p, rumbo: (rumbo + 360) % 360, datos, sube });
/** A lo largo de un eje: `gira` es el rumbo del frente respecto de la marcha. */
const fila = (tipo: string, l: P[], paso: number, lado: number, de: number, hasta: number, gira = 90, datos?: Record<string, unknown>) => cada(l, paso, lado, de, hasta).map((q) => pone(tipo, q.p, q.rumbo + gira, datos));

/** El portón, al final de Roca, cruzando la mano del lago: mira hacia el que baja. */
export const PORTON: P = [-613, -175.8];
const RUMBO_PORTON = 65.5, junto = (izq: number, atras = 0): P => { const r = (RUMBO_PORTON * Math.PI) / 180, d = (RUMBO_PORTON - 90) * (Math.PI / 180); return [PORTON[0] + Math.sin(d) * -izq - Math.sin(r) * atras, PORTON[1] + Math.cos(d) * -izq - Math.cos(r) * atras]; };

/** El monumento de los ciervos, donde la avenida San Martín llega al lago. */
export const MONUMENTO: P = [-578, -269.5];

export const COSAS: Cosa[] = [
  // portón: la tapia a la derecha del que lo mira, el cerco a los dos lados, la casilla de atrás y el armario eléctrico
  pone('porton-troncos', PORTON, RUMBO_PORTON), pone('tapia-piedra', junto(-4.2), RUMBO_PORTON, { largo: 3.2 }), pone('cerco-estacas', junto(-7.8), RUMBO_PORTON, { largo: 4 }),
  pone('cerco-estacas', junto(4.4), RUMBO_PORTON, { largo: 4.2 }), pone('casilla-madera', junto(2.4, 9), RUMBO_PORTON, { color: '#8a4f28', ancho: 2.2, hondo: 2 }),
  // la mano del lago: bolardos sobre el borde de la playa
  ...fila('bolardo-madera', LAGO, 4.5, 3.5, 12, -18), ...fila('farol-madera', TIERRA, 14, -3.9, 26, -20),
  ...fila('cerco-estacas', TIERRA, 4, -7.2, 10, -24, 90, { largo: 4, color: '#6b4a30', alto: 1.5 }),
  // la punta de la isleta de Roca, con su contramano
  ...fila('bolardo-madera', LAGO, 3.2, -3.4, 17, 70), ...fila('bolardo-madera', TIERRA, 3.2, 3.4, 17, 70),
  // la isleta de la bifurcación
  ...[[-563.3, -269], [-562.6, -273], [-561, -277], [-558.6, -279.5], [-556.8, -274], [-556.6, -268.5]].map((p) => pone('bolardo-madera', p as P, 0)),
  // la plazoleta del monumento: bancos al lago, contenedores y el cartel de no estacionar
  ...[[-571, -285], [-567.5, -291], [-575.5, -279.5]].map((p) => pone('banco-costanera', p as P, 245)),
  pone('contenedor', [-556.5, -287.5], 30), pone('contenedor', [-555.4, -289], 34), pone('tacho', [-569, -278], 0),
  pone('cartel-redondo', [-566.5, -259.5], 60, { texto: 'E', fondo: '#f4f2ec', letra: '#1d1d1f', color: '#c02a24', ancho: 0.6, base: 1.7 }),
  pone('casilla-madera', [-590, -300], 62, { color: '#7a3f28', ancho: 2.8 }, 0.9),
  // el paseo: bolardos de los dos lados, faroles, bancos mirando al lago, tachos y la estación solar
  ...fila('bolardo-madera', PASEO, 4.5, 4.7, 14, -12), ...fila('bolardo-madera', PASEO, 4.5, -4.7, 8, 98),
  ...fila('farol-madera', PASEO, 16, 5.9, 8, -16), ...fila('banco-costanera', PASEO, 15, 7.2, 30, -14), ...fila('tacho', PASEO, 30, 6, 21, -10),
  pone('estacion-solar', en(PASEO, 14, 7).p, en(PASEO, 14).rumbo - 90),
  // el cerco verde de las casas, del lado de la tierra
  ...[[20, 3], [62, 4]].flatMap(([de, n]) => fila('cerco-estacas', PASEO, 3, -8.3, de, de + 3 * (n - 1), 90, { largo: 3, color: '#2f6440', alto: 1.1 })),
];

/** Banco de tablas anaranjadas, el de la costanera. Frente hacia -z. */
function banco(): Piezas {
  const p = new Piezas(); for (const s of [-1, 1]) { p.caja('pintado', 0.08, 0.5, 0.46, s * 0.75, -0.08, 0, 0x4a3524); p.caja('pintado', 0.08, 0.5, 0.08, s * 0.75, 0.4, 0.2, 0x4a3524); }
  for (const z of [-0.15, 0, 0.15]) p.caja('pintado', 1.85, 0.05, 0.13, 0, 0.42, z, 0xb8692e); for (const y of [0.58, 0.75]) p.caja('pintado', 1.85, 0.13, 0.05, 0, y, 0.22, 0xb8692e); return p;
}
const modelo = (c: Cosa): Piezas => (c.tipo === 'banco-costanera' ? banco() : (ADORNOS[c.tipo] ?? SUELTOS[c.tipo]).modelo(c.datos));
/** Círculos (este, norte, radio) contra los que se choca. */
const BULTOS = COSAS.flatMap((c) => {
  const m = c.tipo === 'banco-costanera' ? { radio: 0.8, bultos: undefined } : (ADORNOS[c.tipo] ?? SUELTOS[c.tipo]), r = (c.rumbo * Math.PI) / 180;
  return (m.bultos?.(c.datos ?? {}) ?? [[0, 0, m.radio]]).map(([x, z, q]) => [c.en[0] - x * Math.cos(r) - z * Math.sin(r), c.en[1] + x * Math.sin(r) - z * Math.cos(r), q]);
}).concat([[MONUMENTO[0], MONUMENTO[1], 2.6]]);
/** Si un paso choca contra algo del paseo (x, z de la escena). Solo frena al acercarse: si se aparece encima, se puede salir. */
export function chocaCostanera(x: number, z: number, deX: number, deZ: number): boolean {
  if (x < -640 || x > -440 || z < 140 || z > 420) return false;
  return BULTOS.some(([e, n, r]) => { const d = Math.hypot(x - e, -z - n); return d < r + 0.25 && d < Math.hypot(deX - e, -deZ - n); });
}

// ---------- pisos ----------
/** Un paño de piso: cuatro esquinas (este, norte), en ronda. */
type Paño = [P, P, P, P];
interface Capa { paños: Paño[]; color: number; alza: number; dibujo: boolean }
/** La faja de un eje, de a tramos cortos, entre `a` y `b` metros a su derecha. */
const faja = (l: P[], a: number, b: number, de = 0, hasta = largoDe(l), paso = 1.2): Paño[] => {
  const r: Paño[] = [], n = Math.max(1, Math.round((hasta - de) / paso));
  for (let i = 0; i < n; i++) {
    const s = de + ((hasta - de) * i) / n, t = de + ((hasta - de) * (i + 1)) / n, ancho = Math.max(1, Math.round((b - a) / 1.5));
    for (let k = 0; k < ancho; k++) { const u = a + ((b - a) * k) / ancho, v = a + ((b - a) * (k + 1)) / ancho; r.push([en(l, s, u).p, en(l, s, v).p, en(l, t, v).p, en(l, t, u).p]); }
  }
  return r;
};
/** Las franjas de laja que cruzan la calzada, cada tanto. */
const franjas = (l: P[], medio: number, paso: number) => cada(l, paso, 0, paso / 2, -1).flatMap((_, i) => faja(l, -medio, medio, paso / 2 + i * paso - 0.18, paso / 2 + i * paso + 0.18));
const disco = ([e, n]: P, r0: number, r1: number, lados = 24): Paño[] => Array.from({ length: lados }, (_, i) => { const p = (k: number, r: number): P => [e + Math.cos((k / lados) * 2 * Math.PI) * r, n + Math.sin((k / lados) * 2 * Math.PI) * r]; return [p(i, r0), p(i, r1), p(i + 1, r1), p(i + 1, r0)]; });
const cuadro = (a: P, b: P, c: P, d: P, paso = 1.5): Paño[] => {
  const mezcla = (p: P, q: P, t: number): P => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], nu = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / paso), nv = Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]) / paso);
  const en_ = (i: number, k: number) => mezcla(mezcla(a, b, i / nu), mezcla(d, c, i / nu), k / nv);
  return Array.from({ length: nu * nv }, (_, j) => { const i = j % nu, k = Math.floor(j / nu); return [en_(i, k), en_(i + 1, k), en_(i + 1, k + 1), en_(i, k + 1)]; });
};
/** Este de un eje a la altura de un norte (para la isleta del medio). */
const esteEn = (l: P[], n: number) => { const i = l.findIndex((q, k) => k > 0 && (l[k - 1][1] - n) * (q[1] - n) <= 0); const a = l[i - 1], b = l[i]; return a[0] + ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1]); };
/** La isleta de pasto entre las dos manos. */
export const ISLETA: Paño[] = Array.from({ length: 35 }, (_, i) => {
  const lados = (n: number): [P, P] => { const a = esteEn(LAGO, n) + 3.1, b = esteEn(TIERRA, n) - 3.1, f = Math.min(1, (-180 - n) / 8, (n + 248) / 6), m = (a + b) / 2, w = (Math.max(0, b - a) / 2) * (0.25 + 0.75 * f); return [[m - w, n], [m + w, n]]; };
  const [p, q] = lados(-180 - i * 2), [r, s] = lados(-182 - i * 2); return [p, q, s, r];
});

const TIERRA_COLOR = 0x8d7a64, PASTO = 0x5f7036, LAJA = 0xb5968a, FRANJA = 0xc9a99c, BORDE = 0x8f8a86;
const EJES: [P[], number, number, number][] = [[LAGO, 3, 0, 0], [TIERRA, 3, 0, 0], [BAJADA, 3.5, 0, 0], [PASEO, 4.5, 0, 0]];
export const CAPAS: Capa[] = [
  // la playa de tierra del otro lado de los álamos
  { paños: faja(LAGO, 3, 18, 6, largoDe(LAGO) - 22, 2.5), color: TIERRA_COLOR, alza: 0.04, dibujo: false },
  // calzadas, con el cruce de Roca, la bifurcación y el brazo que va al monumento
  { paños: [...EJES.flatMap(([l, m]) => faja(l, -m, m)), ...cuadro([-612, -170], [-598.5, -163.5], [-591, -176], [-608, -183]), ...cuadro([-568, -262], [-549, -254], [-546, -290], [-559, -281]), ...cuadro([-565, -260], [-562, -268], [-577, -274.5], [-580, -266.5]), ...disco(MONUMENTO, 3.4, 7.5), ...cuadro([-587, -243], [-573, -243], [-556, -263], [-573, -265]).filter((q) => q[0][1] < -247)], color: 0xffffff, alza: 0.08, dibujo: true },
  { paños: EJES.flatMap(([l, m]) => franjas(l, m, 9)), color: FRANJA, alza: 0.095, dibujo: true },
  { paños: [...faja(LAGO, -3.2, -2.9, 14, largoDe(LAGO) - 24), ...faja(TIERRA, 2.9, 3.2, 14, largoDe(TIERRA) - 20), ...faja(PASEO, -4.7, -4.4), ...faja(PASEO, 4.4, 4.7)], color: BORDE, alza: 0.1, dibujo: true },
  // vereda de lajas del lado de las casas y la rambla del lado del lago
  { paños: faja(PASEO, -8, -5, 4, 98) /* desde Villegas, el lado de tierra es de la Vieja Deli */, color: LAJA, alza: 0.09, dibujo: true },
  { paños: faja(PASEO, 6.6, 10.6, 8, largoDe(PASEO) - 6), color: 0xf2e6dd, alza: 0.075, dibujo: true },
  { paños: [...faja(PASEO, 4.7, 6.6, 14, largoDe(PASEO) - 14), ...ISLETA, ...cuadro([-562.8, -269], [-557, -267.5], [-557.5, -276], [-561.5, -278]), ...disco(MONUMENTO, 0, 3.4)], color: PASTO, alza: 0.13, dibujo: false },
];
/** Contornos (este, norte, seguidos) donde no crece pasto suelto: todo lo pisado y los canteros, que traen el suyo. */
export const CONTORNOS_PASEO: number[][] = [
  ...[[LAGO, -3.2, 18], [TIERRA, -3, 3.2], [BAJADA, -3.5, 3.5], [PASEO, -8, 10.6]].map(([l, a, b]) => { const eje = l as P[], s = cada(eje, 4, 0).map((_, i) => i * 4).concat(largoDe(eje)); return [...s.map((q) => en(eje, q, a as number).p), ...s.reverse().map((q) => en(eje, q, b as number).p)].flat(); }),
  [-612, -170, -598.5, -163.5, -591, -176, -608, -183], [-568, -262, -549, -254, -546, -290, -559, -281], disco(MONUMENTO, 0, 7.5, 12).flatMap((q) => q[1]), PLAYA_LAGO.flat(),
];

/** Adoquines en abanico, dibujados acá: cubre 3,2 m y se repite sin costura. */
function abanico(): T.Texture {
  const L = 512, R = L / 4, l = document.createElement('canvas'); l.width = l.height = L; const c = l.getContext('2d')!; c.fillStyle = '#625c56'; c.fillRect(0, 0, L, L);
  let s = 11; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647, tonos = Array.from({ length: 997 }, () => [azar(), azar()]); let k = 0;
  const abre = (cx: number, cy: number) => {
    c.fillStyle = '#625c56'; c.beginPath(); c.arc(cx, cy, R * 1.46, 0, 2 * Math.PI); c.fill();
    for (let r = R * 1.42; r > 4; r -= 17) { const n = Math.max(2, Math.round((Math.PI * 1.5 * r) / 19)); for (let i = 0; i < n; i++) { const [a, b] = tonos[k++ % 997], t = 122 + a * 44, rosa = b * 16; c.strokeStyle = `rgb(${t + rosa},${t},${t - 6})`; c.lineWidth = 14; c.beginPath(); c.arc(cx, cy, r, Math.PI * 0.75 + (i * Math.PI * 1.5) / n + 1.6 / r, Math.PI * 0.75 + ((i + 1) * Math.PI * 1.5) / n - 1.6 / r); c.stroke(); } }
  };
  // de arriba hacia abajo, cada hilera tapa el pie de la anterior; las de los bordes repiten la misma secuencia de tonos
  for (let fila = -2; fila <= 6; fila++) for (let col = -2; col <= 3; col++) { k = ((fila + 4) % 4) * 230 + ((col + 4) % 2) * 115; abre(col * 2 * R + (((fila % 2) + 2) % 2) * R, fila * R); }
  const t = new T.CanvasTexture(l); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** El piso: una malla con los adoquines y otra lisa (tierra y pasto). */
export function pisoCostanera(suelo: Suelo): T.Group {
  const grupo = new T.Group();
  for (const dibujo of [true, false]) {
    const pos: number[] = [], uv: number[] = [], col: number[] = [];
    for (const capa of CAPAS) {
      if (capa.dibujo !== dibujo) continue; const color = new T.Color(capa.color);
      for (const q of capa.paños) {
        const v = q.map(aca), gira = (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0]) > 0; // que la cara mire arriba
        for (const i of gira ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { const [x, z] = v[i]; pos.push(x, suelo(x, z) + capa.alza, z); uv.push(x / 3.2, z / 3.2); col.push(color.r, color.g, color.b); }
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: dibujo ? abanico() : null, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 })); m.receiveShadow = true; grupo.add(m);
  }
  return grupo;
}

export function costanera(suelo: Suelo): Obra {
  const g = new Piezas(), f = new Piezas(), alto = (p: P) => suelo(...aca(p));
  for (const c of COSAS) {
    // lo chico va en lo fino: en Papa y de lejos no se dibuja
    const [x, z] = aca(c.en), chico = c.tipo === 'tacho' || c.tipo === 'cartel-redondo';
    (chico ? f : g).incluir(modelo(c), new T.Matrix4().makeRotationY((-c.rumbo * Math.PI) / 180).setPosition(x, alto(c.en) + 0.06 + (c.sube ?? 0), z));
  }
  { const c = COSAS.find((q) => q.sube)!, [x, z] = aca(c.en), y = alto(c.en); for (const a of [-1, 1]) for (const b of [-1, 1]) caja(g, 0x5b4634, 0.16, 1, 0.16, x + a, y, z + b); } // los zancos de la casilla de la playa
  // el armario eléctrico gris junto al cerco del portón
  { const p = junto(7.6), [x, z] = aca(p), y = alto(p); caja(g, 0x8b8e8a, 1.3, 1.7, 0.6, x, y - 0.05, z); caja(g, 0x737671, 1.4, 0.08, 0.7, x, y + 1.65, z); }
  // el cordón amarillo de la mano del lago
  for (const q of cada(LAGO, 1.2, 3.15, 14, -22)) { const [x, z] = aca(q.p), y = alto(q.p); g.suma('pintado', new T.BoxGeometry(0.22, 0.2, 1.22).rotateY(Math.PI - (q.rumbo * Math.PI) / 180).translate(x, y + 0.08, z), 0xd8b32e); }
  // la barra cruzada del cartel de no estacionar, por delante de la E
  { const c = COSAS.find((q) => q.tipo === 'cartel-redondo')!, [x, z] = aca(c.en); g.suma('pintado', new T.BoxGeometry(0.07, 0.56, 0.02).rotateZ(0.75).translate(0, 1.7 + 0.3, -0.075).rotateY((-c.rumbo * Math.PI) / 180).translate(x, alto(c.en) + 0.06, z), 0xc02a24); }
  // casillas de feria en la isleta
  for (const n of [-231, -240]) { const p: P = [(esteEn(LAGO, n) + esteEn(TIERRA, n)) / 2, n]; const [x, z] = aca(p); g.incluir(ADORNOS['casilla-madera'].modelo({ ancho: 3, hondo: 2.2 }), new T.Matrix4().makeRotationY((-245 * Math.PI) / 180).setPosition(x, alto(p) + 0.1, z)); }
  // piedras y matas de las isletas
  const piedra = (p: P, r: number, i: number) => { const [x, z] = aca(p); g.suma('pintado', new T.DodecahedronGeometry(r, 0).scale(1.2, 0.65, 0.9).rotateY(i * 2.1).translate(x, alto(p) + r * 0.45, z), [0x8d8a84, 0x79766f, 0x9a968c][i % 3]); };
  const mata = (p: P, r: number, i: number) => { const [x, z] = aca(p); f.suma('pintado', new T.IcosahedronGeometry(r, 1).scale(1, 0.8, 1).translate(x, alto(p) + r * 0.6, z), [0x4f6330, 0x5a6b35, 0x6b7358][i % 3]); };
  ([[-562, -268.6], [-563, -271], [-560.4, -278.6], [-557.6, -271], [-600, -186.5], [-599, -185], [-601.3, -187.6]] as P[]).forEach((p, i) => piedra(p, 0.38 + 0.18 * azarDe(i, 4), i));
  ([[-560.2, -271], [-559.6, -273.8], [-558.8, -270.2], [-561.2, -275.4]] as P[]).forEach((p, i) => mata(p, 0.45 + 0.25 * azarDe(i, 8), i));
  // el monumento: un peñasco con los dos ciervos y la cerca negra alrededor
  { const [x, z] = aca(MONUMENTO), y = alto(MONUMENTO);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, r = i < 7 ? 1.25 : 0.45; g.suma('pintado', new T.DodecahedronGeometry(i < 7 ? 0.75 : 0.85, 0).scale(1.1, 0.8, 1).rotateY(a).translate(x + Math.cos(a) * r, y + (i < 7 ? 0.35 : 0.75), z + Math.sin(a) * r), [0x77736b, 0x86827a, 0x69665f][i % 3]); }
    for (const [dx, dz, gira, k] of [[-0.55, -0.35, -0.5, 1.05], [0.6, 0.45, -0.15, 0.95]]) g.incluir(ADORNOS.ciervo.modelo({ color: '#4d3c28', fondo: '#77736b', alto: 0.1 }), new T.Matrix4().compose(new T.Vector3(x + dx, y + 1.3, z + dz), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), gira), new T.Vector3(k * 0.7, k, k)));
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 2 * Math.PI, px = x + Math.cos(a) * 3, pz = z + Math.sin(a) * 3, py = suelo(px, pz); caja(f, 0x1f2224, 0.09, 0.75, 0.09, px, py, pz); for (const h of [0.45, 0.68]) f.suma('pintado', new T.BoxGeometry(0.05, 0.05, 0.95).rotateY(-a).translate(x + Math.cos(a + Math.PI / 20) * 2.97, y + h + 0.05, z + Math.sin(a + Math.PI / 20) * 2.97), 0x1f2224); } }
  return { gruesa: g, fina: f };
}

/** Detrás de las letras (metros de LETRAS: x a la derecha del que las lee, +z hacia la calle): la baranda, los postes con banderines y la plazoleta. */
export function miradorLetras(suelo: Suelo): Obra {
  const g = new Piezas(), f = new Piezas(), ACERO = 0x6f7678, Z = -1.9;
  for (let x = -13; x <= 11; x += 2) { const y = suelo(x, Z); caja(g, ACERO, 0.08, 1.1, 0.08, x, y, Z); if (x < 11) { const y2 = suelo(x + 2, Z); for (const h of [1.05, 0.6]) g.suma('pintado', new T.BoxGeometry(Math.hypot(2, y2 - y), 0.06, 0.06).rotateZ(Math.atan2(y2 - y, 2)).translate(x + 1, (y + y2) / 2 + h, Z), ACERO); } }
  for (const [i, x] of [-10.5, -8, -5.6].entries()) { const y = suelo(x, Z - 0.3); caja(g, 0x5d3a24, 0.2, 6, 0.2, x, y, Z - 0.3); if (i !== 2) { caja(g, 0x1f7f8a, 0.5, 2.2, 0.04, x + 0.38, y + 3.3, Z - 0.3); for (const [h, c] of [[4.7, 0xf4f4f0], [4.1, 0x8fbf3f], [3.6, 0x6b4a9c]] as const) caja(f, c, 0.4, 0.22, 0.06, x + 0.38, y + h, Z - 0.3); } }
  for (let x = -9; x <= 10; x += 3.6) g.incluir(ADORNOS['bolardo-madera'].modelo(), new T.Matrix4().makeTranslation(x, suelo(x, 3.2), 3.2));
  return { gruesa: g, fina: f };
}
/** La plazoleta adoquinada de las letras, en metros de LETRAS. */
export const PLAZA_LETRAS = { x0: -13.5, x1: 11.5, z0: -2.2, z1: 5 };
export function pisoLetras(suelo: Suelo): T.Mesh {
  const { x0, x1, z0, z1 } = PLAZA_LETRAS, nx = 20, nz = 8, pos: number[] = [], uv: number[] = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const q = [[i, k], [i, k + 1], [i + 1, k + 1], [i + 1, k]].map(([a, b]) => [x0 + ((x1 - x0) * a) / nx, z0 + ((z1 - z0) * b) / nz]);
    for (const j of [0, 1, 2, 0, 2, 3]) { const [x, z] = q[j]; pos.push(x, suelo(x, z) + 0.07, z); uv.push(x / 3.2, z / 3.2); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: abanico(), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 })); m.receiveShadow = true; return m;
}
