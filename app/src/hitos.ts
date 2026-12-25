import * as T from 'three';
import type { IndiceChunks } from './chunks';
import { Piezas, type Material } from './piezas';

// Agregados modelados a mano sobre edificios conocidos. Se suman en HITOS por identificador de OpenStreetMap.

/** Pared con una abertura en arco, centrada en x, apoyada en y = 0 y con espesor hacia -z. */
function paredConArco(ancho: number, alto: number, vano: number, desde: number, arranque: number, espesor: number) {
  const s = new T.Shape([[-ancho / 2, 0], [ancho / 2, 0], [ancho / 2, alto], [-ancho / 2, alto]].map(([x, y]) => new T.Vector2(x, y))), h = new T.Path();
  h.moveTo(-vano / 2, desde); h.lineTo(vano / 2, desde); h.lineTo(vano / 2, arranque); h.absarc(0, arranque, vano / 2, 0, Math.PI, false); h.lineTo(-vano / 2, desde);
  s.holes.push(h);
  return new T.ExtrudeGeometry(s, { depth: espesor, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -espesor);
}

/** Parroquia San José: torre cuadrada, campanario de ocho lados y aguja. x corre por el frente, -z sale a la calle Roca. */
function parroquia(): Piezas {
  const p = new Piezas(), lado = 3.8, m = lado / 2, cx = 1.6, cz = 1.6, cuerpo = 11.6, cuadrado = 15.8, campanario = 18.9, punta = 22.6;
  p.caja('piedra', lado + 0.14, 1.2, lado + 0.14, cx, -0.8, cz);
  p.caja('blanco', lado, cuerpo, lado, cx, 0, cz);
  p.caja('vidrio', lado - 0.7, cuadrado - cuerpo, lado - 0.7, cx, cuerpo, cz);
  for (let i = 0; i < 4; i++) { // ventanas en arco con la cruz
    const giro = (g: T.BufferGeometry) => g.rotateY(i * Math.PI / 2).translate(cx, cuerpo, cz);
    p.suma('blanco', giro(paredConArco(lado, cuadrado - cuerpo, 1.9, 0.5, 2.5, 0.3).translate(0, 0, m)));
    p.suma('blanco', giro(new T.BoxGeometry(0.22, 3, 0.18).translate(0, 2, m - 0.15)));
    p.suma('blanco', giro(new T.BoxGeometry(1.9, 0.22, 0.18).translate(0, 2.3, m - 0.15)));
  }
  p.caja('blanco', lado + 0.7, 0.28, lado + 0.7, cx, cuadrado, cz);
  p.suma('techo', new T.CylinderGeometry(1.5 * Math.SQRT2, (m + 0.35) * Math.SQRT2, 0.5, 4).rotateY(Math.PI / 4).translate(cx, cuadrado + 0.53, cz));
  const r = 1.55, base = cuadrado + 0.6, cara = 2 * r * Math.tan(Math.PI / 8);
  p.suma('blanco', new T.CylinderGeometry(r, r, 0.3, 8).rotateY(Math.PI / 8).translate(cx, base + 0.15, cz));
  for (let i = 0; i < 8; i++)
    p.suma('blanco', paredConArco(cara, campanario - base, cara * 0.66, 0.6, 1.65, 0.22).translate(0, 0, r).rotateY(i * Math.PI / 4).translate(cx, base, cz));
  p.suma('madera', new T.CylinderGeometry(0.22, 0.48, 0.7, 8).translate(cx, base + 1.3, cz)); // campana
  p.suma('techo', new T.CylinderGeometry(1.25, 2.25, 0.8, 8).rotateY(Math.PI / 8).translate(cx, campanario + 0.4, cz));
  p.suma('techo', new T.ConeGeometry(1.25, punta - campanario - 0.8, 8).rotateY(Math.PI / 8).translate(cx, (punta + campanario + 0.8) / 2, cz));
  p.caja('techo', 0.09, 1.5, 0.09, cx, punta - 0.15, cz); p.caja('techo', 0.8, 0.09, 0.09, cx, punta + 0.8, cz);

  // Frente: portal de madera, zócalo de piedra y ventanas altas entre pilares
  p.caja('piedra', 1.7, 1, 0.16, 4.35, 0, -0.05); p.caja('piedra', 8.8, 1, 0.16, 12.3, 0, -0.05);
  p.caja('madera', 2.7, 3.3, 0.2, 6.55, 0, -0.06); p.caja('vidrio', 0.06, 3, 0.22, 6.55, 0, -0.07);
  p.caja('techo', 3.5, 0.14, 1.5, 6.55, 3.45, -0.7);
  for (let x = 9; x < 16; x += 1.5) { p.caja('vidrio', 0.75, 3.6, 0.08, x, 1.3, -0.02); p.caja('blanco', 0.3, 5.5, 0.3, x + 0.75, 0, -0.08); }
  for (let z = 4.8; z < 12; z += 1.5) { p.caja('vidrio', 0.08, 3.6, 0.75, -0.02, 1.3, z); p.caja('blanco', 0.3, 5.5, 0.3, -0.08, 0, z + 0.75); }
  p.caja('piedra', 0.16, 1, 8.7, -0.05, 0, 8.1);
  return p;
}

/** Municipalidad: torre de granito con reloj en la esquina, balcón, pérgola de entrada y puntales del alero. -z sale a la calle Roca. */
function municipalidad(): Piezas {
  const p = new Piezas(), lado = 4.6, m = lado / 2, cx = 2, cz = 2, alto = 18.2, tope = 19.6;
  p.caja('granito', lado, alto + 1, lado, cx, -1, cz);
  p.caja('vidrio', lado - 0.5, tope - alto, lado - 0.5, cx, alto, cz);
  p.caja('techo', lado + 0.5, 0.3, lado + 0.5, cx, tope, cz);
  for (let i = 0; i < 4; i++) {
    const giro = (g: T.BufferGeometry, y: number) => g.rotateY(i * Math.PI / 2).translate(cx, y, cz);
    p.suma('madera', giro(new T.BoxGeometry(lado + 0.1, 0.22, 0.25).translate(0, 0, m - 0.08), alto + 0.1));
    for (const x of [-m + 0.12, -0.75, 0.75, m - 0.12]) p.suma('madera', giro(new T.BoxGeometry(0.24, tope - alto, 0.24).translate(x, 0, m - 0.12), (alto + tope) / 2));
    // reloj: aro, esfera, horas y agujas
    const reloj = (mat: Material, g: T.BufferGeometry) => p.suma(mat, giro(g, 15.4));
    reloj('azul', new T.CylinderGeometry(0.82, 0.82, 0.1, 24).rotateX(Math.PI / 2).translate(0, 0, m + 0.03));
    reloj('blanco', new T.CylinderGeometry(0.72, 0.72, 0.1, 24).rotateX(Math.PI / 2).translate(0, 0, m + 0.06));
    for (let h = 0; h < 12; h++) reloj('azul', new T.BoxGeometry(0.08, h % 3 ? 0.14 : 0.22, 0.03).translate(0, 0.56, m + 0.12).rotateZ(-h * Math.PI / 6));
    reloj('techo', new T.BoxGeometry(0.09, 0.4, 0.03).translate(0, 0.17, m + 0.14).rotateZ(-10 * Math.PI / 6));
    reloj('techo', new T.BoxGeometry(0.06, 0.58, 0.03).translate(0, 0.26, m + 0.16).rotateZ(-2 * Math.PI / 6));
  }
  const f = cz - m; // cara de la torre que da a Roca
  p.caja('madera', 1.8, 2.5, 0.12, cx, 3.5, f - 0.02); p.caja('vidrio', 1.5, 2.25, 0.14, cx, 3.6, f - 0.03); p.caja('madera', 0.1, 2.3, 0.16, cx, 3.6, f - 0.04);
  p.caja('blanco', 3.2, 0.18, 1, cx, 3.25, f - 0.5);
  for (const y of [3.65, 3.95, 4.25]) { p.caja('madera', 3.2, 0.1, 0.07, cx, y, f - 0.95); for (const s of [-1, 1]) p.caja('madera', 0.07, 0.1, 0.95, cx + s * 1.57, y, f - 0.48); }
  p.caja('madera', 1.9, 2.5, 0.12, cx, 0, f - 0.02); p.caja('vidrio', 1.5, 2.2, 0.14, cx, 0.1, f - 0.03);
  // pérgola
  for (const z of [0.7, 2.7, 4.7]) { for (const s of [-1, 1]) p.caja('madera', 0.2, 3.3, 0.2, cx + s * 1.7, -0.7, f - z); p.caja('madera', 4, 0.2, 0.14, cx, 2.6, f - z); }
  for (const s of [-1, 1]) p.caja('madera', 0.14, 0.2, 5.2, cx + s * 1.7, 2.78, f - 2.6);
  for (let z = 0.15; z < 5.2; z += 0.4) p.caja('madera', 4.2, 0.08, 0.08, cx, 2.97, f - z);
  // puntales que sostienen el alero, sobre Roca
  for (let x = 6.5; x < 25; x += 3) p.suma('madera', new T.BoxGeometry(0.16, 0.16, 2.1).rotateX(0.75).translate(x, 7.5, -0.75));
  return p;
}

/** Parques Nacionales: planta baja blanca con postigos verdes, troncos arriba, buhardillas, porche y chimenea. -z sale a la plaza. */
function parques(): Piezas {
  const p = new Piezas(), L = 24.4, F = 12.6;
  const aguas = (x: number, y: number, ancho: number, alto: number, z: number, fondo: number) => { // techito a dos aguas con su frente
    const a = ancho / 2, v = a + 0.3, poligono = (q: number[][]) => new T.Shape(q.map(([i, j]) => new T.Vector2(i, j)));
    p.suma('tronco', new T.ExtrudeGeometry(poligono([[-a, 0], [a, 0], [0, alto]]), { depth: fondo, bevelEnabled: false }).translate(x, y, z));
    p.suma('teja', new T.ExtrudeGeometry(poligono([[-v, -0.18], [0, alto], [v, -0.18], [v, 0.02], [0, alto + 0.22], [-v, 0.02]]), { depth: fondo + 0.35, bevelEnabled: false }).translate(x, y, z - 0.35));
  };
  const ventana = (x: number, y: number, ancho: number, alto: number, z: number) => {
    p.caja('madera', ancho + 0.2, alto + 0.2, 0.1, x, y - 0.1, z); p.caja('vidrio', ancho, alto, 0.12, x, y, z - 0.01);
    p.caja('blanco', 0.06, alto, 0.14, x, y, z - 0.01); p.caja('blanco', ancho, 0.06, 0.14, x, y + alto / 2, z - 0.01);
  };
  for (const x of [3.3, 7.1, 18.4, 21.8]) {
    p.caja('tronco', 2.1, 1.7, 3.2, x, 3.95, -0.35 + 1.6); ventana(x, 4.45, 1.3, 1, -0.37); aguas(x, 5.65, 2.1, 1.05, -0.35, 3.6);
    ventana(x, 0.95, 1.3, 1.2, -0.02); for (const s of [-1, 1]) p.caja('postigo', 0.6, 1.4, 0.08, x + s * 1.02, 0.85, -0.05);
  }
  for (let y = 2.5; y < 4.6; y += 0.31) { // paredes de troncos, cruzados en las esquinas
    for (const z of [-0.02, F + 0.02]) p.suma('tronco', new T.CylinderGeometry(0.165, 0.165, L + 0.7, 7).rotateZ(Math.PI / 2).translate(L / 2, y, z));
    for (const x of [-0.02, L + 0.02]) p.suma('tronco', new T.CylinderGeometry(0.165, 0.165, F + 0.7, 7).rotateX(Math.PI / 2).translate(x, y + 0.15, F / 2));
  }
  // cuerpo central, con tres ventanas, y su techo tendido
  p.caja('tronco', 7.6, 3.6, 3.4, 12.7, 2.5, -0.4 + 1.7); for (const x of [10.3, 12.7, 15.1]) ventana(x, 4.35, 1.3, 1.1, -0.42);
  p.suma('teja', new T.BoxGeometry(8.4, 0.2, 5).rotateX(-0.28).translate(12.7, 6.55, 1.5));
  for (const x of [8.9, 16.5]) p.suma('tronco', new T.CylinderGeometry(0.17, 0.17, 3.7, 7).translate(x, 4.3, -0.45));
  // porche de troncos
  p.suma('teja', new T.BoxGeometry(8.6, 0.2, 3.2).rotateX(-0.27).translate(12.7, 2.95, -1.55));
  p.suma('tronco', new T.CylinderGeometry(0.15, 0.15, 8.3, 7).rotateZ(Math.PI / 2).translate(12.7, 2.42, -2.6));
  for (const x of [8.8, 9.5, 15.9, 16.6]) p.suma('tronco', new T.CylinderGeometry(0.16, 0.18, 3, 7).translate(x, 0.95, -2.6));
  p.caja('piedra', 8.6, 0.5, 3.1, 12.7, -0.42, -1.5);
  p.caja('madera', 2.1, 2.25, 0.12, 12.7, 0.08, -0.02); for (const s of [-1, 1]) p.caja('vidrio', 0.7, 1.1, 0.14, 12.7 + s * 0.48, 0.95, -0.03);
  for (const x of [10.4, 15]) ventana(x, 0.8, 1.5, 1.2, -0.02);
  p.caja('granito', 1.1, 4.4, 1.1, 9.9, 5.6, 5); p.caja('piedra', 1.35, 0.18, 1.35, 9.9, 10, 5);
  // costados y contrafrente, simples
  const otra = (x: number, z: number, giro: number, y: number) => {
    for (const [m, a, h, f] of [['madera', 1.5, 1.35, 0.42], ['vidrio', 1.3, 1.15, 0.46]] as [Material, number, number, number][]) p.suma(m, new T.BoxGeometry(a, h, f).rotateY(giro).translate(x, y, z));
  };
  for (const y of [1.55, 3.45]) {
    for (const z of [3.2, 9.4]) { otra(0, z, Math.PI / 2, y); otra(L, z, Math.PI / 2, y); }
    for (let x = 2.6; x < L; x += 3.85) otra(x, F, 0, y);
  }
  return p;
}

/** Techo a dos aguas con la cumbrera a lo largo de z: pared del hastial (opcional), dos faldones y tablas de borde al frente. `cx` es el eje e `y` el arranque. */
function dosAguas(p: Piezas, techo: Material, pared: Material | null, borde: Material | null, cx: number, y: number, ancho: number, alto: number, z: number, fondo: number, vuelo: number, sale: number, girar = false) {
  const a = ancho / 2, v = a + vuelo, baja = -vuelo * alto / a, forma = (q: number[][]) => new T.Shape(q.map(([i, j]) => new T.Vector2(i, j)));
  const suma = (m: Material, q: number[][], z0: number, z1: number) => {
    const g = new T.ExtrudeGeometry(forma(q), { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
    if (girar) g.rotateY(-Math.PI / 2).translate(z + fondo, y, cx); else g.translate(cx, y, z);
    p.suma(m, g);
  };
  if (pared) suma(pared, [[-a, 0], [a, 0], [0, alto]], 0, fondo);
  const agua = (m: Material, abajo: number, arriba: number, z0: number, z1: number) =>
    suma(m, [[-v, baja + abajo], [0, alto + abajo], [v, baja + abajo], [v, baja + arriba], [0, alto + arriba], [-v, baja + arriba]], z0, z1);
  agua(techo, 0.02, 0.2, -sale, fondo + sale);
  if (borde) agua(borde, -0.2, 0.14, -sale - 0.06, -sale);
}

/** Barra entre dos puntos del frente (plano xy), apoyada en `z`. */
function barra(p: Piezas, m: Material, x0: number, y0: number, x1: number, y1: number, z: number, grueso = 0.22) {
  p.suma(m, new T.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), grueso, 0.14).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2, z));
}

