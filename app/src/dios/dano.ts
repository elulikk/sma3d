import * as T from 'three';
import { compartir } from '../compartido';
import { dentroDe } from '../relieve';
import { Celdas } from './formas';
import { ROTO_CORTE, ROTO_GLSL, ROTO_U } from '../rotura';

/**
 * Lo destruido no se borra de ningún lado: una imagen del pueblo visto desde arriba dice dónde ya no queda nada en pie (rojo) y qué está quemado (verde), y el
 * sombreador de cada material la mira. Así da lo mismo una casa que mil, y reconstruir es limpiar la imagen.
 * Nada de esto existe hasta prender el modo dios: va en los pedazos de three que solo se compilan con un plano de corte (NUM_CLIPPING_PLANES), y prenderlo es
 * poner uno que no corta nada. El suelo (DANO_SUELO) no se borra, salvo adentro de un cráter; ahí las quemaduras van en una lista, porque el terreno ya usa las
 * 16 texturas que entran. Lo que lleva DANO_NO no se toca nunca. En los sombreadores, `dano`.
 */
const LADO = 8192, CRATERES = 16, QUEMADURAS = 40; // LADO: metros que abarca la imagen
const vacia = new T.DataTexture(new Uint8Array(4), 1, 1); vacia.needsUpdate = true;
const lista = (n: number) => ({ value: Array.from({ length: n }, () => new T.Vector4(0, 0, 0, 0)) });
export const DANO_U = {
  danoMapa: { value: vacia as T.Texture }, danoZona: { value: new T.Vector4(0, 0, LADO, 0) }, // esquina, lado, si hay algo
  danoCrater: lista(CRATERES), danoSuelo: lista(QUEMADURAS), danoCuantos: { value: new T.Vector2() },
  danoTiembla: { value: new T.Vector4() }, // de dónde sale el temblor, metros que sacude, reloj
};
const MIRAR = `
  uniform sampler2D danoMapa; uniform vec4 danoZona;
  vec2 danoEn(vec2 p){ vec2 u = (p - danoZona.xy) / danoZona.z; return danoZona.w < .5 || min(u.x, u.y) < 0. || max(u.x, u.y) > 1. ? vec2(0.) : textureLod(danoMapa, u, 0.).rg; }`;
// Lo que va repetido (árboles, bancos, faroles) se decide por el pie: desaparece entero
const DONDE = `
  #if defined( DANO_PIE )
    vDano = DANO_PIE.xz;
  #elif defined( USE_INSTANCING )
    vDano = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xz;
  #else
    vDano = danoMundo.xz;
  #endif`;
const MUNDO = 'vec3 danoMundo = ((mvPosition.xyz - viewMatrix[3].xyz) * mat3(viewMatrix));';
// El punto que mira lo roto a golpes (rotura.ts)
const PUNTO = `
  #if defined( DANO_PIE )
    vRoto = DANO_PIE + vec3(0., .6, 0.); // el árbol entero, según su pie
  #elif defined( USE_INSTANCING )
    vRoto = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.)).xyz + vec3(0., .4, 0.);
  #else
    vRoto = danoMundo;
  #endif`;

