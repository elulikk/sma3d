import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LADO, MODELOS, NOMBRES, alcanceDe, roca, sembrar, setos, type DatosMaleza, type Planta } from '../app/src/maleza';
import { LUGARES, cerca, escalon, json, pisando, r, ruta, suelos } from './suelo';

describe('arbustos, yuyos y piedras', () => {
  const plantas = (x: number, z: number, lado: number) => {
    const l: Planta[] = [];
    for (let j = Math.floor((z - lado / 2) / LADO); j * LADO < z + lado / 2; j++) for (let i = Math.floor((x - lado / 2) / LADO); i * LADO < x + lado / 2; i++) {
      const g = sembrar(suelos, i, j, cerca(i * LADO + LADO / 2, -j * LADO - LADO / 2)); let p = g.next(); while (!p.done) p = g.next(); l.push(...p.value);
    }
    return l;
  };
  const lugares = { ...LUGARES, ladera: [2300, -700, 200] } as const, todas = Object.fromEntries(Object.entries(lugares).map(([n, [x, z, l]]) => [n, plantas(x, z, l)]));
  const clase = (l: Planta[], c: string) => l.filter((p) => MODELOS[NOMBRES[p.modelo]].clase === c).length;
  it.each(Object.entries(todas))('%s: entran enteros, sin pisar calle, vereda, sendero, casa ni agua', (_, l) => {
    const mal: Record<string, number> = {};
    for (const p of l) { pisando(p, mal); const R = p.alto * p.ancho * MODELOS[NOMBRES[p.modelo]].ancho; for (let q = 0; q < 8; q++) { const g = (q * Math.PI) / 4, x = p.x + Math.cos(g) * R, z = p.z + Math.sin(g) * R; pisando({ x, y: r.altura(x, z) + escalon(x, z), z }, mal); } }
    expect(mal).toEqual({});
  });
  it('hay de todo, más en la ladera que entre las casas, y nada en el pasto cuidado de la plaza', () => {
    for (const c of ['arbusto', 'yuyo', 'piedra']) for (const n of ['altos', 'ladera']) expect(clase(todas[n], c), `${n} ${c}`).toBeGreaterThan(20);
    expect(todas.ladera.length / lugares.ladera[2] ** 2).toBeGreaterThan(3 * todas.plaza.length / lugares.plaza[2] ** 2);
    const [x0, z0] = [81, -72]; expect(todas.plaza.filter((p) => Math.hypot(p.x - x0, p.z - z0) < 25)).toEqual([]);
  });
  it('apoyan en el piso sin quedar en el aire, y siempre en el mismo lugar', () => {
    for (const l of Object.values(todas)) for (const p of l) { const y = r.altura(p.x, p.z) + escalon(p.x, p.z); expect(p.y).toBeLessThan(y + 1e-6); expect(p.y).toBeGreaterThan(y - 1.5); }
    expect(plantas(2300, -700, 50)).toEqual(plantas(2300, -700, 50));
  });
  it('los modelos existen, miden lo que dice la tabla, y lo grande se ve de más lejos', () => {
    const d: DatosMaleza = json('../texturas/maleza.json');
    for (const n of NOMBRES) if (n !== 'coiron' && n !== 'seto') for (const v of ['cerca', 'lejos'] as const) {
      const { p, t } = d[n][v]; expect(Math.max(...t) * 3 + 2, n).toBe(p.length - 1); expect(t.length % 3).toBe(0);
      const R = Math.max(...p.filter((_, i) => i % 3 !== 1).map(Math.abs)) / 1000; expect(R, `${n} ${v}`).toBeLessThan(MODELOS[n].ancho * 1.25);
    }
    expect(alcanceDe(0.1)).toBeLessThan(alcanceDe(0.6)); expect(alcanceDe(1.8)).toBeGreaterThanOrEqual(120); expect(alcanceDe(9)).toBeLessThanOrEqual(180);
  });
  it('los realistas traen los dos niveles de cada planta y no se salen del radio con que se sembraron', () => {
    const b = readFileSync(ruta('../texturas/maleza-real.glb')), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); expect(b.length).toBeLessThan(600_000);
    for (const n of NOMBRES) if (MODELOS[n].clase !== 'piedra') for (const v of ['cerca', 'lejos']) {
      const nodo = g.nodes.find((q: { name: string }) => q.name === `${n}-${v}`); expect(nodo, `${n}-${v}`).toBeDefined();
      const p = g.accessors[g.meshes[nodo.mesh].primitives[0].attributes.POSITION], m = (l: number[], q: number) => Math.abs(l[q] / 32767) * nodo.scale[0];
      for (const q of [0, 2]) expect(Math.max(m(p.min, q), m(p.max, q)), `${n}-${v}`).toBeLessThan(MODELOS[n].ancho * 1.1);
    }
    for (const n of NOMBRES) if (MODELOS[n].clase === 'piedra') { const p = roca(NOMBRES.indexOf(n), MODELOS[n].ancho, 2).attributes.position; for (let i = 0; i < p.count; i++) expect(Math.hypot(p.getX(i), p.getZ(i))).toBeLessThan(MODELOS[n].ancho * 1.01); }
  });
  it('cada arbusto de los canteros lleva sus hojas una sola vez, en su lugar', () => {
    const l: Planta[] = []; for (let j = -8; j < 8; j++) for (let i = -8; i < 8; i++) l.push(...setos(suelos, i, j, cerca(i * LADO + LADO / 2, -j * LADO - LADO / 2)));
    expect(l.length).toBeGreaterThan(20); expect(new Set(l.map((p) => `${p.x}_${p.z}`)).size).toBe(l.length);
    for (const p of l) expect(p.azar).toBe(0);
  });
});