/** Abertura con marco sobre una pared que mira a -z, o a -x si `lado`. `u` corre por la pared; `fuera` es dónde está la pared. */
function abertura(p: Piezas, marco: Material, relleno: Material, u: number, y: number, ancho: number, alto: number, fuera = 0, lado = false, cruz = false) {
  const caja = (m: Material, a: number, h: number, du: number, dy: number, sale: number) =>
    lado ? p.caja(m, 0.12, h, a, fuera - sale, y + dy, u + du) : p.caja(m, a, h, 0.12, u + du, y + dy, fuera - sale);
  caja(marco, ancho + 0.24, alto + 0.24, 0, -0.12, 0); caja(relleno, ancho, alto, 0, 0, 0.03);
  if (cruz) { caja(marco, 0.07, alto, 0, 0, 0.05); caja(marco, ancho, 0.07, 0, alto / 2, 0.05); }
}

/** Cooperativa Telefónica: hastial ancho verde con armadura de madera, vidrieras abajo, ala de dos pisos al norte y antena. -z sale a la calle Drury. */
function cooperativa(): Piezas {
  const p = new Piezas(), F = 23.6, cx = 15.9, A = 17, ala = 7.4;
  dosAguas(p, 'techo', 'menta', 'barniz', cx, 3.2, A, 3.8, 0, F, 0.9, 1.1);
  for (const [x, y] of [[0, 3.55], [-4, 1.75], [4, 1.75], [-7.6, 0.2], [7.6, 0.2]]) p.caja('barniz', 0.26, 0.26, 1.1, cx + x, 3.1 + y - 0.35, -0.55); // cabezas de las correas
  // armadura a la vista
  p.caja('barniz', A + 0.3, 0.34, 0.16, cx, 3.05, -0.08); p.caja('barniz', 0.24, 3.4, 0.16, cx, 3.3, -0.08);
  for (const s of [-1, 1]) {
    barra(p, 'barniz', cx + s * 0.1, 3.45, cx + s * 3.6, 5.2, -0.08, 0.2);
    abertura(p, 'barniz', 'vidrio', cx + s * 0.95, 4.75, 1.05, 1.15); p.caja('blanco', 0.9, 0.5, 0.06, cx + s * 0.95, 5.3, -0.08);
  }
  // planta baja: laja a la izquierda y tres paños vidriados con la puerta al medio
  p.caja('laja', 5.4, 3.05, 0.14, 21.7, 0, -0.05); p.caja('laja', 13.5, 0.65, 0.18, 12.2, 0, -0.07);
  for (const x of [18.8, 15, 12.6, 8.6, 7.5]) p.caja('barniz', 0.36, 3.1, 0.3, x, 0, -0.14);
  for (const [x, a] of [[16.9, 3.4], [10.6, 3.6]]) { p.caja('vidrio', a, 2.1, 0.1, x, 0.75, -0.04); p.caja('blanco', a, 0.5, 0.06, x, 2.25, -0.08); p.caja('barniz', a, 0.12, 0.2, x, 0.68, -0.1); }
  p.caja('vidrio', 2, 2.75, 0.1, 13.8, 0.05, -0.1); p.caja('blanco', 0.07, 2.7, 0.14, 13.8, 0.05, -0.1); p.caja('piedra', 3, 0.14, 1.2, 13.8, -0.12, -0.7);
  // ala norte, con la cumbrera a lo largo de la calle
  p.caja('menta', ala, 2.5, 13, ala / 2, 3.2, 7.1);
  dosAguas(p, 'techo', 'menta', 'barniz', 7.1, 5.7, 13, 1.9, 0, ala, 0.8, 0.5, true);
  p.suma('techo', new T.BoxGeometry(ala + 1, 0.16, 2).rotateX(-0.32).translate(ala / 2 - 0.2, 3.65, -0.3));
  p.caja('barniz', 5.8, 1, 0.14, 3.6, 4.55, 0.56); for (let x = 1.3; x < 6.4; x += 1.15) p.caja('vidrio', 0.95, 0.78, 0.16, x, 4.66, 0.54);
  abertura(p, 'barniz', 'vidrio', 4.6, 0.9, 2, 1.5); p.caja('barniz', 0.3, 3.2, 0.3, 0.1, 0, -0.1); barra(p, 'barniz', 0.3, 2.2, 1.6, 3.2, -0.3, 0.16);
  abertura(p, 'barniz', 'vidrio', 7.1, 4.9, 1.7, 1.5, 0, true, true);
  for (const z of [3, 6, 9.2, 12]) abertura(p, 'barniz', 'vidrio', z, 1, 1.1, 1.3, 0, true);
  for (const z of [16, 19, 22]) abertura(p, 'barniz', 'vidrio', z, 1, 1, 1.2, 0, true);
  // antena de telefonía, atrás
  const ax = 12, az = 19;
  for (let i = 0; i < 3; i++) {
    const g = i * Math.PI * 2 / 3, x = ax + Math.sin(g) * 0.45, z = az + Math.cos(g) * 0.45;
    p.caja('metal', 0.1, 14, 0.1, x, 5, z);
    for (const y of [14.4, 17]) p.caja('blanco', 0.3, 1.8, 0.2, ax + Math.sin(g) * 0.95, y, az + Math.cos(g) * 0.95);
  }
  for (let y = 5.5; y < 19; y += 1.1) p.suma('metal', new T.CylinderGeometry(0.5, 0.5, 0.07, 3).translate(ax, y, az));
  return p;
}

