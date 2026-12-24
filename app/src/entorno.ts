import * as T from 'three';
import { VIENTO_GLSL } from './viento';

/**
 * Una imagen chica de lo que hay alrededor del que mira, vista desde arriba, para dos cosas que si no costarían carísimo:
 * - verde: dónde da sombra una copa y cuánto se dobla ahí. Rehacer el mapa de sombras en cada cuadro no se puede (3 a 5 ms); en cambio, el
 *   sombreador corre la lectura del mapa lo que se movió la copa. Se guarda siguiendo el rayo de sol hasta el nivel del piso.
 * - rojo: a qué altura está lo más alto (ver clima.ts).
 * Se rehace al desplazarse o si cambió lo que da sombra. En los sombreadores, `ento`.
 */
const RADIO = 64, LADO = 1024, PASO = 12;
const nada = new T.DataTexture(new Uint8Array(4), 1, 1); nada.needsUpdate = true;
export const ENTORNO_U = { entoMapa: { value: nada as T.Texture }, entoCentro: { value: new T.Vector4(0, 0, 0, RADIO) } }; // este, altura del piso, sur, radio

/** Una copa: dónde está el pie, alto, radio y cuánto cede. */
export type Copa = [x: number, y: number, z: number, alto: number, radio: number, cede: number];

export class Entorno {
  /** Las copas a menos de `d` metros. */
  copas: (x: number, z: number, d: number, ver: (c: Copa) => void) => void = () => {};
  /** Si hace falta la parte de las copas. */
  conCopas = false;
  private destino?: T.WebGLRenderTarget; private vieja = true; private cuando = 0;
  private camara = new T.OrthographicCamera(-RADIO, RADIO, RADIO, -RADIO, 0, 1);
  private escena = new T.Scene(); private discos: T.InstancedMesh;

  constructor(private render: T.WebGLRenderer, private sol: T.Vector3) {
    const m = new T.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, side: T.DoubleSide,
      vertexShader: `${VIENTO_GLSL} varying vec2 vU; varying float vC; void main(){ vU = position.xy; vC = vienDobla(instanceMatrix[2].x, instanceMatrix[2].y); gl_Position = vec4((instanceMatrix[3].xy + position.xy * instanceMatrix[0].x) / ${RADIO}., 0., 1.); }`,
      fragmentShader: 'varying vec2 vU; varying float vC; void main(){ gl_FragColor = vec4(0., vC * smoothstep(1., .72, length(vU)), 0., 1.); }',
    });
    this.discos = new T.InstancedMesh(new T.PlaneGeometry(2, 2), m, 1200); this.discos.frustumCulled = false; this.escena.add(this.discos); this.escena.matrixWorldAutoUpdate = false;
  }

  /** Cambió algo de lo que hay alrededor. */
  envejecer() { this.vieja = true; }

  /** Una vez por cuadro, antes de dibujar. */
  seguir(x: number, piso: number, z: number, alto: number) {
    const c = ENTORNO_U.entoCentro.value, hace = this.conCopas && alto < 60; this.cuando++;
    if (!hace) { if (this.destino) { this.destino.dispose(); this.destino = undefined; ENTORNO_U.entoMapa.value = nada; this.vieja = true; } return; }
    if (Math.hypot(x - c.x, z - c.z) < PASO && Math.abs(piso - c.y) < 8 && !(this.vieja && this.cuando > 20)) return;
    this.cuando = 0; this.vieja = false; c.set(Math.round(x), piso, Math.round(z), RADIO);
    this.destino ??= new T.WebGLRenderTarget(LADO, LADO, { type: T.HalfFloatType, format: T.RGFormat, depthBuffer: false });
    let n = 0; const m = new T.Matrix4(), e = m.elements, { sol } = this;
    this.copas(c.x, c.z, RADIO * 1.6, ([px, py, pz, ha, ra, cede]) => {
      for (const [h, r] of [[0.12, 0.12], [0.28, 0.35], [0.45, 0.9], [0.65, 1.05], [0.85, 0.8]]) {
        if (n >= 1200) return;
        const y = py + ha * h - c.y, k = y / sol.y; // por el rayo de sol, hasta la altura del piso
        e.fill(0); e[0] = Math.max(ra * r * 1.3, 0.6); e[8] = ha * h; e[9] = cede; e[12] = px - sol.x * k - c.x; e[13] = pz - sol.z * k - c.z; e[15] = 1; this.discos.setMatrixAt(n++, m);
      }
    });
    this.discos.count = n; this.discos.instanceMatrix.needsUpdate = true;
    const { render } = this, antes = render.getRenderTarget(), sombras = render.shadowMap.needsUpdate; render.shadowMap.needsUpdate = false;
    render.setRenderTarget(this.destino); render.render(this.escena, this.camara); render.setRenderTarget(antes);
    render.shadowMap.needsUpdate = sombras; ENTORNO_U.entoMapa.value = this.destino.texture;
  }
}
