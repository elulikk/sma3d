import * as T from 'three';
import { renglones } from './carteles';
import { Piezas } from './piezas';
import { azarDe } from './suelos';

/*
 * Muebles sueltos de la calle: carteles, tachos, macetones, muretes. Cada uno es un tipo que recibe sus colores, medidas y texto como datos
 * (los pone herramientas/muebles_pueblo.py). Todos van en `pintado`, así cada cuadrado los dibuja juntos (ver muebles.ts).
 * Apoyados en y = 0, con el frente hacia -z y el largo en x.
 */

/** Lo que puede cambiar de un puesto a otro. Cada tipo toma lo que le sirve. */
export interface Datos {
  color?: string; marco?: string; fondo?: string; banda?: string; letra?: string; texto?: string;
  ancho?: number; alto?: number; largo?: number; hondo?: number; base?: number; tablas?: boolean; con?: string; madera?: boolean; caja?: boolean; calado?: number; /** Metros sobre el piso: no cambia la forma, solo dónde va. */ sube?: number;
}

/** Letras de palo para tallar: líneas de puntos "xy" en una grilla de 2 x 4. */
const LETRAS: Record<string, string> = {
  A: '0003142320 0222', B: '00041423221200 1221 2110 00', C: '2314030110 1021', D: '0004142321 1000 2110', E: '24040020 0212', F: '240400 0212', G: '2314030110212212',
  H: '0004 2024 0222', I: '1014 0020 0424', J: '2421100001', K: '0004 240220', L: '040020', M: '0004122420', N: '00042024', Ñ: '00032023 0525', O: '10010314232110', P: '000414231202',
  Q: '10010314232110 1120', R: '000414231202 1220', S: '231403122110 01', T: '0424 1410', U: '040110212424', V: '041024', W: '0400122024', X: '0024 0420', Y: '041224 1210', Z: '04240020',
  '0': '0004242000 0024', '1': '0314 1410 0020', '2': '04242202 0200 0020', '3': '04242000 0222', '4': '040222 2420', '5': '240402222000', '6': '2404002022 2202', '7': '042410', '8': '00042420 00 0020 0222', '9': '2202042420 2000',
};
const limpia = (s: string) => s.toUpperCase().replace(/[ÁÉÍÓÚÜ]/g, (c) => c.normalize('NFD')[0]);

/** Texto centrado en (0, y), de a lo sumo `ancho` x `alto` metros, sobre la cara que está en z = `z` (negativa: el frente). */
export function letrero(p: Piezas, texto: string, ancho: number, alto: number, y: number, z: number, color: string) {
  const lineas = renglones(texto).map(limpia), u = Math.min(ancho / Math.max(...lineas.map((l) => 3 * l.length - 1)), alto / (5.5 * lineas.length)), grueso = u * 0.6;
  lineas.forEach((linea, k) => {
    const x0 = -u * (3 * linea.length - 1) / 2, y0 = y + u * 5.5 * ((lineas.length - 1) / 2 - k) - 2 * u;
    [...linea].forEach((letra, i) => {
      for (const trazo of (LETRAS[letra] ?? '').split(' ')) for (let q = 0; q + 3 < trazo.length; q += 2) {
        const [ax, ay, bx, by] = [0, 1, 2, 3].map((n) => +trazo[q + n] * u), g = new T.PlaneGeometry(Math.hypot(bx - ax, by - ay) + grueso, grueso);
        g.rotateZ(Math.atan2(by - ay, bx - ax)).translate(x0 + i * 3 * u + (ax + bx) / 2, y0 + (ay + by) / 2, Math.abs(z));
        p.suma('pintado', z < 0 ? g.rotateY(Math.PI) : g, color);
      }
    });
  });
}

/** Renglones de mentira: sugieren texto sin decir nada. */
export function rayas(p: Piezas, n: number, ancho: number, arriba: number, paso: number, z: number, color: string) {
  for (let i = 0; i < n; i++) {
    const a = ancho * (0.55 + 0.45 * azarDe(i, ancho * 31)), g = new T.PlaneGeometry(a, paso * 0.36).translate((ancho - a) / -2, arriba - i * paso, Math.abs(z));
    p.suma('pintado', z < 0 ? g.rotateY(Math.PI) : g, color);
  }
}