/** Teatro San José: galpón de madera barnizada con aberturas blancas. Al frente, la casita octogonal de informes. -z sale a la calle Drury. */
function teatro(): Piezas {
  const p = new Piezas(), A = 15.2, F = 29.8;
  for (const x of [0, A]) for (const z of [0, F]) p.caja('blanco', 0.26, 3.4, 0.26, x, 0, z);
  for (const s of [-1, 1]) barra(p, 'barniz', A / 2, 7.05, A / 2 + s * 8.1, 3, -0.56, 0.24); // tablas del borde del techo
  abertura(p, 'blanco', 'barniz', 7.6, 0.05, 2.3, 2.5); p.caja('blanco', 0.08, 2.5, 0.14, 7.6, 0.05, -0.06); abertura(p, 'blanco', 'vidrio', 7.6, 2.95, 2.3, 0.75, 0, false, true);
  abertura(p, 'blanco', 'vidrio', 13, 0.05, 1, 2.2); abertura(p, 'blanco', 'vidrio', 2.4, 0.05, 1, 2.2); abertura(p, 'blanco', 'vidrio', 7.6, 5, 0.8, 0.9);
  p.caja('madera', 0.9, 0.6, 0.08, 11.2, 1.4, -0.05); p.caja('piedra', 4, 0.14, 1.6, 7.6, -0.12, -0.8);
  for (let z = 3.2; z < F - 1; z += 4.7) abertura(p, 'blanco', 'vidrio', z, 0.85, 1, 1.5, 0, true);
  for (const x of [3.6, 11.6]) p.caja('blanco', 1.24, 1.74, 0.12, x, 0.73, F), p.caja('vidrio', 1, 1.5, 0.18, x, 0.85, F);
  // casita de informes: ocho lados, ventanas repartidas y techo de tejuela
  const x = -1.8, z = -4.6, r = 1.9, cara = 2 * r * Math.tan(Math.PI / 8);
  p.suma('barniz', new T.CylinderGeometry(r / Math.cos(Math.PI / 8), r / Math.cos(Math.PI / 8), 3, 8).rotateY(Math.PI / 8).translate(x, 0.9, z));
  for (let i = 0; i < 8; i++) {
    const giro = (m: Material, g: T.BufferGeometry) => p.suma(m, g.rotateY(i * Math.PI / 4).translate(x, 0, z));
    giro('blanco', new T.BoxGeometry(cara * 0.78, 1.1, 0.08).translate(0, 1.6, r)); giro('vidrio', new T.BoxGeometry(cara * 0.68, 0.98, 0.1).translate(0, 1.6, r + 0.01));
    for (const u of [-0.17, 0.17]) giro('blanco', new T.BoxGeometry(0.05, 1, 0.12).translate(u * cara, 1.6, r + 0.01)); giro('blanco', new T.BoxGeometry(cara * 0.7, 0.05, 0.12).translate(0, 1.6, r + 0.01));
  }
  p.suma('teja', new T.CylinderGeometry(0.95, 2.85, 0.85, 8).rotateY(Math.PI / 8).translate(x, 2.8, z));
  p.suma('barniz', new T.CylinderGeometry(0.85, 0.85, 0.7, 8).rotateY(Math.PI / 8).translate(x, 3.5, z)); p.suma('teja', new T.ConeGeometry(1.3, 0.8, 8).rotateY(Math.PI / 8).translate(x, 4.2, z));
  return p;
}

