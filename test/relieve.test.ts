import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import type { DatosCaminos } from '../app/src/caminos';
import { leerCasas } from '../app/src/casas';
import type { DatosChunk } from '../app/src/chunks';
import { Relieve } from '../app/src/relieve';
import { indice, json, mundo, r as entero, ruta } from './suelo';

/** Ladera pareja que sube hacia el sur, con un camino de este a oeste por el medio. */
const N = 11, ladera = (sube: number) => new Relieve(Float32Array.from({ length: N * N }, (_, k) => 100 + Math.floor(k / N) * 20 * sube), N, 20, 0, 200);
const camino = (y: number, z: number, cuesta: number, medio = 30): DatosCaminos['tramos'][number] => [medio, [200, y * 10, z * 100, 140, cuesta * 100, 800, 0, 0, 140, cuesta * 100, 800, 0, 0, 140, cuesta * 100]];

describe('caminos que cortan la ladera', () => {
  it('la calzada queda plana, cavada arriba y rellena abajo, y lejos no cambia nada', () => {
    const r = ladera(0.4), eje = r.base(100, -100); r.cortar({ tramos: [camino(100, eje, 0.4)] });
    for (const d of [-3, -1.5, 0, 1.5, 3]) expect(r.altura(100, -100 + d)).toBeCloseTo(eje, 2);
    expect(r.altura(100, -100 + 5)).toBeLessThan(r.base(100, -95) - 0.5); expect(r.altura(100, -100 - 5)).toBeGreaterThan(r.base(100, -105) + 0.5);
    for (const d of [-19, 19, 60]) expect(r.altura(100, -100 + d)).toBe(r.base(100, -100 + d));
    expect(r.talud(100, -95)).toBeGreaterThan(0.8); expect(r.talud(100, -60)).toBe(0);
    for (let d = -20; d < 20; d += 0.25) expect(Math.abs(r.altura(100, -100 + d + 0.25) - r.altura(100, -100 + d)), `escalón a ${d} m`).toBeLessThan(0.6);
    r.cortar(); expect(r.altura(100, -95)).toBe(r.base(100, -95));
  });
  it('en lo llano no toca nada', () => {
    const r = ladera(0.04); r.cortar({ tramos: [camino(100, r.base(100, -100) + 1, 0.04)] });
    for (let d = -20; d <= 20; d++) expect(r.altura(100, -100 + d)).toBeCloseTo(r.base(100, -100 + d), 4);
  });
  it('en un cruce y entre dos vueltas de un zigzag no quedan saltos', () => {
    const r = ladera(0.4), y = r.base(100, -100);
    r.cortar({ tramos: [camino(100, y, 0.4), camino(86, y + 5.6, 0.4), [30, [1000, 1000, y * 100, 140, 40, 0, 600, -2000, 140, 40]]] });
    for (let x = 40; x < 160; x += 1.7) for (let z = -130; z < -70; z += 0.25) expect(Math.abs(r.altura(x, z + 0.25) - r.altura(x, z)), `${x} ${z}`).toBeLessThan(1);
    expect(r.altura(100, -100)).toBeCloseTo(y, 1);
  });
});

