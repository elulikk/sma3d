/**
 * El dibujo del hipogrifo, de diseño propio: el cuerpo de un caballo («White Horse», de Quaternius, CC0, ver
 * herramientas/hipogrifo.py) repintado, con cabeza de águila, golilla, garras y alas de plumas armadas acá.
 */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const color = (h: number) => new T.Color(h);
const PLUMA = color(0xe9e2d0), PECHO = color(0xbfae8e), PELAJE = color(0x9a5f2c), CRIN = color(0x5a3a22), GARRA = color(0xd9a21f), PICO = color(0xe0a526), NEGRO = color(0x17120e);
const COBERTORA = color(0xd8cbb0), SECUNDARIA = color(0x9c6b3c), PRIMARIA = color(0x4a3020);
const material = () => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });

/** Alto del caballo hasta las orejas, en metros. */ const ALTO = 2.45;
export const LARGO_ALA = { brazo: 1.25, mano: 1.6 };

function pintar(g: T.BufferGeometry, c: T.Color) {
  const a = g.index ? g.toNonIndexed() : g; const n = a.attributes.position.count, v = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) v.set([c.r, c.g, c.b], i * 3);
  a.setAttribute('color', new T.BufferAttribute(v, 3)); a.deleteAttribute('uv'); if (!a.attributes.normal) a.computeVertexNormals(); return a;
}

/** Una pluma acostada: nace en (x, y, z) y apunta hacia `ang` (0 = hacia la punta del ala, π/2 = hacia atrás). */
function pluma(x: number, y: number, z: number, ang: number, largo: number, ancho: number, c: T.Color) {
  const dx = Math.cos(ang), dz = -Math.sin(ang), lx = -dz * ancho / 2, lz = dx * ancho / 2;
  const p = (k: number, l: number) => [x + dx * largo * k + lx * l, y - 0.03 * k, z + dz * largo * k + lz * l];
  const base = p(0, 0.6), base2 = p(0, -0.6), m1 = p(0.7, 1), m2 = p(0.7, -1), punta = p(1, 0);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([base, m1, base2, base2, m1, m2, m2, m1, punta].flat(), 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: 9 }, () => [0, 1, 0]).flat(), 3));
  return pintar(g, c.clone().offsetHSL(0, 0, (Math.sin(x * 37 + largo * 11) * 0.5) * 0.05));
}

/** El hueso de adelante del ala, de x = 0 a `largo`. */
const hueso = (largo: number, r0: number, r1: number) => pintar(new T.CylinderGeometry(r1, r0, largo, 6).rotateZ(-Math.PI / 2).translate(largo / 2, 0.02, 0), SECUNDARIA);

export interface Ala { raiz: T.Group; mano: T.Group }
/** El ala izquierda, extendida hacia +x; la otra es esta misma en espejo. */
function ala(mat: T.Material): Ala {
  const { brazo, mano: m } = LARGO_ALA, a: T.BufferGeometry[] = [hueso(brazo, 0.09, 0.06)], b: T.BufferGeometry[] = [hueso(m * 0.55, 0.06, 0.02)];
  for (let i = 0; i < 9; i++) { const x = (i / 8) * brazo; a.push(pluma(x, 0, 0, Math.PI / 2, 0.85 + 0.1 * (i / 8), 0.22, SECUNDARIA)); a.push(pluma(x, 0.025, 0.03, Math.PI / 2 - 0.05, 0.48, 0.23, COBERTORA)); a.push(pluma(x, 0.05, 0.06, Math.PI / 2 - 0.1, 0.22, 0.2, PLUMA)); }
  for (let i = 0; i < 10; i++) {
    const k = i / 9, x = k * m * 0.55; // en abanico: atrás junto al codo, hacia afuera en la punta
    b.push(pluma(x, -0.002 * i, 0, Math.PI / 2 * (1 - k ** 1.6 * 0.9), 0.95 + 0.25 * k, 0.2, PRIMARIA));
    b.push(pluma(x, 0.03, 0.03, Math.PI / 2 * (1 - k * 0.6), 0.42, 0.2, SECUNDARIA));
  }
  const raiz = new T.Group(), mano = new T.Group(), malla = (g: T.BufferGeometry[]) => { const o = new T.Mesh(mergeGeometries(g)!, mat); o.receiveShadow = true; o.frustumCulled = false; return o; };
  raiz.rotation.order = mano.rotation.order = 'YZX'; mano.position.x = brazo; mano.add(malla(b)); raiz.add(malla(a), mano); return { raiz, mano };
}

