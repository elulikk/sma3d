import * as T from 'three';

import { posteLed } from './calbuco';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hayCalle, mallaCables, verticesDe, seguirCalle, type Tendido, seguirArbolado } from './calle';
import { alumbrar, vidrioDe, type Foco } from './faroles';
import { DE_PATIO, Patio, type Lugar } from './patio';
import { Piezas, conColor, materialDe, type Material } from './piezas';
import { azarDe } from './suelos';
import { ADORNOS } from './adornos';
import { resolver } from './props';
import { SUELTOS, type Datos } from './sueltos';

/** Muebles de un cuadrado (los ubica herramientas/9_muebles.py). Cada puesto: este y norte relativos a `origen`, giro, escala y, si el tipo los toma, sus datos. */
export type Puesto = [este: number, norte: number, giro: number, escala: number, datos?: Datos];
/** `calle`: postes, cables y demás de herramientas/10_calle.py, que se pueden apagar (calle.ts). */
export interface DatosMuebles { origen: [number, number]; puestos: Record<string, Puesto[]>; calle?: { puestos: Record<string, Puesto[]>; cables: Tendido[] }; /** Bordes, piedras y yuyos de los cuadrados de tierra: se ven solo con árboles. */ arbolado?: { puestos: Record<string, Puesto[]> } }

/** Banda de metal que sigue una curva, apoyada sobre la superficie imaginaria de una cabeza: el ancho va de costado y el canto mira desde `centro` hacia afuera. */
function banda(puntos: number[][], centro: T.Vector3, ancho: number, canto = 0.018): T.BufferGeometry {
  const c = new T.CatmullRomCurve3(puntos.map(([x, y, z]) => new T.Vector3(x, y, z))), n = puntos.length * 5, aros: T.Vector3[][] = [];
  for (let i = 0; i <= n; i++) {
    const p = c.getPoint(i / n), t = c.getTangent(i / n), r = p.clone().sub(centro); r.addScaledVector(t, -r.dot(t)).normalize();
    const w = t.clone().cross(r).multiplyScalar(ancho / 2), e = r.multiplyScalar(canto / 2);
    aros.push([p.clone().add(w).add(e), p.clone().sub(w).add(e), p.clone().sub(w).sub(e), p.clone().add(w).sub(e)]);
  }
  const v: T.Vector3[] = [], cara = (a: T.Vector3, b: T.Vector3, d: T.Vector3) => v.push(a, b, d);
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    const a = aros[i][j], b = aros[i][(j + 1) % 4], a1 = aros[i + 1][j], b1 = aros[i + 1][(j + 1) % 4];
    cara(a, b1, b); cara(a, a1, b1);
  }
  const [p, f] = [aros[0], aros[n]]; cara(p[0], p[1], p[2]); cara(p[0], p[2], p[3]); cara(f[0], f[2], f[1]); cara(f[0], f[3], f[2]);
  const g = new T.BufferGeometry().setFromPoints(v); g.computeVertexNormals();
  return g;
}