/** Se llama una sola vez, con los demás retoques de render.ts. */
export function parcharDano() {
  const C = T.ShaderChunk as Record<string, string>, solo = (s: string) => `\n#if NUM_CLIPPING_PLANES > 0\n${s}\n#endif\n`; compartir(DANO_U); compartir(ROTO_U);
  C.clipping_planes_pars_vertex = solo('varying vec2 vDano; varying vec3 vRoto; uniform vec4 danoTiembla;');
  C.clipping_planes_vertex = solo(`${MUNDO}${DONDE}${PUNTO}
    #ifndef DANO_NO
    if (danoTiembla.z > 0.) { // la onda corre por el suelo y levanta todo lo que tiene encima
      float danoD = distance(danoMundo.xz, danoTiembla.xy);
      mvPosition.xyz += viewMatrix[1].xyz * danoTiembla.z * sin(danoD * .05 - danoTiembla.w * 8.) * smoothstep(3500., 0., danoD); gl_Position = projectionMatrix * mvPosition;
    }
    #endif`);
  C.clipping_planes_pars_fragment = solo(`varying vec2 vDano; varying vec3 vRoto; float danoQuema = 0.;
    #ifndef DANO_NO
      #ifdef DANO_SUELO
      uniform vec4 danoCrater[${CRATERES}], danoSuelo[${QUEMADURAS}]; uniform vec2 danoCuantos;
      #else
      ${MIRAR}
      ${ROTO_GLSL}
      #endif
    #endif`);
  C.clipping_planes_fragment = solo(`
    #ifndef DANO_NO
      #ifdef DANO_SUELO
      bool danoFuera = false; for (int i = 0; i < ${CRATERES}; i++) { if (float(i) >= danoCuantos.x) break; danoFuera = danoFuera || distance(vDano, danoCrater[i].xy) < danoCrater[i].z; } if (danoFuera) discard;
      if (danoCuantos.y > 0.) {
        float danoR = sin(vDano.x * .31 + sin(vDano.y * .17) * 2.) * sin(vDano.y * .27 + sin(vDano.x * .13) * 2.) * .13 + sin(vDano.x * 1.3) * sin(vDano.y * 1.1) * .05;
        for (int i = 0; i < ${QUEMADURAS}; i++) { if (float(i) >= danoCuantos.y) break; vec4 q = danoSuelo[i]; float d = distance(vDano, q.xy) / q.z; if (d < 1.2) danoQuema = max(danoQuema, q.w * (1. - smoothstep(.45, 1., d + danoR))); }
      }
      #else
      vec2 danoHay = danoEn(vDano); if (danoHay.x > .5) discard; danoQuema = danoHay.y;
      ${ROTO_CORTE}
      #endif
    #endif`);
  C.lights_lambert_fragment = solo('diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.017, .014, .012) + diffuseColor.rgb * .06, danoQuema);') + C.lights_lambert_fragment;
  // Los mapas de sombra se dibujan siempre sin planos de corte: van aparte
  const h = T.ShaderLib.depth, poner = (s: string, donde: string, que: string) => { if (!s.includes(donde)) throw new Error('three cambió el sombreador de profundidad: revisar dano.ts'); return s.replace(donde, `${donde}\n${que}`); };
  h.uniforms.danoHondo = { value: 0 }; // la señal para compartido.ts
  h.vertexShader = poner(poner(h.vertexShader, '#include <clipping_planes_pars_vertex>', 'varying vec2 vDano; varying vec3 vRoto;'), '#include <clipping_planes_vertex>', `{ ${MUNDO}${DONDE}${PUNTO}\n }`);
  h.fragmentShader = poner(poner(h.fragmentShader, '#include <clipping_planes_pars_fragment>', `varying vec2 vDano; varying vec3 vRoto; ${MIRAR}\n${ROTO_GLSL}`), '#include <clipping_planes_fragment>', 'if (danoZona.w > .5 && danoEn(vDano).x > .5) discard; { vec4 r = rotoEn(vRoto); float h = vRoto.y - rotoZona.w; if (h > r.x && h < r.y) discard; }');
}
/** Marca un material: es suelo, o no se toca. */
export function marcar(m: T.Material | T.Material[], cual: 'DANO_SUELO' | 'DANO_NO') { for (const q of Array.isArray(m) ? m : [m]) if (!q.defines || !(cual in q.defines)) { q.defines = { ...q.defines, [cual]: '' }; q.needsUpdate = true; } }
export const intocable = (g: T.Object3D) => g.traverse((o) => { const m = (o as T.Mesh).material; if (m) marcar(m, 'DANO_NO'); });