export const tono = (color: string, k: number) => '#' + new T.Color(color).multiplyScalar(k).getHexString();
const torno = (perfil: number[][], lados: number) => new T.LatheGeometry(perfil.map(([x, y]) => new T.Vector2(x, y)), lados);
export const barra = (r: number, desde: number, hasta: number, lados = 8) => new T.CylinderGeometry(r, r, hasta - desde, lados).translate(0, (desde + hasta) / 2, 0);

/** Círculos (x, z, radio) a lo largo de algo largo. */
export const enFila = (largo: number, r: number) => { const n = Math.max(1, Math.ceil((largo - 2 * r) / (r * 1.6))); return Array.from({ length: n + 1 }, (_, i) => [(i / n - 0.5) * Math.max(0, largo - 2 * r), 0, r]); };

/** Las cuatro sillas de una mesa de bar: hacia dónde queda cada una, algo corridas, y a cuántos metros del centro. Las usa también patio.ts. */
export const LEJOS_SILLA = 0.7, giroSilla = (i: number) => (i * Math.PI) / 2 + (azarDe(i, 5) - 0.5) * 0.3;

export const SUELTOS: Record<string, { modelo: (d?: Datos) => Piezas; radio: number; bultos?: (d: Datos) => number[][] }> = {
  /** Tacho de rejilla con bolsa; con `tablas`, canasto de madera. */
  tacho: { radio: 0.26, modelo: ({ color = '#1b1d1f', alto = 0.82, ancho = 0.48, tablas = false }: Datos = {}) => {
    const p = new Piezas(), r = ancho / 2, n = tablas ? 11 : 20;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI;
      p.suma('pintado', new T.BoxGeometry(tablas ? r * 0.5 : 0.014, alto - 0.08, tablas ? 0.022 : 0.014).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * r, alto / 2 + 0.04, Math.sin(a) * r), tono(color, tablas ? 0.85 + 0.3 * azarDe(i, 3) : 1));
    }
    for (const y of [0.1, alto * 0.55, alto]) p.suma('pintado', new T.TorusGeometry(r, 0.012, 4, 18).rotateX(Math.PI / 2).translate(0, y, 0), tablas ? tono(color, 0.45) : color);
    p.suma('pintado', barra(0.04, -0.05, 0.1), '#222426');
    if (!tablas) { p.suma('pintado', new T.CylinderGeometry(r * 0.86, r * 0.7, alto - 0.12, 12).translate(0, alto / 2 + 0.05, 0), '#34373a'); p.suma('pintado', new T.TorusGeometry(r * 0.98, 0.028, 4, 14).rotateX(Math.PI / 2).translate(0, alto + 0.02, 0), '#45484c'); }
    return p;
  } },

  /** Panel sobre un poste, escrito de los dos lados: `color` del poste, `marco`, `fondo` y `banda` de arriba. */
  'cartel-poste': { radio: 0.07, modelo: ({ color = '#2f5d8f', marco = '', fondo = '#eef0ec', banda = color, letra = '#3d4750', texto, ancho = 0.82, alto = 0.8, base = 1.4 }: Datos = {}) => {
    const p = new Piezas(), borde = marco ? 0.06 : 0.015;
    p.suma('pintado', barra(0.032, -0.15, base + 0.1), color);
    p.caja('pintado', ancho + 2 * borde, alto + 2 * borde, 0.07, 0, base, 0, marco || fondo);
    for (const s of [-1, 1]) { // las dos caras
      p.caja('pintado', ancho, alto, 0.006, 0, base + borde, s * 0.036, fondo);
      p.caja('pintado', ancho, alto * 0.26, 0.006, 0, base + borde + alto * 0.74, s * 0.038, banda);
      if (texto) letrero(p, texto, ancho * 0.86, alto * 0.6, base + borde + alto * 0.37, s * 0.043, letra);
      else rayas(p, 4, ancho * 0.8, base + borde + alto * 0.6, alto * 0.14, s * 0.043, letra);
    }
    return p;
  } },

  /** Cartel de madera entre dos postes: `base` es la altura de abajo de la tabla. */
  'cartel-madera': { radio: 0.1, bultos: ({ ancho = 1.6 }) => enFila(ancho + 0.2, 0.09), modelo: ({ color = '#8a5a33', letra = '#f0e6cf', texto, ancho = 1.6, alto = 0.6, base = 0.25 }: Datos = {}) => {
    const p = new Piezas(), techo = base + alto;
    for (const x of [-ancho / 2 - 0.05, ancho / 2 + 0.05]) {
      p.suma('pintado', barra(0.075, -0.2, techo + 0.14).translate(x, 0, 0), tono(color, 0.75));
      p.suma('pintado', new T.ConeGeometry(0.1, 0.09, 8).translate(x, techo + 0.185, 0), tono(color, 0.55));
    }
    p.caja('pintado', ancho, alto, 0.07, 0, base, 0, color);
    for (const y of [base - 0.02, techo - 0.02]) p.caja('pintado', ancho, 0.045, 0.095, 0, y, 0, tono(color, 0.65)); // molduras
    for (const s of [-1, 1]) if (texto) letrero(p, texto, ancho * 0.86, alto * 0.82, base + alto / 2, s * 0.042, letra); else rayas(p, 3, ancho * 0.75, base + alto * 0.74, alto * 0.24, s * 0.042, letra);
    return p;
  } },

  /** Poste bajo; con `fondo`, lleva arriba un cartelito inclinado con su `banda`. */
  'poste-bajo': { radio: 0.07, modelo: ({ color = '#d9a81e', fondo, banda = '#2f7a46', alto = 0.75, ancho = 0.34 }: Datos = {}) => {
    const p = new Piezas();
    p.suma('pintado', barra(fondo ? 0.035 : 0.09, -0.12, alto), color);
    if (!fondo) { p.suma('pintado', new T.SphereGeometry(0.105, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, alto, 0), color); p.suma('pintado', barra(0.115, alto * 0.62, alto * 0.72), tono(color, 0.7)); return p; }
    const inclinar = (g: T.BufferGeometry) => g.rotateX(0.6).translate(0, alto + 0.04, 0), placa = ancho * 0.7;
    p.suma('pintado', inclinar(new T.BoxGeometry(ancho, placa, 0.022)), fondo);
    p.suma('pintado', inclinar(new T.BoxGeometry(ancho * 0.92, placa * 0.3, 0.006).translate(0, placa * 0.28, -0.014)), banda);
    for (let i = 0; i < 3; i++) p.suma('pintado', inclinar(new T.BoxGeometry(ancho * (0.75 - 0.1 * i), placa * 0.07, 0.006).translate(0, placa * (0.02 - 0.15 * i), -0.014)), '#4a5258');
    return p;
  } },

  /** Macetón redondo de barro con su planta. */
  maceton: { radio: 0.34, modelo: ({ color = '#a8603a', ancho = 0.68 }: Datos = {}) => {
    const p = new Piezas(), r = ancho / 2;
    p.suma('pintado', torno([[r * 0.55, -0.08], [r * 0.62, 0.02], [r * 0.98, 0.2], [r, 0.33], [r * 0.82, 0.47], [r * 0.95, 0.5], [r * 0.95, 0.55], [r * 0.78, 0.55], [r * 0.76, 0.48]], 16), color);
    p.suma('pintado', new T.CircleGeometry(r * 0.77, 16).rotateX(-Math.PI / 2).translate(0, 0.5, 0), '#3b2a1e');
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, d = r * 0.5 * azarDe(i, 5);
      p.suma('pintado', new T.IcosahedronGeometry(0.07 + 0.06 * azarDe(i, 9), 0).scale(1, 0.8, 1).translate(Math.cos(a) * d, 0.55 + 0.1 * azarDe(i, 11), Math.sin(a) * d), i % 2 ? '#4d6b30' : '#3c5a2a');
    }
    return p;
  } },

  /** Tronco acostado que hace de banco. */
  'tronco-banco': { radio: 0.24, bultos: ({ largo = 2.4 }) => enFila(largo, 0.23), modelo: ({ color = '#6e4c30', largo = 2.4 }: Datos = {}) => {
    const p = new Piezas();
    p.suma('pintado', new T.CylinderGeometry(0.21, 0.23, largo, 10, 1, true).rotateZ(Math.PI / 2).translate(0, 0.32, 0), color);
    for (const s of [-1, 1]) {
      const r = s < 0 ? 0.23 : 0.21;
      p.suma('pintado', new T.CircleGeometry(r, 10).rotateY(s * Math.PI / 2).translate(s * largo / 2, 0.32, 0), '#b98d5c');
      p.suma('pintado', new T.RingGeometry(r * 0.45, r * 0.55, 10).rotateY(s * Math.PI / 2).translate(s * (largo / 2 + 0.003), 0.32, 0), '#8a6440');
      p.caja('pintado', 0.22, 0.18, 0.38, s * largo * 0.32, -0.05, 0, tono(color, 0.8));
    }
    return p;
  } },

  /** Armario bajo de servicios. */
  gabinete: { radio: 0.3, bultos: ({ ancho = 0.9 }) => enFila(ancho, 0.22), modelo: ({ color = '#e2e1db', ancho = 0.9, alto = 0.95, hondo = 0.34 }: Datos = {}) => {
    const p = new Piezas(), f = -hondo / 2 - 0.004;
    p.caja('pintado', ancho + 0.06, 0.2, hondo + 0.04, 0, -0.1, 0, '#8d8a84'); p.caja('pintado', ancho, alto, hondo, 0, 0.1, 0, color);
    p.caja('pintado', ancho + 0.05, 0.05, hondo + 0.06, 0, alto + 0.1, 0, tono(color, 0.85));
    p.caja('pintado', 0.012, alto - 0.08, 0.008, 0, 0.14, f, tono(color, 0.45));
    for (const s of [-1, 1]) { p.caja('pintado', 0.025, 0.09, 0.02, s * 0.06, 0.1 + alto * 0.52, f, '#4a4d50'); for (let i = 0; i < 4; i++) p.caja('pintado', ancho * 0.28, 0.016, 0.008, s * ancho * 0.26, 0.2 + i * 0.05, f, tono(color, 0.6)); }
    return p;
  } },

  /** Tramo de murete de piedra con su tapa. Va enterrado un poco, para seguir la pendiente. */
  murete: { radio: 0.16, bultos: ({ largo = 2 }) => enFila(largo, 0.14), modelo: ({ color = '#968d80', largo = 2, alto = 0.42 }: Datos = {}) => {
    const p = new Piezas(), n = Math.max(1, Math.round(largo / 0.38)), a = largo / n;
    for (const [fila, y0, y1] of [[0, -0.15, alto * 0.45], [1, alto * 0.45, alto - 0.07]]) for (let i = 0; i <= n; i++) {
      const x0 = Math.max(-largo / 2, -largo / 2 + (i - fila * 0.5) * a), x1 = Math.min(largo / 2, x0 + (i === 0 && fila ? a / 2 : a));
      if (x1 - x0 > 0.05) p.caja('pintado', x1 - x0 - 0.014, y1 - y0 - 0.012, 0.22 + 0.025 * azarDe(i, fila), (x0 + x1) / 2, y0, 0, tono(color, 0.8 + 0.4 * azarDe(i + 2, fila + 1)));
    }
    p.caja('pintado', largo, 0.07, 0.3, 0, alto - 0.07, 0, tono(color, 1.15));
    return p;
  } },

  /** Poste de luz de madera u hormigón, con su cruceta atravesada a los cables (que van en x; ver calle.ts). `caja`: una caja de empalme. */
  poste: { radio: 0.14, modelo: ({ madera = true, caja = false }: Datos = {}) => {
    const p = new Piezas(), color = madera ? '#6f5a46' : '#a5a49d';
    p.suma('pintado', new T.CylinderGeometry(madera ? 0.09 : 0.1, madera ? 0.14 : 0.17, 8.45, 7, 1, true).translate(0, 8.05 / 2, 0), color);
    p.suma('pintado', new T.CircleGeometry(0.1, 7).rotateX(-Math.PI / 2).translate(0, 8.25, 0), tono(color, 0.8));
    p.caja('pintado', 0.09, 0.1, 1.1, 0, 7.82, 0, madera ? '#5a4735' : '#8f8e88');
    for (const z of [-0.45, 0, 0.45]) p.suma('pintado', barra(0.028, z ? 7.9 : 8.04, z ? 8.01 : 8.15, 5).translate(0, 0, z), '#d9dcd8');
    for (const y of [6.72, 7.15]) p.caja('pintado', 0.14, 0.07, 0.3, 0, y - 0.035, 0, '#3a3d40');
    if (caja) { p.caja('pintado', 0.34, 0.52, 0.22, 0, 5.5, -0.2, '#9ea3a4'); p.caja('pintado', 0.02, 1.3, 0.02, 0.05, 6.0, -0.14, '#222426'); }
    return p;
  } },

  /** Cantero a lo largo del cordón, con borde de hormigón: `con` arbustos recortados o solo pasto. */
  'cantero-calle': { radio: 0.3, bultos: () => enFila(1.8, 0.3), modelo: ({ con = 'arbustos', largo = 1.8, ancho = 0.55 }: Datos = {}) => {
    const p = new Piezas(), borde = '#9b978d';
    for (const s of [-1, 1]) { p.caja('pintado', largo, 0.24, 0.08, 0, -0.08, s * (ancho / 2), borde); p.caja('pintado', 0.08, 0.24, ancho - 0.08, s * (largo / 2 - 0.04), -0.08, 0, borde); }
    p.caja('pintado', largo - 0.14, 0.18, ancho - 0.06, 0, -0.08, 0, con === 'pasto' ? '#5b7033' : '#3f2f21');
    if (con === 'rosas') for (let i = 0; i < 22; i++) { // las flores, sobre las matas
      const x = (azarDe(i, 3) - 0.5) * (largo - 0.3), z = (azarDe(3, i) - 0.5) * (ancho - 0.2);
      p.suma('pintado', new T.IcosahedronGeometry(0.028, 0).translate(x, 0.34 + 0.14 * azarDe(i, 19), z), ['#c2414f', '#d9798a', '#e8d9d2'][i % 3]);
    }
    if (con === 'pasto') for (let i = 0; i < 26; i++) p.suma('pintado', new T.ConeGeometry(0.025, 0.09 + 0.07 * azarDe(i, 7), 3, 1, true).translate((azarDe(i, 1) - 0.5) * (largo - 0.22), 0.13, (azarDe(1, i) - 0.5) * (ancho - 0.16)), i % 2 ? '#6f8a3c' : '#567030');
    else for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * largo * 0.22, r = 0.2 + 0.05 * azarDe(i, 13);
      p.suma('pintado', new T.IcosahedronGeometry(r, 1).scale(1.05, 0.85, 0.85).translate(x, 0.12 + r * 0.6, (azarDe(i, 17) - 0.5) * 0.06), ['#3f5c2c', '#4c6b31', '#355228', '#5a6e33'][i]);
    }
    return p;
  } },

  // ---------- patio de un bar en la vereda (herramientas/muebles_pueblo.py, PATIOS)
  /** Mesa plegable con cuatro sillas; con `con: 'sombrilla'`, lleva una de `banda`. De cerca, todo esto lo reemplaza patio.ts. */
  'mesa-bar': { radio: 0.42, bultos: () => [[0, 0, 0.42], ...[0, 1, 2, 3].map((i) => [Math.sin(giroSilla(i)) * LEJOS_SILLA, Math.cos(giroSilla(i)) * LEJOS_SILLA, 0.22])], modelo: ({ color = '#a56a38', banda = '#234a80', con }: Datos = {}) => {
    const p = new Piezas(), hierro = '#3b3d3f', pata = (g: T.BufferGeometry, giro = 0, z = 0) => p.suma('pintado', g.translate(0, 0, z).rotateY(giro), hierro);
    p.caja('pintado', 0.69, 0.035, 0.69, 0, 0.69, 0, color);
    for (const s of [-1, 1]) for (const x of [-0.26, 0.26]) pata(new T.BoxGeometry(0.022, 0.9, 0.022).rotateX(s * 0.7).translate(x, 0.34, 0));
    for (let i = 0; i < 4; i++) { // silla: asiento, respaldo y dos costados en cruz
      const giro = giroSilla(i), tabla = (h: number, f: number, y: number, z: number) => p.suma('pintado', new T.BoxGeometry(0.4, h, f).translate(0, y, z + LEJOS_SILLA).rotateY(giro), color);
      tabla(0.02, 0.32, 0.44, -0.05); tabla(0.3, 0.02, 0.69, 0.2);
      for (const x of [-0.2, 0.2]) { pata(new T.BoxGeometry(0.02, 0.92, 0.024).rotateX(0.45).translate(x, 0.43, 0.04), giro, LEJOS_SILLA); pata(new T.BoxGeometry(0.02, 0.6, 0.024).rotateX(-0.75).translate(x, 0.21, 0.02), giro, LEJOS_SILLA); }
    }
    if (con === 'sombrilla') { // ocho gajos y su faldón, por fuera y por dentro
      p.suma('pintado', barra(0.023, 0, 2.8, 5), '#b98a52'); p.suma('pintado', new T.CylinderGeometry(0.27, 0.27, 0.07, 10).translate(0, 0.03, 0), '#3a3d40');
      const lona = (g: () => T.BufferGeometry, y: number, k: number) => { const gira = -Math.PI / 2; p.suma('pintado', g().rotateY(gira).translate(0, y, 0), tono(banda, k)); p.suma('pintado', g().scale(-0.995, 1, 0.995).rotateY(gira).translate(0, y - 0.01, 0), tono(banda, k * 0.7)); };
      lona(() => new T.ConeGeometry(1.42, 0.54, 8, 1, true), 2.47, 1); lona(() => new T.CylinderGeometry(1.42, 1.42, 0.15, 8, 1, true), 2.125, 0.88);
    }
    return p;
  } },

  /** Cantero largo de tablas con un seto recortado. */
  'cantero-madera': { radio: 0.32, bultos: ({ largo = 3.2 }) => enFila(largo, 0.3), modelo: ({ color = '#a9743a', largo = 3.2, ancho = 0.56, alto = 0.52 }: Datos = {}) => {
    const p = new Piezas(), n = 3, h = alto / n, tramos = Math.max(1, Math.round(largo / 1.6));
    for (let i = 0; i < n; i++) p.caja('pintado', largo - 0.03, h - 0.012, ancho - 0.04, 0, i * h - (i ? 0 : 0.06), 0, tono(color, 0.92 + 0.16 * azarDe(i, largo))); // tablas
    for (let i = 0; i <= tramos; i++) for (const z of [-1, 1]) p.caja('pintado', i % tramos ? 0.2 : 0.11, alto + 0.06, 0.06, (i / tramos - 0.5) * (largo - (i % tramos ? 0 : 0.11)), -0.06, z * (ancho / 2 - 0.03), tono(color, 0.86));
    const verde = ['#33491f', '#3a5324', '#2f441d'], trozos = Math.max(3, Math.round(largo / 0.4)), a = (largo - 0.16) / trozos; // el seto: cajas de alturas apenas distintas, con el lomo más angosto
    for (let i = 0; i < trozos; i++) { const x = ((i + 0.5) / trozos - 0.5) * (largo - 0.16), t = 0.02 * azarDe(i, 7); p.caja('pintado', a, 0.42 + t, 0.48 + t, x, alto - 0.05, 0, verde[i % 3]); p.caja('pintado', a, 0.05, 0.38, x, alto + 0.37 + t, 0, tono(verde[(i + 1) % 3], 1.2)); }
    return p;
  } },

  /** Barril de vino parado, con aros y una planta arriba (`con: 'flores'`, florida). */
  barril: { radio: 0.4, modelo: ({ color = '#5f3a27', con }: Datos = {}) => {
    const p = new Piezas(), r = (y: number) => 0.305 + 0.082 * Math.sin((Math.PI * y) / 0.92);
    p.suma('pintado', torno([-0.05, 0.12, 0.3, 0.46, 0.62, 0.8, 0.92].map((y) => [r(Math.max(0, y)), y]), 14), color);
    for (const y of [0.05, 0.14, 0.3, 0.62, 0.78, 0.87]) p.suma('pintado', torno([[r(y) + 0.008, y - 0.022], [r(y) + 0.01, y + 0.022]], 14), '#37393b');
    p.suma('pintado', new T.CircleGeometry(0.3, 14).rotateX(-Math.PI / 2).translate(0, 0.888, 0), tono(color, 0.8));
    for (let i = 0; i < 8; i++) { const a = i * 2.4, d = i ? 0.17 : 0; p.suma('pintado', new T.IcosahedronGeometry(0.1 + 0.04 * azarDe(i, 9), 0).scale(1, 0.75, 1).translate(Math.cos(a) * d, 0.97 + 0.08 * azarDe(i, 11), Math.sin(a) * d), con === 'flores' && i % 3 === 0 ? '#8f4038' : ['#4d6b30', '#3c5a2a', '#5f7f38'][i % 3]); }
    return p;
  } },

  /** Pizarra de pie de dos hojas, con remate curvo; `fondo` y `letra` para la blanca. */
  pizarra: { radio: 0.3, bultos: () => enFila(0.78, 0.24), modelo: ({ color = '#7a4a30', fondo = '#1f2221', letra = '#dcdad0' }: Datos = {}) => {
    const p = new Piezas(), alto = 1.27, cae = 0.245;
    for (const s of [-1, 1]) {
      const hoja = (g: T.BufferGeometry, c: string) => { g.translate(0, 0, 0.012).rotateX(-cae); if (s < 0) g.rotateY(Math.PI); p.suma('pintado', g.translate(0, 0, s * 0.31), c); };
      hoja(new T.BoxGeometry(0.66, 0.96, 0.02).translate(0, 0.76, 0), fondo);
      for (const x of [-1, 1]) hoja(new T.BoxGeometry(0.06, alto + 0.03, 0.045).translate(x * 0.355, alto / 2, 0), color);
      for (const y of [0.26, alto - 0.03]) hoja(new T.BoxGeometry(0.66, 0.06, 0.04).translate(0, y, 0), color);
      const luna = new T.Shape(); luna.absellipse(0, 0, 0.35, 0.2, 0, Math.PI, false);
      hoja(new T.ShapeGeometry(luna, 8).translate(0, alto, 0.008), fondo); hoja(new T.TorusGeometry(0.36, 0.024, 4, 12, Math.PI).scale(1, 0.6, 1).translate(0, alto, 0), color);
      for (let i = 0; i < 6; i++) { const a = 0.52 * (0.55 + 0.45 * azarDe(i, 31)); hoja(new T.PlaneGeometry(a, i ? 0.028 : 0.05).translate((a - 0.54) / 2, 1.12 - i * 0.125, 0.012), letra); }
    }
    return p;
  } },

  /** Pintura sobre un tramo de cordón: el piso es el de arriba del cordón, y el frente da a la calle. No frena. */
  'cordon-amarillo': { radio: 0, bultos: () => [], modelo: ({ color = '#d9b02a', largo = 0.38 }: Datos = {}) => {
    const p = new Piezas();
    p.caja('pintado', largo, 0.03, 0.168, 0, 0.001, -0.008, color); p.caja('pintado', largo, 0.155, 0.016, 0, -0.146, -0.084, color);
    return p;
  } },
};
