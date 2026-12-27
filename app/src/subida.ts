import * as T from 'three';
import type { Cerco, Cosa } from './ediciones';
import { Piezas } from './piezas';
import type { Fotos } from './maqueta';
import { maqueta } from './maqueta';
import type { Lugar, Obra, Suelo } from './singulares';
import type { TipoCerco } from './cercos';

// La subida al cementerio por Perito Moreno, del puente a Los Pañiles: muros y cercos de las dos veredas, cordones, veredas, ripio y sendas.
// Sale de capturas de calle, solo miradas. Las medidas son a ojo. `s`: metros subidos; `o`: metros desde el eje, positivo a la izquierda (norte).
export const EJE: [number, number][] = [[789, 578], [821, 590], [867, 610], [908, 628], [955, 649], [1018, 677], [1067, 698], [1166, 741], [1227, 768], [1259, 787]];
export function punto(s: number, o: number): [number, number] {
  let k = 0, l = 0;
  for (; ; k++) { l = Math.hypot(EJE[k + 1][0] - EJE[k][0], EJE[k + 1][1] - EJE[k][1]); if (s <= l || k === EJE.length - 2) break; s -= l; }
  const ux = (EJE[k + 1][0] - EJE[k][0]) / l, uy = (EJE[k + 1][1] - EJE[k][1]) / l;
  return [Math.round((EJE[k][0] + ux * s - uy * o) * 10) / 10, Math.round((EJE[k][1] + uy * s + ux * o) * 10) / 10];
}
type Tramo = [desde: number, hasta: number, o: number, tipo: TipoCerco, alto: number, color: string];
const MADERA = '#8a5236', CREMA = '#e9e3cf', PIEDRAS = '#d8cfc0';
const TRAMOS: Tramo[] = [
  // derecha, subiendo: el complejo blanco, el baldío, el cerco del cementerio y su paredón
  [58, 100, -9.2, 'revoque', 1.7, '#f1eee6'], [101, 118, -9, 'tela', 1.5, '#5a5c60'], [119, 134, -9, 'revoque', 1.6, '#e6ddcc'],
  [136, 258, -8.1, 'horizontales', 2, MADERA], [260, 396, -8.1, 'tapial', 2.4, CREMA], [418, 436, -8.6, 'piedra', 0.9, PIEDRAS], [437, 470, -8.8, 'ligustro', 1.8, '#5f8f42'],
  // izquierda: muro de piedra, cercos de las casas y los palos parados
  [100, 118, 8.6, 'alambre', 1.1, '#5a4230'], [122, 245, 7.8, 'piedra', 1.15, PIEDRAS], [256, 278, 8.2, 'piedra', 1.4, '#b9b9bd'], [280, 297, 8.2, 'revoque', 1.3, '#b56f4c'],
  [308, 345, 8.4, 'alambre', 1.2, '#7b6a55'], [348, 396, 8, 'piedra', 0.9, PIEDRAS], [416, 450, 8.2, 'testeros', 1.1, '#9a9184'], [453, 500, 8.4, 'piedra', 0.8, PIEDRAS],
];
/** Portones, por el `desde` de su tramo. */
const PORTONES: Record<number, { en: number; ancho: number; hoja: boolean }> = { 58: { en: 30, ancho: 3, hoja: true }, 119: { en: 8, ancho: 3, hoja: true }, 136: { en: 12, ancho: 3.2, hoja: true }, 280: { en: 8, ancho: 2.6, hoja: true } };
export const CERCOS_SUBIDA: Cerco[] = TRAMOS.map(([a, b, o, tipo, alto, color], i) => {
  const puntos = [punto(a, o)]; let s = 0;
  for (let k = 0; k < EJE.length - 1; k++) { if (s > a + 1 && s < b - 1) puntos.push(punto(s, o)); s += Math.hypot(EJE[k + 1][0] - EJE[k][0], EJE[k + 1][1] - EJE[k][1]); }
  puntos.push(punto(b, o));
  const porton = PORTONES[a];
  return { id: `subida-${i}`, puntos, tipo, alto, color, ...(porton ? { porton: { lado: 0, ...porton } } : {}) };
});