/** El monumento ecuestre del centro de la plaza San Martín: pedestal de piedra clara y el jinete de bronce, mirando a -z. A ojo por fotos. */
function monumentoEcuestre(): Piezas {
  const p = new Piezas(), arriba = 3.05;
  p.caja('granito', 3.2, 0.55, 4.2, 0, -0.25, 0); p.caja('granito', 2.3, 0.35, 3.3, 0, 0.3, 0); p.caja('granito', 1.5, 2.2, 2.5, 0, 0.65, 0); p.caja('granito', 1.75, 0.2, 2.75, 0, 2.85, 0);
  p.caja('techo', 0.9, 0.6, 0.05, 0, 1.5, -1.265);
  /** Un miembro redondo entre dos puntos, de radio r0 a r1. */
  const m = (a: number[], b: number[], r0: number, r1: number) => {
    const u = new T.Vector3(a[0], a[1] + arriba, a[2]), v = new T.Vector3(b[0], b[1] + arriba, b[2]), d = v.clone().sub(u), l = d.length();
    p.suma('bronce', new T.CylinderGeometry(r1, r0, l, 9).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate((u.x + v.x) / 2, (u.y + v.y) / 2, (u.z + v.z) / 2));
  };
  const bola = (c: number[], r: number, e: number[] = [1, 1, 1]) => p.suma('bronce', new T.IcosahedronGeometry(r, 2).scale(e[0], e[1], e[2]).translate(c[0], c[1] + arriba, c[2]));
  // el caballo: cuerpo, cuello, cabeza y cola
  bola([0, 1.28, -0.48], 0.45, [0.9, 1, 1]); bola([0, 1.3, 0.55], 0.49, [0.9, 1, 1]); m([0, 1.28, -0.5], [0, 1.29, 0.55], 0.41, 0.43);
  m([0, 1.38, -0.66], [0, 2.18, -1.12], 0.3, 0.15); m([0, 2.2, -1.1], [0, 1.82, -1.52], 0.17, 0.09); bola([0, 2.18, -1.13], 0.18);
  for (const s of [-1, 1]) m([s * 0.08, 2.3, -1.08], [s * 0.12, 2.52, -1.06], 0.05, 0.005);
  m([0, 1.55, 0.95], [0, 1.45, 1.35], 0.13, 0.15); m([0, 1.45, 1.35], [0, 0.55, 1.48], 0.15, 0.04);
  // las patas: una mano levantada y las otras tres en el suelo
  m([-0.24, 1.15, -0.6], [-0.25, 0.6, -0.68], 0.17, 0.08); m([-0.25, 0.6, -0.68], [-0.25, 0.05, -0.66], 0.08, 0.07);
  m([0.24, 1.15, -0.6], [0.25, 0.92, -1.14], 0.17, 0.09); m([0.25, 0.92, -1.14], [0.25, 0.42, -1.0], 0.09, 0.07);
  for (const s of [-1, 1]) { m([s * 0.25, 1.2, 0.62], [s * 0.26, 0.64, 0.9], 0.2, 0.09); m([s * 0.26, 0.64, 0.9], [s * 0.26, 0.04, 0.74 + s * 0.08], 0.085, 0.07); }
  // el jinete: piernas, torso, capa, brazo en alto y bicornio
  for (const s of [-1, 1]) { m([s * 0.16, 1.72, 0.05], [s * 0.46, 1.42, -0.28], 0.13, 0.1); m([s * 0.46, 1.42, -0.28], [s * 0.47, 0.86, -0.12], 0.1, 0.07); }
  m([0, 1.68, 0.08], [0, 2.42, 0], 0.2, 0.24); bola([0, 2.42, 0], 0.24, [1.15, 0.8, 0.9]); bola([0, 2.76, -0.03], 0.16, [0.9, 1.1, 1]);
  bola([0, 2.92, -0.03], 0.15, [1.75, 0.55, 0.8]);
  m([0, 2.4, 0.16], [0, 1.6, 0.6], 0.14, 0.32);
  m([0.27, 2.4, 0], [0.5, 2.5, -0.42], 0.09, 0.07); m([0.5, 2.5, -0.42], [0.56, 2.86, -0.78], 0.07, 0.05);
  m([-0.27, 2.4, 0], [-0.36, 2.02, -0.14], 0.09, 0.07); m([-0.36, 2.02, -0.14], [-0.12, 1.86, -0.42], 0.07, 0.05);
  return p;
}

/**
 * Monumento de la esquina de San Martín y Frei: base redonda con dos reflectores, pedestal verde y una cabeza de bandas curvas.
 * A ojo por una captura: no se sabe a quién representa, así que la placa va lisa.
 */