describe('caminos.json', () => {
  const datos: DatosCaminos = json('caminos.json'), r = new Relieve(entero.h, mundo.n, mundo.paso, mundo.x0, mundo.y1); r.cortar(datos);
  const igual = (x: number, y: number, que: string) => { if (r.altura(x, -y) !== r.base(x, -y)) { if (Math.abs(r.altura(x, -y) - r.base(x, -y)) > 1e-3) throw new Error(`${que}: ${x}, ${y} se movió ${(r.altura(x, -y) - r.base(x, -y)).toFixed(2)} m`); } };

  it('no mueve el suelo de casas, manzanas, puentes ni cauces', () => {
    for (const q of leerCasas(new Uint8Array(inflateSync(readFileSync(ruta('casas.bin'))))).cuadrados) for (const c of q.casas) for (let k = 0; k < c.anillo.length; k += 2) igual(c.anillo[k], c.anillo[k + 1], `casa ${c.id}`);
    for (const k of Object.keys(indice.chunks)) { const d: DatosChunk = json(`chunks/${k}.json`); for (const e of d.edificios) for (let i = 0; i < e.anillos[0].length; i += 2) igual(e.anillos[0][i] + d.origen[0], e.anillos[0][i + 1] + d.origen[1], `edificio ${e.id}`); for (const v of d.veredas) for (let i = 0; i < v.v.length; i += 3) igual(v.v[i] + d.origen[0], v.v[i + 1] + d.origen[1], 'vereda'); }
    for (const a of [...indice.manzanas, ...json('arroyos.json').huecos.map((h: number[][]) => h[0])]) for (let i = 0; i < a.length; i += 2) igual(a[i], a[i + 1], 'manzana o cauce');
    for (const v of mundo.vias) if (v[5] && v[0] < 2) for (let i = 0; i < v[3].length; i += 2) igual(v[3][i], v[3][i + 1], `puente ${v[2]}`);
  });
  it('alrededor de cada edificio el suelo queda como estaba: ni enterrado ni flotando', () => {
    let peor = 0, donde = '', pegados = 0;
    const vuelta = (a: number[], ox: number, oy: number, id: unknown) => {
      const n = a.length / 2; let cx = 0, cy = 0, cerca = false; for (let k = 0; k < n; k++) { cx += a[k * 2] / n; cy += a[k * 2 + 1] / n; }
      for (let k = 0; k < n; k++) for (let ax = a[k * 2], ay = a[k * 2 + 1], m = (k + 1) % n, bx = a[m * 2], by = a[m * 2 + 1], l = Math.hypot(bx - ax, by - ay), s = 0; s <= l; s++) {
        const x = ax + ((bx - ax) * s) / (l || 1), y = ay + ((by - ay) * s) / (l || 1), d = Math.hypot(x - cx, y - cy) || 1;
        for (const f of [0, 1, 2]) { const X = ox + x + ((x - cx) / d) * f, Y = oy + y + ((y - cy) / d) * f, q = Math.abs(r.altura(X, -Y) - r.base(X, -Y)); if (q > peor) { peor = q; donde = `${id} a ${f} m: ${X.toFixed()}, ${Y.toFixed()}`; } }
        cerca ||= r.cortada(ox + x, -oy - y) > 0;
      }
      if (cerca) pegados++;
    };
    for (const q of leerCasas(new Uint8Array(inflateSync(readFileSync(ruta('casas.bin'))))).cuadrados) for (const c of q.casas) vuelta(c.anillo, 0, 0, `casa ${c.id}`);
    for (const k of Object.keys(indice.chunks)) { const d: DatosChunk = json(`chunks/${k}.json`); for (const e of d.edificios) vuelta(e.anillos[0], d.origen[0], d.origen[1], `edificio ${e.id}`); }
    console.log(`${pegados} edificios en celdas cortadas; lo que más se movió el suelo: ${peor.toFixed(3)} m (${donde})`);
    expect(pegados).toBeGreaterThan(100); expect(peor).toBeLessThan(0.05);
  });
  it('en la ladera, las calzadas quedan planas a lo ancho y sin escalones a lo largo', () => {
    let n = 0, torcidas = 0, saltos = 0, antes = 0, peor = '';
    for (const [medio, p] of datos.tramos) for (let k = 0, x = 0, y = 0; k < p.length; k += 5) {
      const ax = x, ay = y; x += p[k] / 10; y += p[k + 1] / 10; const l = Math.hypot(x - ax, y - ay);
      if (!k || l < 3 || Math.min(p[k + 3], p[k - 2]) < 100 || Math.min(p[k + 4], p[k - 1]) < 18) continue;
      const mx = (x + ax) / 2, my = (y + ay) / 2, nx = (-(y - ay) / l) * medio * 0.09, ny = ((x - ax) / l) * medio * 0.09; n++;
      if (Math.abs(r.altura(mx + nx, -my - ny) - r.altura(mx - nx, -my + ny)) > 0.25) torcidas++;
      if (Math.abs(r.base(mx + nx, -my - ny) - r.base(mx - nx, -my + ny)) > 0.25) antes++;
      for (let s = 0; s < l - 0.5; s += 0.5) { const h = (q: number) => r.altura(ax + ((x - ax) * q) / l, -(ay + ((y - ay) * q) / l)), d = Math.abs(h(s + 0.5) - h(s)); if (d > 0.3) { saltos++; peor = `${mx.toFixed()}, ${my.toFixed()}: ${d.toFixed(2)}`; } }
    }
    console.log(`${n} tramos en ladera; torcidos ${torcidas} (antes ${antes}); saltos ${saltos} ${peor}`);
    expect(n).toBeGreaterThan(3000); expect(antes).toBeGreaterThan(n * 0.9); expect(torcidas).toBeLessThan(n * 0.02); expect(saltos).toBeLessThan(n * 0.01);
  });
});
it('con todos los caminos de hoy, una casa nueva se apoya igual', () => {
  const q = new Relieve(entero.h, mundo.n, mundo.paso, mundo.x0, mundo.y1); q.cortar(json('caminos.json')); const y = q.base(-256, -318) + 1; q.aplanar([{ y, giro: 0.3, rect: [[-256, -318, 5, 4]] }]); expect(q.llano(-256, -318)).toBeCloseTo(y, 1);
});

describe('calles al pie del cerro', () => {
  it('Obeid y Sarmiento no suben: la calzada y la vereda quedan a nivel, de Villegas a Elordi', () => {
    const eje = [[598, 93], [631, 11], [627, 5], [546, -58], [534, -65]];
    for (let i = 1; i < eje.length; i++) {
      const [[ax, ay], [bx, by]] = [eje[i - 1], eje[i]], l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l;
      for (let s = 0; s <= l; s += 4) for (const d of [-8, 0, 8]) { const x = ax + ux * s - uy * d, y = ay + uy * s + ux * d, h = entero.altura(x, -y); expect(h, `${x} ${y}`).toBeGreaterThan(651); expect(h, `${x} ${y}`).toBeLessThan(652.8); }
    }
    expect(entero.altura(690, 20)).toBeGreaterThan(665); // el cerro sigue atrás
  });
});
