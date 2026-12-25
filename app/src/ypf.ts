import * as T from 'three';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';

// La estación de San Martín y Curruhuinca, lo primero que se ve al entrar al juego. Sale de una captura de la calle (solo mirada) y de los puntos
// de OpenStreetMap: el surtidor adelante, el café y los baños atrás, y la calle de servicio en el medio. Las medidas son estimadas.
// x corre a la derecha del que la mira desde Koessler (hacia el cruce) y +z va hacia la calle. El local del fondo lo arma edificios.ts ('ypf-koessler').
export const YPF: Lugar = { en: [909.4, 344.3], frente: 349.6 };
/** Media planta del techo a lo largo, su fondo, la altura de abajo y la de la cenefa. */
export const ALERO = { medio: 12.5, fondo: 15.6, bajo: 4.9, cenefa: 1.15 };
/** La playa de hormigón: del cordón de Koessler al frente del local. */
export const PLAYA = { x0: -16, x1: 13, z0: -14, z1: 4 };
/** El frente del local, en z, y sus dos puntas en x. */
export const LOCAL = { z: -14, x0: -10, x1: 10 };
/** El tótem chico: dónde va y a qué altura arranca la tabla. */
export const TOTEM = { x: -14.6, z: 3, alto: 4.6 };
const COLUMNAS = [-8.6, -3.3, 2, 7.3], FILAS = [-1.7, -6.9];
const AZUL = 0x1c4fa3, BLANCO = 0xf1f0ea, AMARILLO = 0xe0b423, GRIS = 0x8f9499, OSCURO = 0x23272b;

export const caja = (p: Piezas, color: T.ColorRepresentation, ancho: number, alto: number, fondo: number, x: number, y: number, z: number) => p.caja('pintado', ancho, alto, fondo, x, y, z, color);
const tubo = (p: Piezas, color: T.ColorRepresentation, radio: number, alto: number, x: number, y: number, z: number, caras = 8) => p.suma('pintado', new T.CylinderGeometry(radio, radio, alto, caras).translate(x, y + alto / 2, z), color);
/** Paño acostado que sigue el terreno, `sube` metros por encima. */
export function manto(p: Piezas, color: number, suelo: Suelo, x0: number, x1: number, z0: number, z1: number, sube: number, paso = 2) {
  const nx = Math.max(1, Math.round((x1 - x0) / paso)), nz = Math.max(1, Math.round((z1 - z0) / paso));
  const g = new T.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), q = g.getAttribute('position');
  for (let i = 0; i < q.count; i++) q.setY(i, suelo(q.getX(i), q.getZ(i)) + sube);
  g.computeVertexNormals(); p.suma('pintado', g, color);
}

/** Surtidor de dos caras: cuerpo blanco, base y remate azules, pantallas, picos y mangueras. */
export function surtidor(g: Piezas, f: Piezas, x: number, y: number, z: number, azul: T.ColorRepresentation = AZUL, blanco: T.ColorRepresentation = BLANCO) {
  caja(g, azul, 0.92, 0.34, 0.56, x, y, z); caja(g, blanco, 0.88, 1.2, 0.52, x, y + 0.34, z); caja(g, azul, 0.96, 0.36, 0.6, x, y + 1.54, z);
  for (const s of [-1, 1]) {
    const cara = z + s * 0.27;
    caja(f, OSCURO, 0.46, 0.3, 0.03, x, y + 1.14, cara); caja(f, 0xb9d3c4, 0.38, 0.09, 0.02, x, y + 1.29, cara + s * 0.015); caja(f, 0xb9d3c4, 0.38, 0.07, 0.02, x, y + 1.18, cara + s * 0.015);
    for (const [i, c] of [azul, 0x2e8b57, 0xc23b2e].entries()) { // un pico por combustible, con su manguera colgando
      const u = x + (i - 1) * 0.26;
      caja(f, OSCURO, 0.16, 0.32, 0.05, u, y + 0.68, cara); caja(f, c, 0.08, 0.2, 0.08, u, y + 0.76, cara + s * 0.05); caja(f, OSCURO, 0.035, 0.5, 0.035, u + 0.06, y + 0.24, cara + s * 0.05);
    }
  }
}

