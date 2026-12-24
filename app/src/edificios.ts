import * as T from 'three';
import { cajaDe } from './centro';
import { darVidrio } from './vidrios';
import { dentroDe } from './relieve';
import { darRelieve } from './normales';
import { darFoto, type Foto } from './fotos';

/** Lo que arma herramientas/6_edificios.py y reparte 11_chunks.py: contorno real más altura, techo y materiales. (este, norte) relativos a `origen`. */
export interface Edificio {
  id: string; nombre: string; piso: number; fondo: number; pisos: number; alto: number;
  muro: string; bajo: string; color: string; techo: string; tinte: string;
  anillos: number[][]; caras: number[]; // por lado: 0 medianera, 1 ventanas, 2 vidriera
  color_bajo?: string; ultimo?: string; color_ultimo?: string; // material del último piso, si es distinto
  detalle?: Detalle;
  tejado: number[]; cierre: number[]; filo: number[];
}
/** Rasgos del frente. Los lados se nombran por su número en `caras`; las posiciones son metros desde el comienzo del lado. */
export interface Detalle {
  galeria?: [number, number][]; color_galeria?: string; // lado y cuánto sale sobre la vereda
  hastiales?: number[][]; // lado, centro, ancho, piso desde el que arranca, 1 si es vidriado
  porches?: number[][]; // lado, centro, ancho, cuánto sale
  balcon?: [number, number][]; entramado?: number[]; // lado y piso
  torres?: number[][]; // lado, posición, ancho, pisos, alto de la punta
  cartel?: [number, string];
}
export interface DatosEdificios { origen: [number, number]; edificios: Edificio[] }
/** `relieves`: el mapa de normales de cada textura; la que no figura va lisa. `fotos` y `aberturas`: con qué se pintan muros y techos si el relieve está prendido (fotos.ts). */
export interface CatalogoEdificios {
  texturas: Record<string, string>; relieves?: Record<string, string>; fotos?: Record<string, Foto>; aberturas?: Record<'ventana' | 'vidriera', { archivo: string; relieve: string }>;
  edificios: Record<string, Record<string, unknown>>;
}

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
    if (e.detalle) armarFrente(e, e.detalle, cara);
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

type Cara = (textura: string, color: string, pts: number[][], uvs: number[][]) => void;
interface Lado { a: number[]; largo: number; p: (s: number, o: number, z: number) => number[] }

/** Un lado del contorno como regla: metros a lo largo, metros hacia la calle y altura. */
export function ladoDe(e: Edificio, k: number): Lado {
  let n = k;
  for (const r of e.anillos) {
    if (n * 2 >= r.length) { n -= r.length / 2; continue; }
    const i = n * 2, j = (i + 2) % r.length, a = [r[i], r[i + 1]], largo = Math.hypot(r[j] - a[0], r[j + 1] - a[1]) || 1, x = (r[j] - a[0]) / largo, y = (r[j + 1] - a[1]) / largo;
    return { a, largo, p: (s, o, z) => [a[0] + x * s + y * o, a[1] + y * s - x * o, z] };
  }
  throw new Error(`${e.id}: no tiene el lado ${k}`);
}

const MARRON = '#7a5a44', OSCURO = '#5a4334';

