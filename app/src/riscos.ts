import * as T from 'three';
import { ROCA_N } from './arroyo';
import { shaderConRelieve } from './normales';

/**
 * Los riscos de los claros de la montaña (herramientas/19_riscos.py): moles de media cuadra a dos manzanas, con tres niveles de detalle.
 * Cada uno se acuesta sobre su ladera, y en `altura` se puede preguntar por dónde se camina encima. Las formas y las cuentas no necesitan pantalla: se prueban solas.
 */
export interface Forma { pos: Int16Array; nor: Int16Array; idx: Uint16Array }
export interface Risco { x: number; z: number; r: number; forma: number; y: number; alto: number; c: number; s: number; gx: number; gz: number }
type Suelo = (x: number, z: number) => number;
const ESCALA = 20000, REJA = 48, CELDA = 200, HONDO = -0.4;
const ALTO = 1.25; // la piedra escaneada es más bien baja
/** Hasta cuántos metros va cada nivel, para un risco de 46 m de radio, y desde dónde ya no se dibuja. */
const NIVEL = [420, 1700], tactil = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches, LEJOS = tactil ? 4500 : 13000;

/** Abre riscos.z ya descomprimido. */
export function leerRiscos(b: ArrayBuffer, suelo: Suelo) {
  const largo = new DataView(b).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, largo))) as { mallas: { forma: number; v: number; t: number }[]; n: number }; let o = 4 + largo;
  const formas: Forma[][] = [], corta = (n: number) => { const q = b.slice(o, o + n * 2); o += n * 2; return q; };
  for (const m of cab.mallas) (formas[m.forma] ??= []).push({ pos: new Int16Array(corta(m.v * 3)), nor: new Int16Array(corta(m.v * 3)), idx: new Uint16Array(corta(m.t * 3)) });
  const d = new Int16Array(b.slice(o, o + cab.n * 12)), riscos: Risco[] = [];
  for (let i = 0; i < d.length; i += 6) {
    const x = d[i], z = -d[i + 1], r = d[i + 2], g = d[i + 4] / 100, q = r * 0.8, gx = (suelo(x + q, z) - suelo(x - q, z)) / (2 * q), gz = (suelo(x, z + q) - suelo(x, z - q)) / (2 * q); let y = suelo(x, z);
    const pared = d[i + 3] >= 6 && d[i + 3] <= 8; // un paredón es largo y angosto: se apoya a lo largo, no en redondo (así no queda enterrado)
    for (let k = 0; k < 8; k++) { const a = k * 0.7854, t = (k / 7 - 0.5) * 1.4 * r, dx = pared ? Math.cos(g) * t : Math.cos(a) * q, dz = pared ? -Math.sin(g) * t : Math.sin(a) * q; y = Math.min(y, suelo(x + dx, z + dz) - gx * dx - gz * dz); } // que ningún borde quede en el aire
    riscos.push({ x, z, r, forma: d[i + 3], y, alto: (r * d[i + 5] * ALTO) / 100, c: Math.cos(g), s: Math.sin(g), gx, gz });
  }
  return { formas, riscos };
}

/** Alturas de la cara de arriba de una forma, en una reja de -1 a 1. */
export function rejaDe({ pos, idx }: Forma): Float32Array {
  const h = new Float32Array(REJA * REJA).fill(HONDO), a = (v: number) => ((v / ESCALA + 1) / 2) * (REJA - 1);
  for (let i = 0; i < idx.length; i += 3) {
    const [p, q, r] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], x0 = a(pos[p]), z0 = a(pos[p + 2]), x1 = a(pos[q]), z1 = a(pos[q + 2]), x2 = a(pos[r]), z2 = a(pos[r + 2]), d = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2); if (Math.abs(d) < 1e-9) continue;
    for (let j = Math.max(0, Math.ceil(Math.min(z0, z1, z2))); j <= Math.min(REJA - 1, Math.max(z0, z1, z2)); j++) for (let k = Math.max(0, Math.ceil(Math.min(x0, x1, x2))); k <= Math.min(REJA - 1, Math.max(x0, x1, x2)); k++) {
      const u = ((z1 - z2) * (k - x2) + (x2 - x1) * (j - z2)) / d, v = ((z2 - z0) * (k - x2) + (x0 - x2) * (j - z2)) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
      h[j * REJA + k] = Math.max(h[j * REJA + k], (u * pos[p + 1] + v * pos[q + 1] + (1 - u - v) * pos[r + 1]) / ESCALA);
    }
  }
  return h;
}

