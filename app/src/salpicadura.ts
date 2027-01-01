import * as T from 'three';
import { HORA_U } from './hora';

/*
 * Lo que el traje le hace al lago al pasar al ras: gotas que saltan (partículas) y la marca en la superficie, espuma y ondas que se abren y se borran. La marca
 * la dibuja el propio sombreador del agua (ambiente.ts) mirando por dónde pasó el traje en los últimos segundos.
 */
export const RASTRO = 20, CADA = 0.12, DURA = (RASTRO - 2) * CADA, ALTO = 9;
const GOTAS = 1800, VIVE = 1.15, G = 13;
/** rastro: este, sur, cuándo pasó y con cuánta fuerza; el más nuevo va primero. moja: x = 0 si no hay nada que dibujar, y si no, la hora; y, z = dónde está el traje; w = largo del rastro. */
export const SALPICA_U = { rastro: { value: Array.from({ length: RASTRO }, () => new T.Vector4(0, 0, -99, 0)) }, moja: { value: new T.Vector4() } };
export const SALPICA_GLSL = `uniform vec4 rastro[${RASTRO}], moja;
  // xy: cuánto inclina la superficie; z: espuma. ruido: el del agua en ese lugar
  vec3 surco(vec2 p, vec2 ruido){
    if (moja.x <= 0. || distance(p, moja.yz) > moja.w) return vec3(0.);
    vec3 s = vec3(0.);
    for (int i = 0; i < ${RASTRO - 1}; i++) {
      vec4 a = rastro[i], b = rastro[i + 1]; if (b.w <= 0. && a.w <= 0.) continue;
      vec2 l = b.xy - a.xy, q = p - a.xy; float k = clamp(dot(q, l) / max(dot(l, l), 1e-4), 0., 1.); q -= l * k;
      float edad = moja.x - mix(a.z, b.z, k), f = mix(a.w, b.w, k) * (1. - smoothstep(.2, ${DURA.toFixed(2)}, edad)), d = length(q), w = .7 + edad * 2.4; if (f <= 0. || d > w + 2.) continue;
      float cresta = exp(-(d - w) * (d - w) * 4.), medio = exp(-d * d / (w * w * .35)), roto = ruido.x + ruido.y;
      s.xy += q / max(d, .05) * (cresta * 1.5 * sin((d - w) * 3.2 + 1.2) + sin(d * 5. - edad * 11.) * .5 * exp(-d * .5)) * f;
      s.z = max(s.z, f * max(cresta * smoothstep(-.1, .45, roto), medio * smoothstep(-.12 + edad * .2, .4 + edad * .2, roto)));
    }
    return s;
  }`;

/** Cuánto toca el agua, de 0 a 1, según los metros que hay hasta ella y la velocidad en m/s. Flotando quieto, solo el soplido de las botas. */
export function fuerzaDe(alto: number, vel: number): number {
  const k = Math.min(1, Math.max(0, (ALTO - alto) / (ALTO - 2.4))), s = Math.min(1, vel / 60); return alto < 0 ? 0 : k * k * (3 - 2 * k) * (0.3 + 0.7 * Math.sqrt(s));
}

