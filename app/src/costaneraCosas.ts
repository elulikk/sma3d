// Lo que va puesto en la Costanera: qué, dónde y hacia qué rumbo mira. Va aparte de costanera.ts porque deObra.ts lo suma a los objetos de cada cuadrado.
import { LAGO, PASEO, TIERRA, cada, en, type P } from './costaneraTraza';

// ---------- lo que se pone: qué, dónde y hacia qué rumbo mira ----------
export interface Cosa { tipo: string; en: P; rumbo: number; datos?: Record<string, unknown>; sube?: number }
const pone = (tipo: string, p: P, rumbo: number, datos?: Record<string, unknown>, sube = 0): Cosa => ({ tipo, en: p, rumbo: (rumbo + 360) % 360, datos, sube });
/** A lo largo de un eje: `gira` es el rumbo del frente respecto de la marcha. */
const fila = (tipo: string, l: P[], paso: number, lado: number, de: number, hasta: number, gira = 90, datos?: Record<string, unknown>) => cada(l, paso, lado, de, hasta).map((q) => pone(tipo, q.p, q.rumbo + gira, datos));

/** El portón, al final de Roca, cruzando la mano del lago: mira hacia el que baja. */
export const PORTON: P = [-613, -175.8];
export const RUMBO_PORTON = 65.5, junto = (izq: number, atras = 0): P => { const r = (RUMBO_PORTON * Math.PI) / 180, d = (RUMBO_PORTON - 90) * (Math.PI / 180); return [PORTON[0] + Math.sin(d) * -izq - Math.sin(r) * atras, PORTON[1] + Math.cos(d) * -izq - Math.cos(r) * atras]; };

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

/** Lo que dibuja la obra: lo que va sobre zancos y el cartel con la barra cruzada. Lo demás son objetos sueltos, que el editor elige y mueve (deObra.ts). */
export const esDeObra = (c: Cosa) => !!c.sube || c.tipo === 'cartel-redondo';
