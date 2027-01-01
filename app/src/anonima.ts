import * as T from 'three';
import { ADORNOS } from './adornos';
import { tendido } from './hospital';
import type { Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Caja, Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// El supermercado La Anónima y su playa, entre Coronel Rhode y General Roca. Planta: la del mapa (55728769) más el anexo del oeste que se ve en el satélite;
// entradas, playa, barrera y tótem salen de capturas de calle, solo miradas (±2 m). Alturas y fondos, supuestos. Carteles propios, sin logos.
// Ejes: x hacia Rivadavia (este), z hacia Roca (sur). El mismo lugar usa lacar.ts.
export const ANONIMA: Lugar = { en: [-220, 60], frente: 156.1 };
type P = [x: number, z: number];
export const PLANTA: P[] = [[-48.1, 7.8], [-8.7, 8], [-8, -55.4], [-53, -56.1], [-53, -42], [-47.4, -42]];
const NAVE: Caja = [-47.6, -8.4, -55.6, 7.9], ANEXO: Caja = [-53, -47.4, -56, -42];
/** La entrada principal, a dos aguas hacia Roca, y la del costado, hacia Rhode. */
export const PORTICO: Caja = [-34.6, -23, 7.5, 14], COSTADO: Caja = [-52, -46, -9, 3];
/** El tótem con el cartel, en la playa. */
export const TOTEM: P = [-46, 23.5];
/** Cordón de Rhode: x según z. */
const rhode = (z: number) => -73.8 - (z + 54) * 0.042;
/** La playa: donde no crece pasto ni hay matas. */
export const PLAYA: Pano[] = [[[-71, -56], [-53, -56], [-53, 12], [-71.5, 12]], [[-53, -42], [-47.5, -42], [-47.5, 12], [-53, 12]], [[-71.5, 12], [-3.5, 12], [-3.5, 42.6], [-72, 42.6]]];
/** Árboles de las islas de la playa (van en plantados.ts). */
export const ISLAS: P[] = [[-67, 1], [-70, 23], [-57, 23], [-26, 23], [-6, 23]];

/** Cuánto sube el piso de adentro de la manzana sobre el terreno: el alto del cordón. */
export const MANZANA = 0.16;
const ASFALTO = 0x55565a, CORDON = 0xd9b02a, CESPED = 0x5f7038, BALDOSA = 0x8a8681, TRONCO = 0x9a5f30, HIERRO = 0x3c4044;
const MIEL = '#b98540', BLANCA = '#e6e2d8', PIEDRA = '#9b9079', TECHO = '#3a3f46';
const AUTOS = ['#e8e8e6', '#2b2e33', '#8f969c', '#a5272a', '#e8e8e6', '#1f3d63', '#6b6f73', '#b9bcbf'];

export function anonima(terreno: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const suelo: Suelo = (x, z) => terreno(x, z) + MANZANA;
  const { g, f, m, piso: nivel, pega, barra, vano, dosAguas, muro, cornisa } = maqueta(suelo, { alero: 0x9a6a38, canto: 0x2b2f34, marco: 0x30353a, techo: TECHO });
  const y = nivel(NAVE) - 0.18, p = new Piezas();

  // ---------- la nave: revoque claro abajo, pilares de piedra, la faja de madera y el techo oscuro a dos aguas
  muro('revoque', BLANCA, NAVE, y - 1.3, y + 3.5); muro('tablas', MIEL, [NAVE[0] - 0.08, NAVE[1] + 0.08, NAVE[2] - 0.08, NAVE[3] + 0.08], y + 3.5, y + 5);
  dosAguas(NAVE, 'z', y + 5, 0.17, 0.7, 'tablas', MIEL);
  muro('revoque', BLANCA, ANEXO, y - 1.3, y + 3.6); cornisa([ANEXO[0] - 0.2, ANEXO[1], ANEXO[2] - 0.2, ANEXO[3] + 0.2], y + 3.6);
  for (let z = -55; z <= 8; z += 7) { muro('piedra', PIEDRA, [-48, -47.3, z - 0.4, z + 0.4], y - 1.3, y + 3.5); muro('piedra', PIEDRA, [-8.6, -8, z - 0.4, z + 0.4], y - 1.3, y + 3.5); }
  for (let x = -47.3; x <= -8; x += 6.45) muro('piedra', PIEDRA, [x - 0.4, x + 0.4, 7.7, 8.3], y - 1.3, y + 3.5);
  for (let z = -37; z < -12; z += 7) vano('o', NAVE[0], z + 0.5, y + 2.2, 2.4, 0.8, 2);
  for (const x of [-43.5, -18.5, -12]) vano('s', NAVE[3], x, y + 1, 3.6, 1.9, 3);
  pega(g, 0x6b7076, 'o', ANEXO[0], -49, y - 0.2, 3.4, 3, 0.06); // el portón de la carga

  // ---------- las dos entradas: troncos sobre piedra, hastial de madera y vidrio atrás
  const tronco = (x: number, z: number, alto: number) => {
    const s = suelo(x, z); muro('piedra', PIEDRA, [x - 0.4, x + 0.4, z - 0.4, z + 0.4], s - 0.3, y + 1.1);
    g.suma('pintado', new T.CylinderGeometry(0.19, 0.24, alto - 1.1, 9).translate(x, y + 1.1 + (alto - 1.1) / 2, z), TRONCO);
  };
  {
    const [a, b, , d] = PORTICO, alto = 3.9, xm = (a + b) / 2;
    dosAguas(PORTICO, 'z', y + alto, 0.45, 0.5, 'tablas', MIEL);
    for (const x of [a + 0.3, xm - 3, xm + 3, b - 0.3]) tronco(x, d - 0.35, alto);
    for (const h of [alto - 0.05]) barra(g, TRONCO, [a, y + h, d], [b, y + h, d], 0.3);
    for (const [p0, p1] of [[[xm, alto], [xm, alto + 2.4]], [[xm - 3, alto], [xm, alto + 1.7]], [[xm + 3, alto], [xm, alto + 1.7]]]) barra(g, TRONCO, [p0[0], y + p0[1], d + 0.06], [p1[0], y + p1[1], d + 0.06], 0.2);
    vano('s', NAVE[3], xm, y, 6.4, 2.7, 4);
    for (const x of [a + 1.2, b - 1.2]) muro('piedra', PIEDRA, [x - 1.1, x + 1.1, 7.7, 8.35], y - 1.3, y + 3.9);
  }
  {
    const [a, , c, d] = COSTADO, alto = 3.3, zm = (c + d) / 2;
    dosAguas(COSTADO, 'x', y + alto, 0.45, 0.5, 'tablas', MIEL);
    for (const z of [c + 0.35, zm - 2.2, zm + 2.2, d - 0.35]) tronco(a + 0.35, z, alto);
    barra(g, TRONCO, [a, y + alto, c], [a, y + alto, d], 0.28);
    for (const [p0, p1] of [[[zm, alto], [zm, alto + 2.5]], [[zm - 2.2, alto], [zm, alto + 1.8]], [[zm + 2.2, alto], [zm, alto + 1.8]]]) barra(g, TRONCO, [a - 0.06, y + p0[1], p0[0]], [a - 0.06, y + p1[1], p1[0]], 0.18);
    vano('o', NAVE[0], zm, y, 3.6, 2.5, 3);
  }

  // ---------- el piso: playa, veredas de Rhode y Roca, rampas de entrada y salida
  const rect = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]];
  for (const q of PLAYA) tendido(p, ASFALTO, suelo, q, 0.03, 3);
  tendido(p, ASFALTO, suelo, rect(-47.5, -8.5, 8, 12), 0.03, 3);
  for (let x = PORTICO[0]; x < PORTICO[1]; x += 1.45) tendido(p, BALDOSA, suelo, rect(x + 0.02, x + 1.43, 8, 14.6), 0.07, 2);
  /** Las rampas: z de cada una sobre Rhode, desde y hasta. */
  const RAMPAS: [number, number][] = [[-14.5, -7.5], [31, 36]];
  const enRampa = (z0: number, z1: number) => RAMPAS.some(([a, b]) => z1 > a && z0 < b);
  // las veredas ya las trae el mapa: acá van las rampas y la franja de césped con su cordón contra la playa
  for (let z = -56; z < 43; z += 1) {
    const x0 = rhode(z + 0.5);
    if (enRampa(z, z + 1)) { tendido(p, 0x8f8d88, suelo, [[x0, z], [-70, z], [-70, z + 1], [x0, z + 1]], 0.05, 2); continue; }
    tendido(p, CESPED, suelo, rect(x0 + 4.1, x0 + 5.6, z, z + 1), 0.08, 1); tendido(p, 0xa6a29a, suelo, rect(x0 + 3.95, x0 + 4.1, z, z + 1), 0.12, 1);
  }
  for (let x = -70; x < -4; x += 1.5) { tendido(p, CESPED, suelo, rect(x, x + 1.5, 42.7, 44), 0.08, 2); tendido(p, 0xa6a29a, suelo, rect(x, x + 1.5, 42.55, 42.7), 0.12, 2); }
  // la senda blanca de la entrada de autos
  for (let z = -14; z < -8; z += 0.9) tendido(p, 0xdedcd4, suelo, rect(rhode(z) + 1.7, rhode(z) + 4.3, z, z + 0.45), 0.07, 2);

  // ---------- islas, cocheras, autos y motos
  const isla = (a: number, b: number, c: number, d: number) => {
    tendido(p, CESPED, suelo, rect(a, b, c, d), 0.1, 2);
    for (const [q, r, s, t] of [[a - 0.15, b + 0.15, c - 0.15, c], [a - 0.15, b + 0.15, d, d + 0.15], [a - 0.15, a, c, d], [b, b + 0.15, c, d]]) tendido(p, CORDON, suelo, rect(q, r, s, t), 0.13, 2);
  };
  for (const [x, z] of ISLAS) isla(x - 1.3, x + 1.3, z - 2.2, z + 2.2);
  isla(-70.5, -63.5, -31, -17); isla(-66, -55, -6, -3.5);
  const poner = (tipo: 'auto' | 'moto' | 'carrito', x: number, z: number, giro: number, color?: string) => {
    const q = ADORNOS[tipo].modelo(color ? { color } : undefined), en = new T.Matrix4().makeRotationY(giro).setPosition(x, suelo(x, z) + 0.03, z);
    g.incluir(q, en);
  };
  const raya = (x: number, z: number, ancho: number, hondo: number) => tendido(p, 0xc9c7bd, suelo, rect(x - ancho / 2, x + ancho / 2, z - hondo / 2, z + hondo / 2), 0.045, 2);
  /** Una fila de cocheras: `eje` es por dónde corre la fila; los autos quedan cruzados, con su tope amarillo en `tope`. */
  const fila = (eje: 'x' | 'z', fijo: number, desde: number, hasta: number, tope: number, semilla: number) => {
    for (let u = desde, i = 0; u <= hasta + 0.01; u += 2.75, i++) {
      const [x, z] = eje === 'x' ? [u, fijo] : [fijo, u];
      if (ISLAS.some(([a, b]) => Math.abs(a - x) < (eje === 'x' ? 2.6 : 3.6) && Math.abs(b - z) < (eje === 'x' ? 4.5 : 3.2))) continue;
      if (eje === 'x') { raya(x - 1.37, z, 0.1, 4.8); g.caja('pintado', 1.6, 0.12, 0.2, x, suelo(x, tope) + 0.03, tope, CORDON); }
      else { raya(x, z - 1.37, 4.8, 0.1); g.caja('pintado', 0.2, 0.12, 1.6, tope, suelo(tope, z) + 0.03, z, CORDON); }
      if (azarDe(i, semilla) < 0.55) poner('auto', x, z, (eje === 'x' ? Math.PI / 2 : 0) * (azarDe(semilla, i) < 0.5 ? 1 : -1) + (eje === 'z' && azarDe(semilla, i) < 0.5 ? Math.PI : 0), AUTOS[Math.floor(azarDe(i * 3, semilla) * AUTOS.length)]);
    }
  };
  fila('x', 17.6, -44, -9, 15.2, 3); fila('x', 28.2, -66, -8, 30.7, 5); fila('x', 39.7, -66, -7, 42.3, 7);
  fila('z', -50.2, -39, -13, -47.9, 11); fila('z', -61.5, -53, -36, -63.9, 13); fila('z', -50.2, -53, -45, -47.9, 17);
  for (const [i, z] of [-2.5, -1.2, 0.3].entries()) poner('moto', -63 + i * 0.2, z + 3, 0.25, ['#1c1e21', '#8a2024', '#2b2e33'][i]);
  for (const [x, z] of [[-39.5, 9.6], [-38.7, 9.7], [-37.9, 9.8], [-37.1, 9.6]] as P[]) poner('carrito', x, z, Math.PI / 2);
  poner('carrito', -55.5, 14, 0.7);

  // ---------- postes amarillos, faroles altos, barrera y casilla de cobro, cobertizo oscuro
  const poste = (x: number, z: number) => g.suma('pintado', new T.CylinderGeometry(0.07, 0.07, 0.95, 8).translate(x, suelo(x, z) + 0.55, z), CORDON);
  for (let x = -71; x <= -55; x += 2) { poste(x, -15.2); if (x > -69) poste(x, -6.8); }
  for (let x = -34; x <= -22; x += 2) poste(x, 15);
  for (const [x, z] of [[-57, 21], [-36, 23], [-16, 23], [-36, 36], [-58, -2], [-57, -40], [-70, 40]] as P[]) {
    const s = suelo(x, z); g.suma('pintado', new T.CylinderGeometry(0.09, 0.14, 8.4, 8).translate(x, s + 4.2, z), HIERRO);
    for (const k of [-1, 1]) { barra(g, HIERRO, [x, s + 8.3, z], [x + k * 1.2, s + 8.45, z], 0.08); g.caja('pintado', 0.7, 0.12, 0.3, x + k * 1.4, s + 8.38, z, 0xc7cacc); } g.luz(x, s + 8.3, z, 15);
  }
  {
    const x = -67, z = -15.6, s = suelo(x, z);
    for (const [u, v] of [[-1.3, -0.7], [1.3, -0.7], [-1.3, 0.3], [1.3, 0.3]]) g.caja('pintado', 0.09, 2.6, 0.09, x + u, s, z + v, 0x25282b);
    g.suma('pintado', new T.BoxGeometry(3.4, 0.1, 1.9).rotateZ(0.12).translate(x, s + 2.75, z - 0.2), 0x34383d);
    g.caja('pintado', 0.45, 1.3, 0.4, x - 0.7, s, z, 0xd98c1f); g.caja('pintado', 0.3, 1.1, 0.3, x + 0.6, s, z, 0x6d7276); f.caja('pintado', 0.25, 0.2, 0.02, x - 0.7, s + 0.9, z + 0.21, 0x1d2a33);
    barra(g, 0xe8e6de, [x + 0.9, s + 1.05, z + 0.5], [x + 1.9, s + 3.9, z + 0.5], 0.1); barra(g, 0xa5272a, [x + 1.25, s + 2.05, z + 0.5], [x + 1.45, s + 2.62, z + 0.5], 0.11);
  }
  {
    const [a, b, c, d]: Caja = [-62.5, -54.5, -33, -22], s = suelo(-58.5, -27.5);
    for (const x of [a, b]) for (const z of [c, (c + d) / 2, d]) g.caja('pintado', 0.16, 2.9, 0.16, x, s - 0.1, z, 0x23262a);
    g.caja('pintado', b - a + 0.6, 0.18, d - c + 0.6, (a + b) / 2, s + 2.8, (c + d) / 2, 0x2f3338);
    g.caja('pintado', 1.8, 1.9, 5.5, b - 1.2, s, c + 3.4, 0x8d2f26); g.caja('pintado', 2.4, 0.7, 3, a + 1.8, s, d - 2.5, 0x2e4a6e);
  }
  // el tótem: dos troncos altos con sus travesaños (el cartel va en cartelesAnonima)
  {
    const [x, z] = TOTEM, s = suelo(x, z);
    for (const k of [-1, 1]) { g.suma('pintado', new T.CylinderGeometry(0.24, 0.34, 9.4, 9).translate(x, s + 4.7, z + k * 1.35), TRONCO); muro('piedra', PIEDRA, [x - 0.5, x + 0.5, z + k * 1.35 - 0.5, z + k * 1.35 + 0.5], s - 0.3, s + 0.9); }
    for (const h of [4.7, 8.6]) barra(g, TRONCO, [x, s + h, z - 1.7], [x, s + h, z + 1.7], 0.28);
    g.caja('pintado', 0.16, 3.4, 2.25, x, s + 4.95, z, 0xe9e4d6);
  }
  // el cartel del estacionamiento, sobre sus patas, en el césped de la entrada
  for (const k of [-1, 1]) g.caja('pintado', 0.08, 1.5, 0.08, -69.6, suelo(-69.6, -21 + k * 2.5), -21 + k * 2.5, 0x3a3d40);
  g.caja('pintado', 0.06, 1, 5.3, -69.6, suelo(-69.6, -21) + 0.7, -21, 0x2b5f9e);

  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Los carteles, en letras comunes: el nombre del súper en los dos hastiales y en el tótem, y el aviso de la playa. */