/** Dónde hay piedra bajo los pies. */
export class Encima {
  private celdas = new Map<number, Risco[]>(); private rejas: Float32Array[];
  constructor(formas: Forma[][], riscos: Risco[], private suelo: Suelo, private falta: (x: number, z: number) => boolean = () => false) {
    this.rejas = formas.map((f) => rejaDe(f[1]));
    for (const q of riscos) for (let i = Math.floor((q.x - q.r) / CELDA); i <= Math.floor((q.x + q.r) / CELDA); i++) for (let j = Math.floor((q.z - q.r) / CELDA); j <= Math.floor((q.z + q.r) / CELDA); j++) { const k = i * 4096 + j, l = this.celdas.get(k); l ? l.push(q) : this.celdas.set(k, [q]); }
  }
  /** Metros de piedra sobre el terreno, o 0. */
  altura(x: number, z: number): number {
    const l = this.celdas.get(Math.floor(x / CELDA) * 4096 + Math.floor(z / CELDA)); if (!l) return 0; let y = -Infinity;
    for (const q of l) {
      const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz >= q.r * q.r || this.falta(q.x, q.z)) continue;
      const u = ((((dx * q.c - dz * q.s) / q.r) + 1) / 2) * (REJA - 1), v = ((((dx * q.s + dz * q.c) / q.r) + 1) / 2) * (REJA - 1), i = Math.min(REJA - 2, Math.floor(u)), j = Math.min(REJA - 2, Math.floor(v)), a = u - i, b = v - j, h = this.rejas[q.forma], k = j * REJA + i;
      y = Math.max(y, q.y + q.gx * dx + q.gz * dz + q.alto * ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + REJA] * (1 - a) + h[k + REJA + 1] * a) * b));
    }
    return y === -Infinity ? 0 : Math.max(0, y - this.suelo(x, z));
  }
  /** Si ese paso va contra una pared de piedra. Para abajo siempre se puede. */
  choca(x: number, z: number, deX: number, deZ: number): boolean {
    const h = this.altura(x, z); if (!h) return false; const d = Math.hypot(x - deX, z - deZ); if (d > 3) return false;
    return h + this.suelo(x, z) - this.altura(deX, deZ) - this.suelo(deX, deZ) > d * 1.7 + 0.02;
  }
}

export class Riscos {
  readonly grupo = new T.Group(); readonly encima: Encima; private mallas: T.InstancedMesh[][]; private antes = new T.Vector3(1e9, 0, 0); private miraba = new T.Vector3(); private matrices: Float32Array; private cerca = 0;
  constructor(b: ArrayBuffer, suelo: Suelo, private version: string, falta: (x: number, z: number) => boolean) {
    const { formas, riscos } = leerRiscos(b, suelo); this.riscos = riscos; this.encima = new Encima(formas, riscos, suelo, falta); const m = material(version), cuantos = formas.map((_, f) => riscos.filter((q) => q.forma === f).length);
    this.mallas = formas.map((niveles, f) => niveles.map((q, nivel) => {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(Float32Array.from(q.pos, (v) => v / ESCALA), 3)); g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(q.nor, (v) => v / 32000), 3)); g.setIndex(new T.BufferAttribute(q.idx, 1));
      const malla = new T.InstancedMesh(g, m, cuantos[f]); malla.count = 0; malla.frustumCulled = malla.matrixAutoUpdate = false; malla.castShadow = nivel < 2; malla.receiveShadow = true; malla.instanceMatrix.setUsage(T.DynamicDrawUsage); this.grupo.add(malla); return malla;
    }));
    this.matrices = new Float32Array(riscos.length * 16); riscos.forEach((q, i) => { const { r, c, s, gx, gz } = q; this.matrices.set([r * c, r * (gx * c - gz * s), -r * s, 0, 0, q.alto, 0, 0, r * s, r * (gx * s + gz * c), r * c, 0, q.x, q.y, q.z, 1], i * 16); });
  }
  readonly riscos: Risco[];
  /** Reparte los niveles cuando el que mira se movió o giró. Devuelve si cambiaron los que dan sombra. */
  actualizar(camara: T.PerspectiveCamera): boolean {
    const o = camara.position, d = camara.getWorldDirection(new T.Vector3()); if (o.distanceTo(this.antes) < 25 && d.dot(this.miraba) > 0.99) return false; this.antes.copy(o); this.miraba.copy(d);
    const t = Math.tan(T.MathUtils.degToRad(camara.fov / 2)), medio = Math.min(1.5, Math.atan(t * Math.hypot(1, camara.aspect)) + 0.2), cos = Math.cos(medio), sen = Math.sin(medio); for (const f of this.mallas) for (const m of f) m.count = 0; let sello = 0;
    for (let i = 0; i < this.riscos.length; i++) {
      const q = this.riscos[i], x = q.x - o.x, y = q.y - o.y, z = q.z - o.z, l = Math.sqrt(x * x + y * y + z * z), k = q.r / 46; /* sqrt y no hypot: son decenas de miles */ if (l > LEJOS * k) continue;
      if (l > 500) { const eje = x * d.x + y * d.y + z * d.z, lado = Math.sqrt(Math.max(0, l * l - eje * eje)); if (lado * cos - eje * sen > q.r * 1.4) continue; } // fuera del cono de lo que se ve
      const nivel = l < NIVEL[0] * k ? 0 : l < NIVEL[1] * k ? 1 : 2, m = this.mallas[q.forma][nivel]; if (l < 500) sello = (sello * 31 + i * 3 + nivel) % 1e9;
      (m.instanceMatrix.array as Float32Array).set(this.matrices.subarray(i * 16, i * 16 + 16), m.count++ * 16);
    }
    for (const f of this.mallas) for (const m of f) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; } }
    if (sello) ROCA_N.pedir(this.version); const cambio = sello !== this.cerca; this.cerca = sello; return cambio;
  }
  cuenta() { return [0, 1, 2].map((n) => this.mallas.reduce((s, f) => s + f[n].count, 0)); }
}

