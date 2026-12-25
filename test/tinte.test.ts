import { readFileSync } from 'node:fs';
import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { MADERA, aTinte, armarCaras } from '../app/src/edificios';

describe('el color de una ficha sobre madera es el que se ve', () => {
  it('usa el color medio de las fotos de madera', () => {
    const { fotos } = JSON.parse(readFileSync('app/public/texturas/edificios.json', 'utf8'));
    expect(fotos.madera.medio).toBe(MADERA); expect(fotos.tablas.medio).toBe(MADERA);
  });
  it('tinte por foto da el color pedido', () => {
    const visto = aTinte(new Color('#8a6444')).multiply(new Color(MADERA));
    expect(visto.getHexString()).toBe('8a6444');
  });
  it('solo convierte los colores de la ficha, y solo sobre madera', () => {
    const casa = (finales?: string[]) => ({
      origen: [0, 0],
      edificios: [{ id: '1', anillos: [[0, 0, 6, 0, 6, 5, 0, 5]], caras: [1, 1, 1, 1], piso: 100, fondo: 99, pisos: 2, alto: 2.9, muro: 'madera', bajo: 'revoque', color: '#8a6444', color_bajo: '#8a6444', techo: 'chapa', tinte: '#484e56', tejado: [], cierre: [], filo: [], finales }],
    });
    const rojo = (finales: string[] | undefined, textura: string) => armarCaras(casa(finales) as never).get(textura)!.col[0];
    expect(rojo(['#8a6444'], 'madera-ventana')).toBeGreaterThan(rojo(undefined, 'madera-ventana'));
    expect(rojo(['#8a6444'], 'revoque-ventana')).toBe(rojo(undefined, 'revoque-ventana'));
  });
});
