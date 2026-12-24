import * as T from 'three';
import type { Relieve } from './relieve';
import { VIENTO_GLSL } from './viento';

/**
 * Una imagen chica de lo que hay alrededor del que mira, vista desde arriba, para dos cosas que si no costarían carísimo:
 * - verde: dónde da sombra una copa y cuánto se dobla ahí. Rehacer el mapa de sombras en cada cuadro no se puede (3 a 5 ms); en cambio, el
 *   sombreador corre la lectura del mapa lo que se movió la copa. Se guarda siguiendo el rayo de sol hasta el nivel del piso.
 * - rojo: a qué altura está lo más alto (ver clima.ts).
 * Se rehace al desplazarse o si cambió lo que da sombra. En los sombreadores, `ento`.
 *
 * En la misma textura (no entra otra: el terreno ya usa las 16) van, si el sol se mueve, dos capas más con la sombra de los cerros: ver `cerros`.
 */
const RADIO = 64, LADO = 1024, PASO = 12;
/** Metros que se le suman a la altura guardada, para que no haya negativos. */
export const ENTORNO_ALTURA = 60;
const nada = new T.DataTexture(new Uint8Array(4), 1, 1); nada.needsUpdate = true;
export const ENTORNO_U = {
  entoMapa: { value: nada as T.Texture }, entoCentro: { value: new T.Vector4(0, 0, 0, RADIO) }, // este, altura del piso, sur, radio
  entoEscala: { value: 1 }, // qué parte de la textura ocupa lo de alrededor
  horaCerros: { value: new T.Vector4() }, horaMapa: { value: new T.Vector4(0, 0, 1, 0) }, // capa, mezcla entre los dos rumbos, tangente del alto del sol, si vale; esquina y lado del mapa
};
export const ENTORNO_GLSL = `
  uniform sampler2D entoMapa; uniform vec4 entoCentro, horaCerros, horaMapa; uniform float entoEscala;
  vec2 entoUv(vec2 u){ return vec2(u.x * .5 + .5, (.5 - u.y * .5) * entoEscala); } // \`u\`: de -1 a 1
  // Cuánto del sol asoma sobre los cerros en el punto \`p\` (este, sur)
  float horaCerro(vec2 p){
    if (horaCerros.w < .5) return 1.;
    vec2 u = clamp((p - horaMapa.xy) / horaMapa.z, .0006, .9994), h = textureLod(entoMapa, vec2(u.x, (u.y + horaCerros.x) / 3.), 0.).rg; float a = .0065 * (1. + horaCerros.z * horaCerros.z);
    return smoothstep(-a, a, horaCerros.z - mix(h.r, h.g, horaCerros.y));
  }`;

const texturas = new WeakMap<object, T.DataTexture>();
/** Las alturas del relieve como textura, desde 640 m: cerca del lago es donde hace falta precisión. */
export function texturaAlturas(r: Pick<Relieve, 'h' | 'n'>) {
  let t = texturas.get(r); if (t) return t;
  t = new T.DataTexture(Uint16Array.from(r.h, (v) => T.DataUtils.toHalfFloat(v - 640)), r.n, r.n, T.RedFormat, T.HalfFloatType);
  t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; texturas.set(r, t); return t;
}
const PASO_RUMBO = 0.052, FRANJAS = 32; // 3 grados

/** Una copa: dónde está el pie, alto, radio y cuánto cede. */
export type Copa = [x: number, y: number, z: number, alto: number, radio: number, cede: number];

export class Entorno {
  /** Las copas a menos de `d` metros. */
  copas: (x: number, z: number, d: number, ver: (c: Copa) => void) => void = () => {};
  /** Si hace falta la parte de las copas. */
  conCopas = false;
  /** Lo que puede hacer de techo o de piso, y si hace falta saberlo. */
  techos: () => T.Object3D[] = () => []; conTechos = false;
  /** Si hace falta la sombra de los cerros, y el relieve de donde sale. */
  conCerros = false; relieve?: Relieve;
  private franja?: { escena: T.Scene; u: Record<string, T.IUniform> }; private rumbo = 0; private capa = 1; private hechas = 0; private listos = false;
  private destino?: T.WebGLRenderTarget; private vieja = true; private cuando = 0; private tenia = '';
  private camara = new T.OrthographicCamera(-RADIO, RADIO, RADIO, -RADIO, 1, 400); private arriba = new T.Scene();
  private escena = new T.Scene(); private discos: T.InstancedMesh;

