import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { Manzanas } from '../app/src/centro';
import type { IndiceChunks } from '../app/src/chunks';

const indice = JSON.parse(readFileSync(new URL('../app/public/datos/chunks/indice.json', import.meta.url), 'utf-8')) as IndiceChunks;
const m = new Manzanas(indice.manzanas, indice.alto, indice.tierra, indice.borde, indice.rampas), hay = (x: number, y: number) => m.escalon(x, -y) > 0;

it('Mascardi al salir del puente: vereda en las cuatro puntas, y se pasa por las cinco bocas', () => {
  for (const [x, y] of [[508.6, 638], [511.6, 621], [515.2, 612.5], [512, 643.2], [505, 662], [526, 651.6], [494.5, 640]]) expect(hay(x, y), `vereda en ${x} ${y}`).toBe(true);
  for (const [x, y] of [[502.7, 642.8], [506.9, 619.7], [500.5, 653.5], [497.5, 662], [512, 657.6], [521, 647.1], [489, 654]]) expect(hay(x, y), `calle en ${x} ${y}`).toBe(false);
});
