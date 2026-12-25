/** Edificios del mapa que están modelados aparte (hospital.ts, muelle.ts, elordi.ts, mamuschka.ts): su volumen no se dibuja, pero se sigue chocando contra ellos y tienen nombre. */
export const MODELADOS = new Set(['18570574', '1352269407', '664958372', '664958373', '664958374', '836631019', ...'casa villegas fondo locales norte'.split(' ').map((q) => `elordi-893-${q}`)]);
/** El techo de la punta del muelle: se camina por abajo, así que tampoco se choca. */
export const ABIERTOS = new Set(['664958376']);
export const dibujado = (id: string) => !MODELADOS.has(id) && !ABIERTOS.has(id);
/** Contornos (este, norte) de los que están en cuadrados con detalle, para sacarlos también del volumen que se ve de lejos. */
export const HUELLAS = [
  [306.26, 109.58, 312.98, 112.43, 314.83, 117.02, 307.84, 133.5, 297.9, 129.28],
  [-422, -448, -429, -456, -433, -453, -426, -444], [-446.1, -452.4, -440.3, -445.8, -447.6, -439.5, -448.6, -440.7, -452.7, -437.1, -454.9, -439.7, -450.2, -443.8, -451.7, -445.6, -449.7, -447.3, -450.7, -448.5],
  [-443, -455, -436, -448, -433, -451, -439, -458], [-492, -483, -479, -494, -472, -485, -485, -475],
  [491.96, 62.67, 494.92, 63.9, 496.15, 60.95, 503.99, 64.23, 499.67, 74.56, 493.67, 72.06, 494.06, 71.13, 489.26, 69.13],
  [512.76, 67.9, 518.38, 70.25, 517.96, 71.27, 536.78, 79.14, 532.11, 90.3, 513.29, 82.43, 513.1, 82.89, 507.47, 80.54],
  [492.92, 90.71, 514.13, 99.59, 510.28, 108.81, 489.06, 99.93],
  [488.3, 71.43, 497.71, 75.37, 490.76, 91.98, 481.35, 88.04],
  [480.73, 89.52, 489.68, 93.26, 484.32, 106.08, 475.37, 102.34],
];
