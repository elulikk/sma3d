// Por dónde va la Costanera del Lácar, desde el portón de troncos del final de Roca hasta las letras junto al muelle. Todo en (este, norte); sin dibujo,
// para que lo usen la obra (costanera.ts) y los árboles (plantados.ts). Los ejes son los de las calles de OpenStreetMap; anchos, estimados de las capturas.
export type P = [este: number, norte: number];

/** La mano del lado del lago, de Roca hacia el sur. */
export const LAGO: P[] = [[-607, -173], [-594, -204], [-571, -266], [-568, -270], [-561, -279], [-556, -283], [-546, -289]];
/** La otra mano, la de los faroles, de Roca a la avenida San Martín. */
export const TIERRA: P[] = [[-597, -169], [-563, -256], [-558, -259], [-550, -259]];
/** De la avenida hasta donde se juntan las dos. */
export const BAJADA: P[] = [[-550, -259], [-552, -263], [-554, -274], [-551, -282], [-546, -289]];
/** El paseo hasta la explanada del muelle. */
export const PASEO: P[] = [[-546, -289], [-494, -362], [-468, -389]];

/** La playa del Lácar, de la calle hasta adentro del agua: solo arena, sin matas, pasto ni piedras. Contorno estimado del satélite. */
export const PLAYA_LAGO: P[] = [[-594, -204], [-571, -266], [-561, -279], [-546, -289], [-494, -362], [-468, -389], [-450, -420], [-480, -460], [-550, -410], [-640, -385], [-750, -375], [-735, -300], [-715, -260], [-690, -215], [-640, -200]];
export const largoDe = (l: P[]) => l.slice(1).reduce((n, b, i) => n + Math.hypot(b[0] - l[i][0], b[1] - l[i][1]), 0);
/** El punto a `s` metros del arranque, corrido `lado` metros a la derecha del que avanza, y el rumbo (grados) de la marcha ahí. */
export function en(l: P[], s: number, lado = 0): { p: P; rumbo: number } {
  let i = 1, d = 0;
  for (; i < l.length - 1; i++) { const t = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (s <= d + t) break; d += t; }
  const a = l[i - 1], b = l[i], t = Math.hypot(b[0] - a[0], b[1] - a[1]), u = (b[0] - a[0]) / t, v = (b[1] - a[1]) / t, q = s - d;
  return { p: [a[0] + u * q + v * lado, a[1] + v * q - u * lado], rumbo: ((Math.atan2(u, v) * 180) / Math.PI + 360) % 360 };
}
/** Puntos cada `paso` metros entre `de` y `hasta` (desde el final si es negativo). */
export function cada(l: P[], paso: number, lado: number, de = 0, hasta = 0) {
  const fin = hasta > 0 ? hasta : largoDe(l) + hasta, r: { p: P; rumbo: number; i: number }[] = [];
  for (let s = de, i = 0; s <= fin; s += paso, i++) r.push({ ...en(l, s, lado), i });
  return r;
}

type Arbol = { en: P; alto: number; copa: number; tipo: string };
const arbol = (p: P, alto: number, copa: number, tipo: string): Arbol => ({ en: [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10], alto, copa, tipo });
/** La hilera de álamos del lado del lago, la arboleda de la playa de tierra y los cipreses del monumento. */
/** Desde la avenida se ve el monumento y el lago detrás: en ese corredor no hay troncos. */
const tapa = ([e, n]: P) => { const [ax, an] = [-552, -259.5], u = -52, v = -20, f = Math.min(1, Math.max(0, ((e - ax) * u + (n - an) * v) / (u * u + v * v))); return Math.hypot(ax + u * f - e, an + v * f - n) < 8; };
export const ARBOLES: Arbol[] = ([
  ...cada(LAGO, 4.6, 5, 10, -16).map(({ p, i }) => arbol(p, 14 + ((i * 7) % 5) * 0.8, 2.6, 'alamo')),
  ...cada(LAGO, 7.5, 10.5, 6, -28).map(({ p, i }) => arbol(p, 13 + (i % 3) * 2, 3.6, i % 3 ? 'conifera' : 'alamo')),
  ...cada(LAGO, 8.5, 16, 14, -34).map(({ p, i }) => arbol(p, 12 + (i % 4), 3.8, i % 2 ? 'conifera' : 'maiten')),
  // los cipreses de la plazoleta, a los dos lados del monumento
  ...([[-580, -283], [-573, -293], [-585, -294], [-566, -302], [-580, -256], [-587, -260], [-586, -245]] as P[]).map((p, i) => arbol(p, 11 + (i % 3), 4.4, 'conifera')),
  // los del paseo: el grande junto a la estación solar y algunos sueltos sobre la playa
  ...[24, 58, 80].map((s, i) => arbol(en(PASEO, s, 11.5).p, 9 + i, 4, i ? 'maiten' : 'conifera')),
] as Arbol[]).filter((a) => !tapa(a.en));
