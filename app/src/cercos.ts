import * as T from 'three';
import { CERCO, armarCerco } from './casas-rasgos';
import { cola } from './cola';
import { EXTRAS, aTinte, type Cara, type MaterialesEdificios } from './edificios';
import type { Cerco, Lugar } from './ediciones';

/*
 * Los cercos puestos con el editor (`cercos` en datos/ediciones.json). Van aparte de los cuadrados porque también rodean casas simples, que están
 * fuera de todos. De cerca, armados con las texturas de los edificios; de lejos y con la calidad baja, unos pocos paños de color.
 */
export type TipoCerco = 'tablas' | 'bajas' | 'testeros' | 'alambre' | 'tela' | 'ligustro' | 'reja' | 'piedra' | 'revoque' | 'chapa';
export interface Clase { nombre: string; alto: number; min: number; max: number; colores: string[] }
const MADERAS = ['#8a6a4a', '#6e5138', '#a08060', '#5b4636', '#9a9184', '#3f5a48', '#e8e2d4'], METALES = ['#23272a', '#5a5c60', '#3f5a48', '#6b3d2c', '#e6e4dc'];
export const CLASES: Record<TipoCerco, Clase> = {
  tablas: { nombre: 'Tablas altas', alto: 1.8, min: 1.2, max: 2.6, colores: MADERAS },
  testeros: { nombre: 'Testeros', alto: 1.9, min: 1, max: 2.6, colores: MADERAS },
  ligustro: { nombre: 'Ligustro', alto: 1.6, min: 0.6, max: 3, colores: ['#7ba84a', '#94cc66', '#5f8f42', '#a9b84e', '#4c7a45'] },
  piedra: { nombre: 'Muro de piedra', alto: 1.4, min: 0.4, max: 2.6, colores: ['#ffffff', '#d8cfc0', '#b9b9bd'] },
  revoque: { nombre: 'Muro revocado', alto: 1.8, min: 0.5, max: 3, colores: ['#e6ddcc', '#f1eee6', '#c9a878', '#b56f4c', '#8d9a86', '#9a9da0'] },
  reja: { nombre: 'Reja con murete', alto: 1.7, min: 1, max: 2.6, colores: METALES },
  chapa: { nombre: 'Chapa', alto: 1.9, min: 1.2, max: 2.6, colores: ['#8b9196', '#4a5358', '#3f5a48', '#7a3a2a', '#31506b'] },
  tela: { nombre: 'Tela metálica', alto: 1.8, min: 1, max: 3, colores: ['#9aa0a3', '#3f5a48', '#5a5c60'] },
  bajas: { nombre: 'Tablas bajas', alto: 0.95, min: 0.5, max: 1.3, colores: MADERAS },
  alambre: { nombre: 'Postes y alambre', alto: 1.15, min: 0.8, max: 1.8, colores: ['#5a4230', '#7b6a55', '#9a9184'] },
};
/** Desde qué alto no se puede pasar por arriba caminando. */
export const FRENA = 1.3;
const PASO = 2, CELDA = 100, CERCA = 110, SUELTA = 170, LEJOS = 900;

export interface Tramo { a: Lugar; b: Lugar; lado: number; desde: number; hasta: number; /** La hoja del portón. */ hoja?: boolean }
export const lados = (c: Pick<Cerco, 'puntos' | 'cerrado'>) => Math.max(0, c.puntos.length - (c.cerrado ? 0 : 1));
export function lado(c: Pick<Cerco, 'puntos'>, k: number) {
  const a = c.puntos[k], b = c.puntos[(k + 1) % c.puntos.length], largo = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, u: Lugar = [(b[0] - a[0]) / largo, (b[1] - a[1]) / largo];
  return { a, b, largo, u, en: (s: number): Lugar => [a[0] + u[0] * s, a[1] + u[1] * s] };
}
/** De dónde a dónde va el portón en su lado, siempre adentro. */
export function vano(c: Cerco): [number, number] | null {
  const p = c.porton; if (!p || p.lado >= lados(c) || c.sin?.includes(p.lado)) return null;
  const { largo } = lado(c, p.lado), ancho = Math.min(p.ancho, largo - 0.3); if (ancho < 0.7) return null; const s = Math.min(largo - ancho / 2, Math.max(ancho / 2, p.en)); return [s - ancho / 2, s + ancho / 2];
}
/** Los pedazos que se levantan: los lados, menos los apagados, los huecos y el portón. */
export function tramos(c: Cerco): Tramo[] {
  const sale: Tramo[] = [], v = vano(c);
  for (let k = 0; k < lados(c); k++) {
    if (c.sin?.includes(k)) continue;
    const l = lado(c, k), saca = (c.huecos ?? []).filter((h) => h[0] === k).map((h) => [h[1], h[2]]); if (v && c.porton!.lado === k) saca.push(v);
    let s = 0; for (const [p, q] of [...saca.sort((x, y) => x[0] - y[0]), [l.largo, l.largo]]) { if (p - s > 0.25) sale.push({ a: l.en(s), b: l.en(p), lado: k, desde: s, hasta: p }); s = Math.max(s, q); }
    if (v && c.porton!.lado === k && c.porton!.hoja) sale.push({ a: l.en(v[0]), b: l.en(v[1]), lado: k, desde: v[0], hasta: v[1], hoja: true });
  }
  return sale;
}

