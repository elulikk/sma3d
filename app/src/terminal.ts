import * as T from 'three';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';

// Terminal de Ómnibus, la manzana entera entre Villegas, Coronel Díaz, Obeid y la ruta 40. Sin detalle: volúmenes, techos, playa, micros y la Plaza Valle,
// ubicados sobre un satélite (solo mirado) y las plantas de OpenStreetMap. Alturas, colores de pared y vehículos son supuestos.
export const TERMINAL: Lugar = { en: [-345, -350], frente: 336 };
type P = [x: number, z: number];
const giro = Math.PI - (TERMINAL.frente * Math.PI) / 180, C = Math.cos(giro), S = Math.sin(giro);
/** (este, norte) → (x, z) del lugar. */
export const aca = (e: number, n: number): P => { const a = e - TERMINAL.en[0], b = n - TERMINAL.en[1]; return [a * C + b * S, a * S - b * C]; };

/** La playa de hormigón, en piezas sin huecos (este, norte): los jardines quedan afuera. La misma está en herramientas/zona.py. */
const PLAYA: [number, number][][] = [[[-368.8,-329.4],[-387.9,-338.0],[-368.8,-328.4]],[[-368.8,-401.0],[-395.0,-342.0],[-394.0,-341.0],[-388.5,-338.3],[-389.6,-340.5],[-389.8,-343.2],[-386.7,-351.2],[-384.9,-352.5],[-382.8,-352.7],[-379.6,-351.1],[-381.6,-346.5],[-380.9,-344.3],[-379.0,-342.7],[-368.8,-338.1],[-368.8,-353.9],[-378.6,-358.6],[-380.7,-360.5],[-381.5,-362.6],[-381.4,-364.4],[-375.5,-377.6],[-373.9,-380.2],[-372.2,-381.7],[-370.4,-383.0],[-368.8,-383.1]],[[-306.5,-423.7],[-346.0,-441.0],[-352.0,-440.0],[-368.8,-401.0],[-368.8,-383.1],[-367.7,-383.2],[-357.4,-378.9],[-355.7,-377.2],[-355.1,-374.9],[-355.4,-372.6],[-356.7,-369.3],[-356.3,-369.0],[-363.9,-352.0],[-368.8,-353.9],[-368.8,-338.1],[-357.0,-332.5],[-360.0,-325.5],[-368.8,-329.4],[-368.8,-328.4],[-362.0,-325.0],[-338.0,-315.0],[-328.0,-313.0],[-314.0,-340.0],[-306.5,-353.3],[-306.5,-406.2],[-339.2,-420.1],[-342.0,-419.9],[-344.5,-418.3],[-346.0,-415.9],[-357.5,-389.5],[-363.4,-391.5],[-365.0,-392.9],[-365.9,-395.5],[-365.4,-398.5],[-351.4,-431.4],[-349.7,-433.4],[-347.2,-434.6],[-344.6,-434.4],[-306.5,-418.3]],[[-305.0,-356.0],[-295.0,-364.0],[-272.0,-372.0],[-252.0,-384.0],[-255.0,-390.0],[-272.0,-380.0],[-281.0,-382.0],[-283.0,-390.0],[-270.0,-411.0],[-280.0,-412.0],[-306.5,-423.7],[-306.5,-418.3],[-283.4,-408.3],[-287.3,-398.0],[-306.5,-406.2],[-306.5,-353.3]]];
export const SUELO_TERMINAL: P[][] = PLAYA.map((q) => q.map(([e, n]) => aca(e, n)));
/** Los jardines (este, norte): solo el cordón, el pasto es el del mapa. */
const JARDINES: [number, number][][] = [
  [[-364.2, -352.2], [-378.5, -358.8], [-381.2, -362.6], [-375.3, -377.5], [-370.2, -382.7], [-357.6, -378.6], [-355.4, -374.9], [-357.5, -368.4], [-356.6, -369.1]],
  [[-379.9, -351.1], [-384.8, -352.2], [-389.5, -343.1], [-388.3, -338.5], [-360.1, -325.8], [-357.3, -332.6], [-379.1, -342.4], [-381.9, -346.6]],
  [[-272.9, -381], [-262.6, -388.2], [-255.5, -397.9], [-265.5, -404.5], [-275.1, -400.4], [-280.8, -389.5]],
];
// Micros: centro (este, norte), rumbo del eje (grados desde el este, antihorario), largo y color de la franja.
const MICROS: [e: number, n: number, giro: number, largo: number, color: number][] = [
  [-346.3, -367, -18, 11.5, 0x8a2f3a], [-350.2, -370.2, -18, 11.5, 0x6b3050],
  [-337, -391.7, -67, 12, 0x3a5a8a], [-330.4, -388.4, -68, 12, 0x8a8f96], [-326, -389.8, -68, 12, 0x2f6a4a], [-321.2, -386.9, -66, 12, 0x9a3a30],
  [-305.8, -388.8, -23, 12.5, 0x3a5a8a], [-355, -404.6, -66, 12, 0x8a8f96], [-349.2, -409.6, -64, 5, 0x3a5a8a], [-346.3, -416, -66, 7, 0x8a8f96],
  [-342, -413.2, -65, 5, 0x9a3a30], [-328, -415.2, 23, 15, 0x3a5a8a],
];
const AUTOS: [e: number, n: number, giro: number, color: number][] = [
  [-321.2, -339.2, 70, 0xd8d8d8], [-320.2, -344.3, 70, 0x9a2f2a], [-316.2, -351.5, 65, 0xe0e0e0], [-314.8, -355.4, 65, 0x44484d],
  [-312.3, -358.5, 55, 0xc8c8c8], [-309.6, -361.2, 40, 0x2c3138], [-303.6, -363.9, -15, 0xd8d8d8], [-295.1, -367.6, -22, 0x8a8f96], [-289.9, -369.1, -15, 0xf0f0f0],
];
const HORMIGON = 0x9d998f, CORDON = 0xc4c0b6, VERDE = '#56665f', PARED = '#e4ddcc', MADERA = '#8a5a35', MARCO = 0x6e4527, VIDRIO = 0x31434d, GOMA = 0x1d1d1f, BLANCO = 0xe4e4e0;

