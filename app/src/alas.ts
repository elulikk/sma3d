import * as T from 'three';

/** Alas del wingsuit, tensadas entre brazos, cuerpo y piernas, y el paracaídas. */
const LADO = 5, NARANJA = 0xd87942, CELDAS = 9, CUERDA = 5;
type Lado = { l: number; hombro: T.Object3D; mano: T.Object3D; cadera: T.Object3D; pie: T.Object3D };

export function crearAlas() {
  const grupo = new T.Group(), n = (LADO + 1) ** 2, pos = new Float32Array(n * 3 * 3), idx: number[] = [];
  for (let p = 0; p < 3; p++) for (let a = 0; a < LADO; a++) for (let b = 0; b < LADO; b++) { const i = p * n + a * (LADO + 1) + b; idx.push(i, i + 1, i + LADO + 1, i + 1, i + LADO + 2, i + LADO + 1); }
  const g = new T.BufferGeometry(), P = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', P); g.setIndex(idx);
  const tela = new T.Mesh(g, new T.MeshLambertMaterial({ color: NARANJA, side: T.DoubleSide })); tela.frustumCulled = false; grupo.add(tela);
  // Paracaídas: un ala de celdas, curva a lo ancho y con panza a lo largo, y sus líneas
  const campana = new T.Group(), v: number[] = [], c: number[] = [], t: number[] = [], lineas: number[] = [], A = new T.Color(NARANJA), B = new T.Color(0x2f6b73), W = new T.Color(0xf2efe6);
  const punto = (i: number, k: number) => { const s = (i / CELDAS - 0.5) * 2, a = s * 0.95; return [Math.sin(a) * 3.6, 1.6 + Math.cos(a) * 3.4 + 0.22 * Math.sin(k * Math.PI * 0.85 + 0.25), (k - 0.42) * 2.1 * (1 - 0.25 * s * s)]; };
  for (let i = 0; i < CELDAS; i++) { const q = i === 4 ? W : i % 2 ? A : B, o = v.length / 3; for (let k = 0; k <= CUERDA; k++) for (const [e, sube] of [[0, 0], [0.5, 0.1], [1, 0]]) { const p = punto(i + e, k / CUERDA); v.push(p[0], p[1] + sube, p[2]); c.push(q.r, q.g, q.b); } for (let k = 0; k < CUERDA; k++) for (let e = 0; e < 2; e++) { const a = o + k * 3 + e; t.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } }
  for (let i = 0; i <= CELDAS; i++) for (const k of [0.12, 0.8]) lineas.push(...punto(i, k), Math.sign(i - CELDAS / 2) * 0.24, 0.62, -0.05);
  const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(v, 3)); tg.setAttribute('color', new T.Float32BufferAttribute(c, 3)); tg.setIndex(t); tg.computeVertexNormals();
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lineas, 3));
  campana.add(new T.Mesh(tg, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })), new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0x2a3338 }))); campana.visible = false; campana.rotation.order = 'YXZ'; grupo.add(campana);

  const alReves = new T.Matrix4(), S = new T.Vector3(), H = new T.Vector3(), C = new T.Vector3(), F = new T.Vector3(), otro = new T.Vector3(), a1 = new T.Vector3(), a2 = new T.Vector3(), normal = new T.Vector3(), q = new T.Vector3();
  /** Un paño entre cuatro esquinas, inflado por el aire. */
  const pano = (cual: number, a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, panza: number, tiempo: number, tiembla: number) => {
    normal.crossVectors(a1.subVectors(c, a), a2.subVectors(d, b)).normalize(); if (normal.y < 0) normal.negate();
    for (let i = 0; i <= LADO; i++) for (let k = 0; k <= LADO; k++) {
      const u = i / LADO, w = k / LADO, m = 16 * u * (1 - u) * w * (1 - w); a1.lerpVectors(a, b, u); a2.lerpVectors(d, c, u); q.lerpVectors(a1, a2, w).addScaledVector(normal, m * panza + tiembla * (w * u) * Math.sin(tiempo * 34 + i * 1.7 + k * 2.3 + cual));
      q.toArray(pos, (cual * n + i * (LADO + 1) + k) * 3);
    }
  };
  const actualizar = (padre: T.Object3D, lados: readonly Lado[], cuerpo: T.Object3D, tiempo: number, vel: number, abre: number, rumbo: number, ladeo: number) => {
    alReves.copy(padre.matrixWorld).invert(); const en = (o: T.Object3D, x: number, y: number, z: number, v: T.Vector3) => v.set(x, y, z).applyMatrix4(o.matrixWorld).applyMatrix4(alReves), panza = 0.1 * Math.min(1, vel / 40) * (1 - abre), tiembla = 0.008 * Math.min(1.5, vel / 40);
    lados.forEach((l, i) => { en(l.hombro, 0, 0.03, 0.03, S); en(l.mano, 0, 0.02, 0.02, H); en(cuerpo, l.l * 0.17, -0.4, 0.05, C); en(l.cadera, 0, -0.3, 0.03, F); pano(i, S, H, F, C, panza, tiempo, tiembla); });
    en(cuerpo, 0, -0.45, 0.04, S); en(lados[0].pie, 0, 0.05, 0.02, H); en(lados[1].pie, 0, 0.05, 0.02, F); otro.addVectors(H, F).multiplyScalar(0.5); pano(2, S, H, otro, F, panza * 0.6, tiempo, tiembla * 0.5);
    P.needsUpdate = true; g.computeVertexNormals();
    campana.visible = abre > 0.04; campana.scale.set(0.25 + 0.75 * abre, 0.6 + 0.4 * abre, 0.4 + 0.6 * abre); campana.rotation.set(Math.sin(tiempo * 0.9) * 0.03, rumbo, ladeo + Math.sin(tiempo * 0.7) * 0.03);
  };
  return { grupo, actualizar };
}
