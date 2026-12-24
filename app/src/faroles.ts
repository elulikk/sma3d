import * as T from 'three';
import { HORA_U } from './hora';

/**
 * Faroles prendidos, sin una sola luz de verdad: el vidrio brilla, en el piso hay una mancha que aclara lo que ya está dibujado, y alrededor un
 * resplandor. Tres dibujos por cuadrado de ciudad, y solo de noche.
 */
const Y: Record<string, [alto: number, adelante: number, radio: number]> = { farol: [3.28, 0, 7], farola: [7.5, -2.2, 13] }; // ver muebles.ts
/** Capa donde está lo que se ve pero no hace techo: el mapa de alturas (entorno.ts) no la mira. */
export const CAPA_LUCES = 1;
const base = { depthWrite: false, transparent: true, toneMapped: false, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, blending: T.CustomBlending } as const, uniforms = { horaCielo: HORA_U.horaCielo }, fuerza = { value: new T.Vector3() };
const mancha = new T.ShaderMaterial({
  ...base, uniforms: { ...uniforms, fuerza }, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12, // lo que hay × (1 + luz)
  vertexShader: 'varying vec2 vU; varying float vL; void main(){ vU = position.xz; vec4 p = viewMatrix * instanceMatrix * vec4(position, 1.); vL = smoothstep(260., 120., -p.z); gl_Position = projectionMatrix * p; }',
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
export const vidrioDe = (tipo: string, material: string) => (tipo in Y && material === 'blanco' ? vidrio : undefined);
/** Una vez por cuadro: apagados no se dibujan. `directo`: se dibuja en la pantalla de 8 bits, donde no se puede multiplicar por más de 2; ahí se suma. */
export function prenderFaroles(directo: boolean) {
  mancha.blendSrc = directo ? T.OneFactor : T.DstColorFactor; directo ? fuerza.value.set(0.4, 0.27, 0.13) : fuerza.value.set(17, 10.5, 4.6);
  const k = HORA_U.horaCielo.value.z; mancha.visible = halo.visible = k > 0.01; vidrio.emissiveIntensity = k * 2.2; }

/** Lo que alumbran los faroles puestos en `lugares`, o nada si no son faroles. */
export function alumbrar(tipo: string, lugares: T.Matrix4[], piso: (x: number, z: number) => number): T.InstancedMesh[] {
  const que = Y[tipo]; if (!que || !lugares.length) return [];
  const [alto, adelante, radio] = que, una = (m: T.Material) => { const q = new T.InstancedMesh(cuadro, m, lugares.length); q.layers.set(CAPA_LUCES); q.renderOrder = 7; return q; }, m = una(mancha), h = una(halo), p = new T.Vector3(), l = new T.Matrix4(), arriba = new T.Vector3(0, 1, 0), n = new T.Vector3(), g = new T.Quaternion();
  lugares.forEach((lugar, i) => {
    p.set(0, alto, adelante).applyMatrix4(lugar); h.setMatrixAt(i, l.makeTranslation(p));
    const y = piso(p.x, p.z); n.set(piso(p.x - 5, p.z) - piso(p.x + 5, p.z), 10, piso(p.x, p.z - 5) - piso(p.x, p.z + 5)).normalize(); // acostada sobre la cuesta
    m.setMatrixAt(i, l.compose(p.set(p.x, y + 0.05, p.z), g.setFromUnitVectors(arriba, n), new T.Vector3(radio, 1, radio)));
  });
  return [m, h];
}
