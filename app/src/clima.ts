import * as T from 'three';
import { ENTORNO_ALTURA, ENTORNO_GLSL, ENTORNO_U } from './entorno';
import { HORA_U } from './hora';
import { viento } from './viento';

/**
 * El tiempo que hace. Todo sale de cuatro números de 0 a 1 que cambian de a poco: qué tapado está el cielo, cuánto llueve, qué mojado está todo
 * y cuánta agua hay en los charcos. Los leen el cielo, la bruma, la luz y los materiales (atmosfera.ts y render.ts). En los sombreadores, `clim`.
 */
export type Tiempo = 'despejado' | 'nublado' | 'lluvia';
export type ModoClima = Tiempo | 'cambiante';
export const CLIMA_U = {
  climA: { value: new T.Vector4(0, 0, 0, 0) }, // nublado, lluvia, mojado, charcos
  climB: { value: new T.Vector4() }, // reloj, si se sabe dónde hay techo, si lo mojado refleja
};
const METAS: Record<Tiempo, [nublado: number, lluvia: number]> = { despejado: [0, 0], nublado: [0.93, 0], lluvia: [1, 1] };
const SIGUE: Record<Tiempo, Tiempo[]> = { despejado: ['nublado'], nublado: ['lluvia', 'despejado', 'lluvia'], lluvia: ['nublado'] };
const ELEGIDO = 12, SOLO = 80; // segundos que tarda en cambiar el cielo cuando se elige, y cuando cambia solo
const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Clima {
  /** 0 = siempre despejado y sin gasto; 1 = cielo gris, gotas y todo más oscuro; 2 = además reflejos, charcos, salpicaduras y reparo bajo techo. */
  efectos = 2;
  modo: ModoClima = 'despejado';
  private ahora: Tiempo = 'despejado'; private falta = 0;
  constructor(private azar: () => number = Math.random) {}

  elegir(m: ModoClima) { this.modo = m; if (m !== 'cambiante') this.ahora = m; else this.falta = 40 + this.azar() * 60; }
  /** Sin transición: al abrir la app con otro tiempo elegido. */
  saltar() { const [n, l] = METAS[this.ahora]; CLIMA_U.climA.value.set(n, l, l, l); }
  get tiempo() { return this.ahora; }
  /** Cuánto sol pasa, 0 a 1. */
  get sol() { return 1 - suave(0.12, 0.85, CLIMA_U.climA.value.x); }

  /** Una vez por cuadro. */
  paso(dt: number) {
    const a = CLIMA_U.climA.value, b = CLIMA_U.climB.value;
    if (!this.efectos) { if (a.x || a.z) a.set(0, 0, 0, 0); viento.clima = 1; return; }
    if (this.modo === 'cambiante' && (this.falta -= dt) < 0) { const s = SIGUE[this.ahora]; this.ahora = s[Math.floor(this.azar() * s.length)]; this.falta = 240 + this.azar() * 240; }
    let [n, l] = METAS[this.ahora]; const t = this.modo === 'cambiante' ? SOLO : ELEGIDO, hacia = (v: number, meta: number, seg: number) => v + Math.max(-dt / seg, Math.min(dt / seg, meta - v));
    if (a.y > 0.12) n = Math.max(n, 0.95); // primero para de llover y después se abre
    l *= suave(0.75, 0.93, a.x); // y para que llueva, antes se tiene que nublar
    a.x = hacia(a.x, n, t); a.y = hacia(a.y, l, t * 0.8);
    a.z = a.y > 0.05 ? hacia(a.z, 1, 28 / a.y) : hacia(a.z, 0, 110 + 90 * a.x); // seca más rápido al sol
    a.w = a.y > 0.05 ? hacia(a.w, 1, 60 / a.y) : hacia(a.w, 0, 190 + 90 * a.x);
    b.x = (b.x + dt) % 3600; b.z = +(this.efectos > 1); viento.clima = 1 + 0.25 * a.x + 1.1 * a.y;
  }
}
export const clima = new Clima();

const GOTAS = 9000, SALPICA = 900, VELOCIDAD = 8.5;
const TECHO = `${ENTORNO_GLSL} uniform vec4 climA, climB; uniform vec3 caida;
  float climTecho(vec2 p) { vec2 u = (p - entoCentro.xz) / entoCentro.w; return climB.y < .5 || max(abs(u.x), abs(u.y)) > .98 ? -1e4 : textureLod(entoMapa, entoUv(u), 0.).r - ${ENTORNO_ALTURA}. + entoCentro.y; }
  vec3 climAzar(vec3 p) { p = fract(p * vec3(.1031, .103, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`;

