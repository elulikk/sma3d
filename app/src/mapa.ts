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
/** Lo cambiado con el editor, para poner encima de la foto del mapa: medidas en metros, así no hay que rehacer la foto. `imagen`: la foto, de donde salen los colores. */
export function capaDelMapa(l: Mancha[], caminos: readonly CaminoPropio[], imagen: CanvasImageSource & { width: number }, m: { x0: number; z0: number; lado: number }): SVGSVGElement {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), k = imagen.width / m.lado, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  s.setAttribute('viewBox', `0 0 ${m.lado} ${m.lado}`); s.setAttribute('aria-hidden', 'true'); const pon = (que: string, a: Record<string, string | number>) => { const e = document.createElementNS(NS, que); for (const [n, v] of Object.entries(a)) e.setAttribute(n, String(v)); s.append(e); };
  const en = (a: number[]) => a.map((v, i) => Math.round((i % 2 ? -v - m.z0 : v - m.x0) * 10) / 10), rgb = (q: Color) => `rgb(${q.join()})`, leer = (x: number, y: number, w: number, h: number) => { c.width = w; c.height = h; g!.drawImage(imagen, -x, -y); return g!.getImageData(0, 0, w, h).data; };
  const vistos = l.map((q) => (q.era ? colores(en(q.era).map((v) => v * k), leer) : null)), pinta = (p: number[], fill: string, gordo: number) => pon('polygon', { points: en(p).join(' '), fill, stroke: fill, 'stroke-width': gordo, 'stroke-linejoin': 'round' });
  l.forEach((q, i) => { if (q.era) pinta(q.era, rgb(vistos[i]!.afuera), 5); }); l.forEach((q, i) => { if (q.es) pinta(q.es, q.color ?? rgb(vistos[i]?.adentro ?? [120, 115, 108]), 0); });
  for (const q of caminos) { const { auto, tipo } = TIPOS_CAMINO[q.tipo]; pon('polyline', { points: en(curva(q, 6).flatMap(([x, y]) => [x, y])).join(' '), fill: 'none', stroke: tipo ? '#c9b591' : '#8b8d90', 'stroke-width': Math.max(auto ? 9 : 5, q.ancho), 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }); }
  return s;
}
