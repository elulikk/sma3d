import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { EN, PESOS, QUIETO, empujeDe, estelaDe, mezclar, pesosDe, repartir, sinPesos, type Pose } from './poses';
import { crearPropulsores } from './propulsores';
import { armarTraje, sinGiros, type ModeloTraje } from './trajeModelo';

declare const __VERSION__: string;

/**
 * El traje de vuelo. El cuerpo que se ve es la armadura de texturas/traje.glb, que se baja la primera vez que hace falta;
 * mientras llega, o si no llega, se ve un traje simple armado con piezas, cuyas articulaciones son las que mandan.
 */
export function crearTrajeVuelo() {
  const grupo = new T.Group(), oscuro = new T.MeshLambertMaterial({ color: 0x26323a }), placas = new T.MeshLambertMaterial({ color: 0x52616b }), visor = new T.MeshLambertMaterial({ color: 0x12212a, emissive: 0x14718a, emissiveIntensity: 0.8 }), detalle = new T.MeshLambertMaterial({ color: 0xd87942 });
  const esfera = (x: number, y: number, z: number, rx: number, ry: number, rz: number, material: T.Material, lados = 8) => {
    const m = new T.Mesh(new T.SphereGeometry(1, lados, 6), material); m.position.set(x, y, z); m.scale.set(rx, ry, rz); return m;
  };
  const tramo = (a: T.Vector3, b: T.Vector3, radio: number, material: T.Material) => {
    const d = b.clone().sub(a), m = new T.Mesh(new T.CylinderGeometry(radio * 0.86, radio, d.length(), 7), material);
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m;
  };
  // De rodillas: un puño y una rodilla en el piso, el otro brazo hacia atrás. El piso queda 0,65 m abajo del centro
  const P = (x: number, y: number, z: number) => new T.Vector3(x, y, z), vuelo = new T.Group(), rodillas = new T.Group(), eje = new T.Group(); let destino: T.Object3D = rodillas;
  const poner = (m: T.Mesh) => { destino.add(m); return m; };
  const cuerpo = (cadera: T.Vector3, casco: T.Vector3, brazos: T.Vector3[][], piernas: T.Vector3[][]) => {
    poner(esfera(0, 0, 0.02, 0.25, 0.38, 0.15, oscuro)).rotation.x = Math.atan2(cadera.z, -cadera.y) * -0.8; // torso
    poner(esfera(cadera.x, cadera.y, cadera.z, 0.2, 0.18, 0.14, placas));
    poner(esfera(casco.x, casco.y, casco.z, 0.17, 0.19, 0.17, oscuro));
    poner(esfera(casco.x, casco.y + 0.02, casco.z - 0.135, 0.125, 0.075, 0.045, visor, 10)); // visor cerrado
    poner(esfera(0, 0.07, -0.14, 0.07, 0.08, 0.035, detalle, 6)); // señal del pecho, sin insignias
    for (const [hombro, codo, mano] of brazos) {
      poner(esfera(hombro.x, hombro.y, hombro.z, 0.13, 0.14, 0.13, placas)); poner(tramo(hombro, codo, 0.085, oscuro)); poner(esfera(codo.x, codo.y, codo.z, 0.09, 0.09, 0.09, detalle, 6));
      poner(tramo(codo, mano, 0.07, placas)); poner(esfera(mano.x, mano.y, mano.z, 0.09, 0.08, 0.12, oscuro));
    }
    for (const [muslo, rodilla, bota] of piernas) {
      poner(tramo(muslo, rodilla, 0.105, oscuro)); poner(esfera(rodilla.x, rodilla.y, rodilla.z, 0.105, 0.11, 0.11, detalle, 6));
      poner(tramo(rodilla, bota, 0.075, placas)); poner(esfera(bota.x, bota.y, bota.z, 0.105, 0.07, 0.17, oscuro));
    }
  };
  // Volando: el mismo cuerpo, pero con articulaciones. Cada parte cuelga de la anterior; los ángulos salen de poses.ts
  const parte = (padre: T.Object3D, x: number, y: number, z: number) => { const g = new T.Group(); g.position.set(x, y, z); padre.add(g); destino = g; return g; };
  const llano = new T.MeshBasicMaterial({ color: 0x7ddcff, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), cono = new T.ConeGeometry(1, 1, 7).rotateX(Math.PI).translate(0, -0.5, 0);
  const bocas: { boca: T.Group; simple: T.Mesh; ancho: number; en: number }[] = [];
  const boquilla = (padre: T.Object3D, y: number, z: number, ancho: number, en: number) => {
    poner(esfera(0, y + 0.03, z, ancho * 0.75, ancho * 0.6, ancho * 0.75, visor, 6));
    const boca = parte(padre, 0, y, z), simple = new T.Mesh(cono, llano); poner(simple); bocas.push({ boca, simple, ancho, en });
  };
  destino = vuelo;
  poner(esfera(0, 0, 0.02, 0.25, 0.38, 0.15, oscuro)); poner(esfera(0, -0.36, 0.04, 0.2, 0.18, 0.14, placas)); poner(esfera(0, 0.07, -0.14, 0.07, 0.08, 0.035, detalle, 6));
  const cabeza = parte(vuelo, 0, 0.36, 0); poner(esfera(0, 0.17, -0.01, 0.17, 0.19, 0.17, oscuro)); poner(esfera(0, 0.19, -0.145, 0.125, 0.075, 0.045, visor, 10));
  const lados = [-1, 1].map((l) => {
    const en = l < 0 ? EN.izq : EN.der, cero = P(0, 0, 0);
    const hombro = parte(vuelo, l * 0.25, 0.25, 0.01); poner(esfera(0, 0, 0, 0.13, 0.14, 0.13, placas)); poner(tramo(cero, P(0, -0.3, 0), 0.085, oscuro));
    const codo = parte(hombro, 0, -0.3, 0); poner(esfera(0, 0, 0, 0.09, 0.09, 0.09, detalle, 6)); poner(tramo(cero, P(0, -0.27, 0), 0.07, placas));
    const mano = parte(codo, 0, -0.3, 0); poner(esfera(0, 0, 0, 0.075, 0.06, 0.08, oscuro));
    boquilla(mano, -0.06, 0, 0.065, en + EN.fuerza);
    const dedos = parte(mano, 0, 0, -0.02); poner(esfera(0, 0, -0.1, 0.06, 0.028, 0.085, oscuro, 6));
    const cadera = parte(vuelo, l * 0.13, -0.42, 0.02); poner(tramo(cero, P(0, -0.28, 0), 0.105, oscuro));
    const rodilla = parte(cadera, 0, -0.28, 0); poner(esfera(0, 0, -0.02, 0.1, 0.11, 0.1, detalle, 6)); poner(tramo(cero, P(0, -0.31, 0), 0.08, placas));
    const pie = parte(rodilla, 0, -0.32, 0); poner(esfera(0, 0, -0.05, 0.1, 0.07, 0.17, oscuro));
    boquilla(pie, -0.075, -0.01, 0.085, en + EN.fuerza + 1);
    return { l, en, hombro, codo, mano, dedos, cadera, rodilla, pie };
  });
  destino = rodillas;
  cuerpo(P(0, -0.27, 0.2), P(0, 0.44, -0.2), [[P(0.23, 0.2, -0.06), P(0.36, -0.17, -0.2), P(0.29, -0.57, -0.33)], [P(-0.23, 0.2, -0.06), P(-0.52, 0.18, 0.17), P(-0.72, 0.4, 0.38)]],
    [[P(0.13, -0.32, 0.18), P(0.18, -0.54, -0.04), P(0.18, -0.57, 0.42)], [P(-0.13, -0.3, 0.16), P(-0.21, -0.14, -0.28), P(-0.21, -0.58, -0.25)]]);
  const chorros = crearPropulsores(); let completos = true;

  // La armadura: copia cada articulación del traje simple, y las bocas pasan a sus manos y sus botas
  let modelo: ModeloTraje | undefined, pedido = false;
  const giros = sinGiros(), q = new T.Quaternion(), X = new T.Vector3(1, 0, 0), ABAJO = new T.Vector3(0, -1, 0), en = new T.Vector3(), corre = new T.Vector3();
  const ponerModelo = (escena: T.Object3D) => {
    modelo = armarTraje(escena); eje.add(modelo.figura);
    vuelo.traverse((o) => { if (o instanceof T.Mesh && !bocas.some((b) => b.simple === o)) o.visible = false; });
    rodillas.traverse((o) => { if (o instanceof T.Mesh) o.visible = false; });
    for (const { boca } of bocas) vuelo.add(boca);
  };
  const cargar = () => {
    if (pedido || typeof window === 'undefined') return; pedido = true;
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`./texturas/traje.glb?v=${__VERSION__}`).then(({ scene }) => ponerModelo(scene))
      .catch((e) => { pedido = false; console.warn('traje', e); });
  };
  /** La armadura como el traje simple en esta pose. */
  const vestir = (p: Pose) => {
    if (!modelo) return;
    giros.Head.copy(cabeza.quaternion); giros.Spine.identity(); modelo.derecho();
    for (const { l, en: donde, hombro, codo, mano, cadera, rodilla, pie } of lados) {
      const L = l < 0 ? 'Left' : 'Right';
      giros[`${L}Arm`].copy(hombro.quaternion).premultiply(q.setFromAxisAngle(new T.Vector3(0, 0, 1), l * 0.1)); // la armadura es ancha: los brazos, un poco más abiertos
      giros[`${L}ForeArm`].copy(giros[`${L}Arm`]).multiply(codo.quaternion);
      giros[`${L}Hand`].copy(giros[`${L}ForeArm`]).multiply(mano.quaternion).multiply(q.setFromAxisAngle(X, p[donde + EN.brazo + 3] * 1.2)); // con la palma al piso, la muñeca quebrada
      giros[`${L}UpLeg`].copy(cadera.quaternion); giros[`${L}Leg`].copy(cadera.quaternion).multiply(rodilla.quaternion); giros[`${L}Foot`].copy(giros[`${L}Leg`]).multiply(pie.quaternion);
    }
    modelo.acomodar(giros);
    // Las llamas salen de la palma y de la suela
    lados.forEach(({ l }, i) => {
      const L = l < 0 ? 'Left' : 'Right', palma = bocas[i * 2].boca, suela = bocas[i * 2 + 1].boca;
      palma.quaternion.copy(giros[`${L}ForeArm`]); modelo!.punto(`${L}Hand`, en); palma.position.copy(en).add(corre.set(0, -0.09, 0).applyQuaternion(giros[`${L}Hand`]));
      suela.quaternion.copy(giros[`${L}Foot`]); modelo!.punto(`${L}Foot`, en); suela.position.copy(en).add(corre.set(0, -0.12, -0.05).applyQuaternion(giros[`${L}Foot`]));
    });
  };
  /** De rodillas al tocar el piso: cada tramo apunta como en el traje simple (ver `cuerpo`, abajo). */
  const arrodillar = () => {
    if (!modelo) return;
    const a = (x: number, y: number, z: number) => new T.Vector3(x, y, z).normalize(), pon = (n: keyof typeof giros, x: number, y: number, z: number) => giros[n].setFromUnitVectors(ABAJO, a(x, y, z));
    giros.Head.identity(); giros.Spine.setFromAxisAngle(X, -0.5);
    pon('LeftArm', -0.29, -0.02, 0.23); pon('LeftForeArm', -0.2, 0.22, 0.21); giros.LeftHand.copy(giros.LeftForeArm);
    pon('RightArm', 0.13, -0.37, -0.14); pon('RightForeArm', -0.07, -0.4, -0.13); giros.RightHand.copy(giros.RightForeArm);
    pon('LeftUpLeg', -0.08, 0.16, -0.44); pon('LeftLeg', 0, -0.44, 0.03); pon('RightUpLeg', 0.05, -0.22, -0.22); pon('RightLeg', 0, -0.03, 0.46);
    giros.LeftFoot.identity(); giros.RightFoot.setFromAxisAngle(X, -1.1);
    modelo.acomodar(giros); modelo.apoyar(corre.set(0, -0.22, 0.14), -0.62);
  };
  rodillas.visible = grupo.visible = false; eje.rotation.order = 'YZX'; eje.add(vuelo, rodillas); grupo.add(eje, chorros.malla); // YZX: se ladea siempre alrededor de la línea de avance, parado o tendido
  /** Completos, con halo y estela; si no, un cono liso por boca, lo más liviano. */
  const propulsores = (si: boolean) => { completos = si; chorros.malla.visible = si; for (const b of bocas) b.simple.visible = !si; };
  propulsores(true);

  const acomodar = (p: Pose) => {
    cabeza.rotation.set(p[EN.cabeza], p[EN.mira], 0);
    for (const { l, en, hombro, codo, mano, dedos, cadera, rodilla, pie } of lados) {
      const b = en + EN.brazo, q = en + EN.pierna;
      hombro.rotation.set(p[b], 0, l * p[b + 1]); codo.rotation.x = p[b + 2]; dedos.rotation.x = -(1 - p[b + 3]) * 1.5; mano.rotation.x = p[b + 4];
      cadera.rotation.set(p[q], 0, l * p[q + 1]); rodilla.rotation.x = -p[q + 2]; pie.rotation.x = -p[q + 3];
    }
  };
  const m4 = new T.Matrix4(), alReves = new T.Matrix4();
  /** Las llamas salen de cada boca, para donde apunte. `fuerza`: la general; cada pose la reparte entre manos y botas. */
  const encender = (p: Pose, fuerza: number, estela: number) => {
    if (!completos) { for (const { simple, ancho, en } of bocas) simple.scale.set(ancho, Math.max(0.01, ancho * 11 * fuerza * p[en] * (0.94 + 0.06 * Math.sin(tiempo * 18))), ancho); return; }
    grupo.updateMatrixWorld(true); alReves.copy(grupo.matrixWorld).invert(); const { u } = chorros;
    bocas.forEach(({ boca, ancho, en }, i) => {
      m4.multiplyMatrices(alReves, boca.matrixWorld); u.boca.value[i].setFromMatrixPosition(m4); u.sale.value[i].setFromMatrixColumn(m4, 1).normalize().negate();
      u.fuerza.value[i] = Math.max(0, fuerza * p[en]); u.ancho.value[i] = ancho;
    });
    u.t.value = tiempo % 600; u.luz.value = estela;
  };

  // Polvareda del golpe: un anillo bajo de nubecitas que se abre y se va
  const LADO = 32, px = new Uint8Array(LADO * LADO * 4).fill(255);
  for (let i = 0; i < LADO * LADO; i++) { const r = Math.hypot((i % LADO) - 15.5, Math.floor(i / LADO) - 15.5) / 15.5; px[i * 4 + 3] = 255 * Math.max(0, 1 - r) ** 1.6; } // borde difuso
  const mancha = new T.DataTexture(px, LADO, LADO); mancha.magFilter = mancha.minFilter = T.LinearFilter; mancha.needsUpdate = true;
  const polvo = new T.Group(), nube = new T.MeshLambertMaterial({ color: 0xcbbda3, map: mancha, transparent: true, depthWrite: false }), hoja = new T.PlaneGeometry(2, 2); polvo.visible = false;
  for (let i = 0; i < 30; i++) { const m = new T.Mesh(hoja, nube); m.userData = { a: (i / 30) * 6.283 + Math.sin(i * 7) * 0.15, r: 0.75 + 0.35 * Math.abs(Math.sin(i * 12.9)) }; polvo.add(m); }
  /** Un cuadro del aterrizaje. `golpe`: segundos desde que tocó el piso (negativo si cae); `lejos`: de 1 a 0, la cámara entra en los ojos; `fuerza`: agranda la polvareda. */
  const aterrizar = (x: number, y: number, z: number, rumbo: number, resta: number, golpe: number, lejos: number, fuerza = 1) => {
    const abajo = golpe >= 0; cargar(); vuelo.visible = !abajo; rodillas.visible = abajo && lejos > 0.3; if (modelo) modelo.figura.visible = !abajo || lejos > 0.3;
    grupo.position.set(x, y - 1.05 + (abajo ? 0 : 0.42 * (1 - resta)), z); eje.rotation.set(picada * resta, rumbo, ladeo * resta); // venía de cabeza: gira y cae con los pies
    chorros.malla.visible = completos && !abajo;
    if (!abajo) { for (let i = 0; i < pose.length; i++) caida[i] = QUIETO[i] + (pose[i] - QUIETO[i]) * resta; acomodar(caida); vestir(caida); encender(caida, empuje * (0.25 + 0.75 * resta), chorros.u.luz.value * resta); } // se apagan al llegar
    if (abajo) arrodillar();
    polvo.visible = abajo && golpe < 1.2; polvo.position.set(x, y - 1.7, z); polvo.scale.setScalar(0.6 + 0.65 * fuerza); nube.opacity = 0.9 * Math.max(0, 1 - golpe / 1.2) ** 1.5;
    const abre = 0.4 + 2.6 * (1 - Math.exp(-golpe * 3.5));
    for (const m of polvo.children) { const { a, r } = m.userData, t = 0.35 + 0.75 * Math.min(1, golpe * 1.5) * r; m.position.set(Math.cos(a) * abre * r, t * 0.4, Math.sin(a) * abre * r); m.scale.set(t * 1.3, t * 0.75, 1); m.rotation.y = rumbo; // de frente a la cámara, que siempre está atrás
      }
    primera = true;
  };
  const volver = () => { vuelo.visible = true; if (modelo) modelo.figura.visible = true; rodillas.visible = polvo.visible = false; chorros.malla.visible = completos; primera = true; };
  let vel = 0, picada = 0, ladeo = 0, empuje = 0.1, tiempo = 0, freno = 0, giro = 0, primera = true;
  const antes = new T.Vector3(), gira = { rumbo: 0, cabeceo: 0 }, previo = { avance: 0, vel: 0, rumbo: 0 }, pesos = sinPesos(), pose = mezclar(pesos), caida = [...pose], haciaAtras = new T.Vector3();
  /** El cuerpo acompaña con un leve retraso lo que de verdad se mueve: flota, se tiende, se ladea, frena con las palmas. Ver poses.ts. */
  /** Estira el brazo de esa mano (0 izquierda, 1 derecha) hacia donde se mira, para tirar. */
  const tiro = [0, 0], disparar = (i: number) => { tiro[i] = 1; };
  const actualizar = (x: number, y: number, z: number, rumbo: number, cabeceo: number, balanceo: number, dt: number) => {
    const k = 1 - Math.exp(-dt * 7), dx = x - antes.x, dy = y - antes.y, dz = z - antes.z, salto = primera || Math.hypot(dx, dy, dz) > 30 + 2500 * dt; antes.set(x, y, z); tiempo += dt;
    if (salto) { gira.rumbo = previo.rumbo = rumbo; gira.cabeceo = cabeceo; previo.avance = previo.vel = freno = giro = 0; primera = false; }
    const v = salto ? 0 : Math.hypot(dx, dy, dz) / dt, va = salto ? { avance: 0, costado: 0, vertical: 0 } : repartir(dx / dt, dy / dt, dz / dt, rumbo, cabeceo);
    const vuelta = Math.atan2(Math.sin(rumbo - previo.rumbo), Math.cos(rumbo - previo.rumbo)) / dt;
    const afloja = va.avance > 1 ? T.MathUtils.clamp((previo.avance - va.avance) / dt / (4 * Math.max(15, va.avance)) * 1.4 - 0.25, 0, 1) : 0; // al soltar, la velocidad cae a razón de 4 por segundo
    const apura = salto ? 0 : T.MathUtils.clamp((v - previo.vel) / dt / 32, 0, 1);
    previo.avance = va.avance; previo.vel = v; previo.rumbo = rumbo;
    freno += (afloja - freno) * (1 - Math.exp(-dt * 12)); giro += (vuelta - giro) * (1 - Math.exp(-dt * 6)); vel += (v - vel) * k;
    const meta = pesosDe({ ...va, freno, giro }), kp = 1 - Math.exp(-dt * 5); for (const c of PESOS) pesos[c] += (meta[c] - pesos[c]) * kp;
    mezclar(pesos, pose); cargar();
    const calma = Math.max(0, 1 - vel / 15), ola = Math.sin(tiempo * 1.7) * 0.05 * calma, otra = Math.sin(tiempo * 1.3 + 1) * 0.06 * calma; // flotando nunca se queda del todo quieto
    for (const e of [EN.izq, EN.der]) { pose[e + EN.brazo + 1] += ola; pose[e + EN.pierna + 2] += e === EN.izq ? otra : -otra; }
    gira.rumbo += Math.atan2(Math.sin(rumbo - gira.rumbo), Math.cos(rumbo - gira.rumbo)) * k; gira.cabeceo += (cabeceo - gira.cabeceo) * k;
    grupo.position.set(x, y - 1.05, z);
    picada = gira.cabeceo * pesos.avance + pose[EN.inclina]; ladeo = balanceo + pose[EN.ladeo];
    eje.rotation.set(picada, gira.rumbo + pose[EN.torsion], ladeo);
    [EN.izq, EN.der].forEach((e, i) => { // el brazo que tira apunta con la mira, se tienda o no el cuerpo, y vuelve de a poco
      const w = Math.min(1, tiro[i] * 2); tiro[i] = Math.max(0, tiro[i] - dt * 1.6); if (!w) return;
      const b = e + EN.brazo; [Math.PI / 2 + cabeceo - picada, 0.08, 0, 1, 0].forEach((v, k) => { pose[b + k] += (v - pose[b + k]) * w; });
    });
    acomodar(pose); vestir(pose);
    const quiere = empujeDe(vel, Math.max(apura, freno)); empuje += (quiere - empuje) * (1 - Math.exp(-dt * (quiere > empuje ? 12 : 4)));
    if (v > 1) chorros.u.estela.value.copy(haciaAtras.set(-dx, -dy, -dz).multiplyScalar(Math.min(3.2, vel / 80) / (v * dt)));
    encender(pose, empuje, estelaDe(vel));
  };
  /** La cámara va atada al traje, sin retraso: a cualquier velocidad queda a la misma distancia, apenas más lejos cuando corre. */
  const seguir = (camara: T.PerspectiveCamera, j: { x: number; y: number; z: number; giro: number; cabeceo: number; inclinacion: number }, parte = 1) => {
    const d = (3.9 + 1.1 * Math.min(1, vel / 150)) * parte, c = Math.cos(j.cabeceo);
    camara.rotation.set(j.cabeceo, j.giro, j.inclinacion * 0.35);
    camara.position.set(j.x + Math.sin(j.giro) * c * d, j.y - Math.sin(j.cabeceo) * d, j.z + Math.cos(j.giro) * c * d);
  };
  /** Dónde está, en el mundo, la palma de esa mano. */
  const mano = (i: number, sale: T.Vector3) => { grupo.updateMatrixWorld(true); return bocas[i * 2].boca.getWorldPosition(sale); };
  return { grupo, polvo, precargar: cargar, actualizar, disparar, mano, seguir, aterrizar, volver, propulsores, /** Para las pruebas. */ ponerModelo, /** Para las pruebas. */ estado: { pose, pesos, bocas, chorros, eje, get empuje() { return empuje; } } };
}
