import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { cola, traer } from './cola';

/**
 * Nada se dibuja hasta que su sombreador está compilado y sus texturas están en la placa. Dibujar algo nuevo sin esto frena la imagen hasta
 * que la placa termina: de décimas a segundos. Acá se piden por adelantado, compilan en paralelo, y mientras tanto el objeto se saltea o
 * sigue con el material que tenía.
 */
type Estado = 'espera' | true;
interface Programa { isReady(): boolean; getUniforms?(): unknown }
interface Falta { obj: T.Object3D; mat: T.Material; esc: T.Object3D | null; cam: T.Camera; objetivo: T.WebGLRenderTarget | null; clave: string; ver: number; lados: Record<string, unknown> }
const LADOS = ['side', 'map', 'alphaMap', 'alphaTest'] as const; // three usa un mismo material de sombra para todos y le va cambiando esto

const bajandose = new WeakSet<T.Texture>();

export class Portero {
  /** Con la imagen tapada se saltean también los pases del posproceso. */
  tapado = false;
  /** Cuántas cosas se saltearon desde la última vez que se miró. */
  salteados = 0;
  /** Avisa que ya se puede dibujar algo que daba sombra y se había salteado. */
  alSombrear: () => void = () => {};
  total = 0; hechos = 0;
  private estados = new Map<T.Material, { ver: number; de: Map<string, Estado> }>();
  private faltas: Falta[] = []; private compilando: { f: Falta; p: Programa; desde: number }[] = [];
  private ultimo = new WeakMap<T.Object3D, T.Material>();
  private sello = '';
  private props: { get(o: object): any };
  private subiendo = new Set<T.Texture>();

  /** `objetivo`: dónde se dibuja la escena, porque de eso depende el sombreador. */
  constructor(private render: T.WebGLRenderer, private escena: T.Scene, private camara: T.Camera, private objetivo: () => T.WebGLRenderTarget | null) {
    this.props = (render as any).properties;
    const dibujar = render.renderBufferDirect.bind(render);
    render.renderBufferDirect = (cam, esc, geo, mat, obj, grupo) => {
      const e = esc as unknown as T.Object3D | null;
      if (e === this.escena || e === null || (this.tapado && !(e as T.Scene).isScene)) {
        if (!this.apto(mat, obj, e, cam)) {
          this.salteados++; const antes = this.ultimo.get(obj);
          if (e && antes && antes !== mat && this.listo(antes, obj, e)) dibujar(cam, esc, geo, antes, obj, grupo);
          return;
        }
        if (e && this.ultimo.get(obj) !== mat) this.ultimo.set(obj, mat);
      }
      dibujar(cam, esc, geo, mat, obj, grupo);
    };
  }

  /** Antes de cada cuadro. Si cambian las luces, la bruma o a dónde se dibuja, cambian todos los sombreadores. */
  empezar(sello: string) { if (sello !== this.sello) { this.sello = sello; this.estados.clear(); this.faltas = []; } this.salteados = 0; }

  private clave(m: T.Material, o: T.Object3D, esc: T.Object3D | null) {
    const i = o as any; let n = (i.isInstancedMesh ? 1 : 0) + (i.isBatchedMesh ? 2 : 0) + (i.instanceColor ? 4 : 0) + (i._colorsTexture ? 8 : 0);
    if (esc) return n ? 'e' + n : 'e';
    const d = m as T.MeshDepthMaterial; n += (d.side as number) * 16 + (d.map ? 64 : 0) + (d.alphaMap ? 128 : 0) + (d.alphaTest > 0 ? 256 : 0); return 's' + n;
  }
  /** Los transparentes de dos caras cambian de versión en cada cuadro: three los dibuja en dos pasadas, y mientras tanto les cambia de qué lado son. */
  private version(m: T.Material) { if (m.transparent && m.side === T.DoubleSide && !m.forceSinglePass) this.dobles.add(m); return this.dobles.has(m) ? -1 : m.version; }
  private dobles = new WeakSet<T.Material>();
  private listo(m: T.Material, o: T.Object3D, esc: T.Object3D | null) { const e = this.estados.get(m); return !!e && e.ver === this.version(m) && e.de.get(this.clave(m, o, esc)) === true; }

  private apto(mat: T.Material, obj: T.Object3D, esc: T.Object3D | null, cam: T.Camera, objetivo?: T.WebGLRenderTarget | null) {
    const ver = this.version(mat), clave = this.clave(mat, obj, esc); let e = this.estados.get(mat);
    if (!e || e.ver !== ver) this.estados.set(mat, (e = { ver, de: new Map() }));
    const s = e.de.get(clave); if (s === true) return true;
    if (s === undefined) {
      e.de.set(clave, 'espera'); this.total++;
      this.faltas.push({ obj, mat, esc, cam, objetivo: objetivo === undefined ? this.render.getRenderTarget() : objetivo, clave, ver, lados: Object.fromEntries(LADOS.map((l) => [l, (mat as any)[l]])) });
    }
    return false;
  }

  /** Pide lo que haga falta para dibujar un grupo que todavía no está en la escena. Devuelve si ya está todo. */
  preparar(grupos: Iterable<T.Object3D>): boolean {
    let bien = true; const t = this.objetivo();
    for (const g of grupos) g.traverse((o) => {
      const m = (o as T.Mesh).material; if (!m || !(o as T.Mesh).isMesh) return;
      for (const q of Array.isArray(m) ? m : [m]) if (!this.apto(q, o, this.escena, this.camara, t)) bien = false;
    });
    return bien;
  }
  /** Todo lo visible, esté o no a la vista: para no encontrárselo recién al girar. */
  recorrer() {
    const t = this.objetivo(), ver = (o: T.Object3D) => {
      if (!o.visible) return;
      const m = (o as T.Mesh).isMesh && (o as T.Mesh).material; if (m) for (const q of Array.isArray(m) ? m : [m]) if (q.visible) this.apto(q, o, this.escena, this.camara, t);
      for (const h of o.children) ver(h);
    };
    ver(this.escena);
  }

