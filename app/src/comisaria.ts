import * as T from 'three';
import { ADORNOS } from './adornos';
import { tendido, type Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Caja, Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Comisaría 23 de la Policía del Neuquén, Belgrano 601 a 618, en la esquina con Perito Moreno: casa baja blanca de chapa y marcos azules, la puerta de madera
// sobre Belgrano (no hay ochava: la esquina es jardín), el galpón con portón de chapa y el paso techado al patio. La planta es la de OpenStreetMap (1271290609);
// lo demás sale de tres capturas de calle, solo miradas: anchos, alturas, el costado de Perito Moreno y el fondo son estimados. Origen en el vértice norte del
// frente: x corre a la derecha del que mira desde Belgrano (la casa va hacia -x), z negativa es hacia adentro. El cordón de Belgrano está cerca de z = 11.
export const COMISARIA: Lugar = { en: [223.6, 309.4], frente: 66.4 };
/** Lo que frena al caminar; el entrante es el paso al patio. */
export const PLANTA: [number, number][] = [[-41, 0], [-29.8, 0], [-29.8, -12], [-25.4, -12], [-25.4, 0], [0, 0], [0, -34.2], [-25.4, -34.2], [-25.4, -27.2], [-9.9, -27.2], [-9.9, -16.3], [-25.4, -16.3], [-25.4, -12.3], [-41, -12.3]];
/** La puerta: centro y ancho, en el frente (z = 0). */
export const PUERTA = { x: -3.05, ancho: 2 };
const FRENTE: Caja = [-25.4, 0, -16.3, 0], ALA: Caja = [-9.9, 0, -34.2, -14], FONDO: Caja = [-25.4, -9.9, -34.2, -27.2], GALPON: Caja = [-41, -29.8, -12.3, 0];
/** Los árboles del mapa sobre el cordón (x) y su cuadrado de tierra: el pedregullo los esquiva. */
const ALCORQUES = [-22.7, -17.3, -11.9];

const AZUL = 0x17399e, BLANCO = 0xeeede8, MARCO = 0xe4e4de, VIDRIO = 0x33475a, MADERA = 0x6e3f22, PARED = '#e9e8e2', CHAPA = '#4a6c96';

export function comisaria(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, pega, barra, vano, cornisa, cuatroAguas, muro } = maqueta(suelo, { alero: 0xdedcd4, canto: AZUL, marco: MARCO, vidrio: VIDRIO, techo: CHAPA });
  const p = new Piezas(), y = Math.min(piso(FRENTE), piso(GALPON)) - 0.03, ALTO = 3.45, V = 0.75;

  // ---------- la comisaría: tres cuerpos bajos con el mismo alero azul
  for (const c of [FRENTE, ALA, FONDO]) {
    muro('revoque', PARED, c, y - 1, y + ALTO); cuatroAguas(c, y + ALTO + 0.3, c === FRENTE ? 0.27 : 0.3, V);
    const [x0, x1, z0, z1] = [c[0] - V, c[1] + V, c[2] - V, c[3] + V];
    for (const [w, d, x, z] of [[x1 - x0, 0.1, (x0 + x1) / 2, z1], [x1 - x0, 0.1, (x0 + x1) / 2, z0], [0.1, z1 - z0, x0, (z0 + z1) / 2], [0.1, z1 - z0, x1, (z0 + z1) / 2]]) g.caja('pintado', w, 0.62, d, x, y + ALTO - 0.17, z, AZUL);
    cornisa([c[0] - 0.02, c[1] + 0.02, c[2] - 0.02, c[3] + 0.02], y + ALTO - 0.05);
  }
  /** Ventana de paños: marco claro, travesaño arriba y antepecho azul. */
  const ventana = (l: 's' | 'e' | 'n' | 'o', at: number, u: number, ancho: number, hojas = Math.max(2, Math.round(ancho / 0.75)), h = y + 1.05, alto = 1.8) => {
    vano(l, at, u, h, ancho, alto, hojas); pega(f, MARCO, l, at, u, h + alto * 0.7, ancho, 0.07, 0.05, 0.05); pega(g, AZUL, l, at, u, h - 0.2, ancho + 0.3, 0.09, 0.12);
  };
  const zocalo = (l: 's' | 'e', at: number, a: number, b: number) => pega(g, AZUL, l, at, (a + b) / 2, y - 0.3, b - a, 0.66, 0.03);
  const columna = (x: number, z: number) => g.caja('pintado', 0.2, ALTO + 0.1, 0.2, x, y - 0.1, z, AZUL);
  // el frente sobre Belgrano
  zocalo('s', 0, -25.4, -4.1); zocalo('s', 0, -2, 0);
  for (const x of [-25.3, -21.9, -17.3, -12.4, -9.2, -5.1]) columna(x, 0.08);
  columna(-0.15, V - 0.15);
  ventana('s', 0, -19.6, 3.9); ventana('s', 0, -14.85, 4.4); ventana('s', 0, -10.8, 2.7);
  ventana('s', 0, -5.95, 1.45, 2, y + 0.95, 1.4); ventana('s', 0, -1.4, 0.95, 2, y + 0.95, 1.4);
  // la puerta blanca de al lado
  pega(g, AZUL, 's', 0, -7.75, y - 0.03, 1.12, 2.45, 0.05); pega(g, BLANCO, 's', 0, -7.75, y, 0.96, 2.35, 0.08); pega(g, VIDRIO, 's', 0, -7.75, y + 1.35, 0.66, 0.8, 0.02, 0.08);
  // la puerta de madera, de dos hojas con vidrios chicos
  pega(g, 0x4a2a17, 's', 0, PUERTA.x, y - 0.03, PUERTA.ancho + 0.16, 2.48, 0.05); pega(g, MADERA, 's', 0, PUERTA.x, y, PUERTA.ancho, 2.4, 0.09);
  pega(f, 0x3a2012, 's', 0, PUERTA.x, y, 0.05, 2.4, 0.02, 0.09);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const u = PUERTA.x + s * (0.27 + i * 0.44); pega(f, 0x2c3238, 's', 0, u, y + 1.35, 0.34, 0.45, 0.02, 0.09); pega(f, 0x2c3238, 's', 0, u, y + 1.88, 0.34, 0.4, 0.02, 0.09); pega(f, 0x5a321b, 's', 0, u, y + 0.2, 0.34, 0.85, 0.02, 0.09); }
  for (const [u, h, w, a] of [[PUERTA.x + 0.45, 1.25, 0.28, 0.2], [PUERTA.x - 0.5, 1.6, 0.22, 0.3], [-4.55, 1.5, 0.45, 0.3], [-4.55, 1.1, 0.35, 0.3]]) pega(f, BLANCO, 's', 0, u, y + h, w, a, 0.02, u < -4 ? 0.05 : 0.11);
  ventana('s', 0, -4.55, 0.75, 1, y + 0.95, 1.4);
  // la visera azul sobre la entrada
  pega(g, AZUL, 's', 0, -4.4, y + 2.45, 7.4, 0.13, 0.5);
  // el pilar de piedra
  muro('piedra', '#8d8d88', [-1.05, -0.3, 0.35, 0.95], y - 0.5, y + 2.75);
  for (let i = 0; i < 6; i++) f.caja('pintado', 0.77, 0.03, 0.62, -0.675, y + 0.35 + i * 0.42, 0.65, 0xc9c6bc);
  // el costado de Perito Moreno, el fondo y el lado del paso
  zocalo('e', 0, -34.2, 0); for (const z of [-3.2, -8, -12.8, -18.5, -23.5, -29.5]) ventana('e', 0, z, 2.8); for (const z of [-0.15, -5.6, -10.4, -15.6, -21, -26.5, -34]) columna(0.08, z);
  for (const x of [-22, -16, -5]) ventana('n', x > -10 ? ALA[2] : FONDO[2], x, 1.6);
  ventana('o', FRENTE[0], -4, 0.9, 1, y + 1.3, 1); ventana('o', FRENTE[0], -9, 0.9, 1, y + 1.3, 1);

  // ---------- el galpón blanco y el paso techado
  muro('revoque', PARED, GALPON, y - 1, y + 6); muro('revoque', PARED, [-29.8, -25.4, -12.3, 0], y + 4.05, y + 6);
  muro('revoque', PARED, [-25.75, -25.4, -12.3, 0], y + 3.45, y + 4.05); // la pared del paso llega hasta la losa
  g.caja('pintado', 16.2, 0.14, 13, -33.2, y + 6, -6.15, 0x8d9093); g.caja('pintado', 16.3, 0.12, 0.3, -33.2, y + 6.12, 0.35, 0x3f4246);
  for (let x = -40.8; x < -25.4; x += 0.62) f.caja('pintado', 0.09, 0.1, 0.45, x, y + 5.9, 0.2, 0x6b6e72);
  for (const x of [-40.85, -35.4, -29.95, -25.55]) pega(g, 0xdcdbd5, 's', 0, x, x < -29 ? y - 0.3 : y + 4.05, 0.32, x < -29 ? 6.3 : 1.95, 0.1);
  pega(g, 0xd4d3cd, 's', 0, -33.2, y + 5.4, 15.6, 0.16, 0.14);
  for (const [u, w] of [[-38.15, 5], [-32.7, 4.9], [-27.75, 3.9]]) { vano('s', 0, u, y + 4.25, w, 0.95, 4); pega(f, MARCO, 's', 0, u, y + 4.7, w, 0.06, 0.05, 0.05); }
  // portón de chapa acanalada
  pega(g, 0x9da1a3, 's', 0, -33, y - 0.05, 4.75, 3.95, 0.05); pega(g, 0xd8dbda, 's', 0, -33, y, 4.6, 3.85, 0.08);
  for (let x = -35.15; x < -30.8; x += 0.27) pega(f, 0xb9bdbe, 's', 0, x, y, 0.06, 3.85, 0.03, 0.08);
  // las dos puertas chicas
  pega(g, 0x7a2f28, 's', 0, -39.2, y, 1.7, 2.35, 0.05); pega(g, BLANCO, 's', 0, -39.65, y + 0.05, 0.62, 2.2, 0.03, 0.05); pega(g, AZUL, 's', 0, -38.75, y + 0.5, 0.65, 1.35, 0.03, 0.05);
  pega(g, 0x9da1a3, 's', 0, -36.2, y - 0.03, 1.4, 2.42, 0.04); pega(g, BLANCO, 's', 0, -36.2, y, 1.28, 2.35, 0.07);
  // dentro del paso: franja azul, lámpara y una ventanita
  for (const [l, at] of [['e', -29.8], ['o', -25.75]] as const) { pega(g, AZUL, l, at, -6.15, y + 2.9, 12.3, 0.2, 0.02); pega(g, VIDRIO, l, at, -5, y + 1.5, 0.5, 0.6, 0.03); }
  g.caja('pintado', 0.3, 0.12, 0.3, -27.6, y + 3.9, -3, 0xf2e6c0);
  // el paredón azul del límite sur
  muro('revoque', '#2b55b5', [-46.6, -41, -0.35, -0.1], y - 1, y + 2.2); g.caja('pintado', 0.4, 2.9, 0.4, -46.7, y - 0.4, -0.22, 0x8a8a84);

  // ---------- antenas sobre el techo
  for (const [x, z, h] of [[-3.5, -9, 10.5], [-1.8, -13, 8.6]]) {
    barra(g, 0x8b9094, [x, y + 3.6, z], [x, y + h, z], 0.08);
    for (let i = 0; i < 3; i++) { const q = y + h - 0.15 - i * 0.55; barra(f, 0x8b9094, [x - 0.9 + i * 0.15, q, z], [x + 0.9 - i * 0.15, q, z], 0.035); for (const s of [-0.7, -0.35, 0, 0.35, 0.7]) barra(f, 0x8b9094, [x + s, q, z - 0.28], [x + s, q, z + 0.28], 0.02); }
    for (const [a, b] of [[-2.4, 1.5], [2.4, -1.5]]) barra(f, 0x55585a, [x, y + h - 1.4, z], [x + a, y + 4, z + b], 0.012);
  }

  jardin(g, f, p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Vereda, entrada, jardín de la esquina, canteros, carteles de pie, faroles, mástil y el móvil. */
function jardin(g: Piezas, f: Piezas, p: Piezas, suelo: Suelo) {
  const rect = (x0: number, x1: number, z0: number, z1: number): Pano => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], SUBE = 0.17;
  const baldosas = (x0: number, x1: number, z0: number, z1: number, color: number, lado: number, sube = SUBE) => {
    if (x1 - x0 < 0.05) return;
    tendido(p, 0x6c6a66, suelo, rect(x0, x1, z0, z1), sube - 0.008, 2);
    const nu = Math.max(1, Math.round((x1 - x0) / lado)), nv = Math.max(1, Math.round((z1 - z0) / lado)), a = (x1 - x0) / nu, b = (z1 - z0) / nv;
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) tendido(p, new T.Color(color).multiplyScalar(0.93 + 0.12 * azarDe(i * 7 + Math.round(x0), k * 3 + Math.round(z0))).getHex(), suelo, rect(x0 + i * a + 0.008, x0 + (i + 1) * a - 0.008, z0 + k * b + 0.008, z0 + (k + 1) * b - 0.008), sube, 2);
  };
  const pasto = (x0: number, x1: number, z0: number, z1: number) => {
    tendido(p, 0x5f8434, suelo, rect(x0, x1, z0, z1), SUBE + 0.006, 1.5);
    for (let i = 0, n = Math.round((x1 - x0) * (z1 - z0) * 5); i < n; i++) { const x = x0 + (x1 - x0) * azarDe(i, Math.round(x0 * 9)), z = z0 + (z1 - z0) * azarDe(i + 7, Math.round(z0 * 11) + 3), h = suelo(x, z) + SUBE; for (let k = 0; k < 3; k++) f.suma('pintado', new T.ConeGeometry(0.012, 0.07 + 0.06 * azarDe(i, k + 9), 3).translate(0, 0.045, 0).rotateZ((k - 1) * 0.55).rotateY(azarDe(i, 2) * 6.3).translate(x, h, z), [0x6f9438, 0x7ca241, 0x658a33, 0x9a9a45][i % 4]); }
  };
  // vereda de Belgrano (rojiza y gris), pedregullo contra el cordón y la de Perito Moreno
  baldosas(-25.4, -5.2, 4.2, 7.4, 0x9a8a82, 0.6); baldosas(-5.2, -1.3, 4.2, 7.4, 0x8d837c, 0.5); baldosas(-1.3, 7, 4.2, 7.4, 0x9a8a82, 0.6);
  baldosas(7, 10.1, -34.2, 7.4, 0x968982, 0.62); baldosas(-4.6, -1.6, 7.4, 10.6, 0x928d85, 0.75);
  const pedregullo = (x0: number, x1: number) => {
    tendido(p, 0x7d776d, suelo, rect(x0, x1, 7.4, 10.5), SUBE - 0.01, 1.5);
    for (let i = 0, n = Math.round((x1 - x0) * 22); i < n; i++) { const x = x0 + (x1 - x0) * azarDe(i, 11 + Math.round(x0)), z = 7.5 + 2.9 * azarDe(i + 3, 17); f.suma('pintado', new T.IcosahedronGeometry(0.03 + 0.025 * azarDe(i, 5), 0).scale(1, 0.55, 1).translate(x, suelo(x, z) + SUBE, z), [0x9b958a, 0x6c675f, 0xb0a99c][i % 3]); }
  };
  let desde = -25.4;
  for (const x of ALCORQUES) { pedregullo(desde, x - 0.75); tendido(p, 0x54503a, suelo, rect(x - 0.75, x + 0.75, 7.4, 9), SUBE - 0.02, 1.5); desde = x + 0.75; }
  pedregullo(desde, -4.6); pedregullo(-1.6, 7);
  // la entrada del galpón: hormigón hasta el cordón
  baldosas(-41, -25.4, 0, 10.5, 0x8f8b84, 2.6);
  // el camino a la puerta, con sus bordes azules
  baldosas(-4.9, -1.5, 0, 4.2, 0x86827a, 0.55, SUBE + 0.01);
  const borde = (x0: number, x1: number, z0: number, z1: number, alto: number) => g.caja('pintado', x1 - x0, alto, z1 - z0, (x0 + x1) / 2, suelo((x0 + x1) / 2, (z0 + z1) / 2) + 0.05, (z0 + z1) / 2, AZUL);
  borde(-5.1, -4.9, 0.3, 4.1, 0.32); borde(-1.5, -1.3, 1.1, 4.1, 0.22);
  // jardines: el del frente, el de la punta y el costado
  pasto(-25.4, -5.1, 0, 4.2); pasto(-1.3, 7, 0, 4.2); pasto(0, 7, -34.2, 0);
  borde(-20.5, -12.8, 3.85, 4.15, 0.45); borde(-11.1, -5.2, 3.85, 4.15, 0.45); borde(-20.5, -20.25, 0.4, 3.85, 0.3);
  for (let x = -20; x < -6; x += 1.9) if (x < -13 || x > -11) f.caja('pintado', 0.5, 0.14, 0.02, x + azarDe(Math.round(x), 4), suelo(x, 4.2) + 0.25, 4.16, 0xd8d8d2); // la pintura saltada
  for (const x of [-25, -16, -7]) for (let i = 0; i < 4; i++) g.caja('pintado', 0.3, 0.03, 0.2, 1.2 + i * 0.05, suelo(1.2, x / 3) + SUBE, x / 3 - i * 0.5, 0x9b968c);

  const en = (x: number, z: number, giro = 0) => new T.Matrix4().makeRotationY(giro).setPosition(x, suelo(x, z) + SUBE, z);
  /** Arbusto redondeado; `color` de las hojas y `pintas` sueltas. */
  const arbusto = (x: number, z: number, r: number, color: number, pintas?: number) => {
    const h = suelo(x, z) + SUBE;
    for (let i = 0; i < 7; i++) { const a = i * 0.9, k = i ? 0.55 : 0; g.suma('pintado', new T.IcosahedronGeometry(r * (i ? 0.62 : 0.9), 1).translate(x + Math.cos(a) * r * k, h + r * (0.75 + 0.35 * azarDe(i, Math.round(x * 5))), z + Math.sin(a) * r * k), new T.Color(color).multiplyScalar(i % 2 ? 1 : 0.82).getHex()); }
    if (pintas) for (let i = 0; i < 40; i++) f.suma('pintado', new T.IcosahedronGeometry(0.06, 0).translate(x + (azarDe(i, 1) - 0.5) * r * 2.1, h + r * (0.4 + 1.5 * azarDe(i, 2)), z + (azarDe(i, 3) - 0.5) * r * 2.1), pintas);
  };
  arbusto(3.7, 2.6, 0.85, 0x7a4632, 0xa85a36); arbusto(1.2, 1.3, 0.35, 0x4f6b30, 0xb8742e); arbusto(2.4, 0.6, 0.3, 0x3f5c2c); arbusto(0.3, 3.3, 0.3, 0x8a6a30, 0xc99a3a);
  arbusto(2.8, -4.5, 0.45, 0x4f6b30); arbusto(3.2, -15, 0.55, 0x5d7a36); arbusto(-23.6, 1.6, 0.55, 0x6d7d5a); arbusto(-18.2, 1.2, 0.5, 0x4a5f34); arbusto(-13.8, 1.4, 0.4, 0x8a7a34, 0xd0a23c);

  g.incluir(ADORNOS.abeto.modelo({ alto: 10.5 }), en(-21.6, 2.3));
  for (const [x, z] of [[0.9, 2.9], [-10.3, 2.6], [-16.2, 2.6], [3.2, -6], [3.4, -12.5], [3.6, -21]]) g.incluir(ADORNOS['farol-jardin'].modelo(), en(x, z));
  g.incluir(ADORNOS.mastil.modelo({ alto: 11 }), en(5.2, 2.2));
  g.incluir(ADORNOS.ermita.modelo(), en(-6.3, 2.4));
  // el cartel de madera: dos postes redondeados y el tablero (las letras van en cartelesComisaria)
  { const x = -8.6, z = 2.5, h = suelo(x, z) + SUBE; for (const s of [-1, 1]) g.suma('pintado', new T.CylinderGeometry(0.1, 0.11, 1.95, 9).translate(x + s * 1.22, h + 0.95, z), 0x7a3f22); g.caja('pintado', 2.3, 1.3, 0.1, x, h + 0.42, z, 0x6b2f22); g.caja('pintado', 2.55, 0.09, 0.14, x, h + 1.72, z, 0x7a3f22); }
  // el pilar blanco del buzón, con su caño
  { const x = -19.4, z = 3.3, h = suelo(x, z); g.caja('pintado', 0.75, 2.4, 0.6, x, h, z, 0xe6e4dc); g.suma('pintado', new T.ConeGeometry(0.55, 0.22, 4).rotateY(Math.PI / 4).translate(x, h + 2.5, z), 0xd2d0c8); f.caja('pintado', 0.24, 0.36, 0.03, x, h + 1.4, z + 0.31, 0x24262a); f.caja('pintado', 0.18, 0.1, 0.035, x, h + 1.45, z + 0.315, 0xb02a24); g.suma('pintado', new T.CylinderGeometry(0.035, 0.045, 3.2, 7).translate(x, h + 4.1, z), 0xc9ccce); }
  // postes pintados de azul en la punta, y los amarillos de la entrada de autos
  for (const [x, z, alto] of [[6.55, 3.6, 2.2], [6.7, 6.4, 2.6]]) g.caja('pintado', 0.34, alto, 0.34, x, suelo(x, z), z, 0x2b55b5);
  for (const [x, z] of [[-40.6, 2.6], [-35.4, 2.2], [-30.3, 2.2]]) g.suma('pintado', new T.CylinderGeometry(0.06, 0.06, 1.1, 8).translate(x, suelo(x, z) + SUBE + 0.55, z), 0xd6b52a);
  // cartel de estacionamiento reservado
  { const x = -9.6, z = 8.3, h = suelo(x, z); g.suma('pintado', new T.CylinderGeometry(0.035, 0.035, 2.4, 7).translate(x, h + 1.2, z), 0x9a9da0); g.caja('pintado', 0.34, 0.55, 0.04, x, h + 2.05, z, 0xf2f2ee); f.suma('pintado', new T.TorusGeometry(0.1, 0.025, 6, 16).translate(x, h + 2.4, z + 0.03), 0x1c49b0); }
  movil(g, f, -38, 3.4, suelo(-38, 3.4) + SUBE);
}