function monumentoEsquina(): Piezas {
  const p = new Piezas(), metal = 0x3d372e, verde = 0x5b693a;
  p.suma('pintado', new T.LatheGeometry([[1.25, -0.25], [1.25, 0.23], [1.18, 0.3], [0, 0.3]].map(([x, y]) => new T.Vector2(x, y)), 28), 0xa9a69c);
  for (const s of [-1, 1]) { // reflectores al pie, apuntando al pedestal
    const luz = (g: T.BufferGeometry) => g.rotateX(-0.6).rotateY(Math.atan2(-s, 1)).translate(s * 0.72, 0.4, -0.72);
    p.caja('pintado', 0.05, 0.1, 0.05, s * 0.72, 0.28, -0.72, 0x222426);
    p.suma('pintado', luz(new T.BoxGeometry(0.22, 0.13, 0.12)), 0x222426); p.suma('pintado', luz(new T.BoxGeometry(0.17, 0.09, 0.01).translate(0, 0, 0.066)), 0xdfe6e8);
  }
  p.caja('pintado', 0.74, 0.12, 0.74, 0, 0.3, 0, verde); p.caja('pintado', 0.6, 1.08, 0.6, 0, 0.42, 0, verde); p.caja('pintado', 0.7, 0.08, 0.7, 0, 1.5, 0, verde);
  p.caja('pintado', 0.4, 0.3, 0.02, 0, 0.93, -0.306, 0x4c402b); p.caja('pintado', 0.34, 0.24, 0.02, 0, 0.96, -0.312, 0x7a6841);
  const y = 1.58, cabeza = new T.Vector3(0, y + 0.66, 0.01), pecho = new T.Vector3(0, y, 0);
  // la cabeza va más angosta que los hombros: ovalada, que de lejos no parezca una bola
  const pon = (puntos: number[][], ancho: number, centro = cabeza) => p.suma('pintado', banda(puntos.map(([a, b, c]) => [centro === cabeza && b > 0.4 ? a * 0.86 : a, b + y, c]), centro, ancho), metal);
  p.caja('pintado', 0.5, 0.05, 0.42, 0, y, 0, metal);
  // de perfil: mentón, nariz y frente, que se va hacia un costado; aparte la coronilla, la nuca y la garganta
  pon([[0, 0.42, -0.12], [0, 0.46, -0.19], [0, 0.55, -0.19], [0, 0.61, -0.26], [0.005, 0.7, -0.215], [0.06, 0.81, -0.19], [0.14, 0.89, -0.11]], 0.07);
  pon([[-0.1, 0.94, -0.09], [0, 0.99, 0.04], [0.02, 0.9, 0.19], [0, 0.69, 0.22], [0, 0.48, 0.11], [0, 0.27, 0.09], [0, 0.04, 0.19]], 0.09);
  pon([[0, 0.44, -0.11], [-0.04, 0.3, -0.08], [-0.1, 0.18, -0.16], [-0.2, 0.05, -0.19]], 0.085);
  for (const s of [-1, 1]) pon([[s * 0.012, 0.69, -0.222], [s * 0.08, 0.745, -0.225], [s * 0.165, 0.73, -0.16], [s * 0.215, 0.69, -0.03]], 0.05); // cejas
  pon([[-0.18, 0.67, -0.07], [-0.14, 0.51, -0.14], [0, 0.43, -0.19], [0.14, 0.51, -0.14], [0.18, 0.67, -0.07]], 0.065); // mandíbula
  for (const s of [-1, 1]) pon([[s * 0.17, 0.72, 0.01], [s * 0.11, 0.52, 0.02], [s * 0.085, 0.37, 0.02], [s * 0.14, 0.2, 0.01], [s * 0.34, 0.08, 0]], 0.09); // costados: sien, cuello y hombro
  pon([[-0.19, 0.71, -0.12], [-0.19, 0.59, -0.13], [-0.12, 0.49, -0.17], [-0.02, 0.44, -0.19]], 0.1); // una mejilla, de un lado solo
  // el pelo: mechones anchos, distintos de un lado y del otro
  pon([[-0.15, 0.82, -0.16], [-0.08, 0.98, -0.04], [0.11, 0.95, 0.09], [0.2, 0.78, 0.14], [0.14, 0.57, 0.17]], 0.12);
  pon([[0.05, 0.9, -0.17], [0.18, 0.88, -0.03], [0.23, 0.72, 0.06], [0.18, 0.53, 0.09]], 0.1);
  pon([[-0.1, 0.93, -0.12], [-0.21, 0.83, 0.02], [-0.17, 0.74, 0.17], [-0.02, 0.63, 0.22], [0.1, 0.5, 0.15]], 0.11);
  for (const z of [-1, 1]) pon([[-0.38, 0.06, 0], [-0.22, 0.19, z * 0.17], [0, 0.23, z * 0.21], [0.22, 0.19, z * 0.17], [0.38, 0.06, 0]], 0.14, pecho); // hombros
  return p;
}

/** Colores de la mercadería y de los banderines. */
const COSAS = [0x9a6a3c, 0xb5552f, 0xd8cdb4, 0x56703a, 0x3f6f78, 0xc99a3a, 0x8c4a6b, 0x6b4a2f, 0xe4e0d4];
const FLAMEO = [0xd63a2f, 0xf2c230, 0x2f74c0, 0x2e9c5a, 0xf0efe8, 0xe8762c];
/** Chocan la mesa y los cuatro caños: por detrás y entre puesto y puesto se pasa. */
const BULTOS_PUESTO = [[-0.9, -0.6, 0.4], [0, -0.6, 0.4], [0.9, -0.6, 0.4], [-1.35, -1, 0.05], [1.35, -1, 0.05], [-1.35, 1, 0.05], [1.35, 1, 0.05]];

