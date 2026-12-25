/** Edificios del mapa que están modelados aparte (hospital.ts, muelle.ts): su volumen no se dibuja, pero se sigue chocando contra ellos y tienen nombre. */
export const MODELADOS = new Set(['18570574', '1352269407', '664958372', '664958373', '664958374']);
/** El techo de la punta del muelle: se camina por abajo, así que tampoco se choca. */
export const ABIERTOS = new Set(['664958376']);
export const dibujado = (id: string) => !MODELADOS.has(id) && !ABIERTOS.has(id);
/** Contornos (este, norte) de los que están en cuadrados con detalle, para sacarlos también del volumen que se ve de lejos. */
export const HUELLAS = [
  [-422, -448, -429, -456, -433, -453, -426, -444], [-446.1, -452.4, -440.3, -445.8, -447.6, -439.5, -448.6, -440.7, -452.7, -437.1, -454.9, -439.7, -450.2, -443.8, -451.7, -445.6, -449.7, -447.3, -450.7, -448.5],
  [-443, -455, -436, -448, -433, -451, -439, -458], [-492, -483, -479, -494, -472, -485, -485, -475],
];
