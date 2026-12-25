import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conMarca, diferencias, sinMarca } from '../app/editor/historia';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';
import { Capa, VACIAS, estaVacia, validar } from '../app/src/ediciones';
import { barrasDe, despintar, huellaDeSenda, medidas, sendasDe, sobreMarca, triangulos, type Marca } from '../app/src/marcas';
import { resumir } from '../editor/resumir';
import { escribir } from '../editor/servidor';

const base = new URL('../app/public/datos/chunks/', import.meta.url), json = (f: string) => JSON.parse(readFileSync(new URL(f, base), 'utf-8')), indice: IndiceChunks = json('indice.json');
const chunks: [string, DatosChunk][] = readdirSync(base).filter((f) => /^\d+_\d+\.json$/.test(f)).map((f): [string, DatosChunk] => [f.slice(0, -5), json(f)]).filter(([, d]) => d.cebra?.length);
const area = (v: number[]) => { let s = 0; for (let i = 0; i < v.length; i += 9) s += Math.abs((v[i + 3] - v[i]) * (v[i + 7] - v[i + 1]) - (v[i + 6] - v[i]) * (v[i + 4] - v[i + 1])) / 2; return s; }, total = chunks.reduce((s, [, d]) => s + area(d.cebra), 0), todas = sendasDe(chunks.map(([, d]) => d));

describe('lo pintado en la calle', () => {
  it('encuentra las sendas del mapa, enteras y cada una por su lado', () => {
    expect(todas.length).toBeGreaterThan(20); expect(todas.reduce((s, p) => s + p.barras.reduce((q, b) => q + (b[2] - b[1]) * b[3], 0), 0) / total).toBeCloseTo(1, 1);
    for (const p of todas) { const m = medidas(p.barras); expect(m.largo).toBeLessThan(8); expect(m.ancho).toBeLessThan(40); }
    for (const p of todas) { // sacar una no toca a las de al lado
      const suya = p.barras.reduce((q, b) => q + (b[2] - b[1]) * b[3], 0), saca = chunks.reduce((s, [, d]) => s + area(d.cebra) - area(despintar(d.cebra, d.origen as [number, number], [huellaDeSenda(p)])), 0); expect(Math.abs(saca - suya), `${p.en}`).toBeLessThan(0.12 * suya + 0.1);
    }
  });
  const p = todas.reduce((a, b) => (b.barras.length > a.barras.length ? b : a)), m: Marca = { id: 'm1', tipo: 'senda', de: huellaDeSenda(p), a: { ...p, en: [p.en[0] + 4, p.en[1] + 3], giro: p.giro + 0.5 } }, ed = conMarca(VACIAS, m);
  it('mover una la despinta y la pinta entera en otro lado', () => {
    const capa = new Capa(ed, indice, () => false), n = chunks.map(([k, d]) => capa.chunk(k, d)); expect(n.reduce((s, d) => s + area(d.cebra), 0)).toBeCloseTo(total, 0);
    const hay = sendasDe(n); expect(hay.some((q) => Math.hypot(q.en[0] - m.a!.en[0], q.en[1] - m.a!.en[1]) < 0.3)).toBe(true); expect(hay.some((q) => Math.hypot(q.en[0] - p.en[0], q.en[1] - p.en[1]) < 0.3)).toBe(false);
    const [k, d] = chunks.find(([k]) => k === capa.cuadradoDe(p.en))!; expect(capa.chunk(k, d).cebra).toBe(capa.chunk(k, d).cebra); expect(diferencias(VACIAS, ed, capa).cuadrados.has(k)).toBe(true);
    const borrada = new Capa(conMarca(VACIAS, { ...m, a: null }), indice, () => false); expect(chunks.reduce((s, [k, d]) => s + area(borrada.chunk(k, d).cebra), 0)).toBeLessThan(total - 5);
  });
  it('se guarda con formato 13, se lee, se resume y vuelve', () => {
    const t = escribir(ed); expect(t).toContain('"formato": 13'); expect(validar(JSON.parse(t)).marcas).toEqual([m]); expect(estaVacia(ed)).toBe(false); expect(sinMarca(ed, 'm1')).toEqual(VACIAS); expect(resumir(VACIAS, ed)).toEqual(['1 marca de la calle movida, cambiada o borrada']);
    for (const malo of [{ tipo: 'x' }, { a: undefined }, { de: undefined, a: null }, { a: { ...p, barras: [] } }, { a: { ...p, barras: [[0, 1, -1, 0.5]] } }]) expect(() => validar({ ...ed, marcas: [{ ...m, ...malo }] })).toThrow(/marca m1/);
  });
  it('las nuevas miden lo que se les pide y siguen el suelo', () => {
    expect(barrasDe('senda', 3, 9)).toHaveLength(9); for (const t of ['frenado', 'linea', 'cortada'] as const) expect(medidas(barrasDe(t, 12)).largo).toBeCloseTo(t === 'cortada' ? 12 : 12, 0);
    const q = { en: [100, 50] as [number, number], giro: 0.3, barras: barrasDe('senda', 3, 4) }, v = triangulos(q, [90, 40], (x, z) => x - z); expect(area(v)).toBeCloseTo(6, 5); for (let i = 0; i < v.length; i += 3) expect(v[i + 2]).toBeCloseTo(v[i] + 90 + v[i + 1] + 40 + 0.015, 6);
    expect(sobreMarca(q, [100, 50])).toBe(true); expect(sobreMarca(q, [100, 53])).toBe(false);
  });
});
