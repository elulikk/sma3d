import * as T from 'three';
import { HORA_U } from './hora';

/**
 * Faroles prendidos: el vidrio brilla, en el piso hay una mancha que aclara lo que ya está dibujado, y alrededor un resplandor. Los más cercanos, además,
 * alumbran de verdad (`elegirFaroles`). Solo de noche.
 */
const CON_VIDRIO = new Set(['farol', 'farola']); // sus vidrios son la parte `blanco` del modelo
/** Capa donde está lo que se ve pero no hace techo: el mapa de alturas (entorno.ts) no la mira. */
export const CAPA_LUCES = 1;
const base = { depthWrite: false, transparent: true, toneMapped: false, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, blending: T.CustomBlending } as const, uniforms = { horaCielo: HORA_U.horaCielo }, fuerza = { value: new T.Vector3() }, corte = { value: 0 };
const mancha = new T.ShaderMaterial({
  ...base, uniforms: { ...uniforms, fuerza, corte }, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12, // lo que hay × (1 + luz)
  vertexShader: 'uniform float corte; varying vec2 vU; varying float vL; void main(){ vU = position.xz; vec4 p = viewMatrix * instanceMatrix * vec4(position, 1.); vL = smoothstep(260., 120., -p.z); if (corte > 0.) vL *= smoothstep(corte * .75, corte, distance(cameraPosition, instanceMatrix[3].xyz)); gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying vec2 vU; varying float vL; uniform vec4 horaCielo; uniform vec3 fuerza; void main(){ float d = dot(vU, vU); if (d > 1.) discard; float l = (1. - d) * (1. - d) / (1. + d * 5.); gl_FragColor = vec4(fuerza * l * vL * horaCielo.z, 1.); }',
});
const halo = new T.ShaderMaterial({
  ...base, uniforms, blendSrc: T.OneFactor, blendDst: T.OneFactor,
  vertexShader: 'varying vec2 vU; varying float vL; void main(){ vU = position.xz; vec4 p = viewMatrix * vec4(instanceMatrix[3].xyz, 1.); float r = max(.75, -p.z * .0035); vL = .5 * .75 / r + .06; p.xy += position.xz * r; p.z += .3; gl_Position = projectionMatrix * p; }',
  fragmentShader: 'varying vec2 vU; varying float vL; uniform vec4 horaCielo; void main(){ float d = 1. - min(1., length(vU)); gl_FragColor = vec4(vec3(1., .66, .33) * d * d * d * vL * horaCielo.z, 1.); }',
});
const vidrio = new T.MeshLambertMaterial({ color: 0xf3f2ec, flatShading: true, emissive: 0xffb869, emissiveIntensity: 0 });
const cuadro = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

/** El material del vidrio de un farol. */
export const vidrioDe = (tipo: string, material: string) => (CON_VIDRIO.has(tipo) && material === 'blanco' ? vidrio : undefined);
/** Una vez por cuadro: apagados no se dibujan. `directo`: se dibuja en la pantalla de 8 bits, donde no se puede multiplicar por más de 2; ahí se suma. */
export function prenderFaroles(directo: boolean) {
  mancha.blendSrc = directo ? T.OneFactor : T.DstColorFactor; directo ? fuerza.value.set(0.4, 0.27, 0.13) : fuerza.value.set(17, 10.5, 4.6);
  const k = HORA_U.horaCielo.value.z; mancha.visible = halo.visible = k > 0.01; vidrio.emissiveIntensity = k * 2.2; }

/** Una luz: dónde está y cuántos metros de piso alumbra. La declara cada modelo (`Piezas.luz`). */
export interface Foco { x: number; y: number; z: number; radio: number }
const puestas = new Set<T.InstancedMesh>(); // los resplandores que hay en el mundo: de ahí salen las luces cercanas
/** Lo que se dibuja por cada foco: su mancha en el piso (si se sabe dónde está) y su resplandor. Con `piso`, los focos van en coordenadas del mundo. */
export function alumbrar(focos: readonly Foco[], piso?: (x: number, z: number) => number): T.InstancedMesh[] {
  if (!focos.length) return [];
  const una = (m: T.Material) => { const q = new T.InstancedMesh(cuadro, m, focos.length); q.layers.set(CAPA_LUCES); q.renderOrder = 7; return q; }, h = una(halo), m = piso && una(mancha), p = new T.Vector3(), l = new T.Matrix4(), arriba = new T.Vector3(0, 1, 0), n = new T.Vector3(), g = new T.Quaternion();
  focos.forEach(({ x, y, z, radio }, i) => {
    h.setMatrixAt(i, l.makeTranslation(x, y, z)); if (!piso) return;
    n.set(piso(x - 5, z) - piso(x + 5, z), 10, piso(x, z - 5) - piso(x, z + 5)).normalize(); // acostada sobre la cuesta
    m!.setMatrixAt(i, l.compose(p.set(x, piso(x, z) + 0.05, z), g.setFromUnitVectors(arriba, n), new T.Vector3(radio, 1, radio)));
  });
  h.userData.radios = focos.map((q) => q.radio); puestas.add(h); h.addEventListener('dispose', () => puestas.delete(h));
  return m ? [m, h] : [h];
}