export const SUBIDA: Lugar = { en: [1010, 670], frente: 180 };
const aca = ([e, n]: [number, number]): [number, number] => [e - SUBIDA.en[0], SUBIDA.en[1] - n];
/** Bocacalles de la izquierda: ahí no van cordón ni vereda. */
const CRUCES: [number, number][] = [[77, 93], [244, 256], [297, 308], [403, 419]];
const RIPIO = 0x9c8f7c, VEREDA = 0xaaa297, CORDON = 0xc4c0b6, PINTURA = 0xe8e8e4;

export function subida(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m } = maqueta(suelo, {}), piso = new Piezas();
  const en = (s: number, o: number, sube: number): number[] => { const [x, z] = aca(punto(s, o)); return [x, suelo(x, z) + sube, z]; };
  const paño = (p: Piezas, color: number, a: number[], b: number[], c: number[], d: number[]) => {
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); q.computeVertexNormals(); p.suma('pintado', q, color);
  };
  /** Una faja entre dos distancias al eje (`o0` < `o1`), siguiendo el terreno. */
  const faja = (s0: number, s1: number, o0: number, o1: number, sube: number, color: number) => {
    for (let s = s0; s < s1 - 0.01; s += 2) { const t = Math.min(s1, s + 2); for (let o = o0; o < o1 - 0.01; o += 1.5) { const p = Math.min(o1, o + 1.5); paño(piso, color, en(s, o, sube), en(t, o, sube), en(t, p, sube), en(s, p, sube)); } }
  };
  const lado = (s0: number, s1: number, o: 1 | -1, hasta: number, color: number) => {
    let s = s0;
    for (const [a, b] of [...(o > 0 ? CRUCES : []), [s1, s1]]) {
      if (a > s) {
        const t = Math.min(a, s1); faja(s, t, o > 0 ? 6.25 : -hasta, o > 0 ? hasta : -6.25, 0.17, color);
        for (let u = s; u < t - 0.01; u += 2) { const v = Math.min(t, u + 2), i = 6 * o, j = 6.25 * o, [p, q] = o > 0 ? [u, v] : [v, u]; paño(g, CORDON, en(p, i, 0.22), en(q, i, 0.22), en(q, j, 0.22), en(p, j, 0.22)); paño(g, CORDON, en(q, i, 0), en(q, i, 0.22), en(p, i, 0.22), en(p, i, 0)); }
      }
      s = Math.max(s, b);
    }
  };
  lado(58, 134, -1, 8.9, VEREDA); // la vereda del complejo y el baldío
  lado(136, 396, -1, 8, RIPIO); // ripio donde estacionan, contra el cementerio
  lado(398, 500, -1, 8.4, RIPIO);
  lado(96, 396, 1, 7.5, RIPIO); lado(398, 505, 1, 7.8, RIPIO);
  // las sendas peatonales
  for (const s of [236, 294]) for (let o = -5.4; o < 5.2; o += 1.1) faja(s, s + 2.6, o, o + 0.55, 0.035, PINTURA);
  return { gruesa: g, fina: f, fotos: m, piso, y: 0 };
}

/** Los abedules en la vereda, del lado de la calle de la cerca (-8,1), y unos cipreses detrás, en lo alto del paredón. */
export const ARBOLES_SUBIDA: Cosa[] = Array.from({ length: 22 }, (_, i): Cosa => {
  const s = i < 13 ? (i === 1 ? 154 : 142 + i * 9) : 266 + (i - 13) * 15, verde = i >= 13 && i % 3 === 0;
  return { id: `subida-arbol-${i}`, clase: 'arbol', tipo: verde ? 'conifera' : 'abedul', a: { en: punto(s, verde ? -9.6 : -7.2), giro: 0, alto: verde ? 10 : 9 + ((i * 7) % 5) * 0.8, copa: verde ? 4 : 2.9, azar: ((i * 37) % 100) / 100 } };
});
