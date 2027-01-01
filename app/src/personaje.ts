import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { intocable } from './dios/dano';

declare const __VERSION__: string;
export const ALTO = 1.74;
/** Metros que avanza en una vuelta entera de cada animación, ya a su altura: así los pies no patinan. */
export const ZANCADA = { caminar: 1.4, correr: 2.9 };
const suave = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** Cuánto pesa cada animación según la velocidad, en m/s. Suman 1. */
export function pesosDeAndar(vel: number) {
  const anda = suave(vel / 1.2), corre = suave((vel - 2.4) / 2.6);
  return { quieto: 1 - anda, caminar: anda * (1 - corre), correr: anda * corre };
}

/**
 * La persona que se ve en tercera persona: «Adventurer», de Quaternius (CC0), ver herramientas/personaje.py.
 * Sirve para cualquier modo: se la pone en un lugar y se la anima al andar, o se le acomodan los huesos a mano
 * (`hueso`), para sentarla en una bici o montarla.
 */
export class Personaje {
  readonly grupo = new T.Group(); private cuerpo = new T.Group(); private sombra: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  private mezclador?: T.AnimationMixer; private acciones?: Record<'quieto' | 'caminar' | 'correr', T.AnimationAction>; private pedido?: Promise<void>;
  /** Hacia dónde mira, con la misma medida que `Jugador.giro`. */ rumbo = 0;
  private vel = 0; private paso = 0; private espera = 0; private aire = 0;

  constructor() {
    this.sombra = new T.Mesh(new T.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14,
      blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // ver render.ts: la transparencia de la imagen lleva otra cosa
      vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor = vec4(0., 0., 0., .55 * (1. - smoothstep(.15, 1., length(v)))); }' }));
    this.sombra.renderOrder = 7; this.sombra.position.y = 0.03; this.cuerpo.rotation.order = 'YXZ'; this.grupo.add(this.cuerpo, this.sombra); this.grupo.visible = false;
  }

  get hay() { return !!this.mezclador; }
  /** Montado en algo que ya tiene su sombra. */ sinSombra() { this.sombra.visible = false; }
  /** Se baja la primera vez que hace falta, y queda. */
  cargar(): Promise<void> {
    return (this.pedido ??= new GLTFLoader().loadAsync(`./texturas/personaje.glb?v=${__VERSION__}`).then(({ scene, animations }) => this.armar(scene, animations))
      .catch((e) => { this.pedido = undefined; throw e; }));
  }
  armar(modelo: T.Object3D, animaciones: T.AnimationClip[]) {
    const mate = new Map<string, T.Material>();
    modelo.traverse((m) => {
      if (!(m instanceof T.Mesh)) return; const de = m.material as T.MeshStandardMaterial;
      if (!mate.has(de.name)) mate.set(de.name, new T.MeshLambertMaterial({ color: de.color }));
      m.material = mate.get(de.name)!; m.receiveShadow = true; m.frustumCulled = false; // la caja de un cuerpo con huesos queda vieja
    });
    this.mezclador = new T.AnimationMixer(modelo);
    const accion = (n: string) => { const a = this.mezclador!.clipAction(T.AnimationClip.findByName(animaciones, n)!); a.play(); return a; };
    this.acciones = { quieto: accion('quieto'), caminar: accion('caminar'), correr: accion('correr') };
    // A su altura, medido parado
    this.animar(0, 0); this.mezclador.update(0); modelo.updateMatrixWorld(true);
    const caja = new T.Box3().setFromObject(modelo, true), k = ALTO / (caja.max.y - caja.min.y);
    modelo.scale.multiplyScalar(k); modelo.position.y -= caja.min.y * k;
    this.cuerpo.add(modelo); intocable(this.grupo);
  }

  /** Los pies en (x, y, z). `agachado`: 1 es parado del todo. `piso`: dónde va la sombra, si está en el aire. */
  poner(x: number, y: number, z: number, agachado = 1, piso = y) {
    this.grupo.position.set(x, y, z); this.cuerpo.rotation.y = this.rumbo + Math.PI; /* el modelo mira hacia +z */ this.cuerpo.scale.y = Math.min(1, Math.max(0.6, agachado));
    this.sombra.position.y = piso - y + 0.03;
  }
  /** Gira de a poco hacia ese rumbo. */
  girar(a: number, dt: number) { this.rumbo += Math.atan2(Math.sin(a - this.rumbo), Math.cos(a - this.rumbo)) * (1 - Math.exp(-dt * 12)); }

  /** Quieto, caminando o corriendo según la velocidad; en el aire queda con las piernas abiertas, como a media zancada. */
  animar(vel: number, dt: number, enAire = false) {
    const a = this.acciones; if (!a) return;
    this.aire += ((enAire ? 1 : 0) - this.aire) * (1 - Math.exp(-dt * 10));
    this.vel += (vel - this.vel) * (1 - Math.exp(-dt * 12)); this.espera += dt;
    const p = pesosDeAndar(this.vel), q = this.aire, anda = p.caminar + p.correr, zancada = anda ? (p.caminar * ZANCADA.caminar + p.correr * ZANCADA.correr) / anda : ZANCADA.caminar;
    if (!enAire) this.paso = (this.paso + (this.vel * dt) / zancada) % 1; // caminar y correr van al mismo paso: se pueden mezclar
    const poner = (x: T.AnimationAction, peso: number, fase: number) => { x.setEffectiveWeight(peso); x.time = fase * x.getClip().duration; };
    poner(a.quieto, p.quieto * (1 - q), (this.espera / a.quieto.getClip().duration) % 1);
    poner(a.caminar, p.caminar * (1 - q), this.paso);
    poner(a.correr, p.correr * (1 - q) + q, q > 0.5 ? 0.3 : this.paso);
    this.mezclador!.update(0);
  }

  /** Para acomodarlo a mano (sentado, colgado): mientras no se llame a `animar`, los huesos quedan como se dejen. */
  hueso(nombre: string) { return this.cuerpo.getObjectByName(nombre) as T.Bone | undefined; }
}
