import * as T from 'three';

/**
 * Muchas figuras fijas con el mismo material en una sola llamada de dibujo. Cada una se descarta por separado si no se mira, y se prende o
 * apaga con `setVisibleAt(k)`, donde `k` es su lugar en `figuras`. Las figuras se copian: después se pueden soltar.
 */
export function lote(figuras: T.BufferGeometry[], material: T.Material): T.BatchedMesh {
  const vertices = figuras.reduce((s, g) => s + g.getAttribute('position').count, 0), indices = figuras.reduce((s, g) => s + g.index!.count, 0);
  const m = new T.BatchedMesh(figuras.length, vertices, indices, material);
  for (const g of figuras) m.addInstance(m.addGeometry(g));
  m.frustumCulled = false; m.matrixAutoUpdate = false; // se descarta de a una
  return m;
}
