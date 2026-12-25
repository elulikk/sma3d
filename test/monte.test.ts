import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { leerTesela, type IndiceArboles } from '../app/src/arboles';

const ruta = (f: string) => new URL(`../app/public/datos/arboles/${f}`, import.meta.url);
const ia: IndiceArboles = JSON.parse(readFileSync(ruta('indice.json'), 'utf-8'));
const tesela = (clave: string) => leerTesela(new Uint8Array(inflateSync(readFileSync(ruta(`${clave}.bin`)))), ia.lado, ia.celda);
const mediana = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];

describe('monte', () => {
  it('es alto en la montaña, y en las calles del pueblo sigue a escala de vereda', () => {
    const mundo = JSON.parse(readFileSync(new URL('../app/public/datos/mundo.json', import.meta.url), 'utf-8')), centro = `${Math.floor((80 - mundo.x0) / ia.lado)}_${Math.floor((mundo.y1 - 72) / ia.lado)}`, a = tesela(centro);
    const calle = [...a.alto].filter((_, i) => a.podado[i]);
    expect(calle.length).toBeGreaterThan(1000); expect(mediana(calle)).toBeLessThan(11);
    const lejos = Object.keys(ia.teselas).filter((k) => ia.teselas[k] > 3000).filter((_, i) => i % 40 === 0).flatMap((k) => [...tesela(k).alto]);
    expect(lejos.length).toBeGreaterThan(20000); expect(mediana(lejos)).toBeGreaterThanOrEqual(12); expect(lejos.reduce((x, y) => Math.max(x, y), 0)).toBeLessThanOrEqual(50);
  });
});