/** Artesanías Neuquinas: sobre el techo bajo asoma una lucerna corrida de tablas claras. -z sale a Rosas y a la plaza. */
function artesanias(): Piezas {
  const p = new Piezas(), A = 9.9, F = 21.7, L = 3.1, y = 3, alto = 5.7; // L: el cuerpo de piedra de la entrada, a la derecha del que mira
  // planta alta retirada, con la fila de ventanas de madera
  p.caja('marron', A - L, alto - y, F - 2.6, (A + L) / 2, y, 2.6 + (F - 2.6) / 2); p.caja('techo', A - L + 0.9, 0.2, F - 1.9, (A + L) / 2 + 0.2, alto, 2.3 + (F - 1.9) / 2);
  p.caja('barniz', A - L - 0.3, 1.5, 0.12, (A + L) / 2, 3.95, 2.56);
  for (let k = 0; k < 5; k++) p.caja('vidrio', 1.1, 1.26, 0.16, L + 0.75 + k * 1.33, 4.07, 2.54);
  // cuerpo de piedra de dos niveles, con la entrada vidriada
  p.caja('piedra', L, alto + 0.25, 5, L / 2, -0.1, 3.7); p.caja('techo', L + 0.3, 0.16, 5.4, L / 2, alto + 0.15, 3.7);
  p.caja('barniz', L - 0.3, 2.6, 0.14, L / 2, 0, -0.06); for (const x of [0.62, 1.55, 2.48]) p.caja('vidrio', 0.76, 2.3, 0.18, x, 0.14, -0.07);
  p.caja('barniz', L - 0.5, 1.2, 0.12, L / 2, 3.35, 1.18); p.caja('vidrio', L - 0.8, 0.96, 0.16, L / 2, 3.47, 1.16);
  // planta baja: vidrieras de madera miel entre pilares
  p.caja('barniz', A - L - 0.5, 2.05, 0.12, (A + L) / 2, 0.5, -0.05); for (let k = 0; k < 4; k++) p.caja('vidrio', 1.36, 1.8, 0.16, L + 1.03 + k * 1.58, 0.62, -0.07);
  // alero de chapa que baja de la planta alta hasta la vereda, con sus postes
  const z0 = -1.9, y0 = 2.6, z1 = 2.6, y1 = 3.95, hondo = Math.hypot(z1 - z0, y1 - y0);
  p.suma('techo', new T.BoxGeometry(A - L + 0.9, 0.1, hondo).rotateX(-Math.atan2(y1 - y0, z1 - z0)).translate((A + L) / 2 + 0.25, (y0 + y1) / 2 + 0.06, (z0 + z1) / 2));
  p.caja('barniz', A - L + 0.7, 0.24, 0.14, (A + L) / 2 + 0.25, y0 - 0.22, z0 + 0.2);
  for (let k = 0; k < 4; k++) p.caja('barniz', 0.2, 2.5, 0.2, L + 0.2 + k * 2.2, -0.1, z0 + 0.25);
  // frontón tallado sobre el alero
  const cx = (A + L) / 2;
  p.suma('barniz', new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-1.9, 0), new T.Vector2(1.9, 0), new T.Vector2(0, 1.35)]), { depth: 0.2, bevelEnabled: false }).translate(cx, 2.75, z0 - 0.05));
  for (const s of [-1, 1]) p.suma('techo', new T.BoxGeometry(2.5, 0.09, 2.2).rotateZ(-s * Math.atan2(1.35, 1.9)).translate(cx + s * 1, 3.5, z0 + 0.95));
  for (const [dx, h] of [[-0.95, 0.2], [-0.48, 0.5], [0, 0.75], [0.48, 0.5], [0.95, 0.2]]) p.caja('marron', 0.12, h, 0.06, cx + dx, 2.9, z0 - 0.08);
  return p;
}

