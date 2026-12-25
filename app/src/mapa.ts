import { TIPOS_CAMINO, curva, type CaminoPropio } from './caminoPropio';
import type { Ediciones } from './ediciones';
import { mudanzas } from './ediciones';
import { aMundo, contorno } from './propias';

/** Lo que el editor cambió y se nota en la foto del mapa. `era`: el lugar que quedó vacío. `es`: el que se ocupó; con `color`, si no sale de la foto. */
export interface Mancha { era: number[] | null; es: number[] | null; color?: string }
export function manchas(ed: Ediciones): Mancha[] { return [...mudanzas(ed), ...(ed.casas ?? []).map((c) => ({ era: null, es: contorno(c).flatMap(([u, v]) => aMundo(c, u, v)), color: c.color_cubierta }))]; }

type Color = [number, number, number];
/** El color medio de la foto sobre un contorno (en píxeles), y el de lo que lo rodea. */
export function colores(p: number[], leer: (x: number, y: number, w: number, h: number) => ArrayLike<number>): { adentro: Color; afuera: Color } {
  const xs = p.filter((_, i) => !(i % 2)), ys = p.filter((_, i) => i % 2), x0 = Math.floor(Math.min(...xs)), y0 = Math.floor(Math.min(...ys)), x1 = Math.ceil(Math.max(...xs)), y1 = Math.ceil(Math.max(...ys)), M = 3, w = x1 - x0 + 2 * M, h = y1 - y0 + 2 * M, d = leer(x0 - M, y0 - M, w, h), a = [0, 0, 0, 0], f = [0, 0, 0, 0];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = i >= M && j >= M && i < w - M && j < h - M ? a : i < M - 1 || j < M - 1 || i > w - M || j > h - M ? f : null; if (q) { for (let k = 0; k < 3; k++) q[k] += d[(j * w + i) * 4 + k]; q[3]++; } }
  const m = (q: number[]) => [0, 1, 2].map((k) => Math.round(q[k] / (q[3] || 1))) as Color; return { adentro: m(a), afuera: m(f) };
}
/** La foto del mapa con los edificios donde los dejó el editor. */
export async function fotoCon(l: Mancha[], imagen: CanvasImageSource & { width: number; height: number }, m: { x0: number; z0: number; lado: number }, caminos: readonly CaminoPropio[] = []): Promise<Blob | null> {
  const c = document.createElement('canvas'); c.width = imagen.width; c.height = imagen.height; const g = c.getContext('2d', { willReadFrequently: true }); if (!g) return null; g.drawImage(imagen, 0, 0);
  const k = c.width / m.lado, px = (a: number[]) => a.map((v, i) => (i % 2 ? -v - m.z0 : v - m.x0) * k), leer = (x: number, y: number, w: number, h: number) => g.getImageData(x, y, w, h).data;
  const pinta = (p: number[], color: string, gordo: number) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fillStyle = g.strokeStyle = color; g.lineWidth = gordo; g.lineJoin = 'round'; g.fill(); if (gordo) g.stroke(); }, rgb = (q: Color) => `rgb(${q.join()})`;
  const vistos = l.map((q) => (q.era ? colores(px(q.era), leer) : null)); l.forEach((q, i) => { if (q.era) pinta(px(q.era), rgb(vistos[i]!.afuera), 1.5); }); l.forEach((q, i) => { if (q.es) pinta(px(q.es), q.color ?? rgb(vistos[i]!.adentro), 0); });
  for (const q of caminos) { const p = px(curva(q, 6).flatMap(([x, y]) => [x, y])); g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(TIPOS_CAMINO[q.tipo].auto ? 1.6 : 1, q.ancho * k); g.strokeStyle = TIPOS_CAMINO[q.tipo].tipo ? '#a8957a' : '#77797c'; g.stroke(); }
  return new Promise((bien) => c.toBlob(bien, 'image/jpeg', 0.92));
}
