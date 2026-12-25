import * as T from 'three';
import { HORA_U } from '../hora';
import { viento } from '../viento';

/** Fuego, humo, polvo, agua y piedras: carteles que miran a la cámara. La placa hace toda la cuenta; de acá solo sale dónde y cuándo nace cada uno. */
export const TIPO = { fuego: 0, humo: 1, polvo: 2, piedra: 3, agua: 4, ceniza: 5, vapor: 6 } as const;
export type Tipo = keyof typeof TIPO;
const CUANTAS = matchMedia('(pointer:coarse)').matches ? 2600 : 6000, CENIZA = CUANTAS * 0.2; // las primeras son solo de la columna del volcán: los incendios no se las sacan

export class Particulas {
  readonly malla: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
  private a = new Float32Array(CUANTAS * 4); private b = new Float32Array(CUANTAS * 4); private c = new Float32Array(CUANTAS * 4); private n = CENIZA; private nc = 0; private hasta = 0; private t = 0; private sucio = false;
  constructor(ruido: T.Texture) {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a.fill(-1e6);
    for (const [k, v] of [['nace', this.a], ['sale', this.b], ['es', this.c]] as const) g.setAttribute(k, new T.InstancedBufferAttribute(v, 4).setUsage(T.DynamicDrawUsage));
    this.malla = new T.Mesh(g, new T.ShaderMaterial({
      uniforms: { t: { value: 0 }, va: { value: new T.Vector2() }, tRui: { value: ruido }, horaAmb: HORA_U.horaAmb, horaDir: HORA_U.horaDir }, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // la transparencia de la imagen lleva otra cosa: ver render.ts
      vertexShader: `attribute vec4 nace, sale, es; uniform float t; uniform vec2 va; varying vec2 vU, vR; varying vec3 vK; varying float vA;
        void main() {
          float e = t - nace.w, k = e / sale.w; if (k < 0. || k > 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          float tipo = floor(es.z + .5), pesa = tipo == 3. || tipo == 4. ? 1. : 0.;
          float freno = tipo == 5. ? .035 : pesa > 0. ? .08 : 1.1; vec3 p = nace.xyz + sale.xyz * (1. - exp(-freno * e)) / freno;
          p.y -= pesa * 4.9 * e * e; p.xz += va * e * (tipo == 5. ? 1.6 * k : pesa > 0. ? 0. : .5);
          float tam = mix(es.x, es.y, tipo == 5. ? k : sqrt(k)), g = es.w * 6.28 + e * (es.w - .5) * (pesa > 0. ? 6. : .35); vec2 q = mat2(cos(g), sin(g), -sin(g), cos(g)) * position.xy;
          vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += q * tam; vU = position.xy; vR = position.xy * .16 + vec2(es.w * 7.3, es.w * 3.1 - e * .02); vK = vec3(k, tipo, es.w);
          vA = smoothstep(tam * .15, tam * .9 + 1., -mv.z); gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform sampler2D tRui; uniform vec3 horaAmb, horaDir; varying vec2 vU, vR; varying vec3 vK; varying float vA;
        void main() {
          float d = length(vU), k = vK.x, tipo = vK.y; if (d > 1.) discard; vec3 n = texture2D(tRui, vR).rgb; float m = n.r * .6 + n.g * .4, borde = smoothstep(1., .25, d + (m - .5) * 1.1);
          vec3 luz = horaAmb * .62 + horaDir * .5, c; float a, suma = 0.;
          if (tipo < .5) { float f = borde * smoothstep(1., .5, k + (n.b - .5) * .5) * smoothstep(0., .06, k); c = mix(vec3(6., 1.7, .22), vec3(2., .24, .02), clamp(k * 1.5 + d * .5, 0., 1.)); a = f; suma = .75; }
          else if (tipo < 1.5) { c = mix(vec3(.035, .032, .03), vec3(.16, .15, .145), k) * (.7 + m * .6) * luz * 1.3; a = borde * .62 * (1. - k) * smoothstep(0., .1, k); }
          else if (tipo < 2.5) { c = vec3(.34, .28, .21) * (.65 + m * .7) * luz; a = borde * .6 * (1. - k) * smoothstep(0., .05, k); }
          else if (tipo < 3.5) { c = mix(vec3(6., 1.6, .15), vec3(.05, .04, .035), smoothstep(.05, .6, k + (vK.z - .5) * .5)); a = step(d + (n.r - .5) * .8, .72); }
          else if (tipo < 4.5) { c = vec3(.66, .74, .78) * luz; a = borde * .6 * (1. - k); }
          else if (tipo < 5.5) { float arriba = clamp(.5 + vU.y * .5, 0., 1.); c = mix(vec3(.05, .045, .042), vec3(.24, .225, .215), smoothstep(.1, 1., k) * .7 + (m - .5)) * (.5 + .8 * arriba) * luz * 1.25; c += vec3(3.2, .75, .08) * smoothstep(.055, 0., k) * m; a = borde * .82 * smoothstep(1., .55, k) * smoothstep(0., .015, k); }
          else { c = vec3(.8, .83, .86) * luz; a = borde * .4 * (1. - k) * smoothstep(0., .1, k); }
          a *= vA; gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - suma));
        }`,
    }));
    this.malla.frustumCulled = false; this.malla.renderOrder = 1050; this.malla.visible = false;
  }
  /** Nace una. `vive`: segundos; `de` y `a`: medio lado al nacer y al morir. `antes`: hace cuántos segundos nació. */
  una(tipo: Tipo, x: number, y: number, z: number, vx: number, vy: number, vz: number, vive: number, de: number, a: number, antes = 0) {
    const i = (tipo === 'ceniza' ? (this.nc = (this.nc + 1) % CENIZA) : (this.n = this.n + 1 < CUANTAS ? this.n + 1 : CENIZA)) * 4; this.a.set([x, y, z, this.t - antes], i); this.b.set([vx, vy, vz, vive], i); this.c.set([de, a, TIPO[tipo], Math.random()], i); this.sucio = true; this.hasta = Math.max(this.hasta, this.t + vive);
  }
  paso(dt: number) {
    this.t += dt; const u = this.malla.material.uniforms, [vx, vz] = viento.velocidad; u.t.value = this.t; u.va.value.set(vx || 2.5, vz || 1); this.malla.visible = this.t < this.hasta;
    if (this.sucio) { this.sucio = false; for (const k of ['nace', 'sale', 'es']) this.malla.geometry.getAttribute(k).needsUpdate = true; }
  }
  borrar() { for (let i = 0; i < CUANTAS; i++) this.a[i * 4 + 3] = -1e6; this.hasta = 0; this.sucio = true; }
}
