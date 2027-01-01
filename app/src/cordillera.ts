import * as T from 'three';
import { marcar } from './dios/dano';
import type { Relieve } from './relieve';
import { aLocal } from './geo';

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

/** Lado del anillo lejano, celdas que sobresale de la grilla de 600 m, y partes en que se divide una celda fina. */
export const GORDA = 6000, ANILLO = 24, FINAS = 3;
const POR_LADO = FINAS + 1;
export interface CeldaFina { i: number; j: number; alto: Int16Array; lago: number }
/** Abre horizonte.z ya descomprimido: las celdas de 600 m que van en 200 m (lago y aeropuerto) y el anillo de celdas de 6 km. */
export function abrirHorizonte(b: Uint8Array): { finas: CeldaFina[]; lado: number; anillo: Float32Array } {
  const v = new DataView(b.buffer, b.byteOffset, b.length), cuantas = v.getUint16(0, true), lado = v.getUint16(2, true); let p = 4;
  const u16 = () => { const q = v.getUint16(p, true); p += 2; return q; };
  const finas = Array.from({ length: cuantas }, () => { const i = u16(), j = u16(), alto = Int16Array.from({ length: POR_LADO * POR_LADO }, () => (u16() << 16) >> 16); return { i, j, alto, lago: u16() }; });
  if (b.length !== p + lado * lado * 2) throw new Error(`horizonte.z: ${b.length} bytes`);
  const anillo = new Float32Array(lado * lado); let u = 0;
  for (let k = 0; k < lado * lado; k++, p += 2) { if (k % lado === 0) u = 0; u += v.getInt16(p, true); anillo[k] = u * 5; }
  return { finas, lado, anillo };
}

/** Color de un punto: `x` este en metros, `h` altura, `cuesta` metros por metro. */
export function colorDe(x: number, h: number, cuesta: number, r: number, en = new T.Color()): T.Color {
  const seco = paso(4000, 30000, x + r * 5000);
  en.copy(C.humedo).lerp(C.bosque, paso(-40000, 0, x)).lerp(C.pasto, paso(0, 0.6, seco)).lerp(C.estepa, paso(0.4, 1, seco));
  en.lerp(C.pasto, Math.max(0, r) * 0.7 * (1 - seco)); en.lerp(C.roca, paso(1550, 1900, h + r * 160) * (1 - seco * 0.4)); return en.lerp(C.nieve, paso(1850, 2350, h + r * 260 - cuesta * 180));
}

/** El aeropuerto Chapelco, de OpenStreetMap: las puntas de la pista 06/24, la plataforma y la terminal, en (x, z) del mundo. */
const PISTA: [number, number][] = [aLocal(-40.0782022, -71.1470147), aLocal(-40.0711464, -71.1237117)];
const PLATAFORMA = aLocal(-40.0809, -71.1422), TERMINAL = aLocal(-40.0811, -71.143);

/**
 * La foto del mapa no se corta en el borde: afuera sigue espejada y se va fundiendo con el color liso en unos kilómetros. Más allá, el color
 * se motea con las luces y sombras de un rincón agreste de la misma foto (sin pueblo, así no aparecen calles fantasma).
 */