export class Salpicadura {
  activa = true; readonly malla: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  private o = new Float32Array(GOTAS * 4); private v = new Float32Array(GOTAS * 4); private n = 0; private debe = 0; private toca = 0; private ultima = -99; private x = 0; private z = 0; private hay = false;
  constructor() {
    const g = new T.BufferGeometry(); for (let i = 0; i < GOTAS; i++) this.o[i * 4 + 3] = -99;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(GOTAS * 3), 3)); g.setAttribute('nace', new T.BufferAttribute(this.o, 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('sale', new T.BufferAttribute(this.v, 4).setUsage(T.DynamicDrawUsage));
    this.malla = new T.Points(g, new T.ShaderMaterial({
      uniforms: { t: { value: 0 }, px: { value: 0.001 }, horaAmb: HORA_U.horaAmb, horaDir: HORA_U.horaDir }, transparent: true, depthWrite: false,
      blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // la transparencia de la imagen lleva otra cosa: ver render.ts
      vertexShader: `attribute vec4 nace, sale; uniform float t, px; varying float vA, vB;
        void main() {
          float e = t - nace.w, k = e / ${VIVE.toFixed(2)}; vec3 p = nace.xyz + sale.xyz * e * (1. - .22 * k) - vec3(0., ${(G / 2).toFixed(1)} * e * e, 0.);
          vec4 mv = viewMatrix * vec4(p, 1.); float bruma = step(.62, sale.w), tam = mix(.018 + .05 * sale.w * sale.w, .25 + 1.1 * k, bruma); // la mayoría, gotas; algunas, nube de agua
          vA = (k < 0. || k > 1. || p.y < nace.y - .1) ? 0. : mix(.8, .1, bruma) * (1. - k) * smoothstep(.4, 1.6, -mv.z); vB = bruma;
          gl_Position = vA > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.); gl_PointSize = clamp(tam / max(-mv.z * px, 1e-5), 1.5, 220.);
        }`,
      fragmentShader: `uniform vec3 horaAmb, horaDir; varying float vA, vB;
        void main() {
          float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
          gl_FragColor = vec4(vec3(.62, .7, .76) * horaAmb + vec3(.3, .27, .22) * horaDir, vA * mix(smoothstep(1., .45, d), (1. - d) * (1. - d), vB));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.malla.frustumCulled = false; this.malla.renderOrder = 1060; this.malla.visible = false;
  }
  /** Una vez por cuadro. `cota`: la del agua bajo el traje, o -Infinity. `pixel`: metros que abarca un píxel a un metro. */
  paso(dt: number, t: number, j: { x: number; y: number; z: number; vel: number }, cota: number, pixel: number, volando: boolean, { gotas = 1, arrastre = 1 } = {}) {
    const u = SALPICA_U, r = u.rastro.value, f = this.activa && volando && cota > -1e6 ? fuerzaDe(j.y - cota, j.vel) : 0, corre = this.hay ? Math.hypot(j.x - this.x, j.z - this.z) : 0;
    if (!this.hay || corre > 30 + 1200 * dt) { for (const q of r) q.w = 0; this.x = j.x; this.z = j.z; this.hay = true; } // un viaje por el mapa no deja estela
    if (f > 0) this.ultima = t; const vivo = t - this.ultima < DURA + VIVE && t >= this.ultima; this.malla.visible = vivo && this.activa;
    if (!vivo || !this.activa) { u.moja.value.set(0, 0, 0, 0); for (const q of r) q.w = 0; this.x = j.x; this.z = j.z; this.toca = 0; return; }
    // El primer punto va con el traje; cada tanto queda clavado y empieza otro
    this.toca += dt; if (this.toca >= CADA) { this.toca %= CADA; const q = r.pop()!; r.unshift(q); q.copy(r[1]); }
    r[0].set(j.x, j.z, t, f); let largo = 0; for (const q of r) if (q.w > 0) largo = Math.max(largo, Math.hypot(q.x - j.x, q.y - j.z)); u.moja.value.set(Math.max(t, 1e-3), j.x, j.z, largo + 12);
    if (f > 0) {
      const s = Math.min(1, j.vel / 60), vx = (j.x - this.x) / dt, vz = (j.z - this.z) / dt, l = Math.hypot(vx, vz), ax = l > 0.5 ? vx / l : 0, az = l > 0.5 ? vz / l : 1, azar = Math.random;
      this.debe = Math.min(90, this.debe + f * (140 + 1250 * s) * dt * gotas);
      for (; this.debe >= 1; this.debe--) {
        const i = (this.n = (this.n + 1) % GOTAS) * 4, k = azar(), lado = azar() < 0.5 ? -1 : 1, a = azar() * Math.PI * 2, abre = lado * (1 + azar() * (1.5 + 5.5 * s)) * f, sube = (1.6 + azar() * azar() * (3 + 7.5 * s)) * f, arrastra = l * (0.78 + 0.3 * azar()) * arrastre // casi todas van un rato con el traje: si quedaran donde nacen, a esta velocidad no se verían
         , quieto = 1 - s;
        this.o.set([this.x + (j.x - this.x) * k + az * lado * 0.35, cota + 0.05, this.z + (j.z - this.z) * k - ax * lado * 0.35, t - dt * (1 - k)], i);
        this.v.set([az * abre * s + ax * arrastra + Math.cos(a) * 3 * quieto * f, sube, -ax * abre * s + az * arrastra + Math.sin(a) * 3 * quieto * f, azar()], i);
      }
      this.malla.geometry.getAttribute('nace').needsUpdate = this.malla.geometry.getAttribute('sale').needsUpdate = true;
    }
    this.x = j.x; this.z = j.z; const m = this.malla.material.uniforms; m.t.value = t; m.px.value = pixel;
  }
}
