import * as T from 'three';
import { Piezas, materialDe } from './piezas';

/** Muebles de un cuadrado (los ubica herramientas/9_muebles.py). Cada puesto: este y norte relativos a `origen`, giro y escala. */
export interface DatosMuebles { origen: [number, number]; puestos: Record<string, number[][]> }

/** Modelo de cada mueble: apoyado en y = 0 y mirando hacia -z. Y radio que no se puede atravesar. */
export const MUEBLES: Record<string, { modelo: () => Piezas; radio: number }> = {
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
    p.suma('blanco', new T.CylinderGeometry(0.19, 0.11, 0.38, 6).translate(0, 3.28, 0)); p.suma('techo', new T.ConeGeometry(0.27, 0.2, 6).translate(0, 3.57, 0));
    return p;
  } },
  farola: { radio: 0.15, modelo: () => { // caño que se curva sobre la calle
    const p = new Piezas(), c = new T.QuadraticBezierCurve3(new T.Vector3(0, 5, 0), new T.Vector3(0, 7.4, -0.1), new T.Vector3(0, 7.6, -2));
    p.suma('metal', new T.CylinderGeometry(0.07, 0.1, 5, 7).translate(0, 2.5, 0)); p.suma('metal', new T.TubeGeometry(c, 6, 0.055, 6));
    p.suma('metal', new T.SphereGeometry(0.32, 8, 5).scale(0.6, 0.3, 1).translate(0, 7.62, -2.2)); p.suma('blanco', new T.SphereGeometry(0.26, 8, 4).scale(0.6, 0.22, 1).translate(0, 7.57, -2.2));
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
  monumento: { radio: 1.4, modelo: () => { // pedestal real, figura provisoria
    const p = new Piezas();
    p.caja('granito', 2.8, 0.7, 2.8, 0, -0.3, 0); p.caja('granito', 2, 0.35, 2, 0, 0.4, 0); p.caja('granito', 1.2, 2.1, 1.2, 0, 0.75, 0); p.caja('granito', 1.45, 0.16, 1.45, 0, 2.85, 0);
    p.caja('techo', 0.8, 0.55, 0.05, 0, 1.6, -0.61);
    p.suma('bronce', new T.CylinderGeometry(0.42, 0.26, 0.55, 8).scale(1, 1, 0.6).translate(0, 3.28, 0)); p.suma('bronce', new T.CylinderGeometry(0.1, 0.13, 0.2, 7).translate(0, 3.62, 0));
    p.suma('bronce', new T.IcosahedronGeometry(0.21, 1).scale(0.85, 1.15, 1).translate(0, 3.88, 0));
    return p;
  } },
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
  piedra: { radio: 0.3, modelo: () => { const p = new Piezas(); p.suma('piedra', new T.IcosahedronGeometry(0.4, 0).scale(1, 0.6, 0.8).translate(0, 0.12, 0)); return p; } },
};

/** Cada modelo se arma una sola vez y lo comparten todos los cuadrados. */
const armados = new Map<string, ReturnType<Piezas['juntas']>>();

/** Muebles de un cuadrado (ver chunks.ts): un dibujo por material y tipo, repetido en cada lugar. */
export class Muebles {
  readonly grupo = new T.Group();
  private bultos: { x: number; z: number; r: number }[] = [];
  constructor(d: DatosMuebles, piso: (x: number, z: number) => number, granito: T.Texture) {
    const [ox, oy] = d.origen, m = new T.Matrix4(), giro = new T.Quaternion(), arriba = new T.Vector3(0, 1, 0);
    for (const [tipo, puestos] of Object.entries(d.puestos)) {
      const def = MUEBLES[tipo]; if (!def) continue;
      const lugares = puestos.map(([x, y, g, e]) => {
        const X = x + ox, Z = -y - oy; this.bultos.push({ x: X, z: Z, r: def.radio * e });
        return m.compose(new T.Vector3(X, piso(X, Z), Z), giro.setFromAxisAngle(arriba, g), new T.Vector3(e, e, e)).clone();
      });
      let juntas = armados.get(tipo); if (!juntas) armados.set(tipo, (juntas = def.modelo().juntas()));
      for (const [material, geometria] of juntas) {
        const malla = new T.InstancedMesh(geometria, materialDe(material, granito), lugares.length);
        lugares.forEach((l, i) => malla.setMatrixAt(i, l)); malla.castShadow = malla.receiveShadow = true; malla.name = tipo; this.grupo.add(malla);
      }
    }
  }
  /** Si un punto choca contra algún mueble. */
  choca(x: number, z: number, margen = 0.25) { return this.bultos.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + margen); }
  soltar() { for (const m of this.grupo.children) (m as T.InstancedMesh).dispose(); } // las figuras son compartidas: quedan
}