/** Cartel pintado en el momento, mirando a la calle. `x`,`y` son el centro dentro del modelo. */
function rotulo(x: number, y: number, z: number, ancho: number, alto: number, dibuja: (c: CanvasRenderingContext2D, w: number, h: number) => void): T.Mesh {
  const lienzo = document.createElement('canvas'), w = Math.round(ancho * 160), h = Math.round(alto * 160);
  lienzo.width = w; lienzo.height = h; dibuja(lienzo.getContext('2d')!, w, h);
  const map = new T.CanvasTexture(lienzo); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const m = new T.Mesh(new T.PlaneGeometry(ancho, alto).rotateY(Math.PI), new T.MeshLambertMaterial({ map, transparent: true }));
  m.position.set(x, y, z); return m;
}

const MAG = 10; // ancho del local; en el modelo x = 0 es la derecha del que mira desde la calle

/** MAG Tecnología (Elordi 670): cartel de chapa con ondas, faja con los rubros y frente de vidrio. -z sale a Elordi. */
function mag(): Piezas {
  const p = new Piezas(), W = MAG;
  const chapa = (x0: number, x1: number, y0: number, y1: number) => {
    p.caja('gris', x1 - x0, y1 - y0, 0.36, (x0 + x1) / 2, y0, -0.18);
    for (let y = y0 + 0.04; y < y1 - 0.07; y += 0.14) p.caja('grisoscuro', x1 - x0 + 0.02, 0.06, 0.4, (x0 + x1) / 2, y, -0.19);
  };
  chapa(0, W, 3, 4.35); chapa(0, 0.7, 0, 3); // y baja como columna a la derecha
  // letras con volumen: u corre de izquierda a derecha visto desde la calle
  const trazo = (u0: number, y0: number, u1: number, y1: number) => barra(p, 'blanco', W - u0, y0, W - u1, y1, -0.46, 0.17);
  trazo(0.7, 3.3, 0.7, 4.05); trazo(0.7, 4, 1.35, 3.5); trazo(1.35, 3.5, 2, 4); trazo(2, 4.05, 2, 3.3);
  trazo(2.45, 3.3, 3.1, 4.02); trazo(3.1, 4.02, 3.75, 3.3); trazo(2.8, 3.52, 3.4, 3.52);
  trazo(5.3, 3.97, 4.3, 3.97); trazo(4.35, 4.02, 4.35, 3.31); trazo(4.3, 3.37, 5.3, 3.37); trazo(5.24, 3.32, 5.24, 3.7); trazo(5.28, 3.66, 4.8, 3.66);
  p.caja('grisoscuro', W - 0.7, 0.36, 0.2, (W + 0.7) / 2, 2.64, -0.1); // faja de los rubros
  // frente: seis paños, puertas en los dos del medio
  const paño = (W - 0.7) / 6;
  p.caja('vidrio', W - 0.7, 2.64, 0.04, (W + 0.7) / 2, 0, -0.02);
  for (const y of [1, 1.65]) p.caja('metal', W - 0.9, 0.05, 0.05, (W + 0.7) / 2, y, -0.055);
  const cosas: Material[] = ['blanco', 'azul', 'metal', 'amarillo', 'gris'];
  for (let i = 0; i < 46; i++) p.caja(cosas[(i * 7) % 5], 0.1 + (i % 3) * 0.05, 0.14 + (i % 4) * 0.05, 0.03, 0.9 + ((i * 0.83) % 8.9), i % 2 ? 1.05 : 1.7, -0.06);
  for (let i = 0; i <= 6; i++) p.caja('grisoscuro', 0.16, 2.64, 0.2, 0.7 + i * paño - (i === 6 ? 0.08 : 0), 0, -0.1);
  for (let i = 0; i < 6; i++) {
    const c = 0.7 + (i + 0.5) * paño;
    if (i === 2 || i === 3) { // puerta con zócalo del mismo color
      for (const s of [-1, 1]) p.caja('gris', 0.09, 2.3, 0.1, c + s * (paño / 2 - 0.14), 0, -0.09);
      p.caja('gris', paño - 0.2, 0.55, 0.1, c, 0, -0.09); p.caja('gris', paño - 0.2, 0.12, 0.1, c, 2.24, -0.09); p.caja('metal', 0.04, 0.4, 0.14, c + (i === 2 ? -1 : 1) * (paño / 2 - 0.28), 0.95, -0.1);
    } else { p.caja('grisoscuro', paño - 0.1, 0.45, 0.18, c, 0, -0.1); p.caja('gris', paño - 0.1, 0.07, 0.14, c, 2.3, -0.09); }
  }
  p.caja('piedra', W, 0.5, 0.3, W / 2, -0.5, -0.1);
  // dos ventanas chicas en la medianera lisa de la esquina, por encima del techo
  for (const z of [3, 6.5]) { p.caja('blanco', 0.1, 0.86, 0.76, 0.02, 4.7, z); p.caja('vidrio', 0.14, 0.7, 0.6, 0.02, 4.78, z); }
  return p;
}

