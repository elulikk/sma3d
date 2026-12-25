import { readFileSync } from 'node:fs';
import { Box3, BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';
import { Relieve, cotaAgua, dentroDe, type Mundo } from '../app/src/relieve';
import { CERCO, LETRAS, QUIOSCO, TECHO, TORRES, aMundo, columnas, contornos, estacion, letras, renglon, torres, type Lugar, type Obra } from '../app/src/singulares';
import { ALERO, LOCAL, PLAYA, YPF, ypf } from '../app/src/ypf';

const ruta = (f: string) => new URL(`../app/public/datos/${f}`, import.meta.url);
const json = (f: string) => JSON.parse(readFileSync(ruta(f), 'utf-8'));
const mundo: Mundo = json('mundo.json'), indice: IndiceChunks = json('chunks/indice.json');
const crudo = readFileSync(ruta('terreno.bin'));
const r = new Relieve(Float32Array.from(new Uint16Array(crudo.buffer.slice(crudo.byteOffset, crudo.byteOffset + crudo.length)), (v) => v / 20), mundo.n, mundo.paso, mundo.x0, mundo.y1);
/** Contornos de todos los edificios con detalle, en (este, norte). */
const edificios = Object.keys(indice.chunks).flatMap((k) => {
  const d: DatosChunk = json(`chunks/${k}.json`), [ox, oy] = d.origen;
  return d.edificios.map((e) => e.anillos[0].map((v, i) => v + (i % 2 ? oy : ox)));
});
const libre = (e: number, n: number) => !edificios.some((a) => dentroDe([a], e, n));
const seco = (e: number, n: number) => r.altura(e, -n) > cotaAgua(mundo.lagos, e, -n);
const llano = () => 0;
const tamano = (l: [string, BufferGeometry][]) => l.reduce((b, [, g]) => { g.computeBoundingBox(); return b.union(g.boundingBox!); }, new Box3());
const sinRoturas = (o: Obra) => { for (const p of [o.gruesa, o.fina]) for (const [m, g] of p.juntas()) { expect(m).toBe('pintado'); expect([...g.getAttribute('position').array].every(Number.isFinite)).toBe(true); } };

describe('letras del muelle', () => {
  const { largo } = renglon();
  it('dicen el nombre del pueblo, con "de" sobre "los"', () => {
    const l = renglon().letras;
    expect(l.map((q) => q.l).join('')).toBe('SanMartíndelosAndes');
    const de = l.find((q) => q.l === 'd')!, los = l.find((q) => q.l === 'l')!;
    expect(de.y).toBeGreaterThan(los.c - 0.1); expect(Math.abs(de.x - los.x)).toBeLessThan(0.5);
    expect(largo).toBeGreaterThan(10); expect(largo).toBeLessThan(13);
  });
  it('miden como una persona y salen en un solo dibujo, también simplificadas', () => {
    for (const curvas of [3, 8]) {
      const juntas = letras(llano, curvas).juntas(), b = tamano(juntas);
      expect(juntas.length).toBe(1); expect(b.max.y).toBeGreaterThan(1.4); expect(b.max.y).toBeLessThan(1.7); expect(b.max.x - b.min.x).toBeCloseTo(largo, 0);
    }
    expect(letras(llano, 3).juntas()[0][1].getAttribute('position').count).toBeLessThan(letras(llano, 8).juntas()[0][1].getAttribute('position').count);
  });
  it('están en tierra firme, junto al lago, y miran tierra adentro', () => {
    for (let x = -largo / 2; x <= largo / 2; x += 1) { const [e, n] = aMundo(LETRAS, x, 0); expect(seco(e, n)).toBe(true); expect(libre(e, n)).toBe(true); }
    const [e, n] = aMundo(LETRAS, 0, 1); expect(e).toBeGreaterThan(LETRAS.en[0]); expect(n).toBeGreaterThan(LETRAS.en[1]); // al nordeste; el lago queda al sudoeste
    expect(Array.from({ length: 40 }, (_, i) => aMundo(LETRAS, 0, -i)).some(([u, v]) => !seco(u, v))).toBe(true);
  });
});

describe('torres de escalada', () => {
  it('son altas, con quiosco y cerco, y no pisan casas ni la calle', () => {
    const o = torres(llano), b = tamano(o.gruesa.juntas()); sinRoturas(o);
    expect(b.max.y).toBeGreaterThan(12); expect(b.max.y).toBeLessThan(14);
    const puntos: [number, number][] = [[-3.4, -0.9], [2.5, -0.3], [-2.5, 0.6], [2.5, 0.8], ...CERCO];
    for (const s of [-1, 1]) for (const t of [-1, 1]) puntos.push([QUIOSCO.x + (s * QUIOSCO.ancho) / 2, QUIOSCO.z + (t * QUIOSCO.fondo) / 2]);
    for (const [x, z] of puntos) { const [e, n] = aMundo(TORRES, x, z); expect(libre(e, n), `${x}, ${z}`).toBe(true); expect(seco(e, n)).toBe(true); }
    for (const [x, z] of puntos) {
      const [e, n] = aMundo(TORRES, x, z);
      for (const [tipo, ancho, , p] of mundo.vias) if (tipo === 0) for (let i = 0; i + 3 < p.length; i += 2) {
        const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((e - p[i]) * dx + (n - p[i + 1]) * dy) / (dx * dx + dy * dy || 1)));
        expect(Math.hypot(e - p[i] - t * dx, n - p[i + 1] - t * dy)).toBeGreaterThan(ancho / 2);
      }
    }
  });
});

