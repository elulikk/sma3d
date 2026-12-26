import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HITOS } from '../app/src/hitos';
import { MODELADOS } from '../app/src/reemplazos';

const niveles: { nombre: string; nivel: number; ids: string[] }[] = JSON.parse(readFileSync(new URL('../herramientas/niveles.json', import.meta.url), 'utf-8'));
describe('Niveles de detalle', () => {
  it('cada edificio hecho a mano tiene su nivel (sumarlo en herramientas/niveles.json y correr herramientas/niveles.py)', () => {
    const ids = niveles.flatMap((q) => q.ids), tiene = (id: string) => ids.some((i) => (i.endsWith('*') ? id.startsWith(i.slice(0, -1)) : i === id));
    expect([...MODELADOS, ...Object.keys(HITOS)].filter((id) => !tiene(id))).toEqual([]);
  });
});
