import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DatosEdificios } from './edificios';

/** Agregados modelados a mano sobre edificios conocidos. Se suman acá por identificador de OpenStreetMap. */
type Material = 'blanco' | 'techo' | 'vidrio' | 'madera' | 'piedra' | 'azul' | 'granito';
const COLORES: Record<Material, number> = { blanco: 0xf3f2ec, techo: 0x3b4148, vidrio: 0x1d2a33, madera: 0x8a4f2c, piedra: 0x9a978c, azul: 0x4a7396, granito: 0xffffff };

/** Acomoda la textura según las medidas reales de cada cara: 3 m por imagen. */
function enMetros(g: T.BufferGeometry) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), u = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) u.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) + 1.3 : p.getX(i)) / 3, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / 3);
}

class Piezas {
  private lotes = new Map<Material, T.BufferGeometry[]>();
  suma(m: Material, g: T.BufferGeometry) {
    const p = g.index ? g.toNonIndexed() : g; m === 'granito' ? enMetros(p) : p.deleteAttribute('uv');
    this.lotes.set(m, [...(this.lotes.get(m) ?? []), p]);
  }
  /** Caja apoyada en `y`, centrada en x, z. */
  caja(m: Material, ancho: number, alto: number, fondo: number, x: number, y: number, z: number) {
    this.suma(m, new T.BoxGeometry(ancho, alto, fondo).translate(x, y + alto / 2, z));
  }
  grupo(granito: T.Texture) {
    const g = new T.Group();
    for (const [m, l] of this.lotes) {
      const malla = new T.Mesh(mergeGeometries(l), new T.MeshLambertMaterial({ color: COLORES[m], map: m === 'granito' ? granito : null, flatShading: true }));
      malla.castShadow = malla.receiveShadow = true; g.add(malla);
    }
    return g;
  }
}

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

/** Para cada hito, el modelo y las dos puntas de su frente dentro del contorno (la primera es el origen). */
const HITOS: Record<string, { modelo: () => Piezas; desde: number; hasta: number }> = {
  '836815437': { modelo: parroquia, desde: 1, hasta: 0 },
  '815953968': { modelo: municipalidad, desde: 6, hasta: 5 },
};

export function crearHitos(d: DatosEdificios, version: string): T.Group {
  const todos = new T.Group(), [ox, oy] = d.origen, granito = new T.TextureLoader().load(`./texturas/edificios/granito.jpg?v=${version}`);
  granito.wrapS = granito.wrapT = T.RepeatWrapping; granito.colorSpace = T.SRGBColorSpace; granito.anisotropy = 8;
  for (const e of d.edificios) {
    const h = HITOS[e.id]; if (!h) continue;
    const a = e.anillos[0], [x, y] = [a[h.desde * 2], a[h.desde * 2 + 1]], g = h.modelo().grupo(granito);
    g.position.set(x + ox, e.piso, -y - oy); g.rotation.y = Math.atan2(a[h.hasta * 2 + 1] - y, a[h.hasta * 2] - x);
    todos.add(g);
  }
  return todos;
}
