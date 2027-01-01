import { readFileSync } from 'node:fs';
import { Box3, SkinnedMesh, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { describe, expect, it } from 'vitest';
import { armarTraje, sinGiros } from '../app/src/trajeModelo';

const traer = async () => {
  const b = readFileSync(new URL('../app/public/texturas/traje.glb', import.meta.url));
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')).scene;
};
const caja = (o: Object3D) => {
  o.updateMatrixWorld(true); const total = new Box3();
  o.traverse((m) => { if (m instanceof SkinnedMesh) { m.skeleton.update(); const v = new Vector3(); for (let i = 0; i < m.geometry.getAttribute('position').count; i++) total.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)); } });
  return total;
};

describe('armadura de vuelo', () => {
  it('pesa poco y cuelga con los brazos al costado, mirando al norte', async () => {
    expect(readFileSync(new URL('../app/public/texturas/traje.glb', import.meta.url)).length).toBeLessThan(400_000);
    const t = armarTraje(await traer()); t.acomodar(sinGiros());
    const c = caja(t.figura), alto = c.max.y - c.min.y;
    expect(alto).toBeGreaterThan(1.7); expect(alto).toBeLessThan(2);
    expect(c.max.x - c.min.x).toBeLessThan(1.1); // en cruz mediría como el alto
    const p = new Vector3();
    expect(t.punto('LeftHand', p).x).toBeLessThan(-0.15); expect(p.y).toBeLessThan(0);
    expect(t.punto('RightHand', p).x).toBeGreaterThan(0.15);
    const pie = t.punto('LeftFoot', new Vector3());
    expect(pie.y).toBeLessThan(-0.9);
    expect(new Box3().setFromObject(t.figura.getObjectByName('mixamorigLeftToeBase_058')!).getCenter(new Vector3()).z).toBeLessThan(pie.z);
  });

  it('levanta un brazo hacia adelante y apoya en el piso', async () => {
    const t = armarTraje(await traer()), g = sinGiros();
    g.RightArm.setFromUnitVectors(new Vector3(0, -1, 0), new Vector3(0, 0, -1)); g.RightForeArm.copy(g.RightArm); g.RightHand.copy(g.RightArm); t.acomodar(g);
    const mano = t.punto('RightHand', new Vector3()), hombro = t.punto('RightArm', new Vector3());
    expect(hombro.z - mano.z).toBeGreaterThan(0.4); expect(Math.abs(mano.y - hombro.y)).toBeLessThan(0.1);
    t.apoyar(new Vector3(0, -0.2, 0.1), -0.6);
    expect(caja(t.figura).min.y).toBeGreaterThan(-0.85);
    expect(caja(t.figura).min.y).toBeLessThan(-0.55);
  });
});
