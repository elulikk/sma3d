import * as T from 'three';

/** Traje de vuelo original, liviano y armado con piezas simples; no carga modelos externos. */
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
  const P = (x: number, y: number, z: number) => new T.Vector3(x, y, z), vuelo = new T.Group(), rodillas = new T.Group(); let destino = vuelo;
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
  const L = [-1, 1], manos = L.map((l) => P(l * 0.43, -0.3, 0)), botas = L.map((l) => P(l * 0.14, -1, 0.02));
  cuerpo(P(0, -0.36, 0.04), P(0, 0.53, -0.01), L.map((l, i) => [P(l * 0.23, 0.25, 0), P(l * 0.37, -0.02, 0.05), manos[i]]), L.map((l, i) => [P(l * 0.13, -0.42, 0.02), P(l * 0.13, -0.68, -0.02), botas[i]]));
  const arriba = P(0, 1, 0), empuje: T.Mesh[] = [];
  for (const [p, r] of [...manos.map((m) => [m, 0.075] as const), ...botas.map((b) => [b, 0.06] as const)]) {
    const llama = new T.Mesh(new T.ConeGeometry(r, 1, 7), new T.MeshBasicMaterial({ color: 0x7ddcff, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
    llama.position.copy(p); llama.quaternion.setFromUnitVectors(arriba, P(0, -1, 0)); llama.userData.pie = p.y - 0.07; poner(llama); empuje.push(llama);
    poner(esfera(p.x, p.y, p.z, r * 0.72, r * 0.72, r * 0.72, visor, 6));
  }
  destino = rodillas;
  cuerpo(P(0, -0.27, 0.2), P(0, 0.44, -0.2), [[P(0.23, 0.2, -0.06), P(0.36, -0.17, -0.2), P(0.29, -0.57, -0.33)], [P(-0.23, 0.2, -0.06), P(-0.52, 0.18, 0.17), P(-0.72, 0.4, 0.38)]],
    [[P(0.13, -0.32, 0.18), P(0.18, -0.54, -0.04), P(0.18, -0.57, 0.42)], [P(-0.13, -0.3, 0.16), P(-0.21, -0.14, -0.28), P(-0.21, -0.58, -0.25)]]);
  rodillas.visible = grupo.visible = false; grupo.add(vuelo, rodillas);

  // Polvareda del golpe: un anillo bajo de nubecitas que se abre y se va
  const LADO = 32, px = new Uint8Array(LADO * LADO * 4).fill(255);
  for (let i = 0; i < LADO * LADO; i++) { const r = Math.hypot((i % LADO) - 15.5, Math.floor(i / LADO) - 15.5) / 15.5; px[i * 4 + 3] = 255 * Math.max(0, 1 - r) ** 1.6; } // borde difuso
  const mancha = new T.DataTexture(px, LADO, LADO); mancha.magFilter = mancha.minFilter = T.LinearFilter; mancha.needsUpdate = true;
  const polvo = new T.Group(), nube = new T.MeshLambertMaterial({ color: 0xcbbda3, map: mancha, transparent: true, depthWrite: false }), hoja = new T.PlaneGeometry(2, 2); polvo.visible = false;
  for (let i = 0; i < 30; i++) { const m = new T.Mesh(hoja, nube); m.userData = { a: (i / 30) * 6.283 + Math.sin(i * 7) * 0.15, r: 0.75 + 0.35 * Math.abs(Math.sin(i * 12.9)) }; polvo.add(m); }
  /** Un cuadro del aterrizaje. `golpe`: segundos desde que tocó el piso (negativo si cae); `lejos`: de 1 a 0, la cámara entra en los ojos; `fuerza`: agranda la polvareda. */
  const aterrizar = (x: number, y: number, z: number, rumbo: number, resta: number, golpe: number, lejos: number, fuerza = 1) => {
    const abajo = golpe >= 0; vuelo.visible = !abajo; rodillas.visible = abajo && lejos > 0.3;
    grupo.position.set(x, y - 1.05 + (abajo ? 0 : 0.42 * (1 - resta)), z); grupo.rotation.set(picada * resta, rumbo, 0); // venía de cabeza: gira y cae con los pies
    for (const l of empuje) { l.scale.y = 0.2 + 0.55 * resta; l.position.y = l.userData.pie - l.scale.y / 2; } // se apagan al llegar
    polvo.visible = abajo && golpe < 1.2; polvo.position.set(x, y - 1.7, z); polvo.scale.setScalar(0.6 + 0.65 * fuerza); nube.opacity = 0.9 * Math.max(0, 1 - golpe / 1.2) ** 1.5;
    const abre = 0.4 + 2.6 * (1 - Math.exp(-golpe * 3.5));
    for (const m of polvo.children) { const { a, r } = m.userData, t = 0.35 + 0.75 * Math.min(1, golpe * 1.5) * r; m.position.set(Math.cos(a) * abre * r, t * 0.4, Math.sin(a) * abre * r); m.scale.set(t * 1.3, t * 0.75, 1); m.rotation.y = rumbo; // de frente a la cámara, que siempre está atrás
      }
    primera = true;
  };
  const volver = () => { vuelo.visible = true; rodillas.visible = polvo.visible = false; };
  let acostado = 0, vel = 0, picada = 0, primera = true; const antes = new T.Vector3(), gira = { rumbo: 0, cabeceo: 0 };
  /** El cuerpo acompaña con un leve retraso: parado cuando flota, acostado hacia adelante cuando avanza. */
  const actualizar = (x: number, y: number, z: number, rumbo: number, cabeceo: number, balanceo: number, dt: number) => {
    const k = 1 - Math.exp(-dt * 7), dx = x - antes.x, dy = y - antes.y, dz = z - antes.z, salto = primera || Math.hypot(dx, dy, dz) > 60; antes.set(x, y, z);
    const c = Math.cos(cabeceo), avance = salto ? 0 : (-Math.sin(rumbo) * c * dx + Math.sin(cabeceo) * dy - Math.cos(rumbo) * c * dz) / dt;
    if (salto) { gira.rumbo = rumbo; gira.cabeceo = cabeceo; primera = false; }
    vel += ((salto ? 0 : Math.hypot(dx, dy, dz) / dt) - vel) * k; acostado += (T.MathUtils.clamp(avance / 45, -0.25, 1) - acostado) * (1 - Math.exp(-dt * 4));
    gira.rumbo += Math.atan2(Math.sin(rumbo - gira.rumbo), Math.cos(rumbo - gira.rumbo)) * k; gira.cabeceo += (cabeceo - gira.cabeceo) * k;
    grupo.position.set(x, y - 1.05, z);
    grupo.rotation.order = 'YXZ'; grupo.rotation.set(gira.cabeceo * Math.abs(acostado) - acostado * 1.25, gira.rumbo, balanceo); picada = grupo.rotation.x;
    const fuerza = Math.min(0.75, 0.22 + vel / 160) * (0.94 + Math.sin(performance.now() * 0.018) * 0.06);
    for (const llama of empuje) { llama.scale.y = fuerza; llama.position.y = llama.userData.pie - fuerza / 2; }
  };
  /** La cámara va atada al traje, sin retraso: a cualquier velocidad queda a la misma distancia, apenas más lejos cuando corre. */
  const seguir = (camara: T.PerspectiveCamera, j: { x: number; y: number; z: number; giro: number; cabeceo: number; inclinacion: number }, parte = 1) => {
    const d = (3.9 + 1.1 * Math.min(1, vel / 150)) * parte, c = Math.cos(j.cabeceo);
    camara.rotation.set(j.cabeceo, j.giro, j.inclinacion * 0.35);
    camara.position.set(j.x + Math.sin(j.giro) * c * d, j.y - Math.sin(j.cabeceo) * d, j.z + Math.cos(j.giro) * c * d);
  };
  return { grupo, polvo, actualizar, seguir, aterrizar, volver };
}
