import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';
import { cajaDe, lejania } from '../app/src/centro';
import { dentroDe } from '../app/src/relieve';

const json = (f: string) => JSON.parse(readFileSync(new URL(`../app/public/datos/${f}`, import.meta.url), 'utf-8'));
const indice: IndiceChunks = json('chunks/indice.json');
const chunks = Object.keys(indice.chunks).map((k) => json(`chunks/${k}.json`) as DatosChunk);

/** Todo en (este, norte) relativo al mundo. */
const pisos = new Map<string, number[][]>();        // celdas de 8 m -> triángulos de baldosa
const casas: { a: number[][]; x0: number; y0: number; x1: number; y1: number }[] = [];
const porches: { id: string; en: number[][] }[] = [], cercos: number[][] = [], pozos: { x: number; y: number; lado: number }[] = [];
for (const d of chunks) {
  const [ox, oy] = d.origen;
  for (const s of d.veredas) {
    if (s.id.startsWith('caminos-') || s.id.startsWith('explanada-')) continue;
    for (const v of [s.v, s.tapa ?? []]) for (let i = 0; i < v.length; i += 9) {
      const t = [v[i] + ox, v[i + 1] + oy, v[i + 3] + ox, v[i + 4] + oy, v[i + 6] + ox, v[i + 7] + oy];
      for (let x = Math.floor(Math.min(t[0], t[2], t[4]) / 8); x * 8 <= Math.max(t[0], t[2], t[4]); x++) for (let y = Math.floor(Math.min(t[1], t[3], t[5]) / 8); y * 8 <= Math.max(t[1], t[3], t[5]); y++) {
        const k = `${x}_${y}`; if (!pisos.has(k)) pisos.set(k, []); pisos.get(k)!.push(t);
      }
    }
  }
  for (const e of d.edificios) {
    const a = e.anillos.map((l) => l.map((v, i) => v + (i % 2 ? oy : ox)));
    casas.push({ a, ...cajaDe(a[0]) });
    if (e.casa && e.casa[2] & 1) {   // el porche, como lo dibuja casas-rasgos.ts
      const lados = a.flatMap((r) => Array.from({ length: r.length / 2 }, (_, i) => [r[2 * i], r[2 * i + 1], r[(2 * i + 2) % r.length], r[(2 * i + 3) % r.length]]));
      const [ux, uy, vx, vy] = lados[e.casa[0]], L = Math.hypot(vx - ux, vy - uy), tx = (vx - ux) / L, ty = (vy - uy) / L, medio = Math.min(1.2, L / 2), c = Math.min(Math.max(e.casa[1], medio), L - medio);
      porches.push({ id: e.id, en: [-medio, 0, medio].flatMap((q) => [0.5, 1.2].map((s) => [ux + tx * (c + q) + ty * s, uy + ty * (c + q) - tx * s])) });
    }
    for (const t of e.cerco?.slice(1) ?? []) { const p = t as number[]; for (let i = 0; i < p.length; i += 3) cercos.push([p[i] + ox, p[i + 1] + oy]); }
  }
  for (const [x, y, , lado] of (d.arbolado?.puestos.alcorque ?? []) as number[][]) pozos.push({ x: x + ox, y: y + oy, lado });
}

const enBaldosa = (x: number, y: number) => (pisos.get(`${Math.floor(x / 8)}_${Math.floor(y / 8)}`) ?? []).some(([ax, ay, bx, by, cx, cy]) => {
  const d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(d) < 1e-6) return false;
  const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / d, v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / d;
  return u >= -0.01 && v >= -0.01 && u + v <= 1.01;
});
const enCasa = (x: number, y: number) => casas.some((c) => x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1 && dentroDe(c.a, x, y));

/** Ancho embaldosado desde el cordón, cada 4 m del contorno de las manzanas (donde hay baldosa). */
const anchos: number[] = [];
for (const m of indice.manzanas) {
  const n = m.length / 2;
  let area = 0; for (let i = 0; i < n; i++) area += m[2 * i] * m[(2 * i + 3) % m.length] - m[(2 * i + 2) % m.length] * m[2 * i + 1];
  if (Math.abs(area) < 800) continue;
  for (let i = 0; i < n; i++) {
    const ax = m[2 * i], ay = m[2 * i + 1], bx = m[(2 * i + 2) % m.length], by = m[(2 * i + 3) % m.length], L = Math.hypot(bx - ax, by - ay);
    for (let s = 2; s < L; s += 4) {
      let nx = -(by - ay) / L, ny = (bx - ax) / L; if (area < 0) { nx = -nx; ny = -ny; }
      const x = ax + ((bx - ax) * s) / L, y = ay + ((by - ay) * s) / L;
      let w = 0.4;
      if (!enBaldosa(x + nx * w, y + ny * w) || enCasa(x + nx * w, y + ny * w)) continue;
      while (w < 11 && enBaldosa(x + nx * (w + 0.25), y + ny * (w + 0.25)) && !enCasa(x + nx * (w + 0.25), y + ny * (w + 0.25))) w += 0.25;
      anchos.push(w);
    }
  }
}

describe('veredas anchas', () => {
  const orden = [...anchos].sort((a, b) => a - b), en = (p: number) => orden[Math.floor(p * (orden.length - 1))];
  it('rondan los 6 m', () => {
    expect(anchos.length).toBeGreaterThan(5000);
    expect(en(0.5)).toBeGreaterThanOrEqual(5.5);
    expect(anchos.filter((w) => w < 4.4).length / anchos.length).toBeLessThan(0.2);
  });
  it('no se meten en las casas más allá de la franja de antes', () => {
    let adentro = 0, todos = 0;
    for (const c of casas) {
      const x = (c.x0 + c.x1) / 2, y = (c.y0 + c.y1) / 2;
      if (!dentroDe(c.a, x, y) || Math.min(...indice.manzanas.map((m) => lejania([m], x, y))) < 6) continue;
      todos++; if (enBaldosa(x, y)) adentro++;
    }
    expect(todos).toBeGreaterThan(500); expect(adentro / todos).toBeLessThan(0.01);
  });
  it('no les queda un porche de barrio ni un cerco estimado encima', () => {
    expect(porches.filter((p) => p.en.filter(([x, y]) => enBaldosa(x, y)).length > 2).map((p) => p.id)).toEqual([]);
    expect(cercos.filter(([x, y]) => enBaldosa(x, y)).length / cercos.length).toBeLessThan(0.01);
  });
  it('tienen los árboles junto al cordón, no atravesados en el paso', () => {
    const al = pozos.map(({ x, y }) => Math.min(...indice.manzanas.map((m) => lejania([[...m, m[0], m[1]]], x, y)))).sort((a, b) => a - b);
    expect(al[Math.floor(al.length / 2)]).toBeLessThan(1.3);
    expect(al.filter((d) => d > 2.2).length / al.length).toBeLessThan(0.03);
  });
  it('dejan por dónde pasar entre cada árbol y la pared', () => {
    const tapados = pozos.filter(({ x, y, lado }) => {
      if (!enBaldosa(x + lado, y) && !enBaldosa(x - lado, y)) return false;
      let libre = 0;
      for (let a = 0; a < 16; a++) { const r = lado / 2 + 0.9; if (!enCasa(x + r * Math.cos((a * Math.PI) / 8), y + r * Math.sin((a * Math.PI) / 8))) libre++; }
      return libre < 16;
    });
    expect(pozos.length).toBeGreaterThan(300);
    expect(tapados.length / pozos.length).toBeLessThan(0.02);
  });
});