/** La camioneta policial, estacionada de trompa al galpón. */
function movil(g: Piezas, f: Piezas, x: number, z: number, h: number) {
  const B = 0xeeeeea;
  g.caja('pintado', 1.9, 0.55, 5, x, h + 0.42, z, B); g.caja('pintado', 1.82, 0.72, 2.1, x, h + 0.95, z - 0.35, B); g.caja('pintado', 1.86, 0.42, 1.85, x, h + 1.12, z - 0.35, 0x25323d);
  g.caja('pintado', 1.66, 0.1, 1.75, x, h + 1.66, z - 0.35, B); g.caja('pintado', 1.92, 0.14, 5.04, x, h + 0.55, z, 0x1f2a44);
  for (const [dx, c] of [[-0.35, 0x1d4fd0], [0.35, 0xc8261e]] as const) g.caja('pintado', 0.55, 0.14, 0.26, x + dx, h + 1.76, z - 0.35, c);
  for (const s of [-1, 1]) for (const t of [-1.65, 1.6]) { g.suma('pintado', new T.CylinderGeometry(0.4, 0.4, 0.26, 14).rotateZ(Math.PI / 2).translate(x + s * 0.88, h + 0.4, z + t), 0x17181a); f.suma('pintado', new T.CylinderGeometry(0.21, 0.21, 0.28, 10).rotateZ(Math.PI / 2).translate(x + s * 0.89, h + 0.4, z + t), 0xaeb2b5); }
  for (const s of [-1, 1]) { f.caja('pintado', 0.34, 0.16, 0.03, x + s * 0.65, h + 0.72, z + 2.51, 0xb02a24); f.caja('pintado', 0.34, 0.16, 0.03, x + s * 0.65, h + 0.72, z - 2.51, 0xf6f0d0); }
}