/** Lo escrito en la fachada de MAG. */
function magRotulos(): T.Object3D[] {
  const W = MAG, rubros = ['Insumos accesorios', 'Servicio técnico PC - Notebook', 'Elordi 670', 'Impresoras audio - video', 'Video vigilancia alarmas'];
  return [
    rotulo(W - 7.4, 3.58, -0.47, 3.2, 0.42, (c, w, h) => {
      c.fillStyle = '#f3f2ec'; c.font = `bold ${h * 0.6}px Arial, sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'center';
      [...'TECNOLOGIA'].forEach((l, i) => c.fillText(l, w * (i + 0.5) / 10, h * 0.42)); c.fillRect(w * 0.01, h * 0.84, w * 0.98, h * 0.08);
    }),
    rotulo((W + 0.7) / 2, 2.82, -0.22, W - 0.8, 0.3, (c, w, h) => {
      c.fillStyle = '#f3f2ec'; c.font = `${h * 0.42}px Arial, sans-serif`; c.textBaseline = 'middle'; c.textAlign = 'center';
      rubros.forEach((t, i) => c.fillText(t, w * (i + 0.5) / 5, h / 2, w / 5 - 14));
      for (let i = 1; i < 5; i++) c.fillRect(w * i / 5 - 1, h * 0.2, 2, h * 0.6);
    }),
  ];
}

/** Banco Nación: volumen alto de doble altura, losa blanca que sube y vuela sobre la avenida, pilares finos y piedra;
 *  anexo de ladrillo retirado a la derecha. x = 0 es la derecha del que mira desde la calle; -z sale a San Martín. */
function banco(): Piezas {
  const p = new Piezas(), W = 24.5, F = 20, H = 7, paño = W / 7;
  // losa inclinada: más alta hacia la calle, con borde grueso y filete verde
  const losa = (m: Material, grueso: number, y: number, z0: number, z1: number) =>
    p.suma(m, new T.BoxGeometry(W + 1, grueso, z1 - z0).rotateX(0.065).translate(W / 2, y + (F / 2 - 1.5 - (z0 + z1) / 2) * 0.065, (z0 + z1) / 2));
  losa('blanco', 0.5, H + 0.2, -1.7, F + 0.3); losa('verde', 0.07, H + 0.5, -1.72, F + 0.32);
  // costados y fondo de piedra
  p.caja('sillar', 0.3, H, F, 0.1, -0.3, F / 2 - 0.05); p.caja('sillar', 0.3, H, F, W - 0.1, -0.3, F / 2 - 0.05); p.caja('sillar', W, H, 0.3, W / 2, -0.3, F - 0.15);
  p.caja('blanco', W, H - 4.6, 0.14, W / 2, 4.6, -0.04);
  for (let i = 0; i < 7; i++) {
    const c = (i + 0.5) * paño, entrada = i === 6, tira = i !== 0 && i !== 3 && !entrada;
    p.caja('grisoscuro', paño, 1.55, 0.18, c, 4.6, -0.08); p.caja('vidrio', paño - 0.2, 1.35, 0.22, c, 4.7, -0.09); // banda de ventanas
    for (const s of [-0.25, 0.25]) p.caja('grisoscuro', 0.07, 1.4, 0.24, c + s * paño, 4.68, -0.1);
    if (entrada) { // hacia la esquina (izquierda del que mira)
      p.caja('grisoscuro', paño, 4.6, 0.1, c, 0, -0.04); p.caja('vidrio', 2.2, 2.8, 0.14, c, 0.15, -0.07); p.caja('metal', 0.07, 2.8, 0.18, c, 0.15, -0.08);
      p.caja('vidrio', paño - 0.4, 1.3, 0.14, c, 3.15, -0.07);
      p.suma('piedra', new T.BoxGeometry(4.2, 0.12, 1.4).rotateZ(-0.05).translate(c - 1.6, 0, -0.85)); // rampa y baranda
      p.suma('metal', new T.BoxGeometry(4.2, 0.06, 0.06).rotateZ(-0.05).translate(c - 1.6, 0.95, -1.5));
      for (let x = c - 3.6; x <= c + 0.4; x += 1) p.caja('metal', 0.05, 0.95, 0.05, x, 0, -1.5);
    } else {
      p.caja('sillar', paño - (tira ? 0.7 : 0.1), 4.6, 0.22, c + (tira ? 0.3 : 0), -0.3, -0.06);
      if (tira) p.caja('vidrio', 0.55, 4.9, 0.2, c - paño / 2 + 0.45, -0.3, -0.07);
      for (let y = 0.45; y < 4.3; y += 0.42) p.caja('gris', paño - (tira ? 0.7 : 0.1), 0.025, 0.02, c + (tira ? 0.3 : 0), y, -0.172); // hiladas
      const ancho = paño - (tira ? 0.7 : 0.1), x0 = c + (tira ? 0.3 : 0) - ancho / 2;
      for (let f = 0; f < 10; f++) for (let x = 0.3 + (f % 3) * 0.27; x < ancho - 0.1; x += 0.85) p.caja('gris', 0.025, 0.4, 0.02, x0 + x, 0.05 + f * 0.42, -0.172); // juntas trabadas
    }
  }
  for (let i = 0; i <= 7; i++) p.caja('blanco', 0.28, H + 1.1, 0.34, Math.min(Math.max(i * paño, 0.14), W - 0.14), -0.3, -0.55);
  for (const i of [1, 3, 5]) { // banderas argentinas en mástiles cortos
    const bandera = (m: Material, y: number) => p.suma(m, new T.BoxGeometry(0.05, 0.28, 0.9).translate(0, y, -0.45).rotateX(0.6).translate(i * paño, 4.7, -0.75));
    bandera('celeste', 0.28); bandera('blanco', 0); bandera('celeste', -0.28);
    p.suma('metal', new T.BoxGeometry(0.06, 0.06, 1.2).rotateX(0.6).translate(i * paño, 4.68, -1.2));
  }
  // anexo bajo de ladrillo, retirado, con techo de chapa verde, ventana con reja y portón de madera
  const z = 12;
  p.caja('ladrillo', 7, 3.2, 0.2, -3.5, -0.3, z - 0.08);
  p.suma('verde', new T.BoxGeometry(7.6, 0.16, 2.2).rotateX(-0.3).translate(-3.5, 3.15, z - 0.5));
  p.caja('vidrio', 1.6, 1.2, 0.1, -2, 0.9, z - 0.2); for (let x = -2.7; x < -1.2; x += 0.23) p.caja('grisoscuro', 0.04, 1.3, 0.06, x, 0.85, z - 0.28);
  p.caja('madera', 1.8, 2.4, 0.12, -5.2, -0.1, z - 0.2); p.caja('tronco', 0.04, 2.3, 0.14, -5.2, -0.1, z - 0.22);
  // césped con rosales adelante del anexo, franja verde entre la vereda y el cordón, y cordón amarillo
  p.caja('hoja', 6.6, 0.1, 9, -3.6, -0.14, z - 5.2);
  // El cordón pasa de 4,2 a 4,5 m del frente (un poco cruzado): la franja va pegada a él, y la vereda ancha queda entera contra la pared
  const cordon = (x: number) => -4.23 - 0.0127 * x, largo = (m: 'hoja' | 'amarillo', ancho: number, alto: number, grueso: number, y: number, adentro: number) =>
    p.suma(m, new T.BoxGeometry(ancho, alto, grueso).translate(0, alto / 2, 0).rotateY(0.0127).translate(W / 2 - 3, y, cordon(W / 2 - 3) + adentro));
  largo('hoja', W + 6, 0.1, 0.8, -0.17, 0.55); largo('amarillo', W + 8, 0.22, 0.16, -0.3, 0.07);
  const rosal = (x: number, zr: number, i: number) => {
    p.suma('hoja', new T.IcosahedronGeometry(0.3, 0).translate(x, 0.12, zr));
    for (let k = 0; k < 3; k++) p.suma(i % 2 ? 'rosa' : 'blanco', new T.IcosahedronGeometry(0.075, 0).translate(x + Math.cos(k * 2.1) * 0.2, 0.34 + 0.05 * k, zr + Math.sin(k * 2.1) * 0.2));
  };
  for (let i = 0; i < 17; i++) rosal(0.8 + i * 1.4, cordon(0.8 + i * 1.4) + 0.55, i);
  for (let i = 0; i < 9; i++) rosal(-6.3 + (i % 3) * 2.6, z - 8 + Math.floor(i / 3) * 2.4, i);
  return p;
}

const MAMUSIA = 25.6; // largo sobre Moreno hasta la ochava; en el modelo x = MAMUSIA es la izquierda (la esquina con la avenida)
/** La ochava de Mamusia, donde está la entrada: su medio (x, z), cuánto mide y el giro que lleva -z a mirar al cruce. */
const OCHAVA = { x: MAMUSIA + 1.15, z: 1.13, ancho: 3.17, giro: -0.777 }, FRENTE = -0.36; // la cara, por delante del alero

/** Mamusia: casa blanca de una planta y altillo, con la entrada en la ochava bajo un hastial angosto de techo quebrado. -z sale a Moreno. */
function mamusia(): Piezas {
  const p = new Piezas(), q = new Piezas(), L = MAMUSIA, m = OCHAVA.ancho / 2, av = L + 2.3;
  const forma = (mat: Material, l: number[][], z0: number, z1: number) => q.suma(mat, new T.ExtrudeGeometry(new T.Shape(l.map(([i, j]) => new T.Vector2(i, j))), { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0));
  // el hastial, en los ejes de la ochava: x a lo largo, -z hacia el cruce
  forma('blanco', [[-m, -0.8], [m, -0.8], [m, 3.2], [m - 0.2, 5.15], [0, 6.25], [0.2 - m, 5.15], [-m, 3.2]], FRENTE, 0.2);
  forma('blanco', [[-m, 3.2], [m, 3.2], [m - 0.2, 5.15], [0, 6.25], [0.2 - m, 5.15]], 0.2, 5);
  forma('marron', [[-m - 0.2, 3.05], [0.12 - m, 5.28], [0, 6.52], [m - 0.12, 5.28], [m + 0.2, 3.05], [m + 0.04, 3.05], [m - 0.24, 5.2], [0, 6.27], [0.24 - m, 5.2], [-m - 0.04, 3.05]], FRENTE - 0.42, 5.2);
  abertura(q, 'madera', 'vidrio', 0, 3.85, 1.3, 1.25, FRENTE, false, true);
  abertura(q, 'madera', 'madera', 0, 0, 1.15, 2.25, FRENTE); q.caja('marron', 0.05, 2.2, 0.14, 0, 0, FRENTE - 0.06);
  for (const s of [-1, 1]) q.caja('vidrio', 0.32, 1.5, 0.14, s * 0.29, 0.5, FRENTE - 0.05);
  for (const s of [-1, 1]) q.caja('piedra', m - 0.7, 1.05, 0.16, s * (m + 0.7) / 2, -0.3, FRENTE - 0.04);
  for (const s of [-1, 1]) q.caja('piedra', 0.14, 1.05, 0.36, s * m, -0.3, FRENTE / 2);
  q.caja('piedra', 1.7, 0.75, 0.6, 0, -0.75, FRENTE - 0.3); // umbral
  for (const [mat, g] of q.juntas()) p.suma(mat, g.rotateY(OCHAVA.giro).translate(OCHAVA.x, 0, OCHAVA.z));

  p.caja('piedra', L, 1.05, 0.16, L / 2, -0.3, -0.04); p.caja('piedra', 0.16, 1.05, 6.7, av + 0.02, -0.3, 5.65);
  for (const u of [2.7, 6.2, 10.2, 13.6, 17, 20.4]) abertura(p, 'madera', 'vidrio', L - u, 0.95, 1.2, 1.25, 0, false, true); // el cuerpo bajo
  p.suma('tabla', new T.BoxGeometry(5, 0.14, 1.6).rotateX(-0.3).translate(2.8, 2.75, -0.7)); // alero del fondo
  for (const x of [0.5, 5]) p.caja('madera', 0.14, 2.5, 0.14, x, -0.1, -1.35);
  for (const z of [4.4, 7.4]) { p.caja('madera', 0.12, 1.44, 1.34, av + 0.03, 0.86, z); p.caja('vidrio', 0.16, 1.2, 1.1, av + 0.03, 0.98, z); p.caja('madera', 0.2, 1.2, 0.07, av + 0.03, 0.98, z); }
  p.caja('madera', 2, 1.15, 1.5, av - 1.35, 3.45, 5.6); p.caja('vidrio', 0.1, 0.8, 1.1, av - 0.34, 3.65, 5.6); p.caja('madera', 0.14, 0.8, 0.07, av - 0.33, 3.65, 5.6); // buhardilla sobre la avenida
  p.suma('marron', new T.BoxGeometry(2.7, 0.12, 1.9).rotateZ(-0.18).translate(av - 1.25, 4.72, 5.6));
  return p;
}

/** Ramillete popular en azul y rojo, con hojas. */
function ramo(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const punto = (color: string, i: number, j: number, a: number) => { c.fillStyle = color; c.beginPath(); c.arc(x + i * r, y + j * r, a * r, 0, Math.PI * 2); c.fill(); };
  for (const [i, j] of [[-0.7, 0.2], [0.7, 0.2], [-0.45, 0.65], [0.45, 0.65], [0, 0.9], [0, -0.85]]) punto('#2f6b3a', i, j, 0.24);
  for (const [i, j, color] of [[0, 0, '#c42f2f'], [-0.55, -0.4, '#2a57a8'], [0.55, -0.4, '#2a57a8'], [0, 0.55, '#2a57a8'], [-0.6, 0.55, '#c42f2f'], [0.6, 0.55, '#c42f2f']] as [number, number, string][]) {
    for (let k = 0; k < 6; k++) punto(color, i + Math.cos(k) * 0.17, j + Math.sin(k) * 0.17, 0.13);
    punto('#f2c43d', i, j, 0.09);
  }
}

/** Cartel de borde calado, ramos a los lados de la puerta y guardas bajo el alero. */
function mamusiaRotulos(): T.Object3D[] {
  const guarda = (x: number, ancho: number) => rotulo(x, 2.7, -0.09, ancho, 0.26, (c, w, h) => { for (let i = h / 2; i < w; i += h * 1.5) ramo(c, i, h / 2, h * 0.42); });
  const ochava = new T.Group(), av = new T.Group(); ochava.position.set(OCHAVA.x, 0, OCHAVA.z); ochava.rotation.y = OCHAVA.giro; av.position.set(MAMUSIA + 2.3, 0, 5.9); av.rotation.y = -Math.PI / 2;
  ochava.add(
    rotulo(0, 3.02, FRENTE - 0.2, 2.3, 0.85, (c, w, h) => {
      c.fillStyle = '#b57a3c'; c.fillRect(h * 0.12, h * 0.12, w - h * 0.24, h * 0.76);
      for (let i = h * 0.2; i < w - h * 0.1; i += h * 0.22) for (const j of [h * 0.13, h * 0.87]) { c.beginPath(); c.arc(i, j, h * 0.11, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = '#5a3418'; c.lineWidth = 4; c.strokeRect(h * 0.2, h * 0.22, w - h * 0.4, h * 0.56);
      c.fillStyle = '#a81f1f'; c.font = `bold italic ${h * 0.5}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Mamusia', w / 2, h * 0.52);
    }),
    ...[-1.13, 1.13].map((d) => rotulo(d, 1.5, FRENTE - 0.09, 0.72, 1.35, (c, w, h) => { ramo(c, w / 2, h * 0.3, w * 0.4); ramo(c, w / 2, h * 0.72, w * 0.3); })),
  );
  av.add(guarda(0, 5.4));
  return [ochava, av, guarda(MAMUSIA / 2 + 2.6, MAMUSIA - 6)];
}

