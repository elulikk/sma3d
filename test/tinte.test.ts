import { readFileSync } from 'node:fs';
import { Color } from 'three';
import { describe, expect, it } from 'vitest';
import { MEDIOS, aTinte, armarCaras } from '../app/src/edificios';

describe('el color de una ficha es el que se ve', () => {
  it('usa el color medio de las fotos', () => {
    const { fotos } = JSON.parse(readFileSync('app/public/texturas/edificios.json', 'utf8'));
    for (const [n, medio] of Object.entries(MEDIOS)) expect(fotos[n].medio, n).toBe(medio);
  });
  it('tinte por foto da el color pedido, y el blanco es la foto tal cual', () => {
    for (const [n, medio] of Object.entries(MEDIOS)) expect(aTinte(new Color('#6a5444'), `${n}-ventana`).multiply(new Color(medio)).getHexString(), n).toBe('6a5444');
    expect(aTinte(new Color('#8a6444'), 'tejuela').getHexString()).toBe('8a6444');
  });
  it('un color casi blanco sobre piedra o ladrillo es un tinte: no lava la pared', () => {
    for (const [c, t] of [['#fff8ee', 'piedra'], ['#d5f4ff', 'ladrillo-ventana']]) expect(aTinte(new Color(c), t).getHexString()).toBe(c.slice(1));
  });
  it('solo convierte los colores de la ficha', () => {
    const casa = (finales?: string[]) => ({
      origen: [0, 0],
      edificios: [{ id: '1', anillos: [[0, 0, 6, 0, 6, 5, 0, 5]], caras: [1, 1, 1, 1], piso: 100, fondo: 99, pisos: 2, alto: 2.9, muro: 'madera', bajo: 'revoque', color: '#8a6444', color_bajo: '#8a6444', techo: 'chapa', tinte: '#484e56', tejado: [], cierre: [], filo: [], finales }],
    });
    const rojo = (finales: string[] | undefined, textura: string) => armarCaras(casa(finales) as never).get(textura)!.col[0];
    expect(rojo(['#8a6444'], 'madera-ventana')).toBeGreaterThan(rojo(undefined, 'madera-ventana'));
    expect(rojo(['#112233'], 'madera-ventana')).toBe(rojo(undefined, 'madera-ventana'));
  });
});