export function cartelesAnonima(y: number, suelo: Suelo): T.Group {
  const g = new T.Group();
  const hoja = (ancho: number, alto: number, dibuja: (c: CanvasRenderingContext2D, w: number, h: number) => void, x: number, h: number, z: number, giro: number) => {
    const l = document.createElement('canvas'); l.width = 512; l.height = Math.round((512 * alto) / ancho); const c = l.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; dibuja(c, l.width, l.height);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map })); q.position.set(x, h, z); q.rotation.y = giro; g.add(q);
  };
  const nombre = (c: CanvasRenderingContext2D, w: number, h: number) => { c.fillStyle = '#4a2f1d'; c.fillRect(0, 0, w, h); c.fillStyle = '#f6efe0'; c.font = `700 ${Math.round(h * 0.62)}px Georgia, serif`; c.fillText('La Anónima', w / 2, h * 0.53, w * 0.92); };
  hoja(5.4, 0.95, nombre, (PORTICO[0] + PORTICO[1]) / 2, y + 4.45, PORTICO[3] + 0.56, 0);
  hoja(4.2, 0.8, nombre, COSTADO[0] - 0.56, y + 3.85, (COSTADO[2] + COSTADO[3]) / 2, -Math.PI / 2);
  const totem = (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = '#e9e4d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a2f1d'; c.font = `700 ${Math.round(w * 0.2)}px Georgia, serif`; c.fillText('La', w / 2, h * 0.28); c.fillText('Anónima', w / 2, h * 0.46, w * 0.92);
    c.fillStyle = '#2f6b3f'; c.fillRect(w * 0.08, h * 0.62, w * 0.84, h * 0.22); c.fillStyle = '#ffffff'; c.font = `700 ${Math.round(w * 0.11)}px Arial, sans-serif`; c.fillText('SUPERMERCADO', w / 2, h * 0.73, w * 0.8);
  };
  const [tx, tz] = TOTEM, ts = suelo(tx, tz);
  for (const k of [-1, 1]) hoja(2.15, 3.25, totem, tx + k * 0.09, ts + 6.65, tz, (k * Math.PI) / 2);
  hoja(5.2, 0.9, (c, w, h) => {
    c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b5f9e'; c.font = `700 ${Math.round(h * 0.3)}px Arial, sans-serif`; c.fillText('ESTACIONAMIENTO', w * 0.5, h * 0.24, w * 0.9);
    c.font = `900 ${Math.round(h * 0.56)}px Arial, sans-serif`; c.fillText('¡GRATIS!', w * 0.36, h * 0.68, w * 0.45); c.font = `700 ${Math.round(h * 0.22)}px Arial, sans-serif`; c.fillText('PARA CLIENTES', w * 0.76, h * 0.7, w * 0.36);
  }, -69.65, suelo(-69.6, -21) + 1.2, -21, -Math.PI / 2);
  return g;
}
