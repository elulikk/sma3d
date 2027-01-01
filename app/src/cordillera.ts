import * as T from 'three';
import { marcar } from './dios/dano';
import type { Relieve } from './relieve';

/**
 * Los cerros de verdad que hay más allá del mapa, hasta 66 km: el Lanín, los volcanes de Chile y la estepa. Una grilla de 600 m hecha por
 * herramientas/18_cordillera.py, que calza con el borde del mapa. Los colores salen de la altura, la pendiente y lo que llueve según qué tan al este.
 */
export const CELDA = 600, AFUERA = 66000, BLOQUE = 52;
const RADIO = 6371000 * 1.15; // la Tierra se curva: a 60 km, un cerro se ve unos 200 m más bajo (con lo que dobla la luz en el aire)

/** Abre cordillera.z ya descomprimido: diferencias con el vecino de la izquierda, en enteros de 5 m. */
export function abrirCordillera(b: Uint8Array): { n: number; h: Float32Array } {
  const m = b.length / 2, n = Math.round(Math.sqrt(m)); if (n * n !== m) throw new Error(`cordillera.z: ${b.length} bytes`);
  const h = new Float32Array(m), v = new DataView(b.buffer, b.byteOffset, b.length); let u = 0;
  for (let k = 0; k < m; k++) { if (k % n === 0) u = 0; u += v.getInt16(k * 2, true); h[k] = u * 5; }
  return { n, h };
}

const azar = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const paso = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const C = Object.fromEntries(Object.entries({ bosque: 0x56603f, humedo: 0x40553a, estepa: 0xa39470, pasto: 0x7d7c55, roca: 0x716a62, nieve: 0xf0f4f8, agua: 0x2c5266 }).map(([k, v]) => [k, new T.Color(v)])) as Record<'bosque' | 'humedo' | 'estepa' | 'pasto' | 'roca' | 'nieve' | 'agua', T.Color>;

/** Grilla de la cordillera: `n` por lado, cada CELDA metros desde (x0, z0). */
export interface Grilla { n: number; h: Float32Array; x0: number; z0: number }

/** Cuánto sol le llega al punto (i, j): 0 si otro cerro se lo tapa. `sol`: hacia dónde está. */
export function asoma({ n, h }: Grilla, i: number, j: number, sol: { x: number; y: number; z: number }): number {
  const plano = Math.hypot(sol.x, sol.z) || 1e-3, dx = sol.x / plano, dz = sol.z / plano, tan = sol.y / plano, y = h[j * n + i] + 40;
  let tope = -1;
  for (let s = 1; s < 60 && tope < tan + 0.03; s += Math.max(1, s * 0.14)) { // en celdas: cada vez más largas
    const a = i + dx * s, b = j + dz * s; if (a < 0 || b < 0 || a >= n - 1 || b >= n - 1) break;
    const u = Math.floor(a), v = Math.floor(b), f = a - u, g = b - v, k = v * n + u, alto = (h[k] * (1 - f) + h[k + 1] * f) * (1 - g) + (h[k + n] * (1 - f) + h[k + n + 1] * f) * g, m = s * CELDA;
    tope = Math.max(tope, (alto - y - (m * m) / (2 * RADIO)) / m);
  }
  return 1 - paso(-0.025, 0.025, tope - tan);
}

/** Rehace de a poco la sombra que se hacen los cerros entre ellos, cuando el sol se corrió lo suficiente. Se llama una vez por cuadro. */
export function sombreador(g: Grilla, dentro: (i: number, j: number) => boolean, soleado: { array: ArrayLike<number> & { [k: number]: number }; needsUpdate: boolean }) {
  const hecho = new T.Vector3(), ahora = new T.Vector3(); let k = -1;
  return (sol: T.Vector3, ms = 2.5) => {
    if (k < 0) { if (sol.y <= 0.02 || hecho.angleTo(sol) < 0.03) return; ahora.copy(sol); k = 0; } // de noche queda la última: a la luz de la luna no se distingue
    const fin = performance.now() + ms;
    for (; k < g.n * g.n && (k % 128 || performance.now() < fin); k++) { const i = k % g.n, j = (k - i) / g.n; if (!dentro(i, j)) soleado.array[k] = asoma(g, i, j, ahora); }
    if (k >= g.n * g.n) { k = -1; hecho.copy(ahora); soleado.needsUpdate = true; }
  };
}

/** Color de un punto: `x` este en metros, `h` altura, `cuesta` metros por metro. */
export function colorDe(x: number, h: number, cuesta: number, r: number, en = new T.Color()): T.Color {
  const seco = paso(4000, 30000, x + r * 5000);
  en.copy(C.humedo).lerp(C.bosque, paso(-40000, 0, x)).lerp(C.pasto, paso(0, 0.6, seco)).lerp(C.estepa, paso(0.4, 1, seco));
  en.lerp(C.pasto, Math.max(0, r) * 0.7 * (1 - seco)); en.lerp(C.roca, paso(1550, 1900, h + r * 160) * (1 - seco * 0.4)); return en.lerp(C.nieve, paso(1850, 2350, h + r * 260 - cuesta * 180));
}

