import * as T from 'three';
import { HORA_U } from './hora';

/** Humo de goma, polvo y astillas. Cada mota nace en su lugar del mundo y la mueve la placa. */
const N = 700;
export class Polvareda {
  readonly malla: T.Points<T.BufferGeometry, T.ShaderMaterial>; private t = 0; private n = 0; private sucio = false;
  private nace = new T.BufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage); private va = new T.BufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage); private tono = new T.BufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage);
  constructor() {
    const g = new T.BufferGeometry(); for (let i = 0; i < N; i++) this.nace.array[i * 4 + 3] = -99;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('nace', this.nace); g.setAttribute('va', this.va); g.setAttribute('tono', this.tono);
    this.malla = new T.Points(g, new T.ShaderMaterial({
      uniforms: { t: { value: 0 }, px: { value: 0.001 }, horaAmb: HORA_U.horaAmb, horaDir: HORA_U.horaDir }, transparent: true, depthWrite: false,
      blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // la transparencia de la imagen lleva otra cosa: ver render.ts
      vertexShader: `attribute vec4 nace, va, tono; uniform float t, px; varying float vA, vD; varying vec3 vC; varying vec2 vG;
        void main() { // va.w: cuánto vive; tono.w: tamaño, negativo si es una astilla
          float e = t - nace.w, k = e / va.w, dura = step(tono.w, 0.), s = abs(tono.w); vec3 p = nace.xyz + va.xyz * (dura > .5 ? e : (1. - exp(-e * 2.2)) / 2.2) - vec3(0., dura * 4.9 * e * e, 0.);
          vec4 mv = viewMatrix * vec4(p, 1.); float tam = dura > .5 ? s : s * (.35 + 1.5 * sqrt(max(k, 0.)));
          vA = k < 0. || k > 1. ? 0. : dura > .5 ? smoothstep(1., .7, k) : smoothstep(0., .06, k) * (1. - k) * (1. - k) * .55 * smoothstep(.6, 2.4, -mv.z); vD = dura; vC = tono.rgb; float a = nace.w * 37. + e * (dura > .5 ? 14. : .6); vG = vec2(cos(a), sin(a));
          gl_Position = vA > .003 ? projectionMatrix * mv : vec4(2., 2., 2., 1.); gl_PointSize = clamp(tam / max(-mv.z * px, 1e-5), 1., 420.);
        }`,
      fragmentShader: `uniform vec3 horaAmb, horaDir; varying float vA, vD; varying vec3 vC; varying vec2 vG;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 q = gl_PointCoord * 2. - 1.; q = vec2(q.x * vG.x - q.y * vG.y, q.x * vG.y + q.y * vG.x); float a = vA;
          if (vD > .5) { if (abs(q.x) > .85 || abs(q.y) > .28) discard; } else { float d = length(q); if (d > 1.) discard; a *= smoothstep(1., .1, d + (n(q * 2.6 + vG * 5.) - .5) * .9); }
          gl_FragColor = vec4(vC * (horaAmb * .62 + horaDir * .5), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })); this.malla.frustumCulled = false; this.malla.renderOrder = 1046;
  }
  /** `tam` en metros; negativo, una astilla que cae. */
  echar(x: number, y: number, z: number, vx: number, vy: number, vz: number, vive: number, c: T.Color, tam: number) {
    const i = (this.n = (this.n + 1) % N) * 4; this.nace.array.set([x, y, z, this.t], i); this.va.array.set([vx, vy, vz, vive], i); this.tono.array.set([c.r, c.g, c.b, tam], i); this.sucio = true;
  }
  paso(dt: number, px: number) { this.t += dt; const u = this.malla.material.uniforms; u.t.value = this.t; u.px.value = px; if (this.sucio) { this.nace.needsUpdate = this.va.needsUpdate = this.tono.needsUpdate = true; this.sucio = false; } }
}

/** Marcas de goma: una cinta por rueda de atrás, pegada al piso, que se va pisando a sí misma. */
const TRAMOS = 420;
export class Marcas {
  readonly malla: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>; private pos = new T.BufferAttribute(new Float32Array(TRAMOS * 12), 3).setUsage(T.DynamicDrawUsage); private col = new T.BufferAttribute(new Float32Array(TRAMOS * 16), 4).setUsage(T.DynamicDrawUsage);
  private n = 0; private antes: ({ x: number; z: number; b: number[]; f: number } | null)[] = [null, null, null, null];
  constructor(private suelo: (x: number, z: number) => number) {
    const g = new T.BufferGeometry(), id: number[] = []; for (let i = 0; i < TRAMOS; i++) { const o = i * 4; id.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } g.setIndex(id); g.setAttribute('position', this.pos); g.setAttribute('color', this.col);
    this.malla = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }));
    this.malla.frustumCulled = false; this.malla.renderOrder = 6;
  }
  /** `fuerza` 0: la rueda no marca y la cinta se corta. */
  rueda(i: number, x: number, z: number, fuerza: number, tierra: boolean) {
    const a = this.antes[i]; if (fuerza < 0.12) { this.antes[i] = null; return; } if (!a) { this.antes[i] = { x, z, b: [], f: 0 }; return; }
    const dx = x - a.x, dz = z - a.z, l = Math.hypot(dx, dz); if (l < 0.22) return; if (l > 4) { this.antes[i] = null; return; }
    const nx = (-dz / l) * 0.095, nz = (dx / l) * 0.095, p = (X: number, Z: number) => [X, this.suelo(X, Z) + 0.025, Z], b = [...p(x + nx, z + nz), ...p(x - nx, z - nz)], de = a.b.length ? a.b : [...p(a.x + nx, a.z + nz), ...p(a.x - nx, a.z - nz)], k = this.n++ % TRAMOS, c = tierra ? [0.09, 0.07, 0.05] : [0.01, 0.01, 0.012], f = Math.min(0.62, fuerza * 0.7);
    this.pos.array.set([...de, ...b], k * 12); this.col.array.set([...c, a.f, ...c, a.f, ...c, f, ...c, f], k * 16); this.pos.needsUpdate = this.col.needsUpdate = true; this.antes[i] = { x, z, b, f };
  }
  cortar() { this.antes.fill(null); }
}