/** Galería, hastiales, porches, balcones, entramado y torres. Usa las mismas texturas que los muros: no suma pasadas de dibujo. */
function armarFrente(e: Edificio, f: Detalle, cara: Cara) {
  const alero = e.piso + e.pisos * e.alto, cielo = e.piso + PISO - 0.05;
  const paño = (t: string, color: string, A: number[], B: number[], C: number[], D: number[], u: number, v: number) => cara(t, color, [A, B, C, A, C, D], [[0, 0], [u, 0], [u, v], [0, 0], [u, v], [0, v]]);
  /** Caja de madera entre s0..s1, o0..o1 y z0..z1. */
  const caja = (l: Lado, s0: number, s1: number, o0: number, o1: number, z0: number, z1: number, color = MARRON, t = 'madera') => {
    const { p } = l, a = (s1 - s0) / MODULO, h = (z1 - z0) / PISO, g = (o1 - o0) / MODULO;
    paño(t, color, p(s0, o1, z0), p(s1, o1, z0), p(s1, o1, z1), p(s0, o1, z1), a, h);
    paño(t, color, p(s1, o1, z0), p(s1, o0, z0), p(s1, o0, z1), p(s1, o1, z1), g, h);
    paño(t, color, p(s0, o0, z0), p(s0, o1, z0), p(s0, o1, z1), p(s0, o0, z1), g, h);
    paño(t, color, p(s0, o1, z1), p(s1, o1, z1), p(s1, o0, z1), p(s0, o0, z1), a, g);
    paño(t, color, p(s0, o0, z0), p(s1, o0, z0), p(s1, o1, z0), p(s0, o1, z0), a, g);
  };
  /** Techito a dos aguas perpendicular al frente, con cenefa. */
  const aguas = (l: Lado, c: number, ancho: number, z: number, alto: number, o0: number, o1: number, techo: string, tinte: string) => {
    const m = ancho / 2 + 0.35, baja = z - 0.35 * (alto / (ancho / 2)), cima = z + alto + 0.08, falda = Math.hypot(m, cima - baja) / MODULO, hondo = (o1 - o0) / MODULO;
    for (const s of [-1, 1]) {
      paño(techo, tinte, l.p(c + s * m, o0, baja), l.p(c + s * m, o1, baja), l.p(c, o1, cima), l.p(c, o0, cima), hondo, falda);
      paño('madera', MARRON, l.p(c + s * m, o1, baja - 0.24), l.p(c, o1, cima - 0.24), l.p(c, o1, cima), l.p(c + s * m, o1, baja), falda, 0.08);
    }
  };

  const g = f.galeria ?? [], tinte = f.color_galeria ?? '#484e56';
  g.forEach(([k, sale], i) => {
    const l = ladoDe(e, k), { p, largo } = l, z0 = cielo + 0.15, z1 = cielo - 0.4;
    paño('chapa', tinte, p(0, sale, z1), p(largo, sale, z1), p(largo, 0.02, z0), p(0, 0.02, z0), largo / MODULO, sale / MODULO);
    paño('madera', MARRON, p(0, sale, z1 - 0.2), p(largo, sale, z1 - 0.2), p(largo, sale, z1), p(0, sale, z1), largo / MODULO, 0.07);
    if (sale > 1.3) { const n = Math.max(1, Math.round(largo / 3.6)); for (let q = 0; q <= n; q++) { const s = 0.12 + (largo - 0.24) * q / n; caja(l, s - 0.09, s + 0.09, sale - 0.3, sale - 0.12, e.fondo, z1 + 0.05); } }
    const sig = g[i + 1] ?? g[0], b = ladoDe(e, sig[0]); // esquina: une las dos galerías
    if (g.length > 1 && Math.hypot(b.a[0] - p(largo, 0, 0)[0], b.a[1] - p(largo, 0, 0)[1]) < 0.05) {
      const A = p(largo, sale, z1), B = b.p(0, sig[1], z1), C = p(largo, 0.02, z0), v = Math.hypot(A[0] - B[0], A[1] - B[1]);
      if (v > 0.1 && v < 5) { cara('chapa', tinte, [A, B, C], [[0, 0], [v / MODULO, 0], [v / 2 / MODULO, sale / MODULO]]); paño('madera', MARRON, [A[0], A[1], z1 - 0.2], [B[0], B[1], z1 - 0.2], B, A, v / MODULO, 0.07); }
    }
  });

  for (const [k, c, ancho, desde, cristal] of f.hastiales ?? []) { // cuerpo que sobresale apenas y termina en punta
    const l = ladoDe(e, k), { p } = l, m = ancho / 2, o = 0.4, alto = m * 0.95, hondo = -(ancho * 0.7 + 0.6), t = e.ultimo ?? (e.muro === 'revoque' ? 'madera' : e.muro);
    const color = e.color_ultimo ?? (t === e.muro ? e.color : '#e0b48c'), z0 = e.piso + Math.min(desde, e.pisos) * e.alto, n = Math.max(1, Math.round(ancho / MODULO));
    for (let z = z0; z < alero - 0.1; z += e.alto) {
      paño(cristal ? 'vidriera' : `${t}-ventana`, cristal ? '#ffffff' : color, p(c - m, o, z), p(c + m, o, z), p(c + m, o, z + e.alto), p(c - m, o, z + e.alto), n, 1);
      for (const s of [-m, m]) paño(t, color, p(c + s, 0, z), p(c + s, o, z), p(c + s, o, z + e.alto), p(c + s, 0, z + e.alto), 0.13, 1);
    }
    if (z0 < alero - 0.1) paño(t, color, p(c - m, 0, z0), p(c + m, 0, z0), p(c + m, o, z0), p(c - m, o, z0), n, 0.13);
    for (const q of [o, hondo]) cara(t, color, [p(c - m, q, alero), p(c + m, q, alero), p(c, q, alero + alto)], [[0, 0], [ancho / MODULO, 0], [m / MODULO, alto / PISO]]);
    aguas(l, c, ancho, alero, alto, hondo, o + 0.55, e.techo, e.tinte);
    caja(l, c - m * 0.6, c + m * 0.6, o, o + 0.45, alero + alto * 0.42, alero + alto * 0.42 + 0.14); // tirante a la vista
  }
  for (const [k, c, ancho, sale] of f.porches ?? []) {
    const l = ladoDe(e, k), m = ancho / 2, alto = m * 0.75, z = cielo - 0.25;
    aguas(l, c, ancho, z, alto, 0.02, sale + 0.15, g.length ? 'chapa' : e.techo, g.length ? tinte : e.tinte);
    for (const s of [-1, 1]) { caja(l, c + s * m - 0.1, c + s * m + 0.1, sale - 0.25, sale - 0.05, e.fondo, z); caja(l, c + s * m - 0.07, c + s * m + 0.07, 0.02, sale, z - 0.18, z); }
    caja(l, c - m, c + m, sale - 0.22, sale - 0.08, z - 0.18, z); caja(l, c - 0.06, c + 0.06, sale - 0.2, sale - 0.1, z, z + alto - 0.15);
  }
  for (const [k, piso] of f.balcon ?? []) {
    const l = ladoDe(e, k), z = e.piso + piso * e.alto, sale = 1.1, L = l.largo;
    caja(l, 0.1, L - 0.1, 0.02, sale, z - 0.18, z, OSCURO);
    for (const y of [0.25, 0.55, 0.9]) caja(l, 0.1, L - 0.1, sale - 0.1, sale - 0.03, z + y, z + y + 0.1, OSCURO);
    const n = Math.max(1, Math.round(L / 1.8)); for (let q = 0; q <= n; q++) { const s = 0.14 + (L - 0.28) * q / n; caja(l, s - 0.05, s + 0.05, sale - 0.12, sale - 0.02, z, z + 1, OSCURO); }
  }
  for (const k of f.entramado ?? []) { // listones oscuros sobre el revoque, en el plano del muro
    const l = ladoDe(e, k), { p, largo } = l, n = Math.max(1, Math.round(largo / MODULO)), o = 0.05;
    const liston = (s0: number, z0: number, s1: number, z1: number) => {
      const v = Math.hypot(s1 - s0, z1 - z0), x = (-(z1 - z0) / v) * 0.09, y = ((s1 - s0) / v) * 0.09;
      paño('madera', OSCURO, p(s0 - x, o, z0 - y), p(s1 - x, o, z1 - y), p(s1 + x, o, z1 + y), p(s0 + x, o, z0 + y), v / MODULO, 0.06);
    };
    for (let q = 1; q <= e.pisos; q++) {
      const z = e.piso + q * e.alto; liston(0, z - 0.1, largo, z - 0.1);
      if (q < e.pisos) for (let i = 0; i <= n; i++) { const s = 0.1 + (largo - 0.2) * i / n; liston(s, z, s, z + e.alto - 0.1); if (i < n) { liston(s, z + 0.05, s + 0.65, z + e.alto * 0.27); liston(s + (largo - 0.2) / n, z + 0.05, s + (largo - 0.2) / n - 0.65, z + e.alto * 0.27); } }
    }
  }
  for (const [k, c, ancho, pisos, punta] of f.torres ?? []) {
    const l = ladoDe(e, k), { p } = l, m = ancho / 2, s = Math.min(Math.max(c, m - 0.3), l.largo - m + 0.3), o1 = 0.35, o0 = o1 - ancho, tope = e.piso + pisos * PISO, t = e.ultimo ?? e.muro, color = e.color_ultimo ?? e.color;
    const q = [[s - m, o1], [s + m, o1], [s + m, o0], [s - m, o0]];
    for (let i = 0; i < 4; i++) {
      const [a, b] = q[i], [x, y] = q[(i + 1) % 4], n = Math.max(1, Math.round(ancho / MODULO));
      for (let z = 1; z < pisos; z++) paño(`${t}-ventana`, color, p(a, b, e.piso + z * PISO), p(x, y, e.piso + z * PISO), p(x, y, e.piso + (z + 1) * PISO), p(a, b, e.piso + (z + 1) * PISO), n, 1);
      const v = 0.45, A = p(s + Math.sign(a - s) * (m + v), (o0 + o1) / 2 + Math.sign(b - (o0 + o1) / 2) * (m + v), tope - 0.15), B = p(s + Math.sign(x - s) * (m + v), (o0 + o1) / 2 + Math.sign(y - (o0 + o1) / 2) * (m + v), tope - 0.15);
      cara(e.techo, e.tinte, [A, B, p(s, (o0 + o1) / 2, tope + punta)], [[0, 0], [(ancho + 2 * v) / MODULO, 0], [(m + v) / MODULO, Math.hypot(m + v, punta) / MODULO]]);
      paño('madera', MARRON, [A[0], A[1], A[2] - 0.22], [B[0], B[1], B[2] - 0.22], B, A, ancho / MODULO, 0.08);
    }
    paño('madera', MARRON, p(s - m, o1, e.piso + PISO), p(s + m, o1, e.piso + PISO), p(s + m, 0, e.piso + PISO), p(s - m, 0, e.piso + PISO), ancho / MODULO, 0.12);
  }
}

