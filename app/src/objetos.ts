import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Clave } from './desbloqueos';
import { intocable } from './dios/dano';
import type { Recogible } from './recogibles';

declare const __VERSION__: string;
const ALTO = 45;

/** Un pickup en el mundo. `propio`: es el primero que da eso, y muestra el vehículo de verdad. */
export interface Sitio { id: string; da: Clave; x: number; z: number; propio: boolean; /** Ya se le buscó un lugar libre, con el pueblo cargado ahí. */ puesto: boolean }

/** Lo que no tiene un vehículo que mostrar en el piso, en chico y girando. */
const MINIATURAS: Partial<Record<Clave, { archivo: string; tam: number; alto: number; prende?: (m: T.Object3D) => boolean }>> = {
  salto: { archivo: 'salto/paracaidas.glb', tam: 2.4, alto: 2.2, prende: (m) => !m.name.startsWith('Box20180') },
  lancha: { archivo: 'auto/lancha.glb', tam: 2.4, alto: 1.2 },
};

/** Un haz de luz y un aro en el piso sobre cada pickup sin juntar, para verlo de lejos. Y las miniaturas. */
export class Objetos {
  readonly grupo = new T.Group();
  readonly sitios: Sitio[];
  private faros = new Map<string, T.Group>(); private minis = new Map<string, T.Group>(); private pedidas = new Set<Clave>(); private modelos = new Map<Clave, T.Object3D>();

  constructor(recogibles: readonly Recogible[], private suelo: (x: number, z: number) => number) {
    this.sitios = recogibles.map((r, i) => ({ id: r.id, da: r.da, x: r.en[0], z: -r.en[1], propio: recogibles.findIndex((q) => q.da === r.da) === i, puesto: false }));
    const haz = new T.CylinderGeometry(0.22, 0.34, ALTO, 10, 1, true).translate(0, ALTO / 2, 0), n = haz.attributes.position.count, color = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = 1 - haz.attributes.position.getY(i) / ALTO; color.set([1.6 * k, 0.9 * k, 0.25 * k], i * 3); } // se apaga hacia arriba (suma luz: negro es nada)
    haz.setAttribute('color', new T.BufferAttribute(color, 3));
    const luz = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, fog: false }; // en dos pasadas, el portero (portero.ts) no lo deja dibujar nunca
    const mHaz = new T.MeshBasicMaterial({ ...luz, vertexColors: true, opacity: 0.35 }), mAro = new T.MeshBasicMaterial({ ...luz, color: 0xffa52e, opacity: 0.8 });
    const aro = new T.RingGeometry(0.9, 1.15, 32).rotateX(-Math.PI / 2);
    for (const s of this.sitios) {
      const g = new T.Group(), a = new T.Mesh(aro, mAro); a.position.y = 0.12; g.add(new T.Mesh(haz, mHaz), a); this.faros.set(s.id, g); this.grupo.add(g);
      if (!MINIATURAS[s.da]) continue; const m = new T.Group(); m.visible = false; this.minis.set(s.id, m); this.grupo.add(m);
    }
    intocable(this.grupo);
  }

  private cargar(da: Clave) {
    if (this.pedidas.has(da)) return; this.pedidas.add(da); const q = MINIATURAS[da]!;
    new GLTFLoader().loadAsync(`./texturas/${q.archivo}?v=${__VERSION__}`).then(({ scene }) => {
      scene.traverse((m) => { if (q.prende && !q.prende(m)) m.visible = false; if (m instanceof T.Mesh) { const de = m.material as T.MeshStandardMaterial; m.material = new T.MeshLambertMaterial({ color: de.color, map: de.map, side: T.DoubleSide }); } });
      const caja = new T.Box3().setFromObject(scene), medio = caja.getCenter(new T.Vector3()), tam = caja.getSize(new T.Vector3()), adentro = new T.Group();
      scene.position.copy(medio).negate(); adentro.add(scene); adentro.scale.setScalar(q.tam / Math.max(tam.x, tam.y, tam.z)); intocable(adentro); this.modelos.set(da, adentro);
    }).catch((e) => { this.pedidas.delete(da); console.warn(q.archivo, e); });
  }

  actualizar(px: number, pz: number, t: number, tiene: (id: Clave) => boolean) {
    for (const s of this.sitios) {
      const g = this.faros.get(s.id)!, d = Math.hypot(s.x - px, s.z - pz), falta = !tiene(s.da); g.visible = falta && d < 6000;
      if (g.visible) { const ancho = Math.min(12, Math.max(1, d / 120)); g.position.set(s.x, this.suelo(s.x, s.z), s.z); g.scale.set(ancho, Math.min(4, ancho), ancho); g.children[0].visible = d > 14; } // de cerca queda solo el aro: el haz tapaba el objeto
      const m = this.minis.get(s.id); if (!m) continue; m.visible = falta && d < 500; if (!m.visible) continue;
      this.cargar(s.da); const de = this.modelos.get(s.da); if (de && !m.children.length) m.add(de.clone());
      m.position.set(s.x, this.suelo(s.x, s.z) + MINIATURAS[s.da]!.alto + Math.sin(t * 1.5) * 0.12, s.z); m.rotation.y = t * 0.5;
    }
  }
}