/** Puesto de feria: caño oscuro, techo de lona a dos aguas, mesa larga con mantel y banderines. x va a lo largo y -z es el frente. */
function puestoFeria(mantel: number, corrida: number): Piezas {
  const p = new Piezas(), cano = 0x2b2d2f, lona = 0x879181, falda = 0x76806f;
  const tubo = (a: number[], b: number[], r = 0.025) => {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new T.CylinderGeometry(r, r, d.length(), 5, 1, true);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    p.suma('pintado', g, cano);
  };
  for (const x of [-1.35, 1.35]) {
    for (const z of [-1, 1]) tubo([x, -0.15, z], [x, 2.08, z]);
    tubo([x, 2.07, -1], [x, 2.07, 1]); tubo([x, 2.07, -1], [x, 2.47, 0]); tubo([x, 2.47, 0], [x, 2.07, 1]);
  }
  for (const [y, z] of [[2.07, -1], [2.07, 1], [2.47, 0]]) tubo([-1.35, y, z], [1.35, y, z]);
  for (const z of [-1, 1]) { // las dos aguas y su faldón
    p.suma('pintado', new T.BoxGeometry(2.92, 0.025, 1.23).rotateX(z * 0.35).translate(0, 2.29, z * 0.575), lona);
    p.caja('pintado', 2.92, 0.15, 0.015, 0, 1.94, z * 1.15, falda);
  }
  p.caja('pintado', 2.4, 0.04, 0.78, 0, 0.8, -0.6, mantel); p.caja('pintado', 2.4, 0.46, 0.012, 0, 0.38, -0.99, mantel);
  for (const x of [-1.2, 1.2]) p.caja('pintado', 0.012, 0.3, 0.78, x, 0.54, -0.6, mantel);
  for (const x of [-1.1, 1.1]) for (const z of [-0.9, -0.3]) p.caja('pintado', 0.04, 0.95, 0.04, x, -0.15, z, cano);
  for (let i = 0; i < 18; i++) { // mercadería: cajitas, frascos y pilas, siempre en el mismo lugar
    const a = azarDe(i, corrida), b = azarDe(corrida + 7, i), x = -1.07 + (i % 9) * 0.265 + (a - 0.5) * 0.08, z = -0.78 + Math.floor(i / 9) * 0.34 + (b - 0.5) * 0.08, color = COSAS[(i * 5 + corrida) % COSAS.length];
    if (i % 3 === 1) p.suma('pintado', new T.CylinderGeometry(0.04 + 0.03 * a, 0.05 + 0.03 * b, 0.1 + 0.17 * b, 7).translate(x, 0.89 + 0.085 * b, z), color);
    else p.caja('pintado', 0.12 + 0.1 * a, 0.04 + 0.14 * b * b, 0.12 + 0.12 * b, x, 0.84, z, color);
  }
  p.caja('pintado', 0.5, 0.32, 0.4, 0.8, 0, -0.45, 0x8a6238); p.caja('pintado', 0.42, 0.26, 0.36, -0.7, 0, -0.5, 0x6f6a60); // cajones abajo

  // Banderines: en el borde del frente y en los de las dos puntas
  const tira = (a: number[], b: number[], n: number, desde: number) => {
    const punto = (f: number) => new T.Vector3(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - 0.07 * 4 * f * (1 - f), a[2] + (b[2] - a[2]) * f);
    for (let i = 0; i < n; i++) {
      const u = punto((i + 0.08) / n), v = punto((i + 0.92) / n), abajo = u.clone().add(v).multiplyScalar(0.5); abajo.y -= 0.22;
      const g = new T.BufferGeometry().setFromPoints([u, v, abajo]); g.computeVertexNormals(); p.suma('banderin', g, FLAMEO[(desde + i) % FLAMEO.length]);
      const s = punto(i / n), t = punto((i + 1) / n), h = new T.BufferGeometry().setFromPoints([s, t, t.clone().setY(t.y - 0.012), s, t.clone().setY(t.y - 0.012), s.clone().setY(s.y - 0.012)]); h.computeVertexNormals(); p.suma('banderin', h, 0x35332f);
    }
  };
  tira([-1.42, 1.95, -1.18], [1.42, 1.95, -1.18], 12, corrida);
  for (const [i, x] of [-1.47, 1.47].entries()) tira([x, 1.95, -1.15], [x, 1.95, 1.15], 9, corrida + 2 + i);
  return p;
}