export function crearCordillera(datos: Uint8Array, relieve: Relieve): T.Group {
  const { n, h } = abrirCordillera(datos), x0 = relieve.x0 - AFUERA, z0 = relieve.z0 - AFUERA, x1 = relieve.x0 + relieve.lado, z1 = relieve.z0 + relieve.lado, d = AFUERA / CELDA, m = n - 1 - d;
  if (Math.abs((n - 1) * CELDA - relieve.lado - 2 * AFUERA) > 1) throw new Error('cordillera.z es de otro mapa');
  const pos = new Float32Array(n * n * 3), color = new Float32Array(n * n * 3), c = new T.Color(), orilla = (i: number, j: number) => i >= d && i <= m && j >= d && j <= m && (i === d || i === m || j === d || j === m);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = x0 + i * CELDA, z = z0 + j * CELDA, e = Math.min(n - 1, i + 1), o = Math.max(0, i - 1), s = Math.min(n - 1, j + 1), t = Math.max(0, j - 1);
    const cuesta = Math.hypot(h[j * n + e] - h[j * n + o], h[s * n + i] - h[t * n + i]) / (2 * CELDA), fuera = Math.hypot(Math.max(relieve.x0 - x, 0, x - x1), Math.max(relieve.z0 - z, 0, z - z1));
    const llano = h[k] < 1100 && x < 25000 && h[j * n + e] === h[k] && h[j * n + o] === h[k] && h[s * n + i] === h[k] && h[t * n + i] === h[k]; // lo perfectamente plano es un lago
    pos[k * 3] = x; pos[k * 3 + 1] = (orilla(i, j) ? relieve.base(x, z) : h[k]) - (fuera * fuera) / (2 * RADIO); pos[k * 3 + 2] = z;
    (llano ? c.copy(C.agua) : colorDe(x, h[k], cuesta, azar(i, j) - 0.5, c)).toArray(color, k * 3);
  }
  // Pollera contra el borde del mapa, que tiene más detalle: sin ella se vería el cielo por las rendijas
  const p = [...pos], q = [...color], falda: number[] = [], bajo = new Map<number, number>();
  const abajo = (k: number) => { let v = bajo.get(k); if (v === undefined) { v = p.length / 3; bajo.set(k, v); p.push(pos[k * 3], pos[k * 3 + 1] - 260, pos[k * 3 + 2]); q.push(color[k * 3], color[k * 3 + 1], color[k * 3 + 2]); } return v; };
  for (let i = d; i < m; i++) for (const [a, b] of [[d * n + i, d * n + i + 1], [m * n + i, m * n + i + 1], [i * n + d, (i + 1) * n + d], [i * n + m, (i + 1) * n + m]]) falda.push(a, b, abajo(a), b, abajo(b), abajo(a));
  const entera = new T.BufferGeometry(), P = new T.Float32BufferAttribute(p, 3), Q = new T.Float32BufferAttribute(q, 3), grupo = new T.Group(), material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), todo: number[] = [];
  marcar(material, 'DANO_SUELO'); (material.defines ??= {}).CORDILLERA = '';
  const soleado = new T.Float32BufferAttribute(new Float32Array(p.length / 3).fill(1), 1), grilla: Grilla = { n, h, x0, z0 };
  grupo.userData.grilla = grilla; grupo.userData.sombrear = sombreador(grilla, (i, j) => i > d && i < m && j > d && j < m, soleado);
  const bloques: number[][] = [];
  for (let J = 0; J < n - 1; J += BLOQUE) for (let I = 0; I < n - 1; I += BLOQUE) {
    const idx: number[] = [];
    for (let j = J; j < Math.min(n - 1, J + BLOQUE); j++) for (let i = I; i < Math.min(n - 1, I + BLOQUE); i++) { if (i >= d && i < m && j >= d && j < m) continue; const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    if (idx.length) bloques.push(idx); for (const v of idx) todo.push(v);
  }
  entera.setAttribute('position', P); entera.setIndex(todo); entera.computeVertexNormals(); const N = entera.getAttribute('normal');
  for (const idx of [...bloques, falda]) { // comparten los puntos; cada bloque se descarta solo si queda fuera de la vista
    const g = new T.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('color', Q); g.setAttribute('soleado', soleado); g.setIndex(idx);
    const caja = new T.Box3(), v = new T.Vector3(); for (const k of idx) caja.expandByPoint(v.fromBufferAttribute(P, k)); g.boundingBox = caja; g.boundingSphere = caja.getBoundingSphere(new T.Sphere());
    const malla = new T.Mesh(g, material); malla.matrixAutoUpdate = false; malla.renderOrder = 6; grupo.add(malla);
  }
  return grupo;
}
