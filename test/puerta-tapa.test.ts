import { describe, expect, it } from 'vitest';
import { armarCasa, RASGO } from '../app/src/casas-rasgos';

const casa = {
  id: '1', anillos: [[0, 0, 6, 0, 6, 5, 0, 5]], caras: [1, 1, 1, 1], piso: 100, fondo: 99.8, pisos: 1, alto: 2.9,
  muro: 'revoque', bajo: 'revoque', color: '#efe6d2', techo: 'chapa', tinte: '#484e56', tejado: [], cierre: [], filo: [],
};
const muros = (bits: number) => { let n = 0; armarCasa(casa as never, [0, 1.5, bits, -1], (t) => { if (t === 'revoque') n++; }); return n; };

describe('puerta donde no había paño libre', () => {
  it('tapa con muro la ventana que queda detrás', () => {
    expect(muros(RASGO.tapa)).toBe(muros(0) + 1);
  });
});
