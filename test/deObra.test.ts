import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conObra } from '../app/src/deObra';
import { MUEBLES } from '../app/src/muebles';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';

const leer = (f: string) => JSON.parse(readFileSync(new URL(`../app/public/datos/chunks/${f}`, import.meta.url), 'utf-8'));
const indice: IndiceChunks = leer('indice.json');
const todos = Object.keys(indice.chunks).flatMap((k) => {
  const crudo: DatosChunk = leer(`${k}.json`), d = conObra(crudo, indice.lado, () => 0), [ox, oy] = d.origen;
  return Object.entries(d.puestos).flatMap(([tipo, l]) => l.slice(crudo.puestos[tipo]?.length ?? 0).map((q) => ({ tipo, en: [q[0] + ox, q[1] + oy], datos: q[4] })));
});

describe('lo suelto de las obras, como objetos del mapa', () => {
  it('cae todo en algún cuadrado, una sola vez, y se sabe dibujar', () => {
    expect(todos.length).toBeGreaterThan(150);
    for (const q of todos) expect(Object.hasOwn(MUEBLES, q.tipo), q.tipo).toBe(true);
    expect(new Set(todos.map((q) => `${q.tipo} ${q.en}`)).size).toBe(todos.length);
  });
  it('están los contenedores verdes de la galería, Vía Bon y la Costanera', () => {
    const verdes = todos.filter((q) => q.tipo === 'contenedor');
    expect(verdes.map((q) => q.datos?.color)).toEqual(expect.arrayContaining(['#2f9a48', '#3f7a4a']));
    expect(verdes.length).toBeGreaterThanOrEqual(5);
  });
});
