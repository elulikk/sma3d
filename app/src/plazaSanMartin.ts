import type { Cambiado, Cosa, Lugar } from './ediciones';

/*
 * La plaza San Martín vista desde Av. San Martín, por capturas de Google Maps de mayo de 2026 (solo miradas): la parada ECO-TAXI (el único edificio de la
 * plaza), el bus rojo del paseo, los arces amarillos y el rojo del borde, la entrada ancha con un banco a cada lado, las banderas y los bolardos.
 * Posiciones a ojo, ±4 m. `s`: metros a lo largo del borde sudeste, de la punta de Frei hacia Rosas; `d`: metros hacia adentro de la plaza.
 */
const punto = (s: number, d: number): Lugar => [Math.round((63 + 0.918 * s - 0.395 * d) * 100) / 100, Math.round((15 + 0.395 * s + 0.918 * d) * 100) / 100];
/** Hacia dónde mira algo: rumbo en grados (0 = norte), pasado a como lo guardan los muebles. */
const mira = (rumbo: number) => Math.atan2(-Math.sin((rumbo * Math.PI) / 180), Math.cos((rumbo * Math.PI) / 180));
const CALLE = 157, A_ROSAS = 67, A_FREI = 247;

/** La franja del frente donde los árboles son los de acá abajo y no los que detecta el mapa (tapaban el monumento). */
export function enFrenteDeLaPlaza(x: number, y: number) {
  const a = x - 63, b = y - 15, s = 0.918 * a + 0.395 * b, d = -0.395 * a + 0.918 * b;
  return s > -1 && s < 80 && d > -2.6 && d < 24;
}

const cosa = (id: string, tipo: string, s: number, d: number, rumbo: number, datos?: Record<string, unknown>): Cosa => ({ id: `plaza-sm-${id}`, clase: 'objeto', tipo, capa: 'puestos', a: { en: punto(s, d), giro: mira(rumbo), escala: 1, ...(datos ? { datos } : {}) } });
const arbol = (i: number, tipo: string, s: number, d: number, alto: number, copa: number): Cosa => ({ id: `plaza-sm-arbol-${i}`, clase: 'arbol', tipo, a: { en: punto(s, d), giro: 0, alto, copa, azar: ((i * 37) % 100) / 100 } });

/** La entrada de hormigón, del cordón a la explanada: las cuatro puntas en el mundo (x, z), en el orden que pide `tendido`. */
export const ENTRADA = ([[33.5, 19], [43.5, 19], [46, -2.5], [31, -2.5]] as const).map(([s, d]) => { const [e, n] = punto(s, d); return [e, -n] as [number, number]; }) as unknown as [[number, number], [number, number], [number, number], [number, number]];

/** La construcción de relleno que el mapa trae sobre la plaza y no existe. Gana sobre el editor, que la había achicado. */
export const FUERA_PLAZA: Record<string, Cambiado> = { '4000010111': { en: [78, 23], cambios: { fuera: true } } };

export const COSAS_PLAZA: Cosa[] = [
  // los taxis blancos, en fila contra el cordón
  ...([[44.5, '010', 'suv', '#a3a8ac'], [50.5, '024', 'sedan', '#eef0ee'], [56.5, '017', 'suv', '#a3a8ac']] as const).map(([s, texto, con, color], i) => cosa(`taxi-${i}`, 'taxi', s, -4.1, CALLE, { color, texto, con })),
  cosa('parada', 'parada-taxi', 51, 10, CALLE),
  cosa('bus', 'bus-turistico', 15, -4.2, CALLE),
  cosa('cono-1', 'cono', 20.4, -4.9, 0), cosa('cono-2', 'cono', 22, -3.6, 0),
  cosa('banco-1', 'banco', 32.5, 11, A_ROSAS), cosa('banco-2', 'banco', 44, 9, A_FREI),
  cosa('mastil-1', 'mastil', 32.6, 24, CALLE, { alto: 9 }), cosa('mastil-2', 'mastil', 35, 26.5, CALLE, { alto: 7.5 }),
  cosa('cartel', 'cartel-poste', 31.5, 19, CALLE, { color: '#3c5a3a', fondo: '#eef0ec', banda: '#2f7a46', ancho: 0.6, alto: 1.1, base: 0.5 }),
  cosa('muro', 'murete', 24, 18, CALLE, { largo: 8, alto: 0.9, color: '#8d8f8e' }),
  cosa('caja', 'caja-electrica', 56.5, 7, CALLE, { ancho: 1.1, alto: 1.7 }),
  ...[3, 6, 9, 24, 26.5, 29, 31.5].map((s, i) => cosa(`bolardo-${i}`, 'bolardo-madera', s, -2, CALLE)),
  ...[...[[7, 5, 12, 5], [17, 6, 13, 5.5], [25, 4.5, 11.5, 4.5], [29.5, 8, 13.5, 5], [22, 14, 12, 4.5], [47.5, 4.5, 13, 5.5], [65, 8, 12, 5], [73, 6, 11, 4.5]].map((a) => ['arce-amarillo', ...a] as const),
    ['arce-rojo', 58, 17, 10, 5] as const].map(([t, s, d, alto, copa], i) => arbol(i, t, s, d, alto, copa)),
];
