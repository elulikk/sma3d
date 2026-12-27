import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Ocupado } from '../app/src/ribera';
import { conOrillas } from '../app/src/orillas';
import { dentroDe } from '../app/src/relieve';
import { arroyos, indice, mundo, pisando, r, ruta } from './suelo';

const ocupado = new Ocupado(new Uint8Array(inflateSync(readFileSync(ruta('ocupado.bin')))));
const d = arroyos.d, alto = (x: number, y: number) => r.base(x, -y), o = conOrillas(d, mundo.vias, indice.manzanas, ocupado, alto);
const estaciones = (e: number[]) => Array.from({ length: e.length / 7 }, (_, i) => e.slice(i * 7, i * 7 + 7));
const todas = o.cauces.flatMap((c, k) => estaciones(c.e).map((q, i) => ({ q, v: estaciones(d.cauces[k].e)[i] })));
const ancho = (q: number[]) => Math.hypot(q[0] - q[2], q[1] - q[3]);

/** Si una orilla se corrió hacia afuera del agua. */
const sale = (q: number[], v: number[], k: number) => (q[k] - v[k]) * (v[k] - v[2 - k]) + (q[k + 1] - v[k + 1]) * (v[k + 1] - v[3 - k]) > 0;

describe('orillas irregulares', () => {
  it('entran y salen, y el ancho cambia de a poco', () => {
    const corridas = todas.filter(({ q, v }) => Math.hypot(q[0] - v[0], q[1] - v[1]) > 0.3);
    expect(corridas.length / todas.length).toBeGreaterThan(0.45);
    for (let k = 0; k < o.cauces.length; k++) { const v = estaciones(d.cauces[k].e); estaciones(o.cauces[k].e).forEach((q, i, l) => { if (i) expect(Math.abs(ancho(q) - ancho(l[i - 1]) - (ancho(v[i]) - ancho(v[i - 1])))).toBeLessThan(3.6); }); }
    for (const { q, v } of todas) expect(ancho(q)).toBeGreaterThan(ancho(v) * 0.55);
  });
  it('hay tramos a pique y tramos tendidos, que bajan suave', () => {
    let pique = 0, suaves = 0, n = 0; const caidas: number[] = [];
    o.cauces.forEach((c) => estaciones(c.e).forEach((q, i) => { for (const lado of [0, 1]) { const pie = c.pie![i * 2 + lado], corrida = (1 - pie) * ancho(q) / 2; n++; if (pie > 0.62) pique++; if (pie < 0.5) { suaves++; caidas.push((q[4 + lado] - q[6]) / corrida); } } }));
    caidas.sort((a, b) => a - b); console.log({ pique: pique / n, suaves: suaves / n, pendiente: caidas[caidas.length >> 1] });
    expect(pique / n).toBeGreaterThan(0.12); expect(suaves / n).toBeGreaterThan(0.2); expect(caidas[caidas.length >> 1]).toBeLessThan(0.75);
  });
  it('el agua queda igual y nunca por encima del borde', () => {
    for (const { q, v } of todas) { expect(q[6]).toBe(v[6]); for (const k of [4, 5]) expect(q[k]).toBeGreaterThanOrEqual(Math.min(v[k], v[6] + 0.3)); }
  });
  it('son siempre las mismas, y junto a los puentes no se mueve nada', () => {
    expect(conOrillas(d, mundo.vias, indice.manzanas, ocupado, alto)).toEqual(o); expect(o.puentes).toBe(d.puentes);
    const piso = d.puentes.flatMap((p) => Array.from({ length: p.piso.length / 2 }, (_, i) => [p.piso[i * 2], p.piso[i * 2 + 1]]));
    for (const { q, v } of todas) for (const k of [0, 2]) if (piso.some(([x, y]) => Math.hypot(x - v[k], y - v[k + 1]) < 1.4)) expect(Math.hypot(q[k] - v[k], q[k + 1] - v[k + 1])).toBeLessThan(0.05);
  });
  it('ninguna orilla se acerca más a una calle de lo que ya estaba cerca', () => {
    const calles = mundo.vias.filter((v) => v[0] < 2);
    const a = (x: number, y: number) => calles.reduce((m, [, w, , p]) => { for (let i = 0; i + 3 < p.length; i += 2) { const u = p[i + 2] - p[i], v = p[i + 3] - p[i + 1], t = Math.min(1, Math.max(0, ((x - p[i]) * u + (y - p[i + 1]) * v) / (u * u + v * v || 1))); m = Math.min(m, Math.hypot(p[i] + u * t - x, p[i + 1] + v * t - y) - w / 2); } return m; }, 99);
    for (const { q, v } of todas) for (const k of [0, 2]) if (sale(q, v, k)) expect(a(q[k], q[k + 1])).toBeGreaterThan(Math.min(3, a(v[k], v[k + 1])) - 0.1);
  }, 30000);
  it('donde se abre no se lleva puesta una casa ni una vereda', () => {
    const mal: Record<string, number> = {}; for (const { q, v } of todas) for (const k of [0, 2]) if (sale(q, v, k)) { const x = q[k], y = q[k + 1], ya: Record<string, number> = {}, ahora: Record<string, number> = {}; pisando({ x, y: r.altura(x, -y), z: -y }, ahora); pisando({ x: v[k], y: r.altura(v[k], -v[k + 1]), z: -v[k + 1] }, ya); for (const q2 in ahora) if (!ya[q2]) { mal[q2] = (mal[q2] ?? 0) + 1; console.log(x, y, Math.hypot(x - v[k], y - v[k + 1]).toFixed(2)); } }
    delete mal.agua; delete mal.cauce; expect(mal).toEqual({});
  });
  it('el hueco del terreno sigue la orilla: sin terreno sobre el agua ni agujeros afuera', () => {
    const hay = (x: number, y: number) => o.huecos.some((h) => dentroDe(h, x, y));
    const habia = (x: number, y: number) => d.huecos.some((h) => dentroDe(h, x, y));
    let n = 0, mal = 0; const casos: string[] = [];
    o.cauces.forEach((c, k) => {
      const e = estaciones(c.e), v = estaciones(d.cauces[k].e);
      for (let i = 1; i < e.length - 1; i++) {
        const m = [0, 1, 2, 3].map((j) => (e[i][j] + e[i + 1][j]) / 2), antes = [0, 1, 2, 3].map((j) => (v[i][j] + v[i + 1][j]) / 2);
        if (![0, 0.5, 1].every((f) => habia(antes[0] + (antes[2] - antes[0]) * (0.1 + 0.8 * f), antes[1] + (antes[3] - antes[1]) * (0.1 + 0.8 * f)))) continue; // bajo un puente o una calle
        for (const [a, b] of [[0, 2], [2, 0]]) {
          const ux = m[b] - m[a], uy = m[b + 1] - m[a + 1], l = Math.hypot(ux, uy); n++;
          const x = m[a] + (ux / l) * 0.3, y = m[a + 1] + (uy / l) * 0.3, movida = Math.hypot(m[a] - antes[a], m[a + 1] - antes[a + 1]) > 0.05;
          const adentro = !hay(x, y) && (movida || habia(x, y)), afuera = hay(m[a] - (ux / l) * 0.6, m[a + 1] - (uy / l) * 0.6) && !habia(antes[a], antes[a + 1]);
          if (adentro || afuera) { mal++; casos.push(`${c.nombre} ${i} ${adentro ? 'adentro' : 'afuera'} ${Math.hypot(m[a] - antes[a], m[a + 1] - antes[a + 1]).toFixed(2)} ${m[a].toFixed(1)},${m[a + 1].toFixed(1)}`); }
        }
      }
    });
    console.log(casos.length, n, casos.filter((_, i) => i % 9 === 0).join('\n')); expect(n).toBeGreaterThan(2000); expect(mal / n).toBeLessThan(0.005);
  });
});
