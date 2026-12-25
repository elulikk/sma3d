import * as T from 'three';
import { Piezas } from './piezas';
import type { Obra, Suelo } from './singulares';
import { azarDe } from './suelos';
import { PLAYA, caja, manto } from './ypf';

// Al lado de la YPF, sobre Koessler: gomerías con sus entradas de auto, no un baldío. Lo contó el usuario; sin foto, así que va simple y sin nombre.
// Todo en metros del lugar YPF (ypf.ts): x negativo se aleja del cruce y +z va hacia la calle.

/** Todo lo que lleva piso duro: del cordón de Koessler al fondo de los galpones. */
export const PLAYON = { x0: -92, x1: PLAYA.x0 - 0.2, z0: -56, z1: 3.6 };
/** El fondo de la YPF, detrás del local, también de ripio. */
export const TRASTIENDA = { x0: PLAYON.x1, x1: 12, z0: -56, z1: -14.2 };
/** Hasta dónde llega el hormigón; más atrás es ripio apisonado. La vereda va de `vereda` al cordón. */
const FONDO = -35, VEREDA = 1.2;
/** El frente libre del galpón 1429056589, en x, y su línea. */
export const GALPON = { x0: -34.4, x1: -23.2, z: -14.62 };
/** Entradas de auto que cortan la vereda: centro y ancho. */
export const ENTRADAS = [[-20.5, 6], [-29, 9], [-49, 7], [-64, 9], [-80, 7]] as const;
const PORTONES = [-26, -30.6];

const cubiertas = (p: Piezas, x: number, y: number, z: number, cuantas: number) => {
  for (let i = 0; i < cuantas; i++) p.suma('pintado', new T.TorusGeometry(0.24, 0.1, 6, 12).rotateX(Math.PI / 2).translate(x + 0.03 * Math.sin(i * 5 + x), y + 0.1 + i * 0.19, z), i % 2 ? 0x202224 : 0x2a2c2e);
};

export function gomeria(suelo: Suelo): Obra {
  const g = new Piezas(), f = new Piezas(), { x0, x1, z0, z1 } = PLAYON;
  // paños de hormigón gastado con sus juntas; atrás, ripio en paños más grandes y sin junta
  const panos = (za: number, zb: number, lado: number, tonos: number[], junta: number, x0: number = PLAYON.x0, x1: number = PLAYON.x1) => {
    const nx = Math.round((x1 - x0) / lado), nz = Math.round((zb - za) / lado), ax = (x1 - x0) / nx, az = (zb - za) / nz;
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) manto(g, tonos[Math.floor(azarDe(i, k) * tonos.length)], suelo, x0 + i * ax + junta, x0 + (i + 1) * ax - junta, za + k * az + junta, za + (k + 1) * az - junta, 0.07);
  };
  manto(g, 0x6f6d68, suelo, x0, x1, FONDO, VEREDA, 0.03);
  panos(FONDO, VEREDA, 5, [0x96938b, 0x8e8b84, 0x9d9a92, 0x88857e], 0.02);
  panos(z0, FONDO, 4, [0x8f8a80, 0x8b867c, 0x938e84], 0);
  panos(TRASTIENDA.z0, TRASTIENDA.z1, 4, [0x8f8a80, 0x8b867c, 0x938e84], 0, TRASTIENDA.x0, TRASTIENDA.x1);
  // vereda, cortada por las entradas de auto
  const cortes = [...ENTRADAS].map(([c, a]) => [c - a / 2, c + a / 2]).sort((a, b) => a[0] - b[0]); let x = x0;
  for (const [a, b] of [...cortes, [x1, x1]]) { if (a > x) manto(g, 0xa9a297, suelo, x, a, VEREDA, z1, 0.16); if (b > a) manto(g, 0x84817a, suelo, a, b, VEREDA, z1, 0.08); x = b; }
  for (const [c, a] of ENTRADAS) for (const s of [-1, 1]) manto(f, 0xd2a92a, suelo, c + (s * a) / 2 - 0.09, c + (s * a) / 2 + 0.09, VEREDA, z1, 0.18, 1);

  // el galpón: dos portones abiertos, el dintel del cartel, cubiertas apiladas y el compresor
  const { z } = GALPON, y = Math.min(suelo(GALPON.x0, z), suelo(GALPON.x1, z)) + 0.07;
  caja(g, 0xd9d5cb, GALPON.x1 - GALPON.x0, 3.75, 0.12, (GALPON.x0 + GALPON.x1) / 2, y, z + 0.02);
  for (const c of PORTONES) {
    caja(g, 0x15181b, 3.6, 2.9, 0.1, c, y, z + 0.08); caja(g, 0x7f868b, 3.7, 0.42, 0.26, c, y + 2.75, z + 0.12); // la cortina, enrollada arriba
    for (const s of [-1, 1]) caja(g, 0x7f868b, 0.12, 2.9, 0.2, c + s * 1.84, y, z + 0.1);
    caja(f, 0xb5402f, 0.5, 1.1, 0.1, c + 1.1, y + 0.02, z + 0.12); caja(f, 0x5d6266, 1.3, 0.1, 0.1, c - 0.5, y + 1.5, z + 0.12);
  }
  for (const [dx, n] of [[-28.3, 6], [-28.3 + 0.72, 4], [-33.2, 7], [-33.2 + 0.4, 0], [-23.7, 5]] as const) if (n) cubiertas(g, dx, suelo(dx, z + 0.6) + 0.07, z + 0.6, n);
  return { gruesa: g, fina: f };
}

/** El rubro, sin marca ni nombre. */
export function cartelGomeria(suelo: Suelo): T.Mesh {
  const l = document.createElement('canvas'); l.width = 512; l.height = 64; const c = l.getContext('2d')!;
  c.fillStyle = '#e8c23a'; c.fillRect(0, 0, 512, 64); c.fillStyle = '#1b1d1f'; c.font = 'bold 48px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GOMERÍA', 256, 35);
  const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const m = new T.Mesh(new T.PlaneGeometry(4.6, 0.575), new T.MeshLambertMaterial({ map })), { x0, x1, z } = GALPON; // el plano mira a +z, a la calle
  m.position.set(-28.3, Math.min(suelo(x0, z), suelo(x1, z)) + 3.52, z + 0.27); return m;
}