/** Carteles de madera con el nombre del comercio: una sola imagen y una sola pasada por cuadrado. */
function armarCarteles(d: DatosEdificios): T.Mesh | null {
  const con = d.edificios.filter((e) => e.detalle?.cartel);
  if (!con.length || typeof document === 'undefined') return null;
  const ancho = 512, alto = 64, lienzo = document.createElement('canvas'), x = lienzo.getContext('2d')!, pos: number[] = [], uv: number[] = [], [ox, oy] = d.origen;
  lienzo.width = ancho; lienzo.height = alto * con.length; x.textAlign = 'center'; x.textBaseline = 'middle';
  con.forEach((e, i) => {
    const [k, nombre] = e.detalle!.cartel!, l = ladoDe(e, k), y = i * alto;
    x.fillStyle = '#5b3b22'; x.fillRect(0, y, ancho, alto); x.font = 'bold 38px Georgia, serif';
    const mide = Math.min(ancho - 40, x.measureText(nombre).width), usa = Math.min(ancho, mide + 40), a = (ancho - usa) / 2;
    x.strokeStyle = '#d9b77c'; x.lineWidth = 3; x.strokeRect(a + 4, y + 5, usa - 8, alto - 10); x.fillStyle = '#f4dfb4'; x.fillText(nombre, ancho / 2, y + alto / 2 + 2, ancho - 40);
    const porche = e.detalle!.porches?.find((q) => q[0] === k), sale = porche ? porche[3] + 0.02 : (e.detalle!.galeria?.find((q) => q[0] === k)?.[1] ?? 0) + 0.1;
    const h = 0.5, w = Math.min(l.largo - 0.3, usa / alto * h), z = e.piso + (sale > 0.2 ? 2.12 : 2.42), m = Math.min(Math.max(porche ? porche[1] : l.largo / 2, w / 2), l.largo - w / 2);
    const A = l.p(m - w / 2, sale, z), B = l.p(m + w / 2, sale, z), u0 = a / ancho, u1 = (a + usa) / ancho, v0 = 1 - (y + alto) / lienzo.height, v1 = 1 - y / lienzo.height;
    for (const [q, u, v] of [[A, u0, v0], [B, u1, v0], [B, u1, v1], [A, u0, v0], [B, u1, v1], [A, u0, v1]] as [number[], number, number][]) { pos.push(q[0] + ox, z + (v === v1 ? h : 0), -q[1] - oy); uv.push(u, v); }
  });
  const map = new T.CanvasTexture(lienzo); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map, side: T.DoubleSide })); m.name = 'carteles'; m.receiveShadow = true;
  return m;
}

