import * as T from 'three';
import { PLAYA_LAGO } from './costaneraTraza';
import type { Lago } from './relieve';

/*
 * El fondo del Lácar que no está en el terreno (que abajo del agua es parejo, a unos 3 m): a cuántos metros de la costa queda cada punto, dónde
 * el cerro cae a pique y dónde crecen algas. El sombreador del agua (ambiente.ts) saca de ahí la hondura y la pinta.
 * El Lácar de verdad llega a 277 m, con 166 de media (IGN); de la bahía no hay batimetría a mano, así que la forma del fondo es estimada.
 */
export const PASO = 10, ALCANCE = 250; // metros por celda, y hasta dónde se mide la distancia a la costa
const ABANICO = { x: -5142, norte: -2300, radio: 1100 }; // el mismo de herramientas/20_paredones.py
const PUEBLO = { x: -900, norte: -900, radio: 1600 }; // la bahía de San Martín: ahí van las algas

const suave = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Metros de (x, norte) a un polígono cerrado [x, norte, x, norte...]; 0 adentro. */
function aPoligono(p: [number, number][], x: number, y: number): number {
  let dentro = false, m = Infinity;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[j], [bx, by] = p[i], dx = bx - ax, dy = by - ay, k = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    m = Math.min(m, Math.hypot(x - ax - dx * k, y - ay - dy * k));
    if (ay > y !== by > y && x < ax + ((y - ay) / dy) * dx) dentro = !dentro;
  }
  return dentro ? 0 : m;
}

/**
 * Por celda, en (x, z = -norte): R raíz de (distancia a la costa / ALCANCE), G cuánto cae a pique, B cuántas algas.
 * La costa es la que se ve: donde el terreno sale del agua, que no siempre coincide con el contorno del mapa.
 */
/** `borde`: el límite oeste del mapa, donde el contorno del lago está cortado: ahí no hay costa, el agua sigue. */
export function datosFondo(lago: Lago, altura: (x: number, z: number) => number, borde?: number) {
  const anillos = lago.area.flat();
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const a of anillos) for (let i = 0; i < a.length; i += 2) { x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); z0 = Math.min(z0, -a[i + 1]); z1 = Math.max(z1, -a[i + 1]); }
  x0 -= PASO; z0 -= PASO;
  const corte = borde !== undefined && x0 < borde + PASO ? borde + 2 * PASO : null;
  if (corte !== null) x0 -= ALCANCE + PASO;
  const nx = Math.ceil((x1 - x0) / PASO) + 2, nz = Math.ceil((z1 - z0) / PASO) + 2, d = new Float32Array(nx * nz), cruces: number[][] = Array.from({ length: nz }, () => []);
  // por dónde cruza el contorno cada fila, para saber qué celdas son del lago
  for (const a of anillos) for (let i = 0; i < a.length; i += 2) {
    const k = (i + 2) % a.length, ax = a[i], az = -a[i + 1], bx = a[k], bz = -a[k + 1];
    for (let j = Math.ceil((Math.min(az, bz) - z0) / PASO); z0 + j * PASO < Math.max(az, bz); j++) cruces[j].push(ax + ((z0 + j * PASO - az) / (bz - az)) * (bx - ax));
  }
  cruces.forEach((fila, j) => {
    fila.sort((a, b) => a - b); const z = z0 + j * PASO;
    for (let m = 0; m + 1 < fila.length; m += 2) for (let i = Math.ceil((fila[m] - x0) / PASO); x0 + i * PASO < fila[m + 1]; i++) if (altura(x0 + i * PASO, z) < lago.cota) d[j * nx + i] = ALCANCE;
  });
  if (corte !== null) { const c = Math.ceil((corte - x0) / PASO); for (let j = 0; j < nz; j++) if (d[j * nx + c]) d.fill(ALCANCE, j * nx, j * nx + c); }
  // Dos pasadas (ida y vuelta) alcanzan para la distancia
  const lados = [[-1, 0, 1], [0, -1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2]];
  for (const s of [1, -1]) for (let n = 0; n < nx * nz; n++) {
    const k = s > 0 ? n : nx * nz - 1 - n; if (!d[k]) continue;
    for (const [a, b, c] of lados) d[k] = Math.min(d[k], (d[k + s * (b * nx + a)] ?? 0) + c * PASO);
  }
  const datos = new Uint8Array(nx * nz * 4);
  for (let k = 0; k < d.length; k++) {
    datos[k * 4 + 3] = 255; if (!d[k]) continue;
    const x = x0 + (k % nx) * PASO, norte = -(z0 + Math.floor(k / nx) * PASO), pique = 1 - suave(ABANICO.radio * 0.75, ABANICO.radio * 1.15, Math.hypot(x - ABANICO.x, norte - ABANICO.norte));
    let algas = (1 - suave(PUEBLO.radio * 0.8, PUEBLO.radio, Math.hypot(x - PUEBLO.x, norte - PUEBLO.norte))) * (1 - pique);
    if (algas > 0 && x > -900 && norte > -600 && norte < -50) algas *= suave(8, 35, aPoligono(PLAYA_LAGO, x, norte)); // la playa de arena queda solo arena
    datos[k * 4] = Math.round(Math.sqrt(d[k] / ALCANCE) * 255); datos[k * 4 + 1] = Math.round(pique * 255); datos[k * 4 + 2] = Math.round(algas * 255);
  }
  return { datos, nx, nz, x0, z0 };
}

/** La textura y su zona: x, z de la primera celda, y 1 sobre lo que abarca en cada eje. */
export function texturaFondo(lago: Lago, altura: (x: number, z: number) => number, borde?: number) {
  const { datos, nx, nz, x0, z0 } = datosFondo(lago, altura, borde), textura = new T.DataTexture(datos, nx, nz);
  textura.magFilter = textura.minFilter = T.LinearFilter; textura.needsUpdate = true;
  return { textura, zona: new T.Vector4(x0 - PASO / 2, z0 - PASO / 2, 1 / (nx * PASO), 1 / (nz * PASO)) };
}
