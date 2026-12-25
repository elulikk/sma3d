import { Box3, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Ray, Raycaster, Vector3, type BufferGeometry } from 'three';
import type { Edificio } from '../src/edificios';
import type { ArbolPuesto, Objeto } from '../src/ediciones';

/* Qué hay debajo del cursor, con cuentas sobre los datos: los edificios se dibujan juntos por textura y no se pueden preguntar de a uno a three. */
export type Blanco = { que: 'edificio'; k: string; e: Edificio } | { que: 'objeto'; k: string; o: Objeto } | { que: 'arbol'; p: ArbolPuesto };
const A = new Vector3(), B = new Vector3(), C = new Vector3(), P = new Vector3();

/** Distancia hasta un edificio (paredes y techo), o null. */
export function tocaEdificio(r: Ray, e: Edificio, [ox, oy]: [number, number]): number | null {
  let t = Infinity; const alero = e.piso + e.pisos * e.alto;
  const cara = (a: Vector3, b: Vector3, c: Vector3) => { if (r.intersectTriangle(a, b, c, false, P)) t = Math.min(t, P.distanceTo(r.origin)); };
  for (const q of e.anillos) for (let i = 0; i < q.length; i += 2) {
    const j = (i + 2) % q.length, x0 = q[i] + ox, z0 = -q[i + 1] - oy, x1 = q[j] + ox, z1 = -q[j + 1] - oy;
    cara(A.set(x0, e.fondo, z0), B.set(x1, e.fondo, z1), C.set(x1, alero, z1)); cara(A.set(x0, e.fondo, z0), B.set(x1, alero, z1), C.set(x0, alero, z0));
  }
  for (const l of [e.tejado, e.cierre]) for (let i = 0; i + 8 < l.length; i += 9) cara(...([A, B, C].map((v, n) => v.set(l[i + n * 3] + ox, l[i + n * 3 + 2] + alero, -l[i + n * 3 + 1] - oy)) as [Vector3, Vector3, Vector3]));
  return t < Infinity ? t : null;
}
const M = new Matrix4(), Q = new Quaternion(), ARRIBA = new Vector3(0, 1, 0), R = new Ray();
/** Distancia hasta la caja de un objeto girado y escalado; `holgura` metros de más, para acertarle a lo finito. */
export function tocaCaja(r: Ray, caja: Box3, en: Vector3, giro: number, escala: number, holgura: number): number | null {
  M.compose(en, Q.setFromAxisAngle(ARRIBA, giro), A.setScalar(escala)); R.copy(r).applyMatrix4(M.clone().invert());
  const c = caja.clone().expandByScalar(holgura / escala); if (c.containsPoint(R.origin) || !R.intersectBox(c, P)) return null;
  return P.applyMatrix4(M).distanceTo(r.origin);
}
const forma = new Mesh(undefined, new MeshBasicMaterial({ side: DoubleSide })), rayos = new Raycaster();
/** Distancia hasta la forma de verdad de un objeto. Prueba también a `holgura` metros a cada lado, para acertarle a un caño. */
export function tocaForma(r: Ray, figuras: BufferGeometry[], caja: Box3, en: Vector3, giro: number, escala: number, holgura: number): number | null {
  if (tocaCaja(r, caja, en, giro, escala, holgura) === null) return null;
  forma.matrixWorld.compose(en, Q.setFromAxisAngle(ARRIBA, giro), A.setScalar(escala)); const u = new Vector3().crossVectors(r.direction, ARRIBA).normalize(), v = new Vector3().crossVectors(u, r.direction), medio = en.distanceTo(r.origin);
  for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.5, 0], [-0.5, 0]]) {
    const hacia = r.at(medio, new Vector3()).addScaledVector(u, a * holgura).addScaledVector(v, b * holgura).sub(r.origin).normalize(); rayos.set(r.origin, hacia);
    let t = Infinity; for (const g of figuras) { forma.geometry = g; for (const q of rayos.intersectObject(forma, false)) t = Math.min(t, q.distance); } if (t < Infinity) return t;
  }
  return null;
}
/** Distancia hasta un árbol: un tronco y un huevo de hojas. */
export function tocaArbol(r: Ray, x: number, y: number, z: number, alto: number, copa: number): number | null {
  const cy = y + alto * 0.6, k = new Vector3(1 / copa, 1 / (alto * 0.42), 1 / copa), o = new Vector3(r.origin.x - x, r.origin.y - cy, r.origin.z - z).multiply(k), d = r.direction.clone().multiply(k);
  const a = d.dot(d), b = o.dot(d), c = o.dot(o) - 1, q = b * b - a * c, t = q >= 0 && c > 0 ? (-b - Math.sqrt(q)) / a : -1; if (t > 0) return t;
  return tocaCaja(r, new Box3(new Vector3(-0.2, 0, -0.2), new Vector3(0.2, alto * 0.5, 0.2)), new Vector3(x, y, z), 0, 1, 0.1);
}
/** Dónde toca el rayo el suelo. */
export function tocaSuelo(r: Ray, altura: (x: number, z: number) => number, lejos = 6000): number | null {
  const bajo = (t: number) => { r.at(t, P); return P.y < altura(P.x, P.z); }; if (bajo(0)) return null;
  for (let t = 0, paso = 1; t < lejos; paso = Math.max(1, t * 0.02)) {
    const n = t + paso; if (!bajo(n)) { t = n; continue; }
    let a = t, b = n; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (bajo(m)) b = m; else a = m; }
    return b;
  }
  return null;
}