/** Un material por textura, compartido por todos los cuadrados. */
export class MaterialesEdificios {
  private hechos = new Map<string, T.Material>();
  private cargador = new T.TextureLoader();
  constructor(private catalogo: CatalogoEdificios, private version: string) {}
  de(nombre: string) {
    let m = this.hechos.get(nombre);
    if (!m) {
      const c = this.catalogo, url = (archivo: string) => `./texturas/edificios/${archivo}?v=${this.version}`, simple = c.texturas[nombre], nuevo = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      this.hechos.set(nombre, (m = nuevo));
      const abre = nombre === 'vidriera' ? c.aberturas?.vidriera : nombre.endsWith('-ventana') ? c.aberturas?.ventana : undefined, foto = c.fotos?.[nombre === 'vidriera' ? 'piedra' : nombre.replace('-ventana', '')];
      if (foto) darFoto(nuevo, url, simple, foto, abre?.archivo);
      else {
        const map = nuevo.map = this.cargador.load(url(simple));
        map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
      }
      if (/vidriera|ventana/.test(nombre)) darVidrio(m);
      const n = foto ? foto.relieve && (abre?.relieve ?? foto.relieve) : c.relieves?.[nombre]; if (n) darRelieve(nuevo, url(n));
    }
    return m;
  }
}