/** Un polígono apoyado en el terreno, partido en triángulos chicos para que lo siga. */
function alfombra(suelo: Suelo, poli: P[], sube: number): T.BufferGeometry {
  const pos: number[] = [], partir = (a: P, b: P, c: P) => {
    const l = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(c[0] - a[0], c[1] - a[1])], m = Math.max(...l);
    if (m < 2.5) { // de cara al cielo
      const arriba = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
      for (const [x, z] of arriba ? [a, b, c] : [a, c, b]) pos.push(x, suelo(x, z) + sube, z); return;
    }
    const k = l.indexOf(m), [p, q, r] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], h: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; partir(p, h, r); partir(h, q, r);
  };
  for (const [a, b, c] of T.ShapeUtils.triangulateShape(poli.map(([x, z]) => new T.Vector2(x, z)), [])) partir(poli[a], poli[b], poli[c]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

export function terminal(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, barra } = maqueta(suelo, {}), p = new Piezas();
  /** Caja girada: `rumbo` en grados desde el este, antihorario; `a` es el largo y `b` el ancho. */
  const caja = (en: Piezas, color: T.ColorRepresentation, e: number, n: number, rumbo: number, a: number, h: number, b: number, y: number) => {
    const [x, z] = aca(e, n); en.suma('pintado', new T.BoxGeometry(a, h, b).rotateY((rumbo * Math.PI) / 180 - giro).translate(x, y + h / 2, z), color);
  };

  // ---------- el suelo: playa, cordones de los jardines y la plaza redonda
  for (const q of SUELO_TERMINAL) p.suma('pintado', alfombra(suelo, q, 0.19), HORMIGON);
  for (const j of JARDINES) for (let i = 0; i < j.length; i++) {
    const a = aca(...j[i]), b = aca(...j[(i + 1) % j.length]);
    barra(g, CORDON, [a[0], suelo(...a) + 0.24, a[1]], [b[0], suelo(...b) + 0.24, b[1]], 0.22);
  }
  {
    const [x, z] = aca(-291.2, -340.7), y = suelo(x, z);
    p.suma('pintado', new T.RingGeometry(6.4, 8.2, 36).rotateX(-Math.PI / 2).translate(x, y + 0.24, z), CORDON);
    p.suma('pintado', new T.CircleGeometry(6.4, 36).rotateX(-Math.PI / 2).translate(x, y + 0.23, z), 0x3d3d3a);
    g.suma('pintado', new T.CylinderGeometry(6.4, 6.4, 0.45, 36, 1, true).translate(x, y + 0.42, z), CORDON);
  }

  // ---------- el edificio: la nave grande hacia los andenes y la chica sobre Villegas, unidas
  const cuerpo = (centro: [number, number], rumbo: number, largo: number, ancho: number, alto: number, sube: number) => {
    const [x, z] = aca(...centro), r = (rumbo * Math.PI) / 180 - giro, c = Math.cos(r), s = Math.sin(r), y = suelo(x, z) + 0.15;
    const en = (u: number, v: number, h: number): T.Vector3Tuple => [x + u * c + v * s, y + h, z - u * s + v * c];
    caja(g, PARED, ...centro, rumbo, largo, alto, ancho, y - 1 + 0.001); caja(g, PARED, ...centro, rumbo, largo, 1, ancho, y + alto - 1);
    caja(g, MADERA, ...centro, rumbo, largo + 0.1, 1.1, ancho + 0.1, y + alto - 1.1); caja(g, '#6f6b63', ...centro, rumbo, largo + 0.14, 0.7, ancho + 0.14, y - 0.1);
    for (const lado of [-1, 1]) for (let u = -largo / 2 + 2; u <= largo / 2 - 2; u += 3.4) {
      const [e, , n] = en(u, lado * (ancho / 2 + 0.03), 0); g.suma('pintado', new T.BoxGeometry(2, 1.7, 0.08).rotateY(r).translate(e, y + 1.75, n), VIDRIO);
      f.suma('pintado', new T.BoxGeometry(0.08, 1.7, 0.12).rotateY(r).translate(e, y + 1.75, n), MARCO);
    }
    // techo a dos aguas de chapa, la cumbrera a lo largo
    const L = largo / 2 + 0.7, A = ancho / 2 + 0.7, cumbre = alto + sube, alero = alto - 0.1;
    const tri = (a: T.Vector3Tuple, b: T.Vector3Tuple, d: T.Vector3Tuple, color: T.ColorRepresentation) => {
      const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...d, ...a, ...d, ...b], 3)); q.computeVertexNormals(); g.suma('pintado', q, color);
    };
    for (const lado of [-1, 1]) {
      tri(en(-L, lado * A, alero), en(L, lado * A, alero), en(L, 0, cumbre), VERDE); tri(en(-L, lado * A, alero), en(L, 0, cumbre), en(-L, 0, cumbre), VERDE);
      tri(en(lado * largo / 2, -ancho / 2, alto), en(lado * largo / 2, ancho / 2, alto), en(lado * largo / 2, 0, cumbre - 0.3), MADERA);
      for (let u = -L; u <= L + 0.01; u += (2 * L) / 16) barra(f, '#48564f', en(u, lado * A, alero + 0.04), en(u, 0, cumbre + 0.04), 0.07);
    }
    barra(g, '#3f4b45', en(-L, 0, cumbre + 0.05), en(L, 0, cumbre + 0.05), 0.3);
    return y;
  };
  const y = cuerpo([-345.8, -351.8], 27, 33, 17.6, 5.2, 2.6);
  cuerpo([-336.9, -328], 26, 18.5, 13.6, 4.4, 2.1);
  caja(g, PARED, -336.5, -337.5, 26, 12, 3.6, 8, y - 0.2); caja(g, VERDE, -336.5, -337.5, 26, 12.6, 0.3, 8.4, y + 3.4);
  // el equipo blanco sobre el techo grande
  for (const k of [-1, 1]) caja(g, BLANCO, -353.5 + k * 0.3, -357.2 - k * 1.3, 27, 9, 0.5, 1, y + 6.6);
  // alero verde de los andenes, al este de la nave
  caja(g, 0x4f7d57, -327.5, -361, -24, 13, 0.18, 5, y + 3.2);
  for (const u of [-5.8, 0, 5.8]) caja(g, 0x4b5156, -327.5 + u * 0.914, -361 - u * 0.407, -24, 0.16, 3.2, 0.16, y);

  // ---------- micros y autos estacionados
  for (const [e, n, rumbo, largo, color] of MICROS) {
    const [x, z] = aca(e, n), h = suelo(x, z) + 0.19, a = (rumbo * Math.PI) / 180;
    caja(g, BLANCO, e, n, rumbo, largo, 2.6, 2.6, h + 0.5); caja(g, VIDRIO, e, n, rumbo, largo + 0.04, 1, 2.64, h + 1.75); caja(g, color, e, n, rumbo, largo + 0.02, 0.45, 2.62, h + 0.95);
    for (const u of [-largo * 0.32, largo * 0.32]) for (const v of [-1.15, 1.15]) caja(f, GOMA, e + u * Math.cos(a) - v * Math.sin(a), n + u * Math.sin(a) + v * Math.cos(a), rumbo, 1, 1, 0.35, h);
  }
  for (const [e, n, rumbo, color] of AUTOS) {
    const [x, z] = aca(e, n), h = suelo(x, z) + 0.19, a = (rumbo * Math.PI) / 180;
    caja(g, color, e, n, rumbo, 4.1, 0.65, 1.8, h + 0.3); caja(g, VIDRIO, e, n, rumbo, 2.2, 0.55, 1.7, h + 0.95); caja(f, color, e, n, rumbo, 1.7, 0.08, 1.66, h + 1.5);
    for (const u of [-1.3, 1.3]) for (const v of [-0.85, 0.85]) caja(f, GOMA, e + u * Math.cos(a) - v * Math.sin(a), n + u * Math.sin(a) + v * Math.cos(a), rumbo, 0.65, 0.65, 0.25, h);
  }
  return { gruesa: g, fina: f, fotos: m, piso: p, y };
}
