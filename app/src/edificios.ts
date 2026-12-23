import * as T from 'three';
import { cajaDe } from './centro';
import { dentroDe } from './relieve';

/** Lo que arma herramientas/6_edificios.py y reparte 11_chunks.py: contorno real más altura, techo y materiales. (este, norte) relativos a `origen`. */
export interface Edificio {
  id: string; nombre: string; piso: number; fondo: number; pisos: number; alto: number;
  muro: string; bajo: string; color: string; techo: string; tinte: string;
  anillos: number[][]; caras: number[]; // por lado: 0 medianera, 1 ventanas, 2 vidriera
  color_bajo?: string; ultimo?: string; color_ultimo?: string; // material del último piso, si es distinto
  tejado: number[]; cierre: number[]; filo: number[];
}
export interface DatosEdificios { origen: [number, number]; edificios: Edificio[] }
export interface CatalogoEdificios { texturas: Record<string, string>; edificios: Record<string, Record<string, unknown>> }

const MODULO = 3, PISO = 2.9; // metros que abarca cada textura
interface Lote { pos: number[]; uv: number[]; col: number[] }

/** Junta todas las caras que llevan la misma textura, para dibujar el barrio en pocas pasadas. */
export function armarCaras(d: DatosEdificios): Map<string, Lote> {
  const lotes = new Map<string, Lote>(), [ox, oy] = d.origen, c = new T.Color();
  const cara = (textura: string, color: string, pts: number[][], uvs: number[][]) => {
    let l = lotes.get(textura);
    if (!l) lotes.set(textura, (l = { pos: [], uv: [], col: [] }));
    c.set(color);
    pts.forEach((p, i) => { l.pos.push(p[0] + ox, p[2], -p[1] - oy); l.uv.push(...uvs[i]); l.col.push(c.r, c.g, c.b); });
  };
  const muro = (t: string, color: string, a: number[], b: number[], z0: number, z1: number, u1: number, v1: number) =>
    cara(t, color, [[...a, z0], [...b, z0], [...b, z1], [...a, z0], [...b, z1], [...a, z1]], [[0, 0], [u1, 0], [u1, v1], [0, 0], [u1, v1], [0, v1]]);

  for (const e of d.edificios) {
    const alero = e.piso + e.pisos * e.alto, bajo = e.bajo === 'vidriera' ? 'piedra' : e.bajo;
    const colorBajo = e.color_bajo ?? (bajo === e.muro ? e.color : '#ffffff');
    let k = 0;
    for (const r of e.anillos) for (let i = 0; i < r.length; i += 2, k++) {
      const a = [r[i], r[i + 1]], j = (i + 2) % r.length, b = [r[j], r[j + 1]], largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const liso = !e.caras[k] || largo < 1.8 || e.alto < PISO, u = liso ? largo / MODULO : Math.max(1, Math.round(largo / MODULO));
      muro(bajo, colorBajo, a, b, e.fondo, e.piso, largo / MODULO, (e.piso - e.fondo) / PISO);
      for (let p = 0; p < e.pisos; p++) {
        const arriba = p > 0 && p === e.pisos - 1 && e.ultimo, t = arriba || (p ? e.muro : bajo), z = e.piso + p * e.alto;
        muro(liso ? t : !p && e.caras[k] === 2 ? 'vidriera' : `${t}-ventana`, arriba ? e.color_ultimo! : p ? e.color : !liso && e.caras[k] === 2 ? '#ffffff' : colorBajo, a, b, z, z + e.alto, u, e.alto / PISO);
      }
    }
    // Techo: la textura corre a favor de la pendiente, medida en metros
    for (let i = 0; i < e.tejado.length; i += 9) {
      const p = [0, 3, 6].map((o) => [e.tejado[i + o], e.tejado[i + o + 1], e.tejado[i + o + 2] + alero + 0.06]);
      const [A, B, C] = p.map((q) => new T.Vector3(q[0], q[1], q[2])), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
      const baja = Math.hypot(n.x, n.y) < 0.05 ? new T.Vector3(0, 1, 0) : new T.Vector3(n.x, n.y, 0).normalize().projectOnPlane(n).normalize();
      const cruz = new T.Vector3().crossVectors(n, baja);
      cara(e.techo, e.tinte, p, [A, B, C].map((q) => [q.dot(cruz) / MODULO, -q.dot(baja) / MODULO]));
    }
    for (let i = 0; i < e.cierre.length; i += 9) {
      const p = [0, 3, 6].map((o) => [e.cierre[i + o], e.cierre[i + o + 1], e.cierre[i + o + 2] + alero]);
      const l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
      cara('madera', e.muro === 'madera' ? e.color : '#e6cfb4', p, [[0, 0], [l / MODULO, 0], [l / 2 / MODULO, (p[2][2] - alero) / PISO]]);
    }
    for (let i = 0; i < e.filo.length; i += 6) { // cenefa del alero
      const f = e.filo, a = [f[i], f[i + 1], f[i + 2] + alero + 0.06], b = [f[i + 3], f[i + 4], f[i + 5] + alero + 0.06], l = Math.hypot(b[0] - a[0], b[1] - a[1]) / MODULO;
      const A = [a[0], a[1], a[2] - 0.22], B = [b[0], b[1], b[2] - 0.22];
      cara('madera', '#7a5a44', [A, B, b, A, b, a], [[0, 0], [l, 0], [l, 0.08], [0, 0], [l, 0.08], [0, 0.08]]);
    }
  }
  return lotes;
}

