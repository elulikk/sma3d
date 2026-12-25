import * as T from 'three';
import { HORA_U } from './hora';

/** Nube negra que se va quedando atrás. Cada bocanada nace en su lugar del mundo y ahí se queda, creciendo y deshaciéndose; la placa hace todo menos nacerlas. */
const N = 300, VIVE = 2.6;
export class Humo {
  readonly malla: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>; /** Parte de las bocanadas, de 0 a 1. */ cantidad = 1;
  private nace = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage); private va = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage); private estira = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(T.DynamicDrawUsage);
  private n = 0; private debe = 0; private t = 0; private antes = new T.Vector3(); private hay = false;
  constructor() {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
    for (let i = 0; i < N; i++) this.nace.array[i * 4 + 3] = -99;
    g.setAttribute('nace', this.nace); g.setAttribute('va', this.va); g.setAttribute('estira', this.estira);
    this.malla = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: { t: { value: 0 }, horaAmb: HORA_U.horaAmb }, transparent: true, depthWrite: false,
      blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // la transparencia de la imagen lleva otra cosa: ver render.ts
      vertexShader: `attribute vec4 nace, va; attribute vec3 estira; uniform float t; varying vec2 vP; varying float vA, vS;
        void main() {
          float e = t - nace.w, k = e / ${VIVE.toFixed(2)}; vP = position.xy; vS = va.w * 40.;
          vec4 mv = viewMatrix * vec4(nace.xyz + va.xyz * e * (1. - .35 * k), 1.); vec3 l = (viewMatrix * vec4(estira, 0.)).xyz;
          float r = mix(.26, 1.25, sqrt(clamp(k, 0., 1.))) * (.7 + .6 * va.w), largo = length(l.xy); vec2 eje = largo > 1e-3 ? l.xy / largo : vec2(1., 0.);
          float g = vS + e * .5, s = sin(g), c = cos(g); vec2 q = largo > r ? position.xy : vec2(c * position.x - s * position.y, s * position.x + c * position.y); // a mucha velocidad se estira, así la estela no queda a puntitos
          mv.xy += (eje * q.x * (r + largo * .8) + vec2(-eje.y, eje.x) * q.y * r);
          vA = k < 0. || k > 1. ? 0. : smoothstep(0., .012, k) * (1. - k) * (1. - k) * smoothstep(1.1, 3.4, -mv.z); // pegada a la cámara no tapa la vista
          gl_Position = vA > .002 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: `uniform float t; uniform vec3 horaAmb; varying vec2 vP; varying float vA, vS;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          float d = length(vP); if (d > 1.) discard; float r = n(vP * 2.3 + vS) * .62 + n(vP * 5.1 - vS + t * .35) * .38, a = smoothstep(1., .15, d + (r - .5) * .9);
          gl_FragColor = vec4(mix(vec3(.006, .005, .009), vec3(.05, .035, .085) * horaAmb, r * r), a * vA * .8);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.malla.frustumCulled = false; this.malla.renderOrder = 1045;
  }
  private echar(x: number, y: number, z: number, v: [number, number, number], naceEn: number, ex = 0, ey = 0, ez = 0) {
    const i = (this.n = (this.n + 1) % N); this.nace.set([x, y, z, naceEn], i * 4); this.va.set([...v, Math.random()], i * 4); this.estira.set([ex, ey, ez], i * 3);
  }
  /** Una vez por cuadro. `p`: de dónde sale, en el mundo; `radio`: de qué ancho; `salto`: viajó de golpe, no hay que unir los puntos. */
  paso(dt: number, p: T.Vector3, radio: number, salto: boolean) {
    this.t += dt; this.malla.material.uniforms.t.value = this.t; const a = this.antes; if (!this.hay || salto) { a.copy(p); this.hay = true; }
    const dx = p.x - a.x, dy = p.y - a.y, dz = p.z - a.z, vel = Math.hypot(dx, dy, dz) / dt; this.debe = Math.min(8, this.debe + (62 + Math.min(45, vel * 0.9)) * this.cantidad * dt); const cuantas = Math.floor(this.debe); this.debe -= cuantas;
    for (let c = 0; c < cuantas; c++) {
      const k = (c + Math.random()) / cuantas, w = Math.random() * 6.283, r = Math.sqrt(Math.random()) * radio, q = 0.35 + 0.5 * Math.random();
      this.echar(a.x + dx * k + Math.cos(w) * r, a.y + dy * k + (Math.random() - 0.5) * radio, a.z + dz * k + Math.sin(w) * r, [Math.cos(w) * q, -0.25 - Math.random() * 0.4, Math.sin(w) * q], this.t - dt * (1 - k), (dx / cuantas) * 0.5, (dy / cuantas) * 0.5, (dz / cuantas) * 0.5);
    }
    a.copy(p); if (cuantas) this.subir();
  }
  /** Se abre de golpe contra el piso. */
  estallar(x: number, y: number, z: number, fuerza: number) {
    for (let i = 0; i < 90 * this.cantidad; i++) { const w = Math.random() * 6.283, v = (1 + Math.random() * 4) * fuerza; this.echar(x + Math.cos(w) * 0.3, y + 0.2 + Math.random() * 0.4, z + Math.sin(w) * 0.3, [Math.cos(w) * v, 0.15 + Math.random() * 0.9, Math.sin(w) * v], this.t); }
    this.subir();
  }
  olvidar() { this.hay = false; for (let i = 0; i < N; i++) this.nace.array[i * 4 + 3] = -99; this.subir(); }
  private subir() { this.nace.needsUpdate = this.va.needsUpdate = this.estira.needsUpdate = true; }
}