type P3 = [number, number, number];
const azar = (x: number, y: number, k = 0) => { const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
const tono = (h: string, f: number) => `#${new T.Color(h).multiplyScalar(f).getHexString()}`;

/** Las caras de un cerco. `suelo(este, norte)`: altura del piso. `simple`: lo justo para verlo de lejos, con el color puesto y sin texturas. */
export function armar(c: Cerco, suelo: (e: number, n: number) => number, cara: Cara, simple = false) {
  const { tipo, alto, color } = c, METAL = '#4b4f52';
  const cuatro = (t: string, k: string, q: P3[], u: number, v: number, parado = false) => { const w = parado ? [[0, 0], [0, u], [v, u], [v, 0]] : [[0, 0], [u, 0], [u, v], [0, v]]; cara(t, k, [q[0], q[1], q[2], q[0], q[2], q[3]], [0, 1, 2, 0, 2, 3].map((i) => w[i])); };
  for (const t of tramos(c)) {
    const largo = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]), ux = (t.b[0] - t.a[0]) / largo, uy = (t.b[1] - t.a[1]) / largo, n = Math.max(1, Math.ceil(largo / PASO - 0.1)), h = t.hoja ? alto * 0.94 : alto;
    const pie = Array.from({ length: n + 1 }, (_, i): P3 => { const e = t.a[0] + ux * largo * i / n, m = t.a[1] + uy * largo * i / n; return [e, m, suelo(e, m)]; });
    /** Un punto a `s` metros del comienzo, corrido `o` hacia un lado y a `z` del piso. */
    const en = (s: number, o: number, z: number): P3 => { const f = Math.min(n - 1, Math.max(0, Math.floor(s / largo * n))), r = s / largo * n - f; return [t.a[0] + ux * s + uy * o, t.a[1] + uy * s - ux * o, pie[f][2] + (pie[f + 1][2] - pie[f][2]) * r + z]; };
    const panio = (m: string, k: string, s0: number, s1: number, z0: number, z1: number, o = 0, u = (s1 - s0) / 3, v = (z1 - z0) / 3, parado = false) => cuatro(m, k, [en(s0, o, z0), en(s1, o, z0), en(s1, o, z1), en(s0, o, z1)], u, v, parado);
    const poste = (s: number, z: number, m: string, k: string, g = 0.06) => { // dos paños en cruz: desde cualquier lado se ve un poste
      panio(m, k, s - g, s + g, -0.15, z, 0, 0.1, z / 2); cuatro(m, k, [en(s, -g, -0.15), en(s, g, -0.15), en(s, g, z), en(s, -g, z)], 0.1, z / 2); };
    /** Cada tramo de a un paño por paso, para seguir el terreno. */
    const corrido = (m: string, k: string, z0: number, z1: number, o = 0, u = 3, parado = false) => { for (let i = 0; i < n; i++) { const p = largo * i / n, q = largo * (i + 1) / n; cuatro(m, k, [en(p, o, z0), en(q, o, z0), en(q, o, z1), en(p, o, z1)], (q - p) / u, (z1 - z0) / u, parado); } };
    const muro = (m: string, k: string, z: number, g: number, tapa: string) => {
      corrido(m, k, -0.3, z, g / 2); corrido(m, k, -0.3, z, -g / 2);
      for (let i = 0; i < n; i++) { const p = largo * i / n, q = largo * (i + 1) / n; cuatro(m, tapa, [en(p, -g / 2, z), en(q, -g / 2, z), en(q, g / 2, z), en(p, g / 2, z)], (q - p) / 3, g / 3); }
      for (const s of [0, largo]) cuatro(m, k, [en(s, -g / 2, -0.3), en(s, g / 2, -0.3), en(s, g / 2, z), en(s, -g / 2, z)], g / 3, z / 3);
    };
    if (t.hoja) { // dos hojas: marco y tablas, o barras si el cerco es de metal
      const metal = ['reja', 'tela', 'chapa'].includes(tipo), k = ['ligustro', 'piedra', 'revoque'].includes(tipo) ? '#6e5138' : color, m = metal ? 'chapa' : 'madera';
      for (const [p, q] of [[0.04, largo / 2 - 0.02], [largo / 2 + 0.02, largo - 0.04]]) {
        if (metal && !simple) { for (let s = p; s <= q + 0.001; s += (q - p) / Math.max(1, Math.round((q - p) / 0.14))) panio(m, k, s - 0.012, s + 0.012, 0.08, h, 0, 0.1, 0.5); }
        else panio(m, k, p, q, 0.08, h, 0, h / 1.8, (q - p) / 1.8, !metal);
        for (const z of [0.2, h - 0.12]) panio(m, tono(k, 0.8), p, q, z, z + 0.07, 0.03, 1, 0.05);
      }
      for (const s of [0, largo]) poste(s, alto + 0.12, m, tono(k, 0.75), 0.08); continue;
    }
    switch (tipo) {
      case 'tablas': corrido('madera', color, 0.06, h, 0, 1.8, true); if (!simple) for (const z of [0.35, h - 0.35]) corrido('madera', tono(color, 0.75), z, z + 0.08, 0.04); break;
      case 'chapa': corrido('chapa', color, 0.04, h); break;
      case 'testeros': case 'bajas': {
        if (simple) { corrido('madera', color, tipo === 'bajas' ? 0.3 : 0.04, h * 0.97); break; }
        const ancho = tipo === 'bajas' ? 0.1 : 0.2, cada = tipo === 'bajas' ? 0.19 : 0.19, m = Math.max(1, Math.round(largo / cada)); // costaneros: cada tabla con su alto, su tono y un poco de adelanto
        for (let i = 0; i < m; i++) {
          const s = largo * (i + 0.5) / m, [x, y] = en(s, 0, 0), r = azar(x, y), rustico = tipo === 'testeros', z = rustico ? h * (0.9 + 0.13 * r) : h, w = ancho / 2 * (rustico ? 0.85 + 0.4 * azar(x, y, 1) : 1);
          panio('madera', tono(color, rustico ? 0.72 + 0.5 * azar(x, y, 2) : 0.94 + 0.12 * r), Math.max(0, s - w), Math.min(largo, s + w), 0.04, z, rustico ? (i % 2) * 0.03 : 0.035, z / 1.8, ancho / 1.8, true);
        }
        for (const z of [h * 0.25, h * 0.75]) corrido('madera', tono(color, 0.7), z, z + 0.07, -0.01); break;
      }
      case 'ligustro':
        if (simple) { muro('tejuela', color, h * 0.95, 0.4, tono(color, 1.15)); break; }
        for (let i = 0; i < n; i++) { // el seto de las casas, estirado al alto pedido
          const k = h / 0.98, gris = new T.Color(color); armarCerco([CERCO.ligustro, [...pie[i], ...pie[i + 1]]], (m, verde, p, uv) => cara(m, `#${new T.Color(verde).lerp(gris, 0.6).getHexString()}`, p.map((q) => { const z = suelo(q[0], q[1]); return [q[0], q[1], z + (q[2] - z) * k]; }), uv));
        }
        break;
      case 'piedra': muro('piedra', color, h, 0.34, tono(color, 0.9)); break;
      case 'revoque': muro('revoque', color, h, 0.18, tono(color, 0.8)); break;
      case 'reja': {
        const z = Math.min(0.5, h * 0.3); muro('piedra', '#ffffff', z, 0.26, '#d8d4cc'); const cada = simple ? 0.6 : 0.14, m = Math.max(1, Math.round(largo / cada));
        for (let i = 0; i <= m; i++) { const s = Math.min(largo - 0.02, Math.max(0.02, largo * i / m)); panio('chapa', color, s - 0.012, s + 0.012, z, h, 0, 0.1, 0.5); }
        for (const q of [z + 0.1, h - 0.14]) corrido('chapa', color, q, q + 0.035); break;
      }
      case 'tela': if (!simple) corrido('tela', color, 0.04, h, 0, 1); corrido('chapa', METAL, h - 0.03, h); break;
      case 'alambre': for (const z of simple ? [h * 0.8] : [0.3, 0.55, 0.85]) corrido('chapa', '#5a5c60', z * (simple ? 1 : h), z * (simple ? 1 : h) + 0.022); break;
    }
    if (['ligustro', 'piedra', 'revoque'].includes(tipo)) continue;
    const m = ['chapa', 'tela', 'reja'].includes(tipo) ? 'chapa' : 'madera', k = tipo === 'alambre' ? color : tipo === 'tela' ? METAL : tono(color, 0.7);
    for (let i = 0; i <= n; i++) if (!simple || !(i % 2) || i === n) poste(largo * i / n, h + (tipo === 'chapa' ? 0 : 0.08), m, k, tipo === 'tela' ? 0.03 : 0.055);
  }
}

