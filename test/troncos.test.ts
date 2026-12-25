import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const DIR = new URL('../app/public/texturas/arboles/', import.meta.url);
interface Gltf { accessors: { bufferView: number; byteOffset?: number; count: number }[]; bufferViews: { byteOffset?: number; byteStride?: number }[]; materials: { name: string }[]; meshes: { primitives: { material: number; indices: number; attributes: { POSITION: number; NORMAL: number } }[] }[] }

describe('troncos', () => {
  it('las caras miran hacia afuera, para el mismo lado que sus normales', () => {
    const archivos = readdirSync(DIR).filter((f) => f.endsWith('-real.glb')); expect(archivos.length).toBeGreaterThan(8);
    for (const f of archivos) {
      const b = readFileSync(new URL(f, DIR)), n = b.readUInt32LE(12), j: Gltf = JSON.parse(b.toString('utf-8', 20, 20 + n)), desde = 28 + n;
      const lugar = (i: number) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView]; return { o: desde + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), paso: v.byteStride ?? 0, n: a.count }; };
      for (const p of j.meshes.flatMap((m) => m.primitives).filter((q) => j.materials[q.material].name === 'corteza')) {
        const P = lugar(p.attributes.POSITION), N = lugar(p.attributes.NORMAL), I = lugar(p.indices); let bien = 0;
        const pos = (k: number) => [0, 2, 4].map((c) => b.readInt16LE(P.o + k * P.paso + c)), nor = (k: number) => [0, 1, 2].map((c) => b.readInt8(N.o + k * N.paso + c));
        for (let t = 0; t < I.n; t += 3) {
          const k = [0, 1, 2].map((q) => b.readUInt16LE(I.o + (t + q) * 2)), [u, v, w] = k.map(pos), x = v.map((q, c) => q - u[c]), y = w.map((q, c) => q - u[c]), m = nor(k[0]);
          if ((x[1] * y[2] - x[2] * y[1]) * m[0] + (x[2] * y[0] - x[0] * y[2]) * m[1] + (x[0] * y[1] - x[1] * y[0]) * m[2] > 0) bien++;
        }
        expect(bien / (I.n / 3), f).toBeGreaterThan(0.95);
      }
    }
  });
});
