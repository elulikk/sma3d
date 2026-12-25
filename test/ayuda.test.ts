import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { TEMAS, temaDe } from '../app/editor/ayuda';

const pagina = readFileSync(new URL('../app/editor.html', import.meta.url), 'utf-8'), claves = TEMAS.map((t) => t.clave);
it('cada herramienta de la barra y cada cosa que se elige tiene su tema', () => {
  expect(new Set(claves).size).toBe(claves.length); for (const [, h] of pagina.matchAll(/data-herramienta="(\w+)"/g)) if (h !== 'elegir') expect(claves).toContain(temaDe(h)), expect(temaDe(h)).not.toBe('empezar');
  for (const que of ['edificio', 'cerco', 'propia', 'camino', 'pegado', 'arroyo', 'rio', 'calle', 'marca', 'cosa', 'materiales']) expect(claves).toContain(temaDe(que)), expect(temaDe(que)).not.toBe('empezar'); expect(temaDe('')).toBe('empezar');
});
it('todos los temas tienen dibujo y pasos cortos', () => { for (const t of TEMAS) { expect(t.dibujo).toContain('<'); expect(t.pasos.length).toBeGreaterThan(1); for (const p of t.pasos) expect(p.length).toBeLessThan(230); } });