/** Estación YPF de Koessler y Curruhuinca: playa, alero blanco con filete azul, columnas y surtidores. El origen es la esquina
    delantera del quiosco (lo dibuja edificios.ts); x corre hacia el este y -z sale a la calle. */
function estacion(): Piezas {
  const p = new Piezas(), azul = 0x1650a8, cx = -9.5, cz = 1.5;
  p.caja('piedra', 19, 0.7, 10, cx, -0.66, cz);
  p.caja('blanco', 17, 0.75, 8, cx, 4.6, cz);
  for (const s of [-1, 1]) {
    p.caja('azul', 17.06, 0.22, 0.06, cx, 4.72, cz + s * 4.02);
    p.caja('azul', 0.06, 0.22, 8.06, cx + s * 8.52, 4.72, cz);
  }
  for (const x of [-15.5, -9.5, -3.5]) {
    p.caja('piedra', 1.1, 0.2, 4.4, x, 0, cz);
    for (const z of [-1.3, 4.3]) p.caja('blanco', 0.26, 4.6, 0.26, x, 0, z);
    for (const z of [0.5, 2.5]) { p.caja('blanco', 0.75, 1.5, 0.5, x, 0.2, z); p.caja('pintado', 0.77, 0.45, 0.52, x, 1.7, z, azul); p.caja('vidrio', 0.55, 0.35, 0.54, x, 1.2, z); }
  }
  for (let x = -17.5; x <= -1.5; x += 2) p.caja('pintado', 0.18, 0.8, 0.18, x, 0, -3.4, 0xe8b81c); // bolardos amarillos
  p.caja('pintado', 0.3, 5.2, 0.3, -18.6, 0, -2.6, 0xd8d8d8); p.caja('pintado', 1.7, 2.6, 0.35, -18.6, 3.4, -2.6, azul);
  return p;
}