/** Defensa de caño amarillo, en U invertida. */
export function defensa(p: Piezas, x: number, y: number, z: number, ancho: number, alto = 0.95, color: T.ColorRepresentation = AMARILLO) {
  for (const s of [-1, 1]) tubo(p, color, 0.055, alto, x + (s * ancho) / 2, y, z);
  caja(p, color, ancho + 0.11, 0.11, 0.11, x, y + alto - 0.06, z); caja(p, color, ancho, 0.08, 0.08, x, y + alto * 0.5, z);
}

export function ypf(suelo: Suelo): Obra {
  const g = new Piezas(), f = new Piezas(), { medio, fondo, bajo, cenefa } = ALERO, tope = bajo + cenefa;
  // playa en paños, cada uno con su tono: así se ven las juntas; manchas donde paran los autos
  const nx = 8, nz = 5, tonos = [0xa5a29a, 0x9c9992, 0xaaa79f, 0x97948d];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const ax = (PLAYA.x1 - PLAYA.x0) / nx, az = (PLAYA.z1 - PLAYA.z0) / nz, x = PLAYA.x0 + i * ax, z = PLAYA.z0 + k * az;
    manto(g, tonos[(i * 3 + k * 5 + ((i * k) % 3)) % 4], suelo, x + 0.015, x + ax - 0.015, z + 0.015, z + az - 0.015, 0.07);
  }
  manto(g, 0x6f6d68, suelo, PLAYA.x0, PLAYA.x1, PLAYA.z0, PLAYA.z1, 0.03);
  for (const x of COLUMNAS) for (const z of FILAS) for (const s of [-1, 1]) manto(f, 0x86837c, suelo, x - 0.5 + s * 0.4, x + 1.9 + s * 0.4, z + s * 1.7 - 0.5, z + s * 1.7 + 0.5, 0.085, 1);
  // senda peatonal a lo largo de la entrada
  for (let x = PLAYA.x0 + 1; x < 10.6; x += 1.12) manto(g, 0xe2e1da, suelo, x, x + 0.52, 0.9, 3.55, 0.09, 1.4);

  // techo: cielorraso con sus luces, cenefa en paños con la franja azul arriba y cubierta de chapa en pirámide truncada
  caja(g, 0xe9e8e2, medio * 2 - 0.1, 0.16, fondo - 0.1, 0, bajo + 0.12, -fondo / 2);
  for (const x of [-10.5, -6, -1, 4.6, 9.8]) for (const z of [-1.6, -4.3, -7, -11.5]) { caja(f, 0xc9c8c1, 0.62, 0.04, 0.62, x, bajo + 0.09, z); caja(f, 0xffffff, 0.48, 0.04, 0.48, x, bajo + 0.07, z); }
  const faja = (color: number, y: number, alto: number, sale: number) => {
    for (const z of [0, -fondo]) caja(g, color, medio * 2 + 2 * sale, alto, 0.12, 0, y, z + (z ? -1 : 1) * (sale - 0.06));
    for (const s of [-1, 1]) caja(g, color, 0.12, alto, fondo + 2 * sale - 0.24, s * (medio + sale - 0.06), y, -fondo / 2);
  };
  faja(BLANCO, bajo, cenefa, 0); faja(AZUL, tope - 0.27, 0.2, 0.03); faja(0xd4d3cd, bajo - 0.03, 0.1, 0.02); faja(0xc9cbcc, tope, 0.05, 0.05);
  for (let x = -medio + 1.25; x < medio; x += 1.25) caja(f, 0xcfcec7, 0.025, cenefa - 0.42, 0.02, x, bajo + 0.1, 0.005);
  for (let z = -1.25; z > -fondo; z -= 1.25) for (const s of [-1, 1]) caja(f, 0xcfcec7, 0.02, cenefa - 0.42, 0.025, s * (medio + 0.005), bajo + 0.1, z);
  const cubierta = new T.CylinderGeometry(0.5, 1, 1, 4, 1).rotateY(Math.PI / 4), q = cubierta.getAttribute('position'), c = Math.SQRT1_2;
  for (let i = 0; i < q.count; i++) { // de la caja unidad a la planta: abajo metida 60 cm, arriba queda la meseta
    const arriba = q.getY(i) > 0, r = arriba ? 0.5 : 1, u = q.getX(i) / (c * r), w = q.getZ(i) / (c * r);
    q.setXYZ(i, u * (arriba ? medio - 6 : medio - 0.6), arriba ? tope + 0.7 : tope - 0.3, w * (arriba ? 1.8 : fondo / 2 - 0.6) - fondo / 2);
  }
  cubierta.computeVertexNormals(); g.suma('pintado', cubierta, 0x9aa1a6);
  for (const [x, z] of [[-9.4, -2.6], [-9, -2.6], [2.4, -3.2], [2.8, -3.2]]) { tubo(f, GRIS, 0.055, 1.5, x, tope - 0.2, z, 6); tubo(f, GRIS, 0.1, 0.08, x, tope + 1.3, z, 6); }

  // columnas con su base amarilla, islas y surtidores
  for (const z of FILAS) for (const x of COLUMNAS) {
    const y = suelo(x, z), isla = y + 0.05;
    caja(g, 0xb4b1a9, 3.3, 0.2, 1.05, x + 0.85, isla - 0.1, z);
    for (const s of [-1, 1]) caja(g, AMARILLO, 0.24, 0.205, 1.07, x + 0.85 + s * 1.55, isla - 0.1, z);
    caja(g, BLANCO, 0.62, bajo + 0.12 - y, 0.62, x, y, z); caja(g, AMARILLO, 0.7, 0.34, 0.7, x, isla + 0.1, z); caja(f, 0xd4d3cd, 0.7, 0.12, 0.7, x, bajo - 0.02, z);
    surtidor(g, f, x + 1.3, isla + 0.1, z);
    if (z === FILAS[0]) { // matafuego contra la columna
      tubo(f, 0xc8281e, 0.09, 0.5, x - 0.12, y + 0.95, z + 0.41); caja(f, OSCURO, 0.06, 0.1, 0.06, x - 0.12, y + 1.45, z + 0.41); caja(f, 0xc8281e, 0.3, 0.3, 0.02, x, y + 1.75, z + 0.32);
    } else { tubo(f, 0x3a3f44, 0.2, 0.75, x + 2.15, isla + 0.1, z, 10); tubo(f, AZUL, 0.21, 0.1, x + 2.15, isla + 0.85, z, 10); }
  }
  for (const [x, z] of [[medio - 0.45, -0.45], [medio - 0.45, -fondo + 0.45], [-medio + 0.45, -0.45], [-medio + 0.45, -fondo + 0.45]]) { const y = suelo(x, z); tubo(g, BLANCO, 0.11, bajo + 0.1 - y, x, y, z, 10); } // los parantes finos de las puntas
  { const x = medio - 0.45; defensa(g, x, suelo(x, 0.5) + 0.05, 0.4, 1.1); defensa(g, x + 1.1, suelo(x + 1.1, -1.2) + 0.05, -1.2, 0.9); }

  // la senda del costado, sobre Curruhuinca; los bolardos sueltos de la punta y la columna de precios
  for (let z = -13; z < -1.5; z += 1.12) manto(g, 0xe2e1da, suelo, 10.4, 12.7, z, z + 0.52, 0.09, 1.2);
  for (const [x, z] of [[12.4, 3.2], [14.5, -0.6], [14.2, -5.4]]) { const y = suelo(x, z) + 0.1; tubo(g, AMARILLO, 0.075, 1.1, x, y, z); tubo(f, 0xf1f0ea, 0.08, 0.1, x, y + 0.86, z); }
  { const x = 10.1, z = 0.25, y = suelo(x, z) + 0.08; caja(g, 0x1b2f63, 0.95, 2.5, 0.3, x, y, z); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { caja(f, OSCURO, 0.62, 0.34, 0.02, x, y + 0.62 + i * 0.46, z + s * 0.16); caja(f, 0xdfe6ea, 0.4, 0.14, 0.02, x + 0.06, y + 0.72 + i * 0.46, z + s * 0.17); } }
  // el tótem chico, del lado de la avenida, y el cartel de no girar contra el poste de la esquina
  { const { x, z } = TOTEM, y = suelo(x, z); tubo(g, 0x9aa1a6, 0.09, TOTEM.alto, x, y, z, 10); caja(g, AZUL, 1.9, 0.75, 0.24, x, y + TOTEM.alto, z); }
  { const x = 16.98, z = -0.3, y = suelo(x, z) + 2.2; caja(g, 0xf4f4f0, 0.03, 1.1, 0.8, x, y, z); f.suma('pintado', new T.TorusGeometry(0.27, 0.045, 6, 20).rotateY(Math.PI / 2).translate(x + 0.03, y + 0.7, z), 0xc8281e); caja(f, OSCURO, 0.02, 0.07, 0.3, x + 0.03, y + 0.68, z); caja(f, OSCURO, 0.02, 0.06, 0.5, x + 0.03, y + 0.18, z); }

  // el local: vidriera del café hacia el este y las bocas de los boxes hacia el cruce
  const zl = LOCAL.z + 0.06, y0 = suelo(0, LOCAL.z) + 0.1;
  caja(g, BLANCO, LOCAL.x1 - LOCAL.x0 + 0.2, 0.8, 0.3, 0, y0 + 3.05, zl); caja(g, AZUL, LOCAL.x1 - LOCAL.x0 + 0.24, 0.16, 0.34, 0, y0 + 3.62, zl);
  caja(g, 0x24313a, 8.6, 2.5, 0.08, -5.1, y0 + 0.35, zl); caja(g, 0x6e7276, 8.8, 0.35, 0.14, -5.1, y0, zl);
  for (let x = -9.4; x <= -0.7; x += 1.23) caja(f, 0xd9d9d4, 0.07, 2.6, 0.14, x, y0 + 0.3, zl);
  caja(f, 0xd9d9d4, 8.7, 0.08, 0.14, -5.1, y0 + 2.3, zl); caja(f, 0x8c9296, 0.05, 0.5, 0.2, -5.15, y0 + 1, zl + 0.04);
  for (const x of [2.6, 7]) {
    caja(g, 0x15181b, 3.7, 2.9, 0.1, x, y0 - 0.05, zl); for (const s of [-1, 1]) caja(f, 0xc9c8c1, 0.16, 2.95, 0.18, x + s * 1.9, y0 - 0.05, zl);
    caja(f, 0x5d6266, 1.5, 0.12, 0.05, x, y0 + 1.7, zl + 0.06); caja(f, 0xc23b2e, 0.7, 1, 0.05, x - 1.1, y0 + 0.05, zl + 0.06); caja(f, 0xf5f4ee, 1.4, 0.07, 0.05, x, y0 + 2.6, zl + 0.06);
  }
  return { gruesa: g, fina: f };
}