/** Cabeza de águila mirando a +z, con el centro del cráneo en el origen. */
function cabeza(mat: T.Material) {
  const p: T.BufferGeometry[] = [];
  const bola = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, c: T.Color) => p.push(pintar(new T.IcosahedronGeometry(r, 1).scale(sx, sy, sz).translate(x, y, z), c));
  const cono = (r: number, l: number, x: number, y: number, z: number, giro: number, c: T.Color, n = 6) => p.push(pintar(new T.ConeGeometry(r, l, n).rotateX(giro).translate(x, y, z), c));
  bola(0.2, 0.85, 0.95, 1.15, 0, 0, 0, PLUMA);
  cono(0.115, 0.3, 0, -0.01, 0.3, Math.PI / 2 + 0.12, PICO); cono(0.05, 0.15, 0, -0.075, 0.43, Math.PI - 0.35, PICO); cono(0.075, 0.2, 0, -0.085, 0.23, Math.PI / 2 + 0.25, PICO, 5);
  for (const s of [1, -1]) {
    bola(0.045, 1, 1, 1, s * 0.14, 0.045, 0.12, GARRA); bola(0.027, 1, 1, 1, s * 0.172, 0.045, 0.14, NEGRO);
    p.push(pintar(new T.BoxGeometry(0.05, 0.03, 0.17).rotateX(0.18).translate(s * 0.145, 0.105, 0.13), PECHO)); // el ceño
    for (let i = 0; i < 3; i++) p.push(pluma(s * (0.08 + i * 0.035), 0.13 - i * 0.045, -0.06, Math.PI / 2 + s * 0.25, 0.34 - i * 0.05, 0.08, i ? PECHO : CRIN));
  }
  const o = new T.Mesh(mergeGeometries(p.map((g) => (g.index ? g.toNonIndexed() : g)))!, mat); o.frustumCulled = false; return o;
}

/** Plumas en corona alrededor del cuello (que sube a lo largo de +y), apuntando hacia abajo. */
function golilla(mat: T.Material, r: number, largo: number, c: T.Color) {
  const p: T.BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) { const g = pluma(0, 0, 0, 0, largo, 0.14, c); g.rotateZ(-Math.PI / 2 + 0.28).translate(r, 0, 0).rotateY((i / 14) * Math.PI * 2); p.push(g); }
  const o = new T.Mesh(mergeGeometries(p)!, mat); o.frustumCulled = false; return o;
}

export interface Modelo {
  /** Se para con las patas en y = 0, mirando a +z. */ grupo: T.Group;
  /** Lo que sube y baja con el lomo: la silla de quien monta y las alas. */ lomo: T.Group; alas: [Ala, Ala];
  /** Alto del lomo sobre las patas, parado. */ asiento: number; ancho: number;
  animar(vel: number, vuela: number, dt: number): void;
}

/** Repinta por la forma: plumas adelante, pelaje atrás y patas delanteras de ave. */
function repintar(malla: T.SkinnedMesh, caja: T.Box3, mat: T.Material) {
  const g = malla.geometry, n = g.attributes.position.count, v = new Float32Array(n * 3), p = new T.Vector3(), c = new T.Color();
  const nombre = (malla.material as T.Material).name, alto = caja.max.y - caja.min.y, largo = caja.max.z - caja.min.z;
  for (let i = 0; i < n; i++) {
    malla.getVertexPosition(i, p); p.applyMatrix4(malla.matrixWorld);
    const h = (p.y - caja.min.y) / alto, adelante = T.MathUtils.smoothstep((p.z - caja.min.z) / largo, 0.47, 0.6);
    if (nombre === 'Hair') c.copy(CRIN).lerp(PECHO, adelante);
    else if (nombre.startsWith('Eye')) c.copy(NEGRO);
    else if (nombre === 'Hooves') c.copy(adelante > 0.5 ? GARRA : NEGRO);
    else { c.copy(PELAJE).lerp(PLUMA, adelante); if (adelante > 0.5 && h < 0.25) c.copy(GARRA); else if (adelante > 0.2 && Math.sin(p.x * 23) * Math.sin(p.y * 19) * Math.sin(p.z * 17) > 0.25) c.lerp(PECHO, 0.7); }
    v.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new T.BufferAttribute(v, 3)); malla.material = mat; malla.receiveShadow = true; malla.frustumCulled = false;
}