  constructor(private render: T.WebGLRenderer, private sol: T.Vector3) {
    const m = new T.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, side: T.DoubleSide,
      vertexShader: `${VIENTO_GLSL} varying vec2 vU; varying float vC; void main(){ vU = position.xy; vC = vienDobla(instanceMatrix[2].x, instanceMatrix[2].y); gl_Position = vec4((instanceMatrix[3].xy + position.xy * instanceMatrix[0].x) * vec2(1., -1.) / ${RADIO}., 0., 1.); }`,
      fragmentShader: 'varying vec2 vU; varying float vC; void main(){ gl_FragColor = vec4(0., vC * smoothstep(1., .72, length(vU)), 0., 1.); }',
    });
    this.discos = new T.InstancedMesh(new T.PlaneGeometry(2, 2), m, 1200); this.discos.frustumCulled = false; this.escena.add(this.discos); this.escena.matrixWorldAutoUpdate = this.arriba.matrixWorldAutoUpdate = false;
    this.arriba.overrideMaterial = new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: { entoCentro: ENTORNO_U.entoCentro },
      vertexShader: `#include <common>
        #include <batching_pars_vertex>
        varying float vY; uniform vec4 entoCentro;
        void main(){
          vec4 q = vec4(position, 1.);
          #ifdef USE_BATCHING
          q = getBatchingMatrix(getIndirectIndex(gl_DrawID)) * q;
          #endif
          #ifdef USE_INSTANCING
          q = instanceMatrix * q;
          #endif
          q = modelMatrix * q; vY = q.y - entoCentro.y; gl_Position = projectionMatrix * viewMatrix * q;
        }`,
      fragmentShader: `varying float vY; void main(){ gl_FragColor = vec4(max(0., vY + ${ENTORNO_ALTURA}.), 0., 0., 1.); }`,
    });
    this.camara.up.set(0, 0, -1);
  }

  /** Cambió algo de lo que hay alrededor. */
  envejecer() { this.vieja = true; }

  /**
   * Sombra de los cerros en todo el mapa. Por cada punto no se guarda si hay sol, sino a qué altura está el horizonte hacia el rumbo del sol: con
   * eso alcanza comparar para que la línea de sombra avance lisa en cada cuadro. Cada capa tiene dos rumbos separados 3°, y en el medio se mezclan;
   * mientras tanto se arma la que sigue de a franjas, que empieza donde termina esta: al cambiar no se nota. Acá el sol siempre gira hacia la izquierda.
   */
  private cerros() {
    const { x, y, z } = this.sol, a = Math.atan2(x, -z), falta = Math.atan2(Math.sin(this.rumbo - a), Math.cos(this.rumbo - a)); let va = falta;
    if (!this.listos || falta < -0.002 || falta > PASO_RUMBO * 2) { this.rumbo = a; this.hechas = 0; va = 0; this.franjas(this.capa, a, 0, FRANJAS); this.listos = true; }
    else {
      const quiere = Math.min(FRANJAS, Math.ceil((falta / PASO_RUMBO) * FRANJAS * 1.3)), tope = falta >= PASO_RUMBO ? FRANJAS : Math.min(quiere, this.hechas + 3);
      if (tope > this.hechas) { this.franjas(3 - this.capa, this.rumbo - PASO_RUMBO, this.hechas, tope); this.hechas = tope; }
      if (falta >= PASO_RUMBO) { this.capa = 3 - this.capa; this.rumbo -= PASO_RUMBO; this.hechas = 0; va = falta - PASO_RUMBO; }
    }
    ENTORNO_U.horaCerros.value.set(this.capa, Math.min(1, Math.max(0, va / PASO_RUMBO)), y / Math.max(Math.hypot(x, z), 1e-3), 1);
  }
  private franjas(capa: number, rumbo: number, desde: number, hasta: number) {
    const r = this.relieve!, d = this.destino!;
    if (!this.franja) {
      const u = { tAlt: { value: texturaAlturas(r) }, zona: { value: new T.Vector4(r.x0, r.z0, r.lado, r.n) }, rumbos: { value: new T.Vector4() }, capa: { value: 0 } }, escena = new T.Scene();
      const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, blending: T.NoBlending, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `
        uniform highp sampler2D tAlt; uniform vec4 zona, rumbos; uniform float capa;
        float cota(vec2 p){ return textureLod(tAlt, ((p - zona.xy) / zona.z * (zona.w - 1.) + .5) / zona.w, 0.).r; }
        float horizonte(vec2 p, float y, vec2 d){
          float t = -.02, s = 45.;
          for (int i = 0; i < 140; i++) { vec2 q = p + d * s, b = q - zona.xy; if (min(b.x, b.y) < 0. || max(b.x, b.y) > zona.z) break; t = max(t, (cota(q) - y - s * s * 6.77e-8) / s); s += max(38., s * .034); }
          return t;
        }
        void main(){ vec2 p = zona.xy + (gl_FragCoord.xy - vec2(0., capa * ${LADO}.)) / ${LADO}. * zona.z; float y = cota(p) + 2.; gl_FragColor = vec4(horizonte(p, y, rumbos.xy), horizonte(p, y, rumbos.zw), 0., 1.); }` }));
      m.frustumCulled = false; escena.add(m); this.franja = { escena, u }; ENTORNO_U.horaMapa.value.set(r.x0, r.z0, r.lado, 0);
    }
    const { escena, u } = this.franja, b = rumbo - PASO_RUMBO; (u.rumbos.value as T.Vector4).set(Math.sin(rumbo), -Math.cos(rumbo), Math.sin(b), -Math.cos(b)); u.capa.value = capa;
    d.viewport.set(0, capa * LADO, LADO, LADO); d.scissor.set(0, capa * LADO + (desde * LADO) / FRANJAS, LADO, ((hasta - desde) * LADO) / FRANJAS); this.aparte(() => this.render.render(escena, this.camara));
  }
  /** Dibuja en la textura sin tocar nada de la imagen ni de las sombras. */
  private aparte(dibujar: () => void) {
    const { render } = this, antes = render.getRenderTarget(), sombras = render.shadowMap.needsUpdate, limpia = render.autoClear; render.shadowMap.needsUpdate = false;
    render.setRenderTarget(this.destino!); render.autoClear = false; dibujar(); render.autoClear = limpia; render.setRenderTarget(antes); render.shadowMap.needsUpdate = sombras;
  }

  /** Una vez por cuadro, antes de dibujar. */
  seguir(x: number, piso: number, z: number, alto: number) {
    const c = ENTORNO_U.entoCentro.value, cerros = this.conCerros && !!this.relieve, hace = (this.conCopas || this.conTechos) && alto < 60, tiene = `${this.conCopas}${this.conTechos}`; if (tiene !== this.tenia) { this.tenia = tiene; this.vieja = true; this.cuando = 99; }
    this.cuando++; ENTORNO_U.horaCerros.value.w = 0; const filas = cerros ? 3 : 1;
    if (this.destino && ((!hace && !cerros) || this.destino.height !== LADO * filas)) { this.destino.dispose(); this.destino = undefined; ENTORNO_U.entoMapa.value = nada; this.vieja = true; this.cuando = 99; this.listos = false; }
    if (!hace && !cerros) return;
    if (!this.destino) { this.destino = new T.WebGLRenderTarget(LADO, LADO * filas, { type: T.HalfFloatType, format: T.RGFormat }); this.destino.scissorTest = true; ENTORNO_U.entoEscala.value = 1 / filas; ENTORNO_U.entoMapa.value = this.destino.texture; }
    if (cerros) this.cerros();
    if (!hace) { this.vieja = true; return; }
    if (Math.hypot(x - c.x, z - c.z) < PASO && Math.abs(piso - c.y) < 8 && !(this.vieja && this.cuando > 20)) return;
    this.cuando = 0; this.vieja = false; c.set(Math.round(x), piso, Math.round(z), RADIO);
    let n = 0; const m = new T.Matrix4(), e = m.elements, { sol } = this;
    if (this.conCopas) this.copas(c.x, c.z, RADIO * 1.6, ([px, py, pz, ha, ra, cede]) => {
      for (const [h, r] of [[0.12, 0.12], [0.28, 0.35], [0.45, 0.9], [0.65, 1.05], [0.85, 0.8]]) {
        if (n >= 1200) return;
        const y = py + ha * h - c.y, k = y / sol.y; // por el rayo de sol, hasta la altura del piso
        e.fill(0); e[0] = Math.max(ra * r * 1.3, 0.6); e[8] = ha * h; e[9] = cede; e[12] = px - sol.x * k - c.x; e[13] = pz - sol.z * k - c.z; e[15] = 1; this.discos.setMatrixAt(n++, m);
      }
    });
    this.discos.count = n; this.discos.instanceMatrix.needsUpdate = true;
    const { render } = this, d = this.destino; d.viewport.set(0, 0, LADO, LADO); d.scissor.set(0, 0, LADO, LADO);
    this.aparte(() => {
      render.clear();
      if (this.conTechos) {
        this.camara.position.set(c.x, c.y + 200, c.z); this.camara.lookAt(c.x, c.y, c.z); this.camara.updateMatrixWorld();
        this.arriba.children = this.techos(); render.render(this.arriba, this.camara); this.arriba.children = []; // siguen siendo de la escena: acá solo se miran
      }
      if (n) render.render(this.escena, this.camara);
    });
  }
}