/** Los rombos de la tela metálica: un metro de lado, dibujado acá para no sumar una imagen. */
export function tela(): T.Material {
  const l = document.createElement('canvas'); l.width = l.height = 256; const g = l.getContext('2d')!; g.strokeStyle = '#fff'; g.lineWidth = 4.5;
  for (let i = -8; i <= 16; i++) for (const s of [1, -1]) { g.beginPath(); g.moveTo(i * 32, s > 0 ? 0 : 256); g.lineTo(i * 32 + 256, s > 0 ? 256 : 0); g.stroke(); }
  const map = new T.CanvasTexture(l); map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  return new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true }); // de una pasada: en dos, three lo da por cambiado en cada cuadro y el portero no lo deja ver
}
const PROMEDIO: Record<string, string> = { piedra: '#8f897d', tejuela: '#746c5a' }; // de lejos: el color de la foto de la piedra, y el de las hojas, que sin su dibujo quedaba flúo

function malla(l: { pos: number[]; uv: number[]; col: number[] }, m: T.Material) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(l.uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(l.col, 3)); g.computeVertexNormals();
  const o = new T.Mesh(g, m); o.receiveShadow = true; o.castShadow = !m.transparent; o.matrixAutoUpdate = false; return o;
}

interface Celda { x: number; z: number; suyos: Cerco[]; fino?: T.Group; simple?: T.Group; armando: boolean; vez: number }
interface Pared { ax: number; az: number; bx: number; bz: number }

