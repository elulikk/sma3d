import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Encima, leerRiscos } from '../app/src/riscos';
import { Relieve, abrirAlturas, cotaAgua, type Mundo } from '../app/src/relieve';

const dato = (f: string) => readFileSync(new URL(`../app/public/datos/${f}`, import.meta.url)), m: Mundo = JSON.parse(dato('mundo.json').toString());
const r = new Relieve(abrirAlturas(new Uint8Array(inflateSync(dato('terreno.z'))), m.n), m.n, m.paso, m.x0, m.y1), suelo = (x: number, z: number) => r.base(x, z);
const b = new Uint8Array(inflateSync(dato('riscos.z'))).buffer as ArrayBuffer, { formas, riscos } = leerRiscos(b, suelo);

describe('riscos', () => {
  it('van de un cuarto de manzana a dos, adentro del mapa y con una forma que existe', () => {
    expect(riscos.length).toBeGreaterThan(3000); expect(formas.every((f) => f.length === 3)).toBe(true);
    for (const q of riscos) { expect(q.r).toBeGreaterThanOrEqual(q.forma < 6 ? 20 : 1.5); /* 0 a 5 las moles, 6 a 8 paredones, 9 y 10 piedras */ expect(q.r).toBeLessThanOrEqual(90); expect(formas[q.forma]).toBeDefined(); expect(r.adentro(q.x, q.z, q.r)).toBe(true); }
  });
  it('no hay ninguno en el agua, ni en el centro, ni sobre una calle', () => {
    for (const q of riscos) { expect(cotaAgua(m.lagos, q.x, q.z)).toBe(-Infinity); expect(Math.hypot(q.x, q.z)).toBeGreaterThan(600); }
    const en = new Set(riscos.flatMap((q) => { const l: string[] = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) l.push(`${Math.round((q.x + (i * q.r) / 2) / 10)}_${Math.round((q.z + (j * q.r) / 2) / 10)}`); return l; }));
    let pisa = 0; for (const [, , , p] of m.vias) for (let i = 0; i < p.length; i += 2) if (en.has(`${Math.round(p[i] / 10)}_${Math.round(-p[i + 1] / 10)}`)) pisa++; expect(pisa).toBe(0);
  });
  it('se camina por encima, la pared frena y arrasado no queda nada', () => {
    const e = new Encima(formas, riscos, suelo), q = riscos[0];
    expect(new Set(riscos.map((p) => p.forma)).size).toBe(formas.length); let alto = 0, frena = false, antes = q.x - q.r - 5;
    for (let x = antes; x < q.x; x += 0.5) { alto = Math.max(alto, e.altura(x, q.z)); frena ||= e.choca(x, q.z, antes, q.z); antes = x; }
    expect(alto).toBeGreaterThan(q.alto * 0.3); expect(frena).toBe(true); expect(e.altura(0, 0)).toBe(0);
    expect(new Encima(formas, [q], suelo, () => true).altura(q.x, q.z)).toBe(0);
  });
});

describe('la piedra del suelo', () => {
  const d = inflateSync(readFileSync(new URL('../app/public/datos/pedregal.z', import.meta.url)));
  it('es una celda de 10 m en todo el mapa, con piedra y paredes, y el centro limpio', () => {
    expect(d.length).toBe(2400 * 2400);
    expect(new Set(d)).toEqual(new Set([0, 170, 255]));
    for (let j = 880; j < 920; j++) for (let i = 1080; i < 1120; i++) expect(d[j * 2400 + i]).toBe(0);
  });
});