function conFoto(m: T.Material, foto: T.Texture, relieve: Relieve) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tSat: { value: foto }, zona: { value: new T.Vector3(relieve.x0, relieve.z0, relieve.lado) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLejos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLejos = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLejos; uniform sampler2D tSat; uniform vec3 zona;').replace('#include <color_fragment>', `#include <color_fragment>
      if (diffuseColor.b < diffuseColor.g) { // los lagos quedan como están
        vec2 p = vLejos.xz - zona.xy;
        float afuera = length(max(max(-p, p - zona.z), 0.));
        vec2 monte = (1. - abs(mod(p / 5200., 2.) - 1.)) * .22;
        float detalle = dot(texture2D(tSat, monte).rgb, vec3(.3, .5, .2)) / max(.01, dot(textureLod(tSat, monte, 7.).rgb, vec3(.3, .5, .2)));
        diffuseColor.rgb *= mix(1., clamp(detalle, .5, 1.7), .6);
        vec3 c = texture2D(tSat, 1. - abs(mod(p / zona.z, 2.) - 1.)).rgb;
        c = mix(c, texture2D(tSat, monte).rgb, 1. - smoothstep(.003, .009, c.g)); // donde el espejo cae en el lago (casi negro), monte de verdad: el agua no se pinta en la tierra
        c = c * 1.5 / (1. + c * 1.5) + .01; c = mix(vec3(dot(c, vec3(.3, .5, .2))), c, .68) * vec3(1., .96, .97); // los mismos retoques que el terreno
        diffuseColor.rgb = mix(diffuseColor.rgb, c, 1. - smoothstep(200., 7000., afuera));
      }`);
  };
}

/** `horizonte` y `agua` (el material del lago) suman, si llegaron, el lago hasta Hua Hum, el aeropuerto y las montañas hasta unos 200 km. */
export function crearCordillera(datos: Uint8Array, relieve: Relieve, horizonte?: Uint8Array, agua?: T.Material, foto?: T.Texture): T.Group {
  const { n, h } = abrirCordillera(datos), x0 = relieve.x0 - AFUERA, z0 = relieve.z0 - AFUERA, x1 = relieve.x0 + relieve.lado, z1 = relieve.z0 + relieve.lado, d = AFUERA / CELDA, m = n - 1 - d;
  if (Math.abs((n - 1) * CELDA - relieve.lado - 2 * AFUERA) > 1) throw new Error('cordillera.z es de otro mapa');
  const extra = horizonte && abrirHorizonte(horizonte), enFino = new Set(extra?.finas.map((c) => c.j * (n - 1) + c.i));
  const caida = (x: number, z: number) => { const f = Math.hypot(Math.max(relieve.x0 - x, 0, x - x1), Math.max(relieve.z0 - z, 0, z - z1)); return (f * f) / (2 * RADIO); };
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
  for (let i = d; i < m; i++) for (const [a, b, ci, cj] of [[d * n + i, d * n + i + 1, i, d - 1], [m * n + i, m * n + i + 1, i, m], [i * n + d, (i + 1) * n + d, d - 1, i], [i * n + m, (i + 1) * n + m, m, i]])
    if (!enFino.has(cj * (n - 1) + ci)) falda.push(a, b, abajo(a), b, abajo(b), abajo(a)); // las celdas finas traen su propia pollera
  const entera = new T.BufferGeometry(), P = new T.Float32BufferAttribute(p, 3), Q = new T.Float32BufferAttribute(q, 3), grupo = new T.Group(), material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), todo: number[] = [];
  marcar(material, 'DANO_SUELO'); (material.defines ??= {}).CORDILLERA = ''; if (foto) conFoto(material, foto, relieve);
  const soleado = new T.Float32BufferAttribute(new Float32Array(p.length / 3).fill(1), 1), grilla: Grilla = { n, h, x0, z0 };
  grupo.userData.grilla = grilla; grupo.userData.sombrear = sombreador(grilla, (i, j) => i > d && i < m && j > d && j < m, soleado);
  const bloques: number[][] = [];
  for (let J = 0; J < n - 1; J += BLOQUE) for (let I = 0; I < n - 1; I += BLOQUE) {
    const idx: number[] = [];
    for (let j = J; j < Math.min(n - 1, J + BLOQUE); j++) for (let i = I; i < Math.min(n - 1, I + BLOQUE); i++) { if ((i >= d && i < m && j >= d && j < m) || enFino.has(j * (n - 1) + i)) continue; const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    if (idx.length) bloques.push(idx); for (const v of idx) todo.push(v);
  }
  entera.setAttribute('position', P); entera.setIndex(todo); entera.computeVertexNormals(); const N = entera.getAttribute('normal');
  for (const idx of [...bloques, falda]) { // comparten los puntos; cada bloque se descarta solo si queda fuera de la vista
    const g = new T.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', N); g.setAttribute('color', Q); g.setAttribute('soleado', soleado); g.setIndex(idx);
    const caja = new T.Box3(), v = new T.Vector3(); for (const k of idx) caja.expandByPoint(v.fromBufferAttribute(P, k)); g.boundingBox = caja; g.boundingSphere = caja.getBoundingSphere(new T.Sphere());
    const malla = new T.Mesh(g, material); malla.matrixAutoUpdate = false; malla.renderOrder = 6; grupo.add(malla);
  }
  if (!extra) return grupo;
  const sumar = (pts: number[], cols: number[], idx: number[], sol: T.BufferAttribute | null, mat: T.Material = material, orden = 6) => {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.setIndex(idx);
    g.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); g.setAttribute('soleado', sol ?? new T.Float32BufferAttribute(new Float32Array(pts.length / 3).fill(1), 1)); g.computeVertexNormals();
    const malla = new T.Mesh(g, mat); malla.matrixAutoUpdate = false; malla.renderOrder = orden; grupo.add(malla);
  };

  // ---------- las celdas finas: lago y aeropuerto
  const COTA_LAGO = 641, paso = CELDA / FINAS, puntos = new Map<number, number>(), fp: number[] = [], fc: number[] = [], fi: number[] = [], de: number[] = [], ap: number[] = [], ai: number[] = [];
  const enMapa = (i: number, j: number) => i >= d && i < m && j >= d && j < m, grueso = (i: number, j: number) => !enMapa(i, j) && !enFino.has(j * (n - 1) + i);
  for (const { i, j, alto, lago } of extra.finas) {
    const indice: number[] = [];
    for (let b = 0; b < POR_LADO; b++) for (let a = 0; a < POR_LADO; a++) {
      const u = i * FINAS + a, v = j * FINAS + b, clave = v * (n * FINAS) + u; let k = puntos.get(clave);
      if (k === undefined) {
        const x = x0 + u * paso, z = z0 + v * paso, mojado = (lago >> (b * POR_LADO + a)) & 1; let y = mojado ? COTA_LAGO - 60 : alto[b * POR_LADO + a], hecha: number | undefined; // `hecha`: la altura que ya tiene la malla de 600 m, curvatura incluida
        const vecino = a === 0 ? [i - 1, j] : a === FINAS ? [i + 1, j] : b === 0 ? [i, j - 1] : b === FINAS ? [i, j + 1] : null, porLado = a === 0 || a === FINAS;
        const esquina = a % FINAS === 0 && b % FINAS === 0, ci = i + a / FINAS, cj = j + b / FINAS;
        if (esquina && [[ci - 1, cj - 1], [ci, cj - 1], [ci - 1, cj], [ci, cj]].some(([p, q]) => grueso(p, q))) hecha = pos[(cj * n + ci) * 3 + 1]; // esquina compartida con la malla de 600 m
        if (x >= relieve.x0 - 1 && x <= x1 + 1 && z >= relieve.z0 - 1 && z <= z1 + 1) y = mojado ? Math.min(relieve.base(x, z), COTA_LAGO - 2) : relieve.base(x, z); // contra el borde del mapa
        else if (vecino && (porLado ? b > 0 && b < FINAS : a > 0 && a < FINAS) && grueso(vecino[0], vecino[1])) { // al lado de una celda gruesa: la misma recta, sin rendijas
          const q = porLado ? i + a / FINAS : j + b / FINAS, e = porLado ? b / FINAS : a / FINAS;
          const [p0, p1] = porLado ? [j * n + q, (j + 1) * n + q] : [q * n + i, q * n + i + 1]; hecha = pos[p0 * 3 + 1] * (1 - e) + pos[p1 * 3 + 1] * e;
        }
        k = fp.length / 3; puntos.set(clave, k); fp.push(x, hecha ?? y - caida(x, z), z); de.push(Math.min(n - 1, Math.round(u / FINAS)) + Math.min(n - 1, Math.round(v / FINAS)) * n);
        colorDe(x, hecha ?? y, 0, azar(u, v) - 0.5, c); c.toArray(fc, fc.length);
      }
      indice.push(k);
    }
    for (let b = 0; b < FINAS; b++) for (let a = 0; a < FINAS; a++) {
      const q = b * POR_LADO + a, [p0, p1, p2, p3] = [indice[q], indice[q + 1], indice[q + POR_LADO], indice[q + POR_LADO + 1]]; fi.push(p0, p2, p1, p1, p2, p3);
      if (agua && lago & (0b11 << q | 0b11 << (q + POR_LADO))) { // con una esquina en el lago, hay agua: la costa la recorta el terreno
        const v = ap.length / 3, x = x0 + (i + a / FINAS) * CELDA, z = z0 + (j + b / FINAS) * CELDA;
        for (const [px, pz] of [[x, z], [x + paso, z], [x, z + paso], [x + paso, z + paso]]) ap.push(px, COTA_LAGO - caida(px, pz), pz);
        ai.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      }
    }
  }
  // una falda contra el borde del mapa: el relieve de adentro es más detallado y si no quedarían rendijas
  const enBorde = (k: number) => { const x = fp[k * 3], z = fp[k * 3 + 2]; return [Math.abs(x - relieve.x0) < 1 || Math.abs(x - x1) < 1 ? 'x' + Math.round(x) : '', Math.abs(z - relieve.z0) < 1 || Math.abs(z - z1) < 1 ? 'z' + Math.round(z) : '']; };
  for (let t = 0, total = fi.length; t < total; t += 3) for (const [a, b] of [[fi[t], fi[t + 1]], [fi[t + 1], fi[t + 2]], [fi[t + 2], fi[t]]]) {
    const [xa, za] = enBorde(a), [xb, zb] = enBorde(b); if (!((xa && xa === xb) || (za && za === zb))) continue;
    const v = fp.length / 3; for (const k of [a, b]) { fp.push(fp[k * 3], fp[k * 3 + 1] - 120, fp[k * 3 + 2]); fc.push(fc[k * 3], fc[k * 3 + 1], fc[k * 3 + 2]); de.push(de[k]); }
    fi.push(a, b, v, b, v + 1, v);
  }
  const solFino = new T.Float32BufferAttribute(new Float32Array(de.length).fill(1), 1); sumar(fp, fc, fi, solFino);
  if (agua && ap.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ap, 3)); g.setIndex(ai); const malla = new T.Mesh(g, agua); malla.matrixAutoUpdate = false; malla.renderOrder = 6; grupo.add(malla); }
  const sombrear = grupo.userData.sombrear as (sol: T.Vector3) => void; let version = soleado.version;
  grupo.userData.sombrear = (sol: T.Vector3) => { sombrear(sol); if (version !== soleado.version) { version = soleado.version; de.forEach((q, k) => (solFino.array[k] = soleado.array[q])); solFino.needsUpdate = true; } };

  // ---------- el anillo lejano: lo que queda debajo de la grilla de 600 m se hunde, así no asoma
  const L = extra.lado, gx = x0 - ANILLO * GORDA, gz = z0 - ANILLO * GORDA, dentro = Math.round(((n - 1) * CELDA) / GORDA), lp: number[] = [], lc: number[] = [], li: number[] = [];
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) {
    const x = gx + i * GORDA, z = gz + j * GORDA, y = extra.anillo[j * L + i], tapado = i >= ANILLO && i <= ANILLO + dentro && j >= ANILLO && j <= ANILLO + dentro, e = Math.min(L - 1, i + 1), s = Math.min(L - 1, j + 1);
    lp.push(x, y - caida(x, z) - (tapado ? 900 : 0), z);
    colorDe(x, y, Math.hypot(extra.anillo[j * L + e] - y, extra.anillo[s * L + i] - y) / GORDA, azar(i, j) - 0.5, c).toArray(lc, lc.length);
    const hueco = i > ANILLO && i < ANILLO + dentro - 1 && j > ANILLO && j < ANILLO + dentro - 1;
    if (i < L - 1 && j < L - 1 && !hueco) { const a = j * L + i; li.push(a, a + L, a + 1, a + 1, a + L, a + L + 1); }
  }
  sumar(lp, lc, li, null);

  // ---------- el aeropuerto: la pista, la plataforma, la terminal y dos hangares
  const vias = material.clone(); vias.polygonOffset = true; vias.polygonOffsetFactor = -2; vias.polygonOffsetUnits = -16; marcar(vias, 'DANO_SUELO'); (vias.defines ??= {}).CORDILLERA = '';
  const ancho = (PISTA[1][0] - PISTA[0][0]), largo = (PISTA[1][1] - PISTA[0][1]), l = Math.hypot(ancho, largo), ux = ancho / l, uz = largo / l, piso = 780;
  const pp: number[] = [], pc: number[] = [], pi: number[] = [], ep: number[] = [], ec: number[] = [], ei: number[] = [];
  // un rectángulo acostado: centro, medio largo a lo largo de la pista y medio ancho
  const losa = (cx: number, cz: number, ml: number, ma: number, sube: number, color: number) => {
    const v = pp.length / 3; c.setHex(color);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = cx + ux * ml * a - uz * ma * b, z = cz + uz * ml * a + ux * ma * b; pp.push(x, piso + sube - caida(x, z), z); c.toArray(pc, pc.length); }
    pi.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
  };
  for (let k = 0; k < 10; k++) { const t = (k + 0.5) / 10; losa(PISTA[0][0] + ancho * t, PISTA[0][1] + largo * t, l / 20, 30, 1, 0x3c3e40); losa(PISTA[0][0] + ancho * t, PISTA[0][1] + largo * t, l / 50, 1.2, 1.6, 0xd8d8d0); }
  losa(PLATAFORMA[0], PLATAFORMA[1], 120, 55, 1, 0x77787a);
  const caja = (cx: number, cz: number, ml: number, ma: number, alto: number, color: number) => {
    const v = ep.length / 3; c.setHex(color);
    for (const s of [0, alto]) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = cx + ux * ml * a - uz * ma * b, z = cz + uz * ml * a + ux * ma * b; ep.push(x, piso + s - caida(x, z), z); c.toArray(ec, ec.length); }
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) ei.push(v + a, v + b, v + 4 + b, v + a, v + 4 + b, v + 4 + a);
    ei.push(v + 4, v + 6, v + 5, v + 4, v + 7, v + 6);
  };
  caja(TERMINAL[0], TERMINAL[1], 35, 14, 9, 0xb9ada0); for (const q of [150, 200]) caja(TERMINAL[0] - ux * q, TERMINAL[1] - uz * q, 18, 15, 8, 0x8d969c);
  sumar(pp, pc, pi, null, vias, 7); sumar(ep, ec, ei, null, vias, 7); // con `vias`, que no lleva la foto
  return grupo;
}