  /** Después de cada cuadro: pide de a poco los sombreadores que faltaron y da por listos los que terminaron. */
  seguir() {
    while (this.faltas.length && cola.turno()) {
      const f = this.faltas.shift()!; if (this.estados.get(f.mat)?.de.get(f.clave) !== 'espera' || this.version(f.mat) !== f.ver) continue; // ya no hace falta
      this.compilar(f);
    }
    if (!this.compilando.length) return;
    let sombra = false; const ahora = performance.now();
    this.compilando = this.compilando.filter(({ f, p, desde }) => {
      if (!p.isReady() && ahora - desde < 30000) return true;
      const e = this.estados.get(f.mat); if (!e || e.ver !== f.ver) return false;
      if (this.texturas(f.mat)) return true; // compiló, pero le falta alguna textura
      if (this.tapado) p.getUniforms?.(); // la primera vez frena hasta que la placa contesta: mejor ahora que en el primer dibujo
      e.de.set(f.clave, true); this.hechos++; if (!f.esc) sombra = true;
      return false;
    });
    if (sombra) this.alSombrear();
  }
  get faltan() { return this.faltas.length + this.compilando.length + this.subiendo.size; }

  private compilar(f: Falta) {
    const { render, escena } = this, { mat, obj } = f, m = mat as any, antes = render.getRenderTarget(), eran = LADOS.map((l) => m[l]), { fog, environment } = escena, cortes = render.clippingPlanes;
    const uno = Object.create(obj, { material: { value: mat } }), falso = { traverse: (fn: (o: unknown) => void) => fn(uno), traverseVisible: () => {} };
    if (!f.esc) { LADOS.forEach((l) => { m[l] = f.lados[l]; }); escena.fog = null; escena.environment = null; render.clippingPlanes = []; } // los mapas de sombra se dibujan sin escena
    render.setRenderTarget(f.objetivo);
    try { render.compile(falso as unknown as T.Object3D, f.cam, (f.esc ?? escena) as T.Scene); } catch (e) { console.warn('sombreador', mat.name || mat.type, e); }
    render.setRenderTarget(antes);
    if (!f.esc) { LADOS.forEach((l, i) => { m[l] = eran[i]; }); escena.fog = fog; escena.environment = environment; render.clippingPlanes = cortes; }
    const p = this.props.get(mat).currentProgram as Programa | undefined;
    this.compilando.push({ f, p: p ?? { isReady: () => true }, desde: performance.now() });
  }

  /** Sube de a una las texturas que le falten a un material. Devuelve si hay que esperar. */
  private texturas(mat: T.Material): boolean {
    let falta = false; const u = this.props.get(mat).uniforms as Record<string, T.IUniform> | undefined;
    const ver = (t: unknown, propia: boolean) => {
      if (!(t instanceof T.Texture) || t.isRenderTargetTexture || (t as any).isDepthTexture) return;
      if (this.subiendo.has(t) || (propia && bajandose.has(t))) { falta = true; return; }
      if (t.version > 0 && this.props.get(t).__version !== t.version && t.image && (t.image as any).complete !== false) { falta = true; void this.subir(t); }
    };
    for (const v of Object.values(mat)) ver(v, true); if (u) for (const v of Object.values(u)) ver(v?.value, false);
    return falta;
  }
  /** Sube una textura cuando le toque. */
  subir(t: T.Texture) { this.subiendo.add(t); return cola.hacer(-1, () => { this.subiendo.delete(t); this.render.initTexture(t); }); }
}

let portero: Portero | undefined;
/** Pone al portero y hace que las imágenes de las texturas se abran fuera del hilo principal y lleguen a la placa de a una. */
export function ponerPortero(...[render, ...resto]: ConstructorParameters<typeof Portero>) {
  render.debug.checkShaderErrors = import.meta.env.DEV; // revisar errores obliga a esperar a cada uno
  return (portero = new Portero(render, ...resto));
}

/** Imágenes y modelos que se están bajando. */
export const imagenes = { faltan: 0 };
/** Baja una imagen, la abre fuera del hilo principal y la sube a la placa cuando le toca. Recién ahí la textura la muestra. */
export async function llenar(t: T.Texture<any>, url: string) {
  bajandose.add(t); imagenes.faltan++;
  try {
    const b = await traer(url), girar = t.flipY;
    try { t.image = await createImageBitmap(b, { imageOrientation: girar ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t.flipY = false; } // ya viene dada vuelta
    catch { const u = URL.createObjectURL(b); try { t.image = await new T.ImageLoader().loadAsync(u); } finally { URL.revokeObjectURL(u); } } // navegador que no sabe
    t.needsUpdate = true; await portero?.subir(t);
  } finally { bajandose.delete(t); imagenes.faltan--; }
}
/** Hace que todos los `TextureLoader` de la app usen `llenar`, y cuenta los modelos que se están bajando: la pantalla de carga los espera. */
export function abrirAparte() {
  const bajar = GLTFLoader.prototype.load;
  GLTFLoader.prototype.load = function (url, bien, avance, mal) {
    imagenes.faltan++;
    bajar.call(this, url, (g) => { imagenes.faltan--; bien(g); }, avance, (e) => { imagenes.faltan--; mal?.(e); });
  };
  T.TextureLoader.prototype.load = function (url, bien, _avance, mal) { const t = new T.Texture<any>(); llenar(t, this.path + url).then(() => bien?.(t), (e) => mal?.(e)); return t; };
}