/**
 * Los faroles más cercanos alumbran de verdad: todos los materiales con luz los leen (render.ts), y así la luz llega al césped, las paredes, los troncos y
 * los autos. Los demás quedan con la mancha en el piso, que se va apagando a medida que el farol pasa a alumbrar.
 */
const MAX = 12, LEJOS = 75;
export const FAROL_U = { faroN: { value: 0 }, faroP: { value: Array.from({ length: MAX }, () => new T.Vector4()) }, faroC: { value: Array.from({ length: MAX }, () => new T.Vector4()) } };
const TINTE = [1, 0.69, 0.38], cerca: { x: number; y: number; z: number; r: number; d: number }[] = [], m4 = new T.Matrix4(), punto = new T.Vector3(); let vez = 0;
function aLaVista(o: T.Object3D | null): boolean { let u = o; while (o) { if (!o.visible) return false; u = o; o = o.parent; } return (u as T.Scene | null)?.isScene === true; }
/** Una vez por cuadro. `reales`: en la calidad simple no hay, quedan las manchas. */
export function elegirFaroles(ojo: T.Vector3, reales: boolean) {
  const noche = HORA_U.horaCielo.value.z; if (!reales || noche < 0.01) { FAROL_U.faroN.value = 0; corte.value = 0; return; }
  if (vez++ % 6 === 0) {
    cerca.length = 0;
    for (const h of puestas) {
      if (!aLaVista(h.parent)) continue;
      for (let i = 0; i < h.count; i++) { h.getMatrixAt(i, m4); punto.setFromMatrixPosition(m4); if (punto.y < -1e4) continue; punto.applyMatrix4(h.matrixWorld); const d = punto.distanceTo(ojo); if (d < LEJOS + 15) cerca.push({ x: punto.x, y: punto.y, z: punto.z, r: h.userData.radios[i], d }); }
    }
  }
  for (const q of cerca) q.d = Math.hypot(q.x - ojo.x, q.y - ojo.y, q.z - ojo.z);
  cerca.sort((a, b) => a.d - b.d); const hasta = Math.min(LEJOS, cerca[MAX]?.d ?? LEJOS), n = Math.min(MAX, cerca.length); corte.value = hasta; FAROL_U.faroN.value = n;
  for (let i = 0; i < n; i++) {
    const q = cerca[i], t = Math.min(1, Math.max(0, (hasta - q.d) / (hasta * 0.25))), k = 1.5 * noche * t * t * (3 - 2 * t), h = 1 + (q.r * 0.5) ** 2; // los de más radio cuelgan más alto
    FAROL_U.faroP.value[i].set(q.x, q.y, q.z, q.r * 1.7); FAROL_U.faroC.value[i].set(TINTE[0] * k, TINTE[1] * k, TINTE[2] * k, h);
  }
}
/** GLSL: cuánta luz de farol llega a un punto del mundo que mira hacia `cara`. */
export const FAROL_GLSL = `
  uniform int faroN; uniform vec4 faroP[${MAX}], faroC[${MAX}];
  vec3 luzFaroles(vec3 donde, vec3 cara) {
    vec3 s = vec3(0.);
    for (int i = 0; i < ${MAX}; i++) {
      if (i >= faroN) break;
      vec3 d = faroP[i].xyz - donde; float q = dot(d, d), w = q / (faroP[i].w * faroP[i].w); if (w >= 1.) continue;
      d *= inversesqrt(max(q, 1e-4)); w = 1. - w * w;
      s += faroC[i].rgb * min(faroC[i].w / (1. + q), 3.) * w * w * max(dot(d, cara) * .88 + .12, 0.) * smoothstep(-.4, .25, d.y); // alumbra para abajo
    }
    return s;
  }`;