/** Edificios de un cuadrado (ver chunks.ts). */
export class Edificios {
  readonly grupo = new T.Group();
  private cajas: { e: Edificio; x0: number; y0: number; x1: number; y1: number }[];
  private carteles: T.Mesh | null;
  private limite: { x0: number; y0: number; x1: number; y1: number };
  constructor(private d: DatosEdificios, materiales: MaterialesEdificios) {
    for (const [nombre, l] of armarCaras(d)) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(l.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(l.uv, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(l.col, 3)); g.computeVertexNormals();
      const m = new T.Mesh(g, materiales.de(nombre));
      m.castShadow = m.receiveShadow = true; m.name = nombre; this.grupo.add(m);
    }
    this.carteles = armarCarteles(d); if (this.carteles) this.grupo.add(this.carteles);
    this.cajas = d.edificios.map((e) => ({ e, ...cajaDe(e.anillos[0]) }));
    this.limite = cajaDe(this.cajas.flatMap((c) => [c.x0, c.y0, c.x1, c.y1]));
  }
  /** Edificio que ocupa un punto, con `margen` metros de aire alrededor. */
  en(x: number, z: number, margen = 0): Edificio | null {
    const px = x - this.d.origen[0], py = -z - this.d.origen[1], { x0, y0, x1, y1 } = this.limite;
    if (px < x0 - margen || px > x1 + margen || py < y0 - margen || py > y1 + margen) return null;
    const adentro = (c: { x0: number; y0: number; x1: number; y1: number }) => px > c.x0 - margen && px < c.x1 + margen && py > c.y0 - margen && py < c.y1 + margen;
    const puntos = margen ? [[margen, 0], [-margen, 0], [0, margen], [0, -margen]] : [[0, 0]];
    for (const c of this.cajas) if (adentro(c) && puntos.some(([a, b]) => dentroDe(c.e.anillos, px + a, py + b))) return c.e;
    return null;
  }
  soltar() {
    for (const m of this.grupo.children) (m as T.Mesh).geometry.dispose();
    const m = this.carteles?.material as T.MeshLambertMaterial | undefined; m?.map?.dispose(); m?.dispose();
  }
}