export function armarHipogrifo(escena: T.Object3D, clips: T.AnimationClip[]): Modelo {
  const grupo = new T.Group(), lomo = new T.Group(), mat = material(), mezclador = new T.AnimationMixer(escena);
  const accion = (n: string) => { const a = mezclador.clipAction(T.AnimationClip.findByName(clips, n)!); a.play(); return a; };
  const a = { quieto: accion('quieto'), caminar: accion('caminar'), galope: accion('galope') };
  a.caminar.setEffectiveWeight(0); a.galope.setEffectiveWeight(0); mezclador.update(0); escena.updateMatrixWorld(true);
  // A su tamaño, con las patas en el piso y el medio en el origen
  const medir = () => { escena.updateMatrixWorld(true); return new T.Box3().setFromObject(escena, true); };
  escena.scale.multiplyScalar(ALTO / (medir().max.y - medir().min.y));
  const c0 = medir(); escena.position.set(-(c0.min.x + c0.max.x) / 2, -c0.min.y, -(c0.min.z + c0.max.z) / 2);
  const caja = medir(); grupo.add(escena, lomo);
  escena.traverse((m) => { if (m instanceof T.SkinnedMesh) repintar(m, caja, mat); });

  const h = (n: string) => escena.getObjectByName(n)!, donde = (n: string) => h(n).getWorldPosition(new T.Vector3());
  const torso = donde('Torso2'), nuca = donde('Head'), cuello = donde('Neck1');
  // El lomo: el punto más alto del cuerpo detrás de la cruz
  let asiento = 0; const p = new T.Vector3();
  escena.traverse((m) => { if (m instanceof T.SkinnedMesh && (m.geometry.attributes.position.count > 0)) for (let i = 0; i < m.geometry.attributes.position.count; i++) { m.getVertexPosition(i, p); p.applyMatrix4(m.matrixWorld); if (Math.abs(p.z - torso.z + 0.25) < 0.15 && Math.abs(p.x) < 0.15) asiento = Math.max(asiento, p.y); } });

  const pico = cabeza(mat); pico.scale.setScalar(1.25); pico.position.copy(nuca).add(new T.Vector3(0, 0.06, 0.08)); pico.rotation.x = 0.2; grupo.add(pico);
  const ruedo = golilla(mat, 0.14, 0.42, PLUMA); ruedo.position.copy(nuca).lerp(cuello, 0.12); ruedo.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), nuca.clone().sub(cuello).normalize());
  grupo.add(ruedo); const ruedo2 = golilla(mat, 0.2, 0.5, PECHO); ruedo2.position.copy(cuello).lerp(nuca, 0.3); ruedo2.quaternion.copy(ruedo.quaternion); grupo.add(ruedo2);
  grupo.updateMatrixWorld(true);
  const cabezaHueso = h('Head'); h('Neck3').attach(pico); h('Neck3').attach(ruedo); h('Neck2').attach(ruedo2);

  const hombro = new T.Vector3(0.31, asiento - 0.12, torso.z - 0.12);
  const alas = [1, -1].map((s) => { const al = ala(mat), lado = new T.Group(); lado.position.set(hombro.x * s, hombro.y, hombro.z); lado.scale.x = s; lado.add(al.raiz); lomo.add(lado); return al; }) as [Ala, Ala];

  const t0 = donde('Torso2').y, q = new T.Vector3();
  let paso = 0, espera = 0;
  return {
    grupo, lomo, alas, asiento, ancho: hombro.x,
    animar(vel, vuela, dt) {
      espera += dt; paso += dt * (vel < 7 ? vel / 2.4 : vel / 6.5);
      const anda = Math.min(1, vel / 1.2), corre = T.MathUtils.smoothstep(vel, 5.5, 9), pie = 1 - vuela;
      const poner = (x: T.AnimationAction, peso: number, fase: number) => { x.setEffectiveWeight(peso); x.time = (fase % 1) * x.getClip().duration; };
      poner(a.quieto, (1 - anda) * pie, espera / a.quieto.getClip().duration);
      poner(a.caminar, anda * (1 - corre) * pie, paso);
      // En el aire, las patas quedan recogidas a media zancada y se mueven apenas
      poner(a.galope, anda * corre * pie + vuela, vuela > 0.5 ? 0.5 + Math.sin(espera * 2.4) * 0.03 : paso);
      mezclador.update(0); cabezaHueso.scale.setScalar(0.001); // la cabeza de caballo, adentro del cuello
      grupo.updateMatrixWorld(true); lomo.position.y = (grupo.worldToLocal(h('Torso2').getWorldPosition(q)).y - t0) * pie;
    },
  };
}