/** Modelo de cada mueble: apoyado en y = 0 y mirando hacia -z. Y radio que no se puede atravesar, o los círculos (x, z, radio) de lo que es largo. */
export const MUEBLES: Record<string, { modelo: (d?: Datos) => Piezas; radio: number; bultos?: number[][] | ((d: Datos) => number[][]) }> = {
  ...SUELTOS,
  ...ADORNOS,
  banco: { radio: 0.7, modelo: () => {
    const p = new Piezas();
    for (const s of [-1, 1]) { p.caja('techo', 0.07, 0.42, 0.45, s * 0.7, 0, 0); p.caja('techo', 0.07, 0.5, 0.07, s * 0.7, 0.4, 0.22); }
    for (const z of [-0.18, -0.03, 0.12]) p.caja('madera', 1.75, 0.05, 0.13, 0, 0.42, z);
    for (const y of [0.6, 0.76]) p.caja('madera', 1.75, 0.12, 0.05, 0, y, 0.2);
    return p;
  } },
  cesto: { radio: 0.25, modelo: () => { const p = new Piezas(); p.suma('madera', new T.CylinderGeometry(0.24, 0.2, 0.7, 8).translate(0, 0.45, 0)); p.caja('techo', 0.1, 0.12, 0.1, 0, 0, 0); return p; } },
  farol: { radio: 0.12, modelo: () => {
    const p = new Piezas();
    p.suma('techo', new T.CylinderGeometry(0.13, 0.17, 0.5, 8).translate(0, 0.25, 0)); p.suma('techo', new T.CylinderGeometry(0.045, 0.06, 2.6, 6).translate(0, 1.8, 0));
    p.suma('blanco', new T.CylinderGeometry(0.19, 0.11, 0.38, 6).translate(0, 3.28, 0)); p.suma('techo', new T.ConeGeometry(0.27, 0.2, 6).translate(0, 3.57, 0)); p.luz(0, 3.28, 0, 7);
    return p;
  } },
  'farola-led': { radio: 0.12, modelo: () => { const p = new Piezas(); posteLed(p); return p; } }, // poste gris de dos tramos, brazo recto (calbuco.ts)
  farola: { radio: 0.15, modelo: () => { // caño que se curva sobre la calle
    const p = new Piezas(), c = new T.QuadraticBezierCurve3(new T.Vector3(0, 5, 0), new T.Vector3(0, 7.4, -0.1), new T.Vector3(0, 7.6, -2));
    p.suma('metal', new T.CylinderGeometry(0.07, 0.1, 5, 7).translate(0, 2.5, 0)); p.suma('metal', new T.TubeGeometry(c, 6, 0.055, 6));
    p.suma('metal', new T.SphereGeometry(0.32, 8, 5).scale(0.6, 0.3, 1).translate(0, 7.62, -2.2)); p.suma('blanco', new T.SphereGeometry(0.26, 8, 4).scale(0.6, 0.22, 1).translate(0, 7.57, -2.2)); p.luz(0, 7.5, -2.2, 13);
    return p;
  } },
  parada: { radio: 0.12, modelo: () => {
    const p = new Piezas();
    p.suma('azul', new T.CylinderGeometry(0.04, 0.04, 2.9, 6).translate(0, 1.45, 0)); p.caja('azul', 0.62, 0.8, 0.04, 0, 2.1, -0.06);
    p.caja('blanco', 0.52, 0.42, 0.05, 0, 2.18, -0.06); p.caja('blanco', 0.3, 0.12, 0.05, 0, 2.7, -0.06);
    return p;
  } },
  fuente: { radio: 1.9, modelo: () => {
    const p = new Piezas(), perfil = [[1.5, 0.1], [1.5, 0.55], [1.85, 0.55], [1.85, -0.3]].map(([x, y]) => new T.Vector2(x, y)).reverse();
    p.suma('piedra', new T.LatheGeometry(perfil, 14)); p.suma('agua', new T.CylinderGeometry(1.52, 1.52, 0.1, 14).translate(0, 0.36, 0));
    p.suma('piedra', new T.CylinderGeometry(0.18, 0.3, 1, 8).translate(0, 0.6, 0)); p.suma('piedra', new T.CylinderGeometry(0.6, 0.2, 0.2, 10).translate(0, 1.15, 0)); p.suma('agua', new T.CylinderGeometry(0.5, 0.5, 0.05, 10).translate(0, 1.25, 0));
    return p;
  } },
  monolito: { radio: 1, modelo: () => { // piedra con dos placas, y el murito que acompaña la esquina
    const p = new Piezas();
    p.caja('granito', 1, 1.35, 0.55, 0, -0.2, 0); p.caja('techo', 0.62, 0.34, 0.04, 0, 0.72, -0.29); p.caja('techo', 0.5, 0.28, 0.04, 0, 0.34, -0.29);
    for (const s of [-1, 0, 1]) p.suma('granito', new T.BoxGeometry(1.75, 0.75, 0.4).translate(0, 0.1, -1.35).rotateY(-s * 0.35).translate(s * 1.55, 0, s ? 0.28 : 0));
    return p;
  } },
  monumento: { radio: 1.6, modelo: monumentoEcuestre },
  'cartel-parque': { radio: 1.6, modelo: () => { // cartel de troncos de Parques Nacionales
    const p = new Piezas();
    for (const [x, h] of [[-1.35, 2.3], [-1.1, 1.9], [1, 1.5], [1.25, 1.7], [1.5, 1.3]]) p.suma('tronco', new T.CylinderGeometry(0.14, 0.15, h + 0.2, 7).translate(x, h / 2 - 0.1, 0));
    p.suma('tronco', new T.CylinderGeometry(0.13, 0.13, 3.4, 7).rotateZ(Math.PI / 2).translate(0, 0.6, -0.12));
    p.caja('madera', 2.2, 1.1, 0.12, -0.05, 0.75, 0);
    p.suma('amarillo', new T.CylinderGeometry(0.5, 0.5, 0.06, 18).scale(0.85, 1, 1.1).rotateX(Math.PI / 2).translate(0.45, 1.35, -0.09)); p.suma('azul', new T.CylinderGeometry(0.42, 0.42, 0.08, 18).scale(0.85, 1, 1.1).rotateX(Math.PI / 2).translate(0.45, 1.35, -0.1));
    return p;
  } },
  panel: { radio: 0.8, modelo: () => {
    const p = new Piezas(); for (const s of [-1, 1]) p.caja('techo', 0.09, 1, 0.09, s * 0.5, -0.1, 0);
    p.caja('amarillo', 1.55, 0.72, 0.06, 0, 0.8, 0); p.caja('techo', 1.43, 0.6, 0.08, 0, 0.86, 0); p.caja('amarillo', 1.1, 0.07, 0.1, 0, 1.25, 0); p.caja('amarillo', 0.9, 0.05, 0.1, 0, 1.1, 0);
    return p;
  } },
  arbusto: { radio: 0.45, modelo: () => { const p = new Piezas(); p.suma('verde', new T.IcosahedronGeometry(0.75, 1).scale(1, 0.72, 1).translate(0, 0.42, 0)); return p; } },
  cantero: { radio: 1.35, modelo: () => { // redondo y bajo, de piedra, con tierra adentro: en el medio va un árbol
    const p = new Piezas(), perfil = [[1.02, 0.3], [1.02, 0.42], [1.35, 0.42], [1.4, -0.3]].map(([x, y]) => new T.Vector2(x, y)).reverse();
    p.suma('piedra', new T.LatheGeometry(perfil, 18)); p.suma('tronco', new T.CylinderGeometry(1.04, 1.04, 0.1, 18).translate(0, 0.28, 0));
    return p;
  } },
  alcorque: { radio: 0, bultos: [], modelo: (d) => { // borde del cuadrado de tierra de un árbol de vereda: la escala es el lado. El hueco lo corta herramientas/11_chunks.py
    const p = new Piezas(), canto = 0x8b877d;
    for (const s of [-1, 1]) { p.caja('pintado', 1.07, 0.13, 0.07, 0, -0.1, s * 0.5, canto); p.caja('pintado', 0.07, 0.13, 0.93, s * 0.5, -0.1, 0, canto); }
    if (d?.con === 'piedra') for (const [x, z, r] of [[0.29, 0.27, 0.1], [0.17, 0.33, 0.06]]) p.suma('pintado', new T.IcosahedronGeometry(r, 0).scale(1, 0.7, 0.85).translate(x, -0.03, z), 0x8f8c84);
    if (d?.con === 'yuyo') for (const [x, z] of [[0.3, 0.26], [-0.27, 0.31], [-0.31, -0.24]]) for (let i = 0; i < 7; i++) { // matitas de hojas finas
      const a = i * 2.4 + x * 9, alto = 0.13 + 0.12 * azarDe(i, x), g = new T.ConeGeometry(0.014, alto, 3, 1, true).translate(0, alto / 2, 0).rotateX(0.25 + 0.5 * azarDe(x, i)).rotateY(a).translate(x, -0.06, z);
      p.suma('pintado', g, [0x5f7a35, 0x74893f, 0x4f6a2f][i % 3]);
    }
    return p;
  } },
  piedra: { radio: 0.3, modelo: () => { const p = new Piezas(); p.suma('piedra', new T.IcosahedronGeometry(0.4, 0).scale(1, 0.6, 0.8).translate(0, 0.12, 0)); return p; } },
  'monumento-esquina': { radio: 1.25, modelo: monumentoEsquina },
  'puesto-feria': { radio: 0.4, bultos: BULTOS_PUESTO, modelo: () => puestoFeria(0x7e3b32, 0) }, // dos surtidos, para que la fila no se vea repetida
  'puesto-feria-2': { radio: 0.4, bultos: BULTOS_PUESTO, modelo: () => puestoFeria(0x31566a, 4) },
};

