/** Los pickups como se ven en el editor: un poste con bolita y un cartel con lo que da cada uno. Se dibujan encima de todo, como en un motor de juegos. */
import * as T from 'three';
import { OBJETOS, type Clave } from '../src/desbloqueos';
import type { Recogible } from '../src/recogibles';

export const nombreDeClave = (c: Clave) => OBJETOS.find((o) => o.id === c)!.nombre;
const ALTO = 2.2, COLOR = 0xffb02e;

export class Pines {
  readonly grupo = new T.Group();
  private carteles = new Map<Clave, T.SpriteMaterial>(); private mat = new T.MeshBasicMaterial({ color: COLOR, depthTest: false, transparent: true });
  private poste = new T.CylinderGeometry(0.07, 0.07, ALTO, 8).translate(0, ALTO / 2, 0); private bola = new T.SphereGeometry(0.38, 16, 12).translate(0, ALTO, 0); private aro = new T.RingGeometry(0.75, 0.95, 32).rotateX(-Math.PI / 2);

  private cartel(da: Clave) {
    let m = this.carteles.get(da); if (m) return m;
    const c = Object.assign(document.createElement('canvas'), { width: 512, height: 96 }), g = c.getContext('2d')!, t = nombreDeClave(da);
    g.font = '600 52px system-ui, sans-serif'; const w = Math.min(512, g.measureText(t).width + 40); g.fillStyle = 'rgba(20,18,14,.85)'; g.fillRect((512 - w) / 2, 8, w, 80); g.fillStyle = '#ffd27a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 50, 472);
    const textura = new T.CanvasTexture(c); textura.colorSpace = T.SRGBColorSpace; m = new T.SpriteMaterial({ map: textura, depthTest: false }); this.carteles.set(da, m); return m;
  }

  /** Uno por pickup; se rehacen solo si cambió la lista. */
  poner(l: readonly Recogible[], suelo: (x: number, z: number) => number) {
    const clave = JSON.stringify(l);
    if (this.grupo.userData.clave !== clave) {
      this.grupo.userData.clave = clave; this.grupo.clear();
      for (const r of l) {
        const p = new T.Group(), s = new T.Sprite(this.cartel(r.da)); s.scale.set(3.2, 0.6, 1); s.position.y = ALTO + 0.8; p.add(new T.Mesh(this.poste, this.mat), new T.Mesh(this.bola, this.mat), new T.Mesh(this.aro, this.mat), s);
        p.userData.en = r.en; this.grupo.add(p);
      }
    }
    for (const p of this.grupo.children) { const [e, n] = p.userData.en as [number, number]; p.position.set(e, suelo(e, -n), -n); }
  }

  /** El pickup que toca el rayo, y a qué distancia. */
  tocados(r: T.Ray): { id: string; d: number }[] {
    const l: readonly Recogible[] = JSON.parse(this.grupo.userData.clave ?? '[]'), centro = new T.Vector3();
    return this.grupo.children.flatMap((p, i) => { const d = p.position.distanceTo(r.origin), radio = Math.max(0.55, Math.min(2.5, d * 0.012)); for (const y of [0.4, 1.3, ALTO, ALTO + 0.8]) if (r.distanceToPoint(centro.copy(p.position).setY(p.position.y + y)) < radio) return [{ id: l[i].id, d }]; return []; });
  }
}