function estacionRotulos(): T.Object3D[] {
  const marca = (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = '#1650a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = `bold italic ${h * 0.7}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('YPF', w / 2, h / 2);
  };
  return [rotulo(-9.5, 4.97, -2.56, 2.6, 0.62, marca), rotulo(-18.6, 4.7, -2.79, 1.5, 0.8, marca)];
}

/** Para cada hito, el modelo y las dos puntas de su frente dentro del contorno (la primera es el origen). */
export const HITOS: Record<string, { modelo: () => Piezas; rotulos?: () => T.Object3D[]; desde: number; hasta: number }> = {
  '836815437': { modelo: parroquia, desde: 1, hasta: 0 },
  '451972974': { modelo: parques, desde: 1, hasta: 0 },
  '815953968': { modelo: municipalidad, desde: 6, hasta: 5 },
  '815953970': { modelo: cooperativa, desde: 1, hasta: 0 },
  '815953971': { modelo: teatro, desde: 3, hasta: 2 },
  '451965883': { modelo: artesanias, desde: 1, hasta: 0 },
  '815953962': { modelo: mamusia, rotulos: mamusiaRotulos, desde: 3, hasta: 2 },
  '815953964': { modelo: banco, desde: 4, hasta: 3 },
  'ypf-koessler': { modelo: estacion, rotulos: estacionRotulos, desde: 3, hasta: 2 },
  'mag-elordi-670': { modelo: mag, rotulos: magRotulos, desde: 0, hasta: 3 },
};

/** Son pocos y se ven de lejos: van siempre. Los ids también llevan `"hito": true` en texturas/edificios.json. */
export function crearHitos(d: IndiceChunks['hitos'], granito: T.Texture): T.Group {
  const todos = new T.Group(), [ox, oy] = d.origen;
  for (const e of d.edificios) {
    const h = HITOS[e.id]; if (!h) continue;
    const a = e.anillos[0], [x, y] = [a[h.desde * 2], a[h.desde * 2 + 1]], g = h.modelo().grupo(granito);
    if (h.rotulos && typeof document !== 'undefined') g.add(...h.rotulos());
    g.position.set(x + ox, e.piso, -y - oy); g.rotation.y = Math.atan2(a[h.hasta * 2 + 1] - y, a[h.hasta * 2] - x);
    todos.add(g);
  }
  return todos;
}