/** Cada modelo se arma una sola vez y lo comparten todos los cuadrados. */
const armados = new Map<string, ReturnType<Piezas['juntas']>>(), focosDe = new WeakMap<ReturnType<Piezas['juntas']>, readonly Foco[]>();
/** Las luces de un objeto, puestas con `m`. `juntas`: lo que devolvió `juntasDe`. */
export const focosEn = (juntas: ReturnType<Piezas['juntas']>, m: T.Matrix4): Foco[] => (focosDe.get(juntas) ?? []).map(({ radio, ...q }) => { const p = new T.Vector3(q.x, q.y, q.z).applyMatrix4(m); return { x: p.x, y: p.y, z: p.z, radio }; });
export const hayModelo = (que: string) => Object.hasOwn(MUEBLES, resolver(que).tipo);
/** Las formas de un objeto. Uno que este programa no conoce, o con datos que no sirven, no se dibuja y no rompe lo demás. Son compartidas: no se modifican. */
export function juntasDe(que: string, propios?: Datos): ReturnType<Piezas['juntas']> {
  const { tipo, datos: todos } = resolver(que, propios), { sube: _, ...forma } = todos ?? {}, datos = todos && forma;
  const clave = datos ? `${tipo} ${JSON.stringify(datos)}` : tipo; let j = armados.get(clave);
  if (!j) { j = []; if (hayModelo(tipo)) try { const p = MUEBLES[tipo].modelo(datos); j = p.paraDibujar(); focosDe.set(j, p.focos); } catch (e) { console.warn('objeto', tipo, e); } armados.set(clave, j); }
  return j;
}

/**
 * Muebles de un cuadrado (ver chunks.ts). Los de materiales propios van con un dibujo por material y tipo, repetido en cada lugar.
 * Los de colores por vértice (`pintado` y `banderin`), que son muchos tipos distintos con pocas copias, se juntan en un solo dibujo por material.
 */
