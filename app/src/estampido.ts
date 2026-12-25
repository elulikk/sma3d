import * as T from 'three';
import { HORA_U } from './hora';

/** Lo que se ve al llegar al sonido: un cono de vapor pegado al cuerpo y, al romper la barrera, anillos que se abren y quedan atrás. */
const CONOS = 2, ANILLOS = 3, L = 72;
export function crearEstampido() {
  const pos: number[] = [], idx: number[] = []; // (vuelta, 0 a 1 de adentro a afuera, cuál): primero los conos, después los anillos
  for (let q = 0; q < CONOS + ANILLOS; q++) { const o = pos.length / 3, M = 6; for (let k = 0; k <= M; k++) for (let l = 0; l <= L; l++) pos.push((l / L) * Math.PI * 2, k / M, q); for (let k = 0; k < M; k++) for (let l = 0; l < L; l++) { const a = o + k * (L + 1) + l, b = a + L + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const u = { cono: { value: 0 }, golpe: { value: -1 }, t: { value: 0 }, horaAmb: HORA_U.horaAmb, horaDir: HORA_U.horaDir };
  const malla = new T.Mesh(g, new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // la transparencia de la imagen lleva otra cosa: ver render.ts
    vertexShader: `uniform float cono, golpe, t; varying float vA; varying vec2 vP;
      void main() {
        float a = position.x, k = position.y, q = position.z; vec3 p; vec2 w = vec2(cos(a), sin(a)); vP = vec2(a, k);
        if (q < ${CONOS}. - .5) { float r = mix(.35, 2.1 + .5 * q, pow(k, .75)) * (1. + .025 * sin(a * 7. + t * 31.)); p = vec3(w * r, .1 + q * .55 + k * k * 1.1); vA = cono * smoothstep(0., .45, k) * smoothstep(1., .82, k) * (.26 - .1 * q); }
        else { float e = golpe - (q - ${CONOS}.) * .09, s = e * 1.15, r = 1. + 34. * (1. - exp(-max(e, 0.) * 2.1)); p = vec3(w * (r + (k - .5) * (.8 + 5. * max(e, 0.))), -6. + 15. * max(e, 0.)); vA = golpe < 0. || e < 0. || s > 1. ? 0. : (1. - s) * (1. - s) * 4. * k * (1. - k) * .42; }
        vec4 mv = modelViewMatrix * vec4(p, 1.); vA *= smoothstep(.8, 4., -mv.z); // al pasar por la cámara no la tapa
        gl_Position = vA > .002 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `uniform float t; uniform vec3 horaAmb, horaDir; varying float vA; varying vec2 vP;
      void main() {
        float n = .72 + .16 * sin(vP.x * 13. + t * 23.) + .12 * sin(vP.x * 29. - t * 41. + vP.y * 9.); gl_FragColor = vec4(vec3(.72, .8, .88) * horaAmb + vec3(.35, .32, .28) * horaDir, clamp(vA * n, 0., 1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  malla.frustumCulled = false; malla.renderOrder = 1055; malla.visible = false; const d = new T.Vector3(), atras = new T.Vector3(0, 0, 1);
  /** `v`: hacia dónde va. */
  const paso = (dt: number, x: number, y: number, z: number, v: { x: number; y: number; z: number }, cono: number, golpe: number) => {
    malla.visible = cono > 0.01 || golpe >= 0; if (!malla.visible) return; u.t.value += dt; u.cono.value = cono; u.golpe.value = golpe; malla.position.set(x, y - 1, z);
    d.set(-v.x, -v.y, -v.z); if (d.lengthSq() > 1) malla.quaternion.setFromUnitVectors(atras, d.normalize());
  };
  return { malla, paso };
}