export class Dano {
  activo = false; readonly celdas = new Celdas(); /** Se anda en auto: los recortes quedan puestos aunque se guarde el modo dios. */ golpes = false;
  private destino?: T.WebGLRenderTarget; private todo: number[] = []; private hechos = 0; private centro?: [number, number]; private quemado: T.Vector4[] = []; private ojo = [NaN, NaN];
  private escena = new T.Scene(); private camara = new T.Camera(); private malla: T.Mesh;
  private planos = [new T.Plane(new T.Vector3(0, 1, 0), 1e7)];

  constructor(private render: T.WebGLRenderer) {
    this.malla = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({
      uniforms: { danoZona: DANO_U.danoZona }, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.MaxEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor,
      vertexShader: 'uniform vec4 danoZona; varying vec2 v; void main(){ v = uv; gl_Position = vec4((position.xz - danoZona.xy) / danoZona.z * 2. - 1., 0., 1.); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor = vec4(v.x, min(1., v.y * 1.6), 0., 1.); }',
    })); this.malla.frustumCulled = false; this.escena.add(this.malla);
  }
  /** Todos los sombreadores cambian: ver `sello` en render.ts. */
  prender(si: boolean) { this.activo = si; this.render.clippingPlanes = si || ROTO_U.rotoZona.value.z > 0 || this.golpes ? this.planos : []; if (!si) this.borrar(); }

  /** Borra lo que esté en pie en un círculo de borde desparejo, y quema hasta `quema` metros. */
  circulo(x: number, z: number, arrasa: number, quema = 0, anotar = true) {
    this.ubicar(x, z); const n = 36, fase = x * 0.7 + z * 0.3, o = this.todo;
    const abanico = (r: number, c: [number, number], b: [number, number], ruge: number) => {
      const p = (k: number) => { const a = (k / n) * Math.PI * 2, q = r * (1 + ruge * Math.sin(a * 5 + fase) * Math.sin(a * 3 + fase * 2)); return [x + Math.cos(a) * q, z + Math.sin(a) * q]; };
      for (let k = 0; k < n; k++) { const [ax, az] = p(k), [bx, bz] = p((k + 1) % n); o.push(x, z, ...c, ax, az, ...b, bx, bz, ...b); }
    };
    if (arrasa > 0) { abanico(arrasa, [1, 0], [1, 0], 0.07); if (anotar) this.celdas.circulo(x, z, arrasa); }
    if (quema > 0) { abanico(quema, [0, 1], [0, 0], 0); this.quemar(x, z, quema); }
  }
  /** Borra un cuadrado: lo que va tapando la lava. */
  cuadrado(x: number, z: number, l: number) { this.ubicar(x, z); const a = x - l / 2, b = x + l / 2, c = z - l / 2, d = z + l / 2; this.todo.push(a, c, 1, 0, a, d, 1, 0, b, c, 1, 0, b, c, 1, 0, a, d, 1, 0, b, d, 1, 0); this.celdas.circulo(x, z, l * 0.6); }
  /** Borra un edificio entero. `anillo`: su contorno, (este, norte). */
  edificio(anillo: number[]) {
    const pts: T.Vector2[] = []; let cx = 0, cy = 0; const n = anillo.length / 2; for (let i = 0; i < n; i++) { cx += anillo[i * 2] / n; cy += anillo[i * 2 + 1] / n; }
    this.ubicar(cx, -cy);
    for (let i = 0; i < n; i++) { const x = anillo[i * 2], y = anillo[i * 2 + 1], d = Math.hypot(x - cx, y - cy) || 1; pts.push(new T.Vector2(x + ((x - cx) / d) * 1.3, y + ((y - cy) / d) * 1.3)); } // con el alero
    for (const f of T.ShapeUtils.triangulateShape(pts, [])) for (const k of f) this.todo.push(pts[k].x, -pts[k].y, 1, 0);
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    for (let x = Math.min(...xs); x <= Math.max(...xs) + 2; x += 2) for (let y = Math.min(...ys); y <= Math.max(...ys) + 2; y += 2) if (dentroDe([anillo], x, y)) this.celdas.punto(x, -y);
  }
  private quemar(x: number, z: number, r: number) {
    const cerca = this.quemado.find((q) => Math.hypot(q.x - x, q.y - z) < Math.max(q.z, r) * 0.25); // las que casi coinciden son una sola
    if (cerca) cerca.z = Math.max(cerca.z, r); else this.quemado.push(new T.Vector4(x, z, r, 0.93)); this.ojo[0] = NaN;
  }
  /** Saca el suelo de adentro de un círculo: lo reemplaza la malla del cráter. Devuelve false si no entran más. */
  crater(x: number, z: number, r: number) { const u = DANO_U.danoCuantos.value; if (u.x >= CRATERES) return false; DANO_U.danoCrater.value[u.x++].set(x, z, r, 0); return true; }
  get lleno() { return DANO_U.danoCuantos.value.x >= CRATERES; }
  get hay() { return this.todo.length > 0; }

  private ubicar(x: number, z: number) {
    if (this.centro && Math.max(Math.abs(x - this.centro[0]), Math.abs(z - this.centro[1])) < LADO / 2 - 600) return;
    this.centro = [x, z]; DANO_U.danoZona.value.set(x - LADO / 2, z - LADO / 2, LADO, 1); this.hechos = -1;
  }
  /** Una vez por cuadro, antes de dibujar: pasa lo nuevo a la imagen. Devuelve si algo dejó de dar sombra. */
  volcar(x: number, z: number): boolean {
    if (!this.activo) return false;
    if (!(Math.hypot(x - this.ojo[0], z - this.ojo[1]) < 60)) { // las quemaduras que más se ven desde acá
      this.ojo = [x, z]; const l = this.quemado.length > QUEMADURAS ? [...this.quemado].sort((a, b) => b.z / (Math.hypot(b.x - x, b.y - z) + 80) - a.z / (Math.hypot(a.x - x, a.y - z) + 80)).slice(0, QUEMADURAS) : this.quemado;
      l.forEach((q, i) => DANO_U.danoSuelo.value[i].copy(q)); DANO_U.danoCuantos.value.y = l.length;
    }
    if (this.hechos === this.todo.length) return false;
    const { render } = this, entera = this.hechos < 0 || !this.destino, desde = entera ? 0 : this.hechos, v = this.todo, n = (v.length - desde) / 4, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    if (!this.destino) { const px = matchMedia('(pointer:coarse)').matches ? 2048 : 4096; this.destino = new T.WebGLRenderTarget(px, px, { format: T.RGFormat, depthBuffer: false }); DANO_U.danoMapa.value = this.destino.texture; }
    for (let i = 0; i < n; i++) { const o = desde + i * 4; pos[i * 3] = v[o]; pos[i * 3 + 2] = v[o + 1]; uv[i * 2] = v[o + 2]; uv[i * 2 + 1] = v[o + 3]; }
    this.malla.geometry.dispose(); const g = (this.malla.geometry = new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const antes = render.getRenderTarget(), sombras = render.shadowMap.needsUpdate, limpia = render.autoClear, fondo = render.getClearAlpha(), color = render.getClearColor(new T.Color()); render.shadowMap.needsUpdate = false; render.autoClear = false;
    render.setRenderTarget(this.destino); if (entera) { render.setClearColor(0, 0); render.clear(); render.setClearColor(color, fondo); }
    if (n) render.render(this.escena, this.camara);
    render.setRenderTarget(antes); render.autoClear = limpia; render.shadowMap.needsUpdate = sombras; this.hechos = v.length; return true;
  }
  /** Todo como estaba. */
  borrar() {
    this.todo = []; this.quemado = []; this.celdas.borrar(); this.centro = undefined; this.hechos = 0; this.destino?.dispose(); this.destino = undefined;
    DANO_U.danoMapa.value = vacia; DANO_U.danoZona.value.w = 0; DANO_U.danoCuantos.value.set(0, 0); DANO_U.danoTiembla.value.z = 0;
  }
}