export class Muebles {
  readonly grupo = new T.Group();
  private bultos: Bulto[] = [];
  private cables?: { malla: T.Mesh; tendidos: Tendido[]; origen: [number, number] };
  private bultosCalle: Bulto[] = [];
  private patio?: Patio;
  private olvidar = () => {};
  private olvidarArbolado = () => {};
  constructor(d: DatosMuebles, piso: (x: number, z: number) => number, granito: T.Texture) {
    armar(d.puestos, d.origen, piso, granito, this.grupo, this.bultos);
    if (d.calle) {
      const g = new T.Group(); g.name = 'calle';
      const patio: Lugar[] = [], simple = new T.Group(), de = (si: boolean) => Object.fromEntries(Object.entries(d.calle!.puestos).filter(([t]) => DE_PATIO.has(resolver(t).tipo) === si));
      armar(de(false), d.origen, piso, granito, g, this.bultosCalle); armar(de(true), d.origen, piso, granito, simple, this.bultosCalle, patio);
      if (patio.length) { const p = (this.patio = new Patio(patio, simple)); patio.forEach((l, i) => l.pieza?.sacar.push(() => p.sacar(i))); g.add(p.grupo); }
      if (d.calle.cables.length) { const malla = mallaCables(d.calle.cables, d.origen, piso); g.add(malla); this.cables = { malla, tendidos: d.calle.cables, origen: d.origen }; }
      this.grupo.add(g); this.olvidar = seguirCalle(g);
    }
    if (d.arbolado) {
      const g = new T.Group(); g.name = 'arbolado';
      armar(d.arbolado.puestos, d.origen, piso, granito, g, []);      // al pie de un árbol nada frena
      this.grupo.add(g); this.olvidarArbolado = seguirArbolado(g);
    }
  }
  /** Una vez por cuadro: cambia un patio entre su versión simple y la detallada. Devuelve true si cambió algo que da sombra. */
  mirar(camara: T.Vector3, alistar: (g: T.Object3D[]) => boolean) { return !!this.patio && hayCalle() && this.patio.mirar(camara, alistar); }
  /** Si un punto choca contra algún mueble. Los cables no frenan, y lo apagado tampoco. */
  choca(x: number, z: number, margen = 0.25) {
    const da = (b: Bulto) => !b.pieza.rota && Math.hypot(b.x - x, b.z - z) < b.r + margen;
    return this.bultos.some(da) || (hayCalle() && this.bultosCalle.some(da));
  }
  /** Lo que hay en pie a menos de `d` metros, para el auto (manejo.ts). */
  *cerca(x: number, z: number, d: number): Generator<Pieza> {
    for (const l of hayCalle() ? [this.bultos, this.bultosCalle] : [this.bultos]) for (const b of l) if (!b.pieza.rota && b.pieza.bultos[0] === b && Math.abs(b.x - x) < d + 3 && Math.abs(b.z - z) < d + 3) yield b.pieza;
  }
  /** Corta los cables que llegan a un poste. */
  cortar(x: number, z: number): boolean {
    const c = this.cables; if (!c) return false; const [ox, oy] = c.origen, v = c.malla.geometry.getAttribute('position') as T.BufferAttribute; let o = 0, algo = false;
    for (const t of c.tendidos) {
      const n = verticesDe(t), toca = (e: number, m: number) => Math.hypot(e + ox - x, -m - oy - z) < 0.7;
      if (toca(t[0], t[1]) || toca(t[2], t[3])) { algo = true; borrar(v, o, n); } o += n;
    }
    return algo;
  }
  /** Las figuras repetidas son compartidas y quedan; las juntadas y los cables son de este cuadrado. */
  soltar() {
    this.olvidar(); this.olvidarArbolado(); this.patio?.soltar();
    this.grupo.traverse((o) => { if (o instanceof T.InstancedMesh) o.dispose(); else if (o instanceof T.Mesh) o.geometry.dispose(); });
  }
}

type Bulto = { x: number; z: number; r: number; pieza: Pieza };
/** Un mueble puesto en su lugar. `sacar`: lo que hay que hacer para que no se dibuje más. */
export interface Pieza { tipo: string; datos?: Datos; m: T.Matrix4; bultos: Bulto[]; sacar: (() => void)[]; rota: boolean }
const NADA = new T.Matrix4().makeScale(0, 0, 0).setPosition(0, -1e5, 0);
/** Junta los vértices de un pedazo en un solo punto: no pinta nada. */
function borrar(v: T.BufferAttribute, desde: number, n: number) { const a = v.array, o = desde * 3; for (let i = 3; i < n * 3; i++) a[o + i] = a[o + (i % 3)]; v.addUpdateRange(o, n * 3); v.needsUpdate = true; }

