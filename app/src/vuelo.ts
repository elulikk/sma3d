import * as T from 'three';

/** Traje de vuelo original, liviano y armado con piezas simples; no carga modelos externos. */
export function crearTrajeVuelo() {
  const grupo = new T.Group(), oscuro = new T.MeshLambertMaterial({ color: 0x26323a }), placas = new T.MeshLambertMaterial({ color: 0x52616b }), visor = new T.MeshLambertMaterial({ color: 0x12212a, emissive: 0x14718a, emissiveIntensity: 0.8 }), detalle = new T.MeshLambertMaterial({ color: 0xd87942 });
  const esfera = (x: number, y: number, z: number, rx: number, ry: number, rz: number, material: T.Material, lados = 8) => {
    const m = new T.Mesh(new T.SphereGeometry(1, lados, 6), material); m.position.set(x, y, z); m.scale.set(rx, ry, rz); m.castShadow = true; grupo.add(m); return m;
  };
  const tramo = (a: T.Vector3, b: T.Vector3, radio: number, material: T.Material) => {
    const d = b.clone().sub(a), m = new T.Mesh(new T.CylinderGeometry(radio * 0.86, radio, d.length(), 7), material);
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; grupo.add(m); return m;
  };
  const arriba = new T.Vector3(0, 1, 0), empuje: T.Mesh[] = [];
  esfera(0, 0, 0.02, 0.25, 0.38, 0.15, oscuro); // torso
  esfera(0, -0.36, 0.04, 0.2, 0.18, 0.14, placas); // cadera
  esfera(0, 0.53, -0.01, 0.17, 0.19, 0.17, oscuro); // casco
  esfera(0, 0.55, -0.145, 0.125, 0.075, 0.045, visor, 10); // visor cerrado
  esfera(0, 0.07, -0.14, 0.07, 0.08, 0.035, detalle, 6); // señal del pecho, sin insignias

  for (const lado of [-1, 1]) {
    const hombro = new T.Vector3(lado * 0.23, 0.25, 0), codo = new T.Vector3(lado * 0.47, 0.12, -0.27), mano = new T.Vector3(lado * 0.56, -0.05, -0.55);
    esfera(hombro.x, hombro.y, hombro.z, 0.13, 0.14, 0.13, placas);
    tramo(hombro, codo, 0.085, oscuro); esfera(codo.x, codo.y, codo.z, 0.09, 0.09, 0.09, detalle, 6);
    tramo(codo, mano, 0.07, placas); esfera(mano.x, mano.y, mano.z, 0.09, 0.08, 0.12, oscuro);
    const rodilla = new T.Vector3(lado * 0.13, -0.68, -0.04), bota = new T.Vector3(lado * 0.15, -0.98, 0.12);
    const muslo = new T.Vector3(lado * 0.13, -0.42, 0.02);
    tramo(muslo, rodilla, 0.105, oscuro); esfera(rodilla.x, rodilla.y, rodilla.z, 0.105, 0.11, 0.11, detalle, 6);
    tramo(rodilla, bota, 0.075, placas); esfera(bota.x, bota.y, bota.z, 0.105, 0.07, 0.17, oscuro);

    for (const [p, r, largo] of [[mano, 0.075, 0.35], [bota, 0.06, 0.28]] as [T.Vector3, number, number][]) {
      const llama = new T.Mesh(new T.ConeGeometry(r, 1, 7), new T.MeshBasicMaterial({ color: 0x7ddcff, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      llama.position.copy(p).add(new T.Vector3(0, -0.01, 0.23)); llama.quaternion.setFromUnitVectors(arriba, new T.Vector3(0, -0.16, 1).normalize()); llama.scale.y = largo; llama.visible = false; grupo.add(llama); empuje.push(llama);
      esfera(p.x, p.y, p.z, r * 0.72, r * 0.72, r * 0.72, visor, 6);
    }
  }

  grupo.visible = false;
  const actualizar = (x: number, y: number, z: number, rumbo: number, cabeceo: number, balanceo: number, velocidad: number) => {
    grupo.position.set(x, y - 1.05, z);
    grupo.rotation.order = 'YXZ'; grupo.rotation.set(cabeceo * 0.7, rumbo, balanceo);
    const fuerza = Math.max(0.25, Math.min(1.6, velocidad / 60)), temblor = 0.94 + Math.sin(performance.now() * 0.018) * 0.06;
    for (const llama of empuje) { llama.visible = velocidad > 2; llama.scale.setScalar(1); llama.scale.y = fuerza * temblor; }
  };
  return { grupo, actualizar };
}