/** Los dos textos que se leen: el nombre en la cenefa y el de los boxes. */
export function cartelesYpf(suelo: Suelo): T.Group {
  const texto = (t: string, ancho: number, alto: number, x: number, y: number, z: number) => {
    const l = document.createElement('canvas'); l.width = 512; l.height = Math.round((512 * alto) / ancho); const c = l.getContext('2d')!;
    c.fillStyle = '#1c4fa3'; c.fillRect(0, 0, l.width, l.height); c.fillStyle = '#ffffff'; c.font = `bold ${Math.round(l.height * 0.72)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, l.width / 2, l.height * 0.54);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const m = new T.Mesh(new T.BoxGeometry(ancho, alto, 0.16), [0, 1, 2, 3, 5].reduce<T.Material[]>((a, k) => { a[k] = new T.MeshLambertMaterial({ color: 0x1c4fa3 }); return a; }, Object.assign([], { 4: new T.MeshLambertMaterial({ map }) })));
    m.position.set(x, y, z); m.castShadow = true; return m;
  };
  const y0 = suelo(0, LOCAL.z) + 0.1;
  return new T.Group().add(texto('YPF', 1.7, 0.6, TOTEM.x, suelo(TOTEM.x, TOTEM.z) + TOTEM.alto + 0.375, TOTEM.z + 0.06), texto('YPF', 2.7, 1.05, -7, ALERO.bajo + ALERO.cenefa / 2 - 0.02, 0.12), texto('BOXES', 2.6, 0.5, 4.8, y0 + 3.36, LOCAL.z + 0.3));
}