/** Pone los muebles de una lista en `grupo` y anota en `bultos` lo que no se puede atravesar. `lugares`: dónde quedó cada uno. */
function armar(puestos: Record<string, Puesto[]>, [ox, oy]: [number, number], piso: (x: number, z: number) => number, granito: T.Texture, grupo: T.Group, bultos: Bulto[], lugares?: Lugar[]) {
  const m = new T.Matrix4(), giro = new T.Quaternion(), arriba = new T.Vector3(0, 1, 0), ladeo = new T.Quaternion(), adelante = new T.Vector3(0, 0, 1), costado = new T.Vector3(1, 0, 0);
  const juntos = new Map<Material, T.BufferGeometry[]>(), repetidos = new Map<string, { juntas: ReturnType<Piezas['juntas']>; lugares: T.Matrix4[]; piezas: Pieza[] }>(), duenos = new Map<Material, [Pieza, number, number][]>(), van = new Map<Material, number>(), focos: [Foco, Pieza][] = [];
  for (const [que, lista] of Object.entries(puestos)) {
    const { tipo } = resolver(que), def = MUEBLES[tipo]; if (!def) continue;
    for (const [x, y, g, e, propios] of lista) {
      const { datos } = resolver(que, propios);
      const X = x + ox, Z = -y - oy;
      let Y = piso(X, Z); giro.setFromAxisAngle(arriba, g);
      if (tipo === 'cordon-amarillo') { // en las rampas la pintura sigue la pendiente del cordón, de una punta a la otra del tramo
        const largo = datos?.largo ?? 0.38, dx = (Math.cos(g) * largo) / 2, dz = (-Math.sin(g) * largo) / 2, a = piso(X - dx, Z - dz), b = piso(X + dx, Z + dz);
        const asoma = Math.max(0, ...[-0.5, 0, 0.5].map((f) => piso(X + dx * f, Z + dz * f) - (a + b) / 2 - ((b - a) * f) / 2)); // donde la rampa quiebra, que no la atraviese el cordón
        const ax = Math.sin(g) * 0.055, az = Math.cos(g) * 0.055, calle = piso(X - ax, Z - az), adentro = piso(X + ax, Z + az); // y también baja hacia la calle
        Y = (a + b) / 2 + asoma; giro.multiply(ladeo.setFromAxisAngle(adelante, Math.atan2(b - a, largo))).multiply(ladeo.setFromAxisAngle(costado, Math.atan2(calle - adentro, 0.11)));
      }
      Y += datos?.sube ?? 0;
      m.compose(new T.Vector3(X, Y, Z), giro, new T.Vector3(e, e, e)); const pieza: Pieza = { tipo, datos, m: m.clone(), bultos: [], sacar: [], rota: false }; lugares?.push({ tipo, m: m.clone(), datos, pieza });
      const circulos = typeof def.bultos === 'function' ? def.bultos(datos ?? {}) : def.bultos ?? [[0, 0, def.radio]];
      for (const [bx, bz, r] of circulos) { const q = new T.Vector3(bx, 0, bz).applyMatrix4(m); const b = { x: q.x, z: q.z, r: r * e, pieza }; bultos.push(b); pieza.bultos.push(b); }
      const juntas = juntasDe(tipo, datos); if (!juntas.length) continue;
      for (const q of focosEn(juntas, m)) focos.push([q, pieza]);
      if (juntas.every(([material]) => conColor(material))) {
        for (const [material, geometria] of juntas) { if (!juntos.has(material)) juntos.set(material, []); juntos.get(material)!.push(geometria.clone().applyMatrix4(m)); const o = van.get(material) ?? 0, n = geometria.getAttribute('position').count; van.set(material, o + n); if (pieza.bultos.length) { if (!duenos.has(material)) duenos.set(material, []); duenos.get(material)!.push([pieza, o, n]); } }
      } else {
        if (!repetidos.has(tipo)) repetidos.set(tipo, { juntas, lugares: [], piezas: [] });
        const q = repetidos.get(tipo)!; q.lugares.push(m.clone()); q.piezas.push(pieza);
      }
    }
  }
  for (const [tipo, { juntas, lugares, piezas }] of repetidos) {
    const sacable = (malla: T.InstancedMesh) => piezas.forEach((p, i) => { if (p.bultos.length) p.sacar.push(() => { malla.setMatrixAt(i, NADA); malla.instanceMatrix.needsUpdate = true; }); });
    for (const [material, geometria] of juntas) {
      const malla = new T.InstancedMesh(geometria, vidrioDe(tipo, material) ?? materialDe(material, granito), lugares.length);
      lugares.forEach((l, i) => malla.setMatrixAt(i, l)); malla.castShadow = malla.receiveShadow = true; malla.name = tipo; grupo.add(malla); sacable(malla);
    }
  }
  for (const l of alumbrar(focos.map(([q]) => q), piso)) { grupo.add(l); focos.forEach(([, p], i) => p.sacar.push(() => { l.setMatrixAt(i, NADA); l.instanceMatrix.needsUpdate = true; })); }
  for (const [material, partes] of juntos) {
    const malla = new T.Mesh(mergeGeometries(partes), materialDe(material, granito));
    malla.receiveShadow = true; malla.castShadow = material !== 'banderin'; // los banderines son tan chicos que su sombra no se ve
    malla.name = material; grupo.add(malla); const v = malla.geometry.getAttribute('position') as T.BufferAttribute; for (const [p, o, n] of duenos.get(material) ?? []) p.sacar.push(() => borrar(v, o, n));
  }
}