/** Todos los cercos del mapa, por celdas de 100 m. */
export class Cercos {
  readonly grupo = new T.Group();
  private celdas = new Map<string, Celda>(); private paredes = new Map<string, Pared[]>(); private liso = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); private tela?: T.Material; private cambio = false;
  /** Deja lista en la placa una parte ya armada (portero.ts). */
  alistar: (g: T.Object3D[]) => boolean = () => true;
  /** `suelo(x, z)`: la altura del piso, con la vereda. */
  constructor(cercos: readonly Cerco[], private me: MaterialesEdificios, private suelo: (x: number, z: number) => number) { this.editar(cercos); }

  /** Pone otra lista: rehace solo las celdas donde cambió alguno. */
  editar(cercos: readonly Cerco[]) {
    const por = new Map<string, Cerco[]>();
    for (const c of cercos) if (c.puntos.length > 1) { const k = `${Math.floor(c.puntos[0][0] / CELDA)}_${Math.floor(c.puntos[0][1] / CELDA)}`, l = por.get(k); l ? l.push(c) : por.set(k, [c]); }
    for (const [k, q] of this.celdas) if (!por.has(k)) { this.quitar(q); this.celdas.delete(k); this.cambio = true; }
    for (const [k, l] of por) {
      let q = this.celdas.get(k); if (q && q.suyos.length === l.length && q.suyos.every((c, i) => c === l[i])) continue;
      const [i, j] = k.split('_').map(Number), viejas = q && [q.fino, q.simple]; q ??= { x: (i + 0.5) * CELDA, z: -(j + 0.5) * CELDA, suyos: l, armando: false, vez: 0 };
      q.suyos = l; q.vez++; q.armando = false; if (viejas) { this.quitar(q); if (viejas[0]) this.poner(q, 'fino'); } this.celdas.set(k, q); this.cambio = true; // lo que se está mirando, en el acto
    }
    this.paredes.clear();
    for (const c of cercos) if (c.alto >= FRENA) for (const t of tramos(c)) {
      const p: Pared = { ax: t.a[0], az: -t.a[1], bx: t.b[0], bz: -t.b[1] };
      for (let i = Math.floor((Math.min(p.ax, p.bx) - 1) / 16); i <= (Math.max(p.ax, p.bx) + 1) / 16; i++) for (let j = Math.floor((Math.min(p.az, p.bz) - 1) / 16); j <= (Math.max(p.az, p.bz) + 1) / 16; j++) { const k = `${i}_${j}`, l = this.paredes.get(k); l ? l.push(p) : this.paredes.set(k, [p]); }
    }
  }
  /** Se movió el suelo: los vuelve a apoyar. */
  apoyar() { for (const q of this.celdas.values()) { const fino = !!q.fino; q.vez++; q.armando = false; this.quitar(q); if (fino) this.poner(q, 'fino'); } this.cambio = true; }
  private armar(l: Cerco[], simple: boolean): T.Group {
    const lotes = new Map<string, { pos: number[]; uv: number[]; col: number[] }>(), c = new T.Color(), g = new T.Group();
    for (const q of l) armar(q, (e, n) => this.suelo(e, -n), (t, color, p, uv) => {
      const k = simple ? '' : t; let o = lotes.get(k); if (!o) lotes.set(k, (o = { pos: [], uv: [], col: [] }));
      c.set(color); if (simple) { if (PROMEDIO[t]) c.multiply(new T.Color(PROMEDIO[t])); } else if (t !== 'tela' && t !== 'tejuela' && color.toLowerCase() !== '#ffffff') aTinte(c, t);
      p.forEach((v, i) => { o.pos.push(v[0], v[2], -v[1]); o.uv.push(uv[i][0], uv[i][1]); o.col.push(c.r, c.g, c.b); });
    }, simple);
    for (const [t, o] of lotes) g.add(malla(o, simple ? this.liso : t === 'tela' ? (this.tela ??= tela()) : this.me.de(t)));
    return g;
  }
  private poner(q: Celda, cual: 'fino' | 'simple') { const g = this.armar(q.suyos, cual === 'simple'); g.visible = false; q[cual] = g; this.grupo.add(g); }
  private quitar(q: Celda, partes: ('fino' | 'simple')[] = ['fino', 'simple']) { for (const p of partes) { const g = q[p]; if (!g) continue; this.grupo.remove(g); for (const m of g.children) (m as T.Mesh).geometry.dispose(); q[p] = undefined; } }

  /** Una vez por cuadro, con el lugar de la cámara. Devuelve true si cambió algo que da sombra. */
  actualizar(x: number, z: number): boolean {
    let cambio = this.cambio; this.cambio = false;
    for (const q of this.celdas.values()) {
      const d = Math.hypot(Math.max(0, Math.abs(q.x - x) - CELDA / 2), Math.max(0, Math.abs(q.z - z) - CELDA / 2)), fino = EXTRAS.ver && d < CERCA, falta = fino ? 'fino' : 'simple';
      if (d < LEJOS && !q[falta] && !q.armando) { q.armando = true; const v = q.vez; void cola.hacer(d, () => { if (q.vez === v) { q.armando = false; if (!q[falta]) this.poner(q, falta); this.cambio = true; } }); }
      if (q.fino && (!EXTRAS.ver || d > SUELTA)) this.quitar(q, ['fino']);
      const ver = d >= LEJOS ? undefined : fino && q.fino && this.alistar([q.fino]) ? q.fino : q.simple && this.alistar([q.simple]) ? q.simple : q.fino;
      for (const g of [q.fino, q.simple]) if (g && g.visible !== (g === ver)) { g.visible = g === ver; cambio = true; }
    }
    return cambio;
  }
  /** ¿Un paso choca? Solo frena al acercarse: si se aparece encima de uno, se puede salir. */
  choca(x: number, z: number, deX: number, deZ: number): boolean {
    const l = this.paredes.get(`${Math.floor(x / 16)}_${Math.floor(z / 16)}`); if (!l) return false;
    const d = (p: Pared, a: number, b: number) => { const u = p.bx - p.ax, v = p.bz - p.az, f = Math.min(1, Math.max(0, ((a - p.ax) * u + (b - p.az) * v) / (u * u + v * v || 1))); return Math.hypot(p.ax + u * f - a, p.az + v * f - b); };
    return l.some((p) => { const n = d(p, x, z); return n < 0.35 && n < d(p, deX, deZ); });
  }
}