/** Un material por textura, compartido por todos los cuadrados. */
export class MaterialesEdificios {
  private hechos = new Map<string, T.Material>();
  private cargador = new T.TextureLoader();
  constructor(private catalogo: CatalogoEdificios, private version: string) {}
  de(nombre: string) {
    let m = this.hechos.get(nombre);
    if (!m) {
      const map = this.cargador.load(`./texturas/edificios/${this.catalogo.texturas[nombre]}?v=${this.version}`);
      map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
      this.hechos.set(nombre, (m = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide })));
    }
    return m;
  }
}

/** Edificios de un cuadrado (ver chunks.ts). */
export class Edificios {
  readonly grupo = new T.Group();
  private cajas: { e: Edificio; x0: number; y0: number; x1: number; y1: number }[];
  private limite: { x0: number; y0: number; x1: number; y1: number };
  constructor(private d: DatosEdificios, materiales: MaterialesEdificios) {
    for (const [nombre, l] of armarCaras(d)) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(l.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(l.uv, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(l.col, 3)); g.computeVertexNormals();
      const m = new T.Mesh(g, materiales.de(nombre));
      m.castShadow = m.receiveShadow = true; m.name = nombre; this.grupo.add(m);
    }
    this.cajas = d.edificios.map((e) => ({ e, ...cajaDe(e.anillos[0]) }));
    this.limite = cajaDe(this.cajas.flatMap((c) => [c.x0, c.y0, c.x1, c.y1]));
  }
  /** Edificio que ocupa un punto, con `margen` metros de aire alrededor. */
  en(x: number, z: number, margen = 0): Edificio | null {
    const px = x - this.d.origen[0], py = -z - this.d.origen[1], adentro = (c: { x0: number; y0: number; x1: number; y1: number }) => px > c.x0 - margen && px < c.x1 + margen && py > c.y0 - margen && py < c.y1 + margen;
    if (!adentro(this.limite)) return null;
    const puntos = margen ? [[margen, 0], [-margen, 0], [0, margen], [0, -margen]] : [[0, 0]];
    for (const c of this.cajas) if (adentro(c) && puntos.some(([a, b]) => dentroDe(c.e.anillos, px + a, py + b))) return c.e;
    return null;
  }
  soltar() { for (const m of this.grupo.children) (m as T.Mesh).geometry.dispose(); }
}
