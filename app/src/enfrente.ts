import type { Pano } from './hospital';
import { tendido } from './hospital';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';

/** La cuadra de enfrente de la YPF, cruzando Koessler: el mapa la trae como terreno suelto y es de lo primero que se ve. x va al este y z al sur, en metros. */
export const ENFRENTE: Lugar = { en: [935, 420], frente: 180 };
const q = (...l: [number, number][]) => l.map(([e, n]) => [e - ENFRENTE.en[0], ENFRENTE.en[1] - n]) as Pano;
export const PATIOS_ENFRENTE: Pano[] = [q([859, 430.5], [940, 446], [944.6, 377.5], [880, 373]), q([940, 446], [1002, 457.5], [1018.5, 388], [944.6, 377.5]), q([944.6, 377.5], [1018.5, 388], [1019.5, 384], [944.6, 369.3])];
/** Hormigón, ripio, bloques y carpeta, como en patios.ts. */
const PISOS = [[0x8b887f, 0x86837b, 0x908d84], [0x7b776d, 0x827d72, 0x77736a], [0x7f7168, 0x857569, 0x7a6d65], [0x64645f, 0x686862, 0x60605c]];

export function enfrente(suelo: Suelo): Obra {
  const g = new Piezas();
  PATIOS_ENFRENTE.forEach((p, n) => {
    const nu = Math.round(Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) / 2.8), nv = Math.round(Math.hypot(p[3][0] - p[0][0], p[3][1] - p[0][1]) / 3), en = (u: number, v: number) => [0, 1].map((k) => (p[0][k] * (1 - u) + p[1][k] * u) * (1 - v) + (p[3][k] * (1 - u) + p[2][k] * u) * v) as [number, number];
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
      const lote = Math.floor(i / 4) * 7 + Math.floor((k + (Math.floor(i / 4) % 3) * 3) / 9) * 5 + n * 3, tonos = PISOS[lote % 4];
      tendido(g, tonos[(i * 5 + k * 3 + ((i * k) % 3)) % 3], suelo, [en(i / nu, k / nv), en((i + 1) / nu, k / nv), en((i + 1) / nu, (k + 1) / nv), en(i / nu, (k + 1) / nv)], 0.06, 3);
    }
  });
  return { gruesa: g, fina: new Piezas() };
}