/** Piedra vista desde tres lados, en dos tamaños, con vetas a lo largo del risco, liquen y pasto en los descansos. */
function material(version: string) {
  const m = shaderConRelieve(new T.MeshLambertMaterial()), t = new T.TextureLoader().load(`./texturas/suelos/roca.jpg?v=${version}`); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tRoca: { value: t }, tRocaN: ROCA_N.textura, cuantoN: ROCA_N.cuanto });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo, vNor; varying vec2 vRis;')
      .replace('#include <defaultnormal_vertex>', 'vNor = normalize(transpose(inverse(mat3(instanceMatrix))) * objectNormal); vec3 transformedNormal = normalMatrix * vNor;') // acostado en la ladera: la cuenta de three no alcanza
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (instanceMatrix * vec4(position, 1.)).xyz; vRis = vec2(position.y, fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vMundo, vNor; varying vec2 vRis; uniform sampler2D tRoca, tRocaN; uniform float cuantoN;
        vec3 trRoca(vec3 q, vec3 w){ return texture2D(tRoca, q.zy).rgb * w.x + texture2D(tRoca, q.xz).rgb * w.y + texture2D(tRoca, q.xy).rgb * w.z; }`)
      .replace('#include <map_fragment>', `
        vec3 n = normalize(vNor), w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; float dist = distance(vMundo, cameraPosition);
        vec3 fina = trRoca(vMundo / 2.6, w), gruesa = trRoca(vMundo.zyx / 23. + .3, w), enorme = trRoca(vMundo / 97. + .7, w); float g = dot(gruesa, vec3(.33)), e = dot(enorme, vec3(.33));
        vec3 piedra = mix(vec3(.235, .222, .205), vec3(.305, .272, .225), vRis.y) * (.45 + 1.9 * g) * (.65 + 1.2 * e) * mix(vec3(1.), .4 + fina * 2.1, 1. - smoothstep(60., 400., dist));
        piedra *= 1. - .34 * (1. - w.y) * smoothstep(.35, .9, sin(vMundo.y * .37 + dot(vMundo.xz, vec2(.05, .034)) + g * 13. + e * 21.)) * (1. - smoothstep(300., 1200., dist)); // vetas torcidas
        float pasto = smoothstep(.72, .93, n.y + (g - .3) * .5) * smoothstep(.2, .42, e + (1. - vRis.x) * .12);
        piedra = mix(piedra, vec3(.1, .105, .045) * (.5 + 1.6 * dot(fina, vec3(.33))), pasto * .8);
        diffuseColor.rgb = piedra * (.55 + .45 * smoothstep(-.02, .2, vRis.x)); // al pie, más oscura`)
      .replace('#include <normal_fragment_maps>', `
        #ifdef CON_RELIEVE
        float deCerca = cuantoN * (1. - smoothstep(40., 160., dist));
        if (deCerca > .01) {
          vec3 q = vMundo / 2.6, nx = texture2D(tRocaN, q.zy).xyz * 2. - 1., ny = texture2D(tRocaN, q.xz).xyz * 2. - 1., nz = texture2D(tRocaN, q.xy).xyz * 2. - 1.;
          normal = normalize(normal + (viewMatrix * vec4(vec3(0., nx.y, nx.x) * w.x + vec3(ny.x, 0., ny.y) * w.y + vec3(nz.x, nz.y, 0.) * w.z, 0.)).xyz * .9 * deCerca);
        }
        #endif`);
  };
  return m;
}
