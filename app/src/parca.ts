import * as T from 'three';
import { Humo } from './humo';
import { repartir } from './poses';
import { Tela, type Bulto } from './tela';

/**
 * La parca: diseño propio, hecho con formas simples. Túnica y mangas son tela simulada (tela.ts); no tiene piernas, abajo hay una nube negra (humo.ts) que queda
 * como estela. Se usa igual que el traje de vuelo (vuelo.ts), así main.ts maneja a cualquiera de los dos.
 */
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const HOMBRO = 0.31, VUELTA = 26, ALTO = 15, MANGA = 10, LARGA = 8;

function capucha(tela: T.Material) {
  // Un tubo que arranca en la cara y se cierra atrás en una punta caída
  const A = 20, B = 9, pos: number[] = [], idx: number[] = [];
  for (let b = 0; b <= B; b++) for (let a = 0; a < A; a++) {
    const k = b / B, w = (a / A) * Math.PI * 2, r = Math.sqrt(1 - k * k * 0.97) * (1 + 0.1 * Math.sin(k * 3.1)), y = Math.cos(w), punta = Math.max(0, y) ** 6 * (1 - k) * 0.05;
    pos.push(Math.sin(w) * 0.165 * r * (y < -0.2 ? 1.12 : 1), 0.03 + y * 0.215 * r + punta - k * k * 0.05, -0.19 + k * 0.42 - punta * 1.4 + Math.max(0, -y) * 0.05 * (1 - k));
  }
  for (let b = 0; b < B; b++) for (let a = 0; a < A; a++) { const p = b * A + a, q = b * A + ((a + 1) % A); idx.push(p, q, p + A, q, q + A, p + A); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return new T.Mesh(g, tela);
}

function guadana(hueso: T.Material, metal: T.Material) {
  const g = new T.Group(), palo = new T.CatmullRomCurve3([V(0, -0.95, 0.05), V(0, -0.4, -0.03), V(0, 0.25, 0.03), V(0, 1.12, 0)]); g.add(new T.Mesh(new T.TubeGeometry(palo, 14, 0.017, 6), hueso));
  // Hoja con forma de luna y un calado, en el plano del palo
  const s = new T.Shape(); s.moveTo(0, 0.05); s.bezierCurveTo(0.35, 0.2, 0.78, 0.08, 1.02, -0.36); s.bezierCurveTo(0.74, -0.08, 0.4, -0.02, 0, -0.08); s.closePath();
  const ojo = new T.Path(); ojo.ellipse(0.24, 0.045, 0.07, 0.022, 0, Math.PI * 2, true, 0.05); s.holes.push(ojo);
  const hoja = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 1, curveSegments: 14 }), metal); hoja.position.y = 1.02; hoja.rotation.y = Math.PI / 2; g.add(hoja);
  const atado = new T.Mesh(new T.CylinderGeometry(0.03, 0.026, 0.17, 8), metal); atado.position.y = 1.02; g.add(atado); return g;
}

function mano(hueso: T.Material, lado: number) {
  const g = new T.Group(), hacer = (a: T.Vector3, b: T.Vector3, r: number) => { const d = b.clone().sub(a), m = new T.Mesh(new T.CylinderGeometry(r * 0.7, r, d.length(), 5), hueso); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); g.add(m); };
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.021, a = V(x * 0.6, 0, 0), b = V(x, -0.075, -0.012), c = V(x * 1.35, -0.125, -0.045 - 0.008 * i), d = V(x * 1.4, -0.145, -0.09); hacer(a, b, 0.0085); hacer(b, c, 0.0075); hacer(c, d, 0.006); }
  hacer(V(0, -0.01, 0), V(-lado * 0.05, -0.05, -0.035), 0.008); hacer(V(-lado * 0.05, -0.05, -0.035), V(-lado * 0.052, -0.085, -0.075), 0.006); return g;
}