/** Las gotas que caen cerca de la cámara y las que revientan contra el piso. No existen hasta que llueve. */
export class Lluvia {
  readonly grupo = new T.Group();
  private gotas?: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>; private salpica?: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
  private caida = { value: new T.Vector3() }; private va = { value: new T.Vector3() }; private px = { value: 0.001 };

  private armar() {
    const hoja = (n: number, vertexShader: string, fragmentShader: string) => {
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('azar', new T.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => Math.random()), 4));
      const m = new T.Mesh(g, new T.ShaderMaterial({
        uniforms: { ...CLIMA_U, ...ENTORNO_U, horaAmb: HORA_U.horaAmb, caida: this.caida, va: this.va, px: this.px }, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: T.DoubleSide,
        blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // la transparencia de la imagen lleva otra cosa: ver render.ts
      })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 1100; this.grupo.add(m); return m;
    };
    const fin = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
    this.gotas = hoja(GOTAS, `${TECHO} attribute vec4 azar; uniform vec3 va; uniform float px; varying vec2 vU; varying float vA;
      void main() {
        bool cerca = azar.w < .4; vec3 L = cerca ? vec3(12., 9., 12.) : vec3(46., 22., 46.);
        vec3 p = mod(azar.xyz * L + caida * (.88 + .24 * fract(azar.w * 37.)) - cameraPosition, L) - L * .5 + cameraPosition; // una caja que acompaña al que mira
        float d = distance(p, cameraPosition), ancho = max(.0028, d * px * .8); vec3 a = va * (cerca ? .034 : .05), lado = normalize(cross(a, p - cameraPosition));
        vU = position.xy; vA = .36 * min(1., .0028 / ancho * 1.5) * smoothstep(.8, 3.2, d) * (1. - smoothstep(.36, .5, d / L.x)) * climA.y;
        p += lado * position.x * ancho - a * position.y;
        gl_Position = climTecho(p.xz) > p.y ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.);
      }`, `uniform vec3 horaAmb; varying vec2 vU; varying float vA; void main() { gl_FragColor = vec4(vec3(.62, .68, .74) * horaAmb, vA * (1. - vU.x * vU.x) * smoothstep(0., .3, vU.y) * smoothstep(1., .5, vU.y));
${fin}
}`);
    this.salpica = hoja(SALPICA, `${TECHO} attribute vec4 azar; varying vec2 vU; varying float vA, vV;
      void main() {
        float t = climB.x * (2.6 + azar.w) + azar.z * 9., c = floor(t); vV = t - c; vec3 h = climAzar(vec3(azar.xy * 91., c * .37 + azar.z * 50.));
        vec2 p = mod(h.xy * 26. - cameraPosition.xz, 26.) - 13. + cameraPosition.xz; float y = climTecho(p), tam = (.018 + .04 * vV) * (.7 + .6 * h.z), d = distance(vec3(p.x, y, p.y), cameraPosition);
        vec3 q = vec3(p.x, y + .004, p.y) + vec3(viewMatrix[0].x, 0., viewMatrix[2].x) * position.x * tam + vec3(0., position.y * tam * 1.1, 0.);
        vU = position.xy; vA = .55 * (1. - vV) * smoothstep(13., 6., d) * climA.y; gl_Position = y < -5e3 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(q, 1.);
      }`, `uniform vec3 horaAmb; varying vec2 vU; varying float vA, vV; void main() { float r = length(vU), corona = smoothstep(.28, .08, abs(r - .75)) * (.55 + .45 * sin(vU.x * 14. + vV * 3.)), gota = smoothstep(.3, .1, length(vU - vec2(0., .5 - vV * .3)));
        gl_FragColor = vec4(vec3(.66, .72, .78) * horaAmb, vA * clamp(corona + gota, 0., 1.));
${fin}
}`);
  }

  /** Una vez por cuadro, con la cámara ubicada. `alto`: metros sobre el piso; `pixel`: metros que abarca un píxel a un metro. */
  actualizar(dt: number, alto: number, pixel: number) {
    const cae = CLIMA_U.climA.value.y; this.grupo.visible = cae > 0.01 && alto < 900; if (!this.grupo.visible) return;
    if (!this.gotas) this.armar();
    const [vx, vz] = viento.velocidad; this.va.value.set(vx * 0.42, -VELOCIDAD, vz * 0.42); this.caida.value.addScaledVector(this.va.value, dt); this.px.value = pixel;
    this.gotas!.geometry.instanceCount = Math.ceil((clima.efectos > 1 ? GOTAS : 3000) * (0.25 + 0.75 * cae));
    this.salpica!.visible = clima.efectos > 1 && alto < 14; this.salpica!.geometry.instanceCount = Math.ceil(SALPICA * cae);
  }
}
