// La armadura del modo vuelo: «Iron-Man Mark 85 | Rigged», de 9A Films / Nihar Arora (CC BY 4.0) -> app/public/texturas/traje.glb.
// https://sketchfab.com/3d-models/iron-man-mark-85-rigged-dde1085c464d4f8da259fe6669ae4dd2
// Las texturas del original son casi un color liso: se tiran y queda un color por pieza. Además: una sola malla por
// color, sin huesos de dedos, menos triángulos y comprimido con meshopt (de 46 MB a unos cientos de KB).
//
// Herramientas aparte (no son del juego): en una carpeta cualquiera,
//   npm install meshoptimizer @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
//   node traje.mjs <original.glb> <salida.glb> [triángulos]
// copiando antes este archivo a esa carpeta, para que encuentre los paquetes.
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, unpartition, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [entrada, salida, cuantos = '30000'] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entrada), raiz = doc.getRoot(), piel = raiz.listSkins()[0], huesos = piel.listJoints();

// Los dedos y las puntas pesan como la mano o el pie: no se mueven
const padre = (h) => h.listParents().find((p) => p.propertyType === 'Node');
const queda = (h) => !/Hand(Thumb|Index|Middle|Ring|Pinky)|_End/.test(h.getName()), quedan = huesos.filter(queda);
const nuevoDe = huesos.map((h) => { let q = h; while (!queda(q)) q = padre(q); return quedan.indexOf(q); });

// Un grupo por color. El vidrio del original es del todo transparente: no va
const DE = { Silver_Part: 'plata', Arc_Reactor: 'plata', Gold_Part: 'oro', Red_Part: 'rojo', Lights: 'luz' };
const COLOR = { plata: [0.135, 0.14, 0.15], oro: [0.48, 0.31, 0.09], rojo: [0.22, 0.008, 0.01], luz: [0.55, 0.88, 1] }; // lineales
const grupos = {};
for (const malla of raiz.listMeshes()) for (const p of malla.listPrimitives()) {
  const nombre = DE[p.getMaterial().getName()]; if (!nombre) continue;
  const g = (grupos[nombre] ??= { pos: [], nor: [], hue: [], pes: [], ind: [] }), base = g.pos.length / 3;
  const P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0');
  for (let i = 0; i < P.getCount(); i++) {
    g.pos.push(...P.getElement(i, [])); g.nor.push(...N.getElement(i, []));
    const j = J.getElement(i, []), w = W.getElement(i, []), suma = new Map();
    j.forEach((h, k) => { if (w[k] > 0) suma.set(nuevoDe[h], (suma.get(nuevoDe[h]) ?? 0) + w[k]); });
    const t = [...suma.values()].reduce((a, b) => a + b, 0) || 1, v = [...suma].map(([h, x]) => [h, Math.min(1, x / t)]); while (v.length < 4) v.push([0, 0]);
    g.hue.push(...v.map((x) => x[0])); g.pes.push(...v.map((x) => x[1]));
  }
  for (const i of p.getIndices().getArray()) g.ind.push(base + i);
}

// A cada color le tocan triángulos según los que traía
const total = Object.values(grupos).reduce((s, g) => s + g.ind.length / 3, 0);
const buf = raiz.listBuffers()[0], acc = (tipo, datos) => doc.createAccessor().setType(tipo).setArray(datos).setBuffer(buf);
const malla = doc.createMesh('traje');
for (const [nombre, g] of Object.entries(grupos)) {
  const pos = new Float32Array(g.pos), nor = new Float32Array(g.nor), meta = 3 * Math.round((Number(cuantos) * g.ind.length) / 3 / total);
  const [ind, error] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(g.ind), pos, 3, nor, 3, [0.4, 0.4, 0.4], null, meta, 0.02, ['Prune']);
  // Solo los vértices que siguen en uso
  const [mapa, usados] = MeshoptSimplifier.compactMesh(ind);
  const de = (origen, n, Tipo) => { const a = new Tipo(usados * n); for (let v = 0; v < mapa.length; v++) if (mapa[v] !== 0xffffffff) for (let k = 0; k < n; k++) a[mapa[v] * n + k] = origen[v * n + k]; return a; };
  const material = doc.createMaterial(nombre).setBaseColorFactor([...COLOR[nombre], 1]).setMetallicFactor(nombre === 'luz' ? 0 : 0.8).setRoughnessFactor(0.4).setDoubleSided(false);
  malla.addPrimitive(doc.createPrimitive().setMaterial(material).setIndices(acc('SCALAR', new Uint32Array(ind)))
    .setAttribute('POSITION', acc('VEC3', de(pos, 3, Float32Array))).setAttribute('NORMAL', acc('VEC3', de(nor, 3, Float32Array)))
    .setAttribute('JOINTS_0', acc('VEC4', de(g.hue, 4, Uint8Array))).setAttribute('WEIGHTS_0', acc('VEC4', de(g.pes, 4, Float32Array))));
  console.log(nombre, g.ind.length / 3, '->', ind.length / 3, 'error', error.toFixed(4));
}

// La piel, sin los huesos que se fueron
const ibm = piel.getInverseBindMatrices(), matrices = new Float32Array(quedan.length * 16);
quedan.forEach((h, i) => matrices.set(ibm.getElement(huesos.indexOf(h), []), i * 16));
const nodos = raiz.listNodes().filter((n) => n.getMesh()), donde = padre(nodos[0]);
for (const n of nodos) n.dispose();
for (const j of huesos) piel.removeJoint(j);
for (const j of quedan) piel.addJoint(j);
piel.setInverseBindMatrices(acc('MAT4', matrices));
for (const h of huesos) if (!queda(h)) h.dispose();
donde.addChild(doc.createNode('traje').setMesh(malla).setSkin(piel));
for (const e of raiz.listExtensionsUsed()) e.dispose();
await doc.transform(prune(), weld(), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeNormal: 8 }));
await io.write(salida, doc);