describe('techos de surtidores', () => {
  const aca = indice.estaciones.find((e) => e.id === '1352741501')!;
  it('salen del mapa: el del ACA con su claraboya, y ninguno queda además como casa', () => {
    expect(aca).toBeDefined(); expect(aca.claraboya.length).toBeGreaterThanOrEqual(6); expect(aca.marca).toBe('YPF'); expect(Math.abs(aca.frente - 180)).toBeLessThan(10);
    expect(indice.estaciones.length).toBeGreaterThanOrEqual(2);
    for (const q of indice.estaciones) {
      for (const [x, z] of [[0, 0], ...columnas(q.planta)]) { const [e, n] = aMundo(q, x, z); expect(libre(e, n), q.id).toBe(true); }
      for (const a of edificios) for (let i = 0; i < a.length; i += 2) {
        const planta = q.planta.flatMap((_, k) => (k % 2 ? [] : aMundo(q as Lugar, q.planta[k] * 0.9, q.planta[k + 1] * 0.9)));
        expect(dentroDe([planta], a[i], a[i + 1]), q.id).toBe(false);
      }
    }
  });
  it('tiene paso libre debajo, columnas y surtidores, sin pasto adentro', () => {
    for (const q of indice.estaciones) {
      const o = estacion(q, llano); sinRoturas(o);
      expect(columnas(q.planta).length).toBeGreaterThanOrEqual(4);
      const b = tamano(o.gruesa.juntas()); expect(b.max.y).toBeGreaterThan(TECHO + 0.5); expect(b.max.y).toBeLessThan(TECHO + 2);
    }
    expect(columnas(aca.planta).length).toBe(4);
    expect(dentroDe(contornos(indice.estaciones), ...aca.en)).toBe(true);
  });
});

describe('YPF de San Martín y Curruhuinca', () => {
  it('se arma entera, mide como una estación y no pesa', () => {
    const o = ypf(llano), b = tamano(o.gruesa.juntas()); sinRoturas(o);
    expect(b.max.y).toBeGreaterThan(6); expect(b.max.y).toBeLessThan(8); expect(b.max.x - b.min.x).toBeGreaterThan(24);
    const caras = [o.gruesa, o.fina].map((p) => p.juntas().reduce((n, [, g]) => n + g.getAttribute('position').count / 3, 0));
    expect(caras[0]).toBeLessThan(5000); expect(caras[1]).toBeLessThan(12000);
  });
  it('el techo no pisa casas y el local del fondo coincide con su contorno', () => {
    for (const s of [-1, 1]) for (const z of [0, -ALERO.fondo]) { const [e, n] = aMundo(YPF, s * ALERO.medio, z); expect(libre(e, n)).toBe(true); }
    for (const x of [LOCAL.x0 + 0.5, LOCAL.x1 - 0.5]) { expect(libre(...aMundo(YPF, x, LOCAL.z - 0.5))).toBe(false); expect(libre(...aMundo(YPF, x, LOCAL.z + 0.5))).toBe(true); }
    for (const x of [PLAYA.x0, PLAYA.x1]) expect(libre(...aMundo(YPF, x, PLAYA.z1))).toBe(true);
  });
});
