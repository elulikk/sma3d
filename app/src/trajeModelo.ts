import * as T from 'three';

/**
 * La armadura del modo vuelo (ver herramientas/traje.mjs): un cuerpo con esqueleto de Mixamo que copia las articulaciones
 * del traje simple de vuelo.ts. Cada giro pedido parte de «colgando derecho hacia abajo, mirando al norte (-z)».
 */
export const HUESOS = ['Head', 'Spine', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'] as const;
export type Hueso = (typeof HUESOS)[number];
export type Giros = Record<Hueso, T.Quaternion>;
export const sinGiros = () => Object.fromEntries(HUESOS.map((n) => [n, new T.Quaternion()])) as Giros;

const ALTO = 1.86, CADERA = -0.2, ABAJO = new T.Vector3(0, -1, 0), ARRIBA = new T.Vector3(0, 1, 0);
/** Hacia qué hueso apunta cada tramo: para bajarle los brazos (vienen en cruz) y juntar las piernas. */
const SIGUE: Partial<Record<Hueso, string>> = { LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightArm: 'RightForeArm', RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot' };
/** Cuánto se gira la muñeca sobre sí misma, en cuartos de vuelta: así, al quebrarla, la palma mira al piso. */
const PRONA: Partial<Record<Hueso, number>> = { LeftForeArm: -0.5, LeftHand: -1, RightForeArm: 0.5, RightHand: 1 };

export function armarTraje(escena: T.Object3D) {
  const figura = new T.Group(), giro = new T.Group(); figura.add(giro); giro.add(escena);
  const hueso = new Map<string, T.Object3D>(), material = new Map<string, T.Material>();
  escena.traverse((o) => {
    if (o instanceof T.Mesh) {
      const de = o.material as T.MeshStandardMaterial;
      if (!material.has(de.name)) material.set(de.name, de.name === 'luz' ? new T.MeshLambertMaterial({ color: de.color, emissive: de.color, emissiveIntensity: 0.9 })
        : new T.MeshPhongMaterial({ color: de.color, specular: de.color.clone().lerp(new T.Color(0x808080), 0.5), shininess: 38 }));
      o.material = material.get(de.name)!; o.receiveShadow = true; o.frustumCulled = false; // la caja de un cuerpo con huesos queda vieja
    } else if (o.name.startsWith('mixamorig')) hueso.set(o.name.replace(/^mixamorig:?/, '').replace(/_\d+$/, ''), o);
  });
  const en = (n: string, v = new T.Vector3()) => figura.worldToLocal(hueso.get(n)!.getWorldPosition(v));
  figura.updateMatrixWorld(true);
  if (en('LeftToeBase').z > en('LeftFoot').z) giro.rotation.y = Math.PI; // el modelo mira hacia +z
  figura.updateMatrixWorld(true);
  const caja = new T.Box3().setFromObject(escena, true); giro.scale.setScalar(ALTO / (caja.max.y - caja.min.y));
  figura.updateMatrixWorld(true);
  const cadera = en('Hips'); giro.position.set(-cadera.x, -cadera.y, -cadera.z); figura.position.set(0, CADERA, 0); // la cadera en el origen de `giro`
  figura.updateMatrixWorld(true);

  // Cómo queda cada hueso «colgando»: es a esto a lo que se le suman los giros
  const base = {} as Record<Hueso, T.Quaternion>;
  for (const n of HUESOS) {
    const q = hueso.get(n)!.getWorldQuaternion(new T.Quaternion()), sigue = SIGUE[n];
    if (sigue || n.endsWith('Hand')) { // la mano sigue la línea del antebrazo
      const [a, b] = sigue ? [n, sigue] : [n.replace('Hand', 'ForeArm'), n];
      q.premultiply(new T.Quaternion().setFromUnitVectors(en(b).sub(en(a)).normalize(), ABAJO));
    }
    if (PRONA[n]) q.premultiply(new T.Quaternion().setFromAxisAngle(ARRIBA, PRONA[n]! * Math.PI / 2));
    base[n] = q;
  }

  // Los padres primero: cada giro es respecto del cuerpo, no del hueso de arriba
  const orden = [...HUESOS].sort((a, b) => hondo(hueso.get(a)!) - hondo(hueso.get(b)!)), padre = new T.Quaternion(), q = new T.Quaternion();
  function hondo(o: T.Object3D) { let n = 0; for (; o.parent; o = o.parent) n++; return n; }
  const acomodar = (g: Giros) => {
    for (const n of orden) {
      const h = hueso.get(n)!; padre.identity();
      for (let p = h.parent!; p !== figura; p = p.parent!) padre.premultiply(p.quaternion);
      h.quaternion.copy(padre.invert()).multiply(q.copy(g[n]).multiply(base[n]));
    }
    figura.updateWorldMatrix(false, true);
  };
  const APOYOS = ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot', 'LeftLeg', 'RightLeg', 'LeftHand', 'RightHand'], v = new T.Vector3();
  /** Lleva la cadera a `en` y después sube o baja todo para que lo más bajo del cuerpo apoye a la altura `piso`. */
  const apoyar = (punto: T.Vector3, piso: number) => {
    figura.position.copy(punto); figura.updateWorldMatrix(false, true);
    let bajo = Infinity; for (const n of APOYOS) bajo = Math.min(bajo, en(n, v).y);
    figura.position.y += piso - (punto.y + bajo); // `en` mide desde la figura
  };
  const derecho = () => figura.position.set(0, CADERA, 0);
  /** Dónde está un hueso, medido en el mismo espacio en que está puesta la figura. */
  const punto = (n: Hueso, sale: T.Vector3) => en(n, sale).add(figura.position);
  return { figura, acomodar, apoyar, derecho, punto };
}
export type ModeloTraje = ReturnType<typeof armarTraje>;
