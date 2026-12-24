import type { Relieve } from './relieve';

/** Dónde está el sol en San Martín de los Andes, y a qué altura lo tapan los cerros. Cuentas puras: no sabe nada de cómo se dibuja. */
export const LUGAR = { lat: -40.157, lon: -71.352 }, HUSO = -3; // UTC-3 todo el año, sin horario de verano
const G = Math.PI / 180;

/** Días desde el 1 de enero de 2000 al mediodía UTC. `hora`: la del reloj de acá, con decimales. */
const dias = (anio: number, mes: number, dia: number, hora: number) => Date.UTC(anio, mes - 1, dia) / 86400000 - 10957.5 + (hora - HUSO) / 24;

export interface Fecha { anio: number; mes: number; dia: number }
/** Posición del sol: `rumbo` desde el norte hacia el este y `alto` sobre el horizonte, en radianes. Sin la refracción (ver `alSalir`). Error menor a 0,02°. */
export function posicionSol({ anio, mes, dia }: Fecha, hora: number, { lat, lon } = LUGAR): { rumbo: number; alto: number } {
  const d = dias(anio, mes, dia, hora), g = (357.529 + 0.98560028 * d) * G, q = 280.459 + 0.98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * G, e = (23.439 - 3.6e-7 * d) * G;
  const ar = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(e) * Math.sin(l));
  const h = (280.46062 + 360.98564737 * d + lon) * G - ar, f = lat * G; // ángulo horario
  return { alto: Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h)), rumbo: (Math.atan2(-Math.sin(h) * Math.cos(dec), Math.cos(f) * Math.sin(dec) - Math.sin(f) * Math.cos(dec) * Math.cos(h)) + 2 * Math.PI) % (2 * Math.PI) };
}
/** Cuánto levanta el aire a un astro que está a `alto` radianes (Saemundsson). */
export const refraccion = (alto: number) => { const h = Math.max(alto / G, -1.5); return (1.02 / Math.tan((h + 10.3 / (h + 5.11)) * G) / 60) * G; };
/** El sol como dirección en los ejes de la app: x este, y arriba, z sur. */
export const direccion = (rumbo: number, alto: number): [number, number, number] => [Math.sin(rumbo) * Math.cos(alto), Math.sin(alto), -Math.cos(rumbo) * Math.cos(alto)];

/** Primera y última hora con el borde de arriba del sol sobre `horizonte(rumbo)`, en radianes, y el mediodía solar. Al minuto. */
export function diaDeSol(f: Fecha, horizonte: (rumbo: number) => number = () => 0): { sale: number; pone: number; mediodia: number } {
  let sale = NaN, pone = NaN, mediodia = 0, mas = -9;
  for (let m = 180; m < 1440; m++) {
    const { rumbo, alto } = posicionSol(f, m / 60); if (alto > mas) { mas = alto; mediodia = m / 60; }
    if (alto < -0.03) continue;
    if (alto + refraccion(alto) + 0.2666 * G > horizonte(rumbo)) { if (Number.isNaN(sale)) sale = m / 60; pone = m / 60; }
  }
  return { sale, pone, mediodia };
}

const RADIO_TIERRA = 6371000 * 1.16; // agrandado por lo que se curva el rayo en el aire
/** Tangente del ángulo a que está el horizonte mirando desde un punto a `y` metros sobre el mar, hasta el borde del mapa. */
export function horizonte(r: Pick<Relieve, 'altura' | 'adentro' | 'paso'>, x: number, z: number, y: number, rumbo: number, desde = 40): { tan: number; d: number; borde: number } {
  const dx = Math.sin(rumbo), dz = -Math.cos(rumbo); let tan = -0.02, donde = 0, d = desde;
  for (; r.adentro(x + dx * d, z + dz * d); d += Math.max(r.paso, d * 0.004)) { const t = (r.altura(x + dx * d, z + dz * d) - y - (d * d) / (2 * RADIO_TIERRA)) / d; if (t > tan) { tan = t; donde = d; } }
  return { tan, d: donde, borde: d };
}
export const enHoras = (h: number) => { const m = Math.round(h * 60) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