export function crearParca() {
  const grupo = new T.Group(), polvo = new T.Group(), eje = new T.Group(), humo = new Humo();
  const pano = new T.MeshLambertMaterial({ color: 0x1d1a22, side: T.DoubleSide }), hueso = new T.MeshLambertMaterial({ color: 0xb9ad94 }), palo = new T.MeshLambertMaterial({ color: 0x4a3426 }), metal = new T.MeshLambertMaterial({ color: 0x9aa3ad }), cobre = new T.MeshLambertMaterial({ color: 0xb8643a });
  const nada = new T.MeshBasicMaterial({ color: 0x020203 }), brasa = new T.MeshBasicMaterial({ color: 0xff8a45, toneMapped: false });
  grupo.visible = false; polvo.add(humo.malla); eje.rotation.order = 'YZX';

  const cabeza = new T.Group(); cabeza.position.set(0, 0.52, -0.02); cabeza.add(capucha(pano)); eje.add(cabeza);
  const fondo = new T.Mesh(new T.SphereGeometry(1, 12, 8), nada); fondo.scale.set(0.135, 0.18, 0.1); fondo.position.set(0, 0.02, -0.03); cabeza.add(fondo); // adentro no hay cara
  for (const l of [-1, 1]) { const o = new T.Mesh(new T.SphereGeometry(1, 8, 6), brasa); o.scale.set(0.017, 0.008, 0.008); o.position.set(l * 0.046, 0.045, -0.13); o.rotation.z = l * 0.3; cabeza.add(o); }
  // Esclavina sobre los hombros, que tapa de dónde cuelga la túnica
  const perfil = [[0.1, 0.13], [0.15, 0.09], [0.235, 0.035], [0.315, -0.045], [0.345, -0.15], [0.335, -0.21]].map(([x, y]) => new T.Vector2(x, y)), esclavina = new T.Mesh(new T.LatheGeometry(perfil, 22), pano);
  { const p = esclavina.geometry.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.12) p.setY(i, p.getY(i) + 0.03 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 9)); esclavina.geometry.computeVertexNormals(); }
  esclavina.position.y = HOMBRO; esclavina.scale.z = 0.66; eje.add(esclavina);
  const hoja = new T.Shape(); hoja.moveTo(0, 0.05); for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = 0.034 + (i % 2 ? 0.006 : -0.004); hoja.lineTo(Math.sin(a) * r * 0.8, Math.cos(a) * r * 1.3); } hoja.closePath();
  const broche = new T.Mesh(new T.ExtrudeGeometry(hoja, { depth: 0.008, bevelEnabled: false }), cobre); broche.position.set(0, HOMBRO + 0.035, -0.2); broche.rotation.x = 0.5; eje.add(broche); // una hoja de lenga

  const arma = guadana(palo, metal); eje.add(arma);
  const brazos = [-1, 1].map((l) => {
    const m = mano(hueso, l); eje.add(m); const ante = new T.Mesh(new T.CylinderGeometry(0.018, 0.022, 1, 6), hueso); eje.add(ante);
    return { l, mano: m, ante, hombro: V(l * 0.24, HOMBRO - 0.03, 0), codo: V(0, 0, 0), punta: V(0, 0, 0), bulto: [{ a: V(0, 0, 0), b: V(0, 0, 0), r: 0.045 }, { a: V(0, 0, 0), b: V(0, 0, 0), r: 0.035 }] as Bulto[] };
  });

  // Túnica: cuelga de una vuelta escondida bajo la esclavina, se abre hacia abajo y termina en jirones de distinto largo
  const largo = (c: number) => 1.3 + 0.17 * Math.sin(c * 2.4) + 0.13 * Math.sin(c * 5.1 + 1), arriba = (c: number, en: T.Vector3) => { const a = (c / VUELTA) * Math.PI * 2; return en.set(Math.cos(a) * 0.285, HOMBRO - 0.1, Math.sin(a) * 0.175); };
  const tunica = new Tela(VUELTA, ALTO, (c, f, en) => { const a = (c / VUELTA) * Math.PI * 2, k = f / (ALTO - 1); arriba(c, en); en.y -= largo(c) * k; en.x += Math.cos(a) * 0.27 * k; en.z += Math.sin(a) * 0.34 * k; }, (_, f) => f === 0, pano);
  const mangas = brazos.map((b) => new Tela(MANGA, LARGA, (c, f, en) => { const a = (c / MANGA) * Math.PI * 2, k = f / (LARGA - 1), r = 0.085 + 0.12 * k * k; en.set(b.hombro.x + Math.sin(a) * r, b.hombro.y - 0.6 * k, b.hombro.z - Math.cos(a) * r); }, (c, f) => f === 0 || c === 0, pano));
  grupo.add(eje, tunica.malla, ...mangas.map((m) => m.malla));
  const torso: Bulto[] = [{ a: V(0, 0, 0), b: V(0, 0, 0), r: 0.165 }, { a: V(0, 0, 0), b: V(0, 0, 0), r: 0.13 }];

  let primera = true, avance = 0, ladeo = 0, picada = 0, giro = 0, rumbo0 = 0, tiempo = 0, vel = 0, estallo = false; const antes = V(0, 0, 0), v0 = V(0, 0, 0), v1 = V(0, 0, 0), aire = V(0, 0, 0), tiron = V(0, 0, 0), aux = V(0, 0, 0), aux2 = V(0, 0, 0), arribaV = V(0, 1, 0);
  const mezcla = (a: number[], b: number[], k: number, en: T.Vector3) => en.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);

  /** Brazos, puntos de donde cuelga la tela y un paso de simulación. */
  const vestir = (dt: number) => {
    const flota = Math.sin(tiempo * 1.4) * 0.02;
    for (const b of brazos) {
      if (b.l < 0) mezcla([-0.4, -0.2 + flota, -0.3], [-0.5, -0.36, 0.1], avance, b.punta); else mezcla([0.4, -0.1 + flota, -0.32], [0.36, -0.2, -0.2], avance, b.punta);
      b.codo.addVectors(b.hombro, b.punta).multiplyScalar(0.5); b.codo.x += b.l * 0.07; b.codo.y -= 0.07; b.codo.z += 0.07;
      b.mano.position.copy(b.punta); aux.subVectors(b.punta, b.codo).normalize(); b.mano.quaternion.setFromUnitVectors(aux2.set(0, -1, 0), aux);
      b.ante.position.addVectors(b.codo, b.punta).multiplyScalar(0.5); b.ante.scale.y = b.codo.distanceTo(b.punta); b.ante.quaternion.setFromUnitVectors(arribaV, aux);
    }
    arma.position.copy(brazos[1].punta).addScaledVector(aux, 0.07); arma.rotation.set(0.12 + 1.15 * avance, 0, -0.12 - 0.3 * avance); // volando la lleva tendida
    eje.updateMatrix(); const M = eje.matrix;
    for (let c = 0; c < VUELTA; c++) tunica.sujetar(c, 0, arriba(c, aux).applyMatrix4(M));
    torso[0].a.set(0, 0.2, 0).applyMatrix4(M); torso[0].b.set(0, -0.2, 0.01).applyMatrix4(M); torso[1].a.copy(torso[0].b); torso[1].b.set(0, -0.5, 0.02).applyMatrix4(M);
    brazos.forEach((b, i) => {
      const m = mangas[i], en = (k: number, o: T.Vector3) => (k < 0.5 ? o.lerpVectors(b.hombro, b.codo, k * 2) : o.lerpVectors(b.codo, b.punta, k * 2 - 1));
      for (let c = 0; c < MANGA; c++) { const a = (c / MANGA) * Math.PI * 2; m.sujetar(c, 0, aux.set(b.hombro.x + b.l * 0.01, b.hombro.y + Math.cos(a) * 0.085, b.hombro.z - Math.sin(a) * 0.085).applyMatrix4(M)); }
      for (let f = 1; f < LARGA; f++) { en((f / (LARGA - 1)) * 0.97, aux); aux.y += 0.05; m.sujetar(0, f, aux.applyMatrix4(M)); }
      b.bulto[0].a.copy(b.hombro).applyMatrix4(M); b.bulto[0].b.copy(b.codo).applyMatrix4(M); b.bulto[1].a.copy(b.bulto[0].b); b.bulto[1].b.copy(b.punta).applyMatrix4(M);
      m.paso(dt, aire, tiron, b.bulto);
    });
    tunica.paso(dt, aire, tiron, torso);
  };
  /** Lo que siente la tela: el aire en contra, que deja de crecer a mucha velocidad, y el tirón al acelerar o frenar. */
  const soplar = (dt: number) => {
    const v = v1.length(), s = v > 0.01 ? (-24 * (1 - Math.exp(-v / 38))) / v : 0; aire.copy(v1).multiplyScalar(s); aire.x += Math.sin(tiempo * 0.7) * 0.8; aire.z += Math.cos(tiempo * 0.53) * 0.8;
    tiron.subVectors(v0, v1).divideScalar(Math.max(dt, 1e-3)); const l = tiron.length(); if (l > 18) tiron.multiplyScalar(18 / l); v0.copy(v1);
  };

  const actualizar = (x: number, y: number, z: number, rumbo: number, cabeceo: number, balanceo: number, dt: number) => {
    tiempo += dt; estallo = false; const salto = primera || Math.hypot(x - antes.x, y - antes.y, z - antes.z) > 30 + 2500 * dt;
    if (salto) { v1.set(0, 0, 0); v0.copy(v1); rumbo0 = rumbo; } else v1.set(x - antes.x, y - antes.y, z - antes.z).divideScalar(dt);
    antes.set(x, y, z); vel = v1.length(); const va = repartir(v1.x, v1.y, v1.z, rumbo, cabeceo), k = 1 - Math.exp(-dt * 4);
    const meta = Math.min(1, Math.max(0, va.avance) / 32) ** 0.7, vuelta = Math.atan2(Math.sin(rumbo - rumbo0), Math.cos(rumbo - rumbo0)) / dt; rumbo0 = rumbo;
    avance += (meta - avance) * k; giro += (vuelta - giro) * k; ladeo += (balanceo + T.MathUtils.clamp(giro * 0.22, -0.45, 0.45) - T.MathUtils.clamp(va.costado / 90, -0.3, 0.3) - ladeo) * k; picada += (cabeceo * avance * 0.85 - 0.98 * avance + Math.min(0.3, Math.max(0, -va.avance) / 60) - picada) * k;
    grupo.position.set(x, y - 1.0 + Math.sin(tiempo * 1.1) * 0.05 * (1 - avance), z); eje.rotation.set(picada, rumbo, ladeo); cabeza.rotation.x = -picada * 0.6; // la mirada va siempre adelante
    soplar(dt); vestir(primera ? 0.05 : dt); primera = false;
    humo.paso(dt, aux.set(0, -0.78, 0.05).applyEuler(eje.rotation).add(grupo.position), 0.2 + 0.06 * (1 - avance), salto);
  };
  /** Baja derecha y se posa: la nube se abre contra el piso. Los mismos datos que el traje. */
  const aterrizar = (x: number, y: number, z: number, rumbo: number, resta: number, golpe: number, lejos: number, fuerza = 1, dt = 1 / 60) => {
    tiempo += dt; const abajo = golpe >= 0; v1.set(x - antes.x, y - antes.y, z - antes.z).divideScalar(dt); if (v1.length() > 2500) v1.set(0, 0, 0); antes.set(x, y, z); avance *= Math.exp(-dt * 7);
    grupo.position.set(x, y - 1.0 + 0.45 * (1 - resta), z); eje.rotation.set(picada * resta, rumbo, ladeo * resta); cabeza.rotation.x = abajo ? 0.25 * Math.exp(-golpe * 2) : -picada * 0.6 * resta; for (const c of [eje, tunica.malla, ...mangas.map((m) => m.malla)]) c.visible = !abajo || lejos > 0.3;
    soplar(dt); vestir(dt); if (abajo && !estallo) { estallo = true; humo.estallar(x, y - 1.5, z, fuerza); }
    humo.paso(dt, aux.set(x, y - 1.3, z), 0.3, false);
  };
  const volver = () => { primera = true; estallo = false; for (const c of [eje, tunica.malla, ...mangas.map((m) => m.malla)]) c.visible = true; };
  /** Un poco más lejos y más arriba que con el traje: así la estela pasa por abajo de la cámara. */
  const seguir = (camara: T.PerspectiveCamera, j: { x: number; y: number; z: number; giro: number; cabeceo: number; inclinacion: number }, parte = 1) => {
    const d = (4.5 + 1.2 * Math.min(1, vel / 150)) * parte, c = Math.cos(j.cabeceo), s = Math.sin(j.cabeceo), h = 0.55 * parte; camara.rotation.set(j.cabeceo, j.giro, j.inclinacion * 0.35);
    camara.position.set(j.x + Math.sin(j.giro) * (c * d + s * h), j.y - s * d + c * h, j.z + Math.cos(j.giro) * (c * d + s * h));
  };
  return { grupo, polvo, actualizar, seguir, aterrizar, volver, /** Con poca placa, menos bocanadas. */ propulsores: (si: boolean) => { humo.cantidad = si ? 1 : 0.35; }, estado: { tunica, mangas, humo, eje } };
}
