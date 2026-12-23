import * as T from 'three';

/** Manubrio y rueda delantera, vistos en primera persona. */
export function crearBici() {
  const g = new T.Group(), direccion = new T.Group();
  const caño = new T.MeshLambertMaterial({ color: 0xc4562a }), negro = new T.MeshLambertMaterial({ color: 0x1b1d1f });
  const tubo = (a: number[], b: number[], r: number, m: T.Material) => {
    const p = new T.Vector3(...a), q = new T.Vector3(...b), c = new T.Mesh(new T.CylinderGeometry(r, r, p.distanceTo(q), 10), m);
    c.position.copy(p).lerp(q, 0.5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize());
    direccion.add(c);
  };
  tubo([-0.3, 0, 0], [0.3, 0, 0], 0.013, negro);
  tubo([-0.34, 0, 0.03], [-0.21, 0, 0], 0.019, negro); tubo([0.34, 0, 0.03], [0.21, 0, 0], 0.019, negro);
  tubo([0, 0, 0], [0, -0.05, 0.08], 0.018, negro); tubo([0, -0.03, 0.07], [0, -0.3, -0.02], 0.02, caño);
  tubo([-0.05, -0.28, -0.02], [-0.05, -0.72, -0.2], 0.013, caño); tubo([0.05, -0.28, -0.02], [0.05, -0.72, -0.2], 0.013, caño);
  const rueda = new T.Group(); rueda.position.set(0, -0.72, -0.2);
  const goma = new T.Mesh(new T.TorusGeometry(0.33, 0.024, 10, 48), negro); goma.rotation.y = Math.PI / 2; rueda.add(goma);
  const rayo = new T.MeshLambertMaterial({ color: 0xb8bcc0 });
  for (let i = 0; i < 8; i++) { const c = new T.Mesh(new T.CylinderGeometry(0.002, 0.002, 0.64, 4), rayo); c.rotation.x = (i * Math.PI) / 8; rueda.add(c); }
  direccion.add(rueda); g.add(direccion); g.visible = false;
  return { grupo: g, direccion, rueda };
}
