import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJETOS, type Clave, type Objeto } from './desbloqueos';
import { intocable } from './dios/dano';

declare const __VERSION__: string;
const ALTO = 45;

export interface Sitio extends Objeto { x: number; z: number; /** Ya se le buscó un lugar libre, con el pueblo cargado ahí. */ puesto: boolean }

/** Un haz de luz y un aro en el piso sobre cada objeto sin encontrar, para verlo de lejos. Y el paracaídas, que no tiene otra cosa que lo muestre. */
export class Objetos {
  readonly grupo = new T.Group();
  readonly sitios: Sitio[] = OBJETOS.map((o) => ({ ...o, x: o.en[0], z: -o.en[1], puesto: false }));
  private faros = new Map<Clave, T.Group>(); private vela = new T.Group(); private pedida = false;

  constructor(private suelo: (x: number, z: number) => number) {
    const haz = new T.CylinderGeometry(0.22, 0.34, ALTO, 10, 1, true).translate(0, ALTO / 2, 0), n = haz.attributes.position.count, color = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = 1 - haz.attributes.position.getY(i) / ALTO; color.set([1.6 * k, 0.9 * k, 0.25 * k], i * 3); } // se apaga hacia arriba (suma luz: negro es nada)
    haz.setAttribute('color', new T.BufferAttribute(color, 3));
    const luz = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, fog: false }; // en dos pasadas, el portero (portero.ts) no lo deja dibujar nunca
    const mHaz = new T.MeshBasicMaterial({ ...luz, vertexColors: true, opacity: 0.35 }), mAro = new T.MeshBasicMaterial({ ...luz, color: 0xffa52e, opacity: 0.8 });
    const aro = new T.RingGeometry(0.9, 1.15, 32).rotateX(-Math.PI / 2);
    for (const s of this.sitios) {
      const g = new T.Group(), a = new T.Mesh(aro, mAro); a.position.y = 0.12; g.add(new T.Mesh(haz, mHaz), a); this.faros.set(s.id, g); this.grupo.add(g);
    }
    this.grupo.add(this.vela); this.vela.visible = false; intocable(this.grupo);
  }

  /** El paracaídas, en chico, flotando sobre su lugar. */
  private cargarVela() {
    if (this.pedida) return; this.pedida = true;
    new GLTFLoader().loadAsync(`./texturas/salto/paracaidas.glb?v=${__VERSION__}`).then(({ scene }) => {
      scene.traverse((m) => { if (m.name.startsWith('Box20180')) m.visible = false; if (m instanceof T.Mesh) { const de = m.material as T.MeshStandardMaterial; m.material = new T.MeshLambertMaterial({ color: de.color, side: T.DoubleSide }); } });
      const caja = new T.Box3().setFromObject(scene), medio = caja.getCenter(new T.Vector3()), tam = caja.getSize(new T.Vector3()), k = 2.4 / Math.max(tam.x, tam.y, tam.z), adentro = new T.Group();
      scene.position.copy(medio).negate(); adentro.add(scene); adentro.scale.setScalar(k); this.vela.add(adentro); intocable(this.vela);
    }).catch((e) => { this.pedida = false; console.warn('paracaídas', e); });
  }

  actualizar(px: number, pz: number, t: number, tiene: (id: Clave) => boolean) {
    for (const s of this.sitios) {
      const g = this.faros.get(s.id)!, d = Math.hypot(s.x - px, s.z - pz); g.visible = !tiene(s.id) && d < 6000;
      if (g.visible) { const ancho = Math.min(12, Math.max(1, d / 120)); g.position.set(s.x, this.suelo(s.x, s.z), s.z); g.scale.set(ancho, Math.min(4, ancho), ancho); g.children[0].visible = d > 14; } // de cerca queda solo el aro: el haz tapaba el objeto
      if (s.id !== 'salto') continue;
      this.vela.visible = !tiene(s.id) && d < 500; if (!this.vela.visible) continue;
      this.cargarVela(); this.vela.position.set(s.x, this.suelo(s.x, s.z) + 2.2 + Math.sin(t * 1.5) * 0.12, s.z); this.vela.rotation.y = t * 0.5;
    }
  }
}