/** Los carteles, en letras comunes; el escudo es uno genérico, no el oficial. */
export function cartelesComisaria(y: number): T.Group {
  const g = new T.Group();
  const lienzo = (ancho: number, alto: number) => { const l = document.createElement('canvas'); l.width = 512; l.height = Math.round((512 * alto) / ancho); return l; };
  const pon = (l: HTMLCanvasElement, ancho: number, alto: number, x: number, h: number, z: number, giro = 0, hueco = false) => {
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map, alphaTest: hueco ? 0.4 : 0 })); q.position.set(x, y + h, z); q.rotation.y = giro; g.add(q);
  };
  /** Cartel blanco de la policía: franja a cuadros arriba y abajo y los renglones. */
  const policia = (lineas: string[], ancho: number, alto: number, x: number, h: number, z: number) => {
    const l = lienzo(ancho, alto), c = l.getContext('2d')!; c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, 512, l.height);
    for (let i = 0; i < 11; i++) { c.fillStyle = '#17399e'; c.fillRect(20 + i * 44, 8, 30, l.height * 0.09); c.fillRect(20 + i * 44, l.height * 0.91 - 8, 30, l.height * 0.09); }
    const paso = (l.height * 0.7) / lineas.length; c.fillStyle = '#152447'; c.textAlign = 'center'; c.textBaseline = 'middle';
    lineas.forEach((t, i) => { c.font = `italic 800 ${Math.round(paso * 0.82)}px Arial, sans-serif`; c.fillText(t, 256, l.height * 0.16 + paso * (i + 0.5), 480); });
    pon(l, ancho, alto, x, h, z);
  };
  policia(['POLICÍA', 'COMISARÍA N°23', 'SAN MARTÍN DE LOS ANDES'], 2.05, 0.7, -6.3, 2.98, 0.06);
  policia(['POLICÍA', 'OFICINA DE', 'ANTECEDENTES'], 2.4, 1.1, -23.6, 1.75, 0.06);
  policia(['POLICÍA', 'INVESTIGACIONES'], 2.4, 0.95, -37.9, 3.25, 0.13);
  { const l = lienzo(1, 1), c = l.getContext('2d')!; c.fillStyle = '#f1efe6'; c.beginPath(); c.arc(256, 256, 250, 0, 7); c.fill(); c.strokeStyle = '#17399e'; c.lineWidth = 34; c.stroke(); c.fillStyle = '#17399e'; c.beginPath(); c.moveTo(150, 140); c.lineTo(362, 140); c.lineTo(340, 330); c.lineTo(256, 400); c.lineTo(172, 330); c.fill(); c.fillStyle = '#d9b23a'; c.beginPath(); c.arc(256, 250, 62, 0, 7); c.fill(); pon(l, 0.62, 0.62, -3.05, 2.95, 0.06, 0, true); }
  { const l = lienzo(2.2, 1.2), c = l.getContext('2d')!, a = l.height; c.fillStyle = '#6b2f22'; c.fillRect(0, 0, 512, a); c.strokeStyle = '#e8dcc0'; c.lineWidth = 4; c.strokeRect(8, 8, 496, a - 16); c.fillStyle = '#f2e9d2'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [t, k, q] of [['POLICÍA DEL NEUQUÉN', 0.17, 0.13], ['COMISARÍA', 0.42, 0.24], ['23ª', 0.66, 0.24], ['SAN MARTÍN DE LOS ANDES', 0.87, 0.11]] as const) { c.font = `800 ${Math.round(a * q)}px Georgia, serif`; c.fillText(t, 256, a * k, 480); }
    pon(l, 2.2, 1.2, -8.6, 1.02, 2.56); }
  // el rótulo de la camioneta, a los dos costados
  for (const s of [-1, 1]) { const l = lienzo(2, 0.36), c = l.getContext('2d')!; c.fillStyle = '#1f2a44'; c.font = `900 ${Math.round(l.height * 0.86)}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POLICÍA', 256, l.height / 2); pon(l, 2, 0.36, -38 + s * 0.965, 0.82, 3.6, (s * Math.PI) / 2, true); }
  return g;
}
