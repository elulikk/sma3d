import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLSL_RECORTE, bordeDeHojas, luzDeFollaje } from './arboles';

/**
 * Las plantas de los edificios, las macetas y los cercos vivos se modelan con bolas verdes (piezas.ts). Acá cada bola se cambia, al dibujarla, por un núcleo
 * oscuro con ramitos de hojas recortadas encima: la misma forma y más o menos los mismos triángulos, pero con hojas. El modelo no cambia.
 */
const ROJIZAS = new Set([0x643a2c, 0x6a3a30, 0x8a4a3a]); // matas coloradas: por el tono solo no se distinguen de un ladrillo
const hsl = { h: 0, s: 0, l: 0 };
/** Si una forma es una bola de follaje: un icosaedro verde. Las flores, las piedras y las cabezas de las estatuas no lo son. */
export function esFollaje(g: T.BufferGeometry, color: T.Color): boolean {
  if (g.type !== 'IcosahedronGeometry') return false;
  if (ROJIZAS.has(color.getHex())) return true;
  color.getHSL(hsl, T.SRGBColorSpace); return hsl.h > 0.16 && hsl.h < 0.45 && hsl.s > 0.05 && hsl.l < 0.72;
}

const azar = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const MACIZO = 0.03, DESDE = 0.08; // la esquina de la imagen que no tiene huecos, para el núcleo, y dónde empieza el ramito

/** Arma las hojas de varias bolas (con su color en cada vértice) en una sola malla. */
export function follaje(bolas: T.BufferGeometry[]): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [];
  const caja = new T.Box3(), c = new T.Vector3(), h = new T.Vector3(), d = new T.Vector3(), n = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), p = new T.Vector3(), q = new T.Vector3(), cara = new T.Vector3();
  const nucleos: T.BufferGeometry[] = [];
  for (const g of bolas) {
    caja.setFromBufferAttribute(g.getAttribute('position') as T.BufferAttribute); caja.getCenter(c); caja.getSize(h).multiplyScalar(0.5); h.max(d.set(0.01, 0.01, 0.01));
    const C = g.getAttribute('color'), R = C.getX(0), G = C.getY(0), B = C.getZ(0), r = Math.cbrt(h.x * h.y * h.z), semilla = c.x * 3.7 + c.y * 9.1 + c.z * 5.3;
    const grande = r > 0.2, cuantos = r < 0.09 ? 4 : grande ? Math.min(64, Math.round(26 * Math.max(1, r / 0.45) ** 1.3)) : 9, medio = grande ? Math.min(0.34, r * 0.62) : r * 1.05;
    if (grande) {
      const o = new T.IcosahedronGeometry(1, 0).scale(h.x * 0.82, h.y * 0.82, h.z * 0.82).translate(c.x, c.y, c.z), k = o.getAttribute('position').count; o.computeVertexNormals();
      o.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(k * 2).fill(MACIZO), 2)); o.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: k }, () => [R * 0.55, G * 0.55, B * 0.55]).flat(), 3)); nucleos.push(o);
    }
    for (let i = 0; i < cuantos; i++) {
      const y = 1 - (2 * (i + 0.5)) / cuantos, s = Math.sqrt(1 - y * y), w = i * 2.39996 + semilla; d.set(Math.cos(w) * s, y, Math.sin(w) * s);
      p.copy(d).multiply(h).multiplyScalar(grande ? 0.86 : 0.45).add(c); n.copy(d).divide(h).normalize();
      cara.set(azar(i, semilla) - 0.5, azar(i, semilla + 1) - 0.5, azar(i, semilla + 2) - 0.5).multiplyScalar(grande ? 1.3 : 2.4).add(n).normalize();
      a.set(azar(i, semilla + 3) - 0.5, azar(i, semilla + 4) - 0.5, azar(i, semilla + 5) - 0.5).cross(cara); if (a.lengthSq() < 1e-5) a.set(cara.y, -cara.x, 0.01); a.normalize(); b.crossVectors(cara, a);
      const t = medio * (0.8 + 0.4 * azar(i, semilla + 6)), luz = (0.95 + 0.4 * y) * (0.85 + 0.3 * azar(i, semilla + 7));
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        q.copy(a).multiplyScalar(u * t).addScaledVector(b, v * t); pos.push(p.x + q.x, p.y + q.y, p.z + q.z);
        q.multiplyScalar(0.35 / t).add(n); q.y += 0.15; q.normalize(); nor.push(q.x, q.y, q.z);
        uv.push(u < 0 ? DESDE : 1, v < 0 ? DESDE : 1); col.push(R * luz, G * luz, B * luz);
      }
    }
  }
  const hojas = new T.BufferGeometry(); for (const [k, l, m] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]] as const) hojas.setAttribute(k, new T.Float32BufferAttribute(l, m));
  return mergeGeometries([...nucleos, hojas]);
}

/** Un ramito de hojas en grises (el color lo pone cada planta), dibujado acá. */
function ramito(): T.Texture {
  const L = 256, lienzo = () => { const l = document.createElement('canvas'); l.width = l.height = L; return l.getContext('2d', { willReadFrequently: true })!; }, tinta = lienzo(), forma = lienzo();
  tinta.fillStyle = '#b4b6a8'; tinta.fillRect(0, 0, L, L);
  for (let i = 0; i < 46; i++) {
    const k = i / 46, w = i * 2.39996, r = (1 - k) * 92, largo = 30 + 12 * azar(i, 1), ancho = largo * (0.3 + 0.1 * azar(i, 2)), v = Math.round(120 + 75 * k + 40 * azar(i, 3));
    for (const x of [tinta, forma]) {
      x.save(); x.translate(L * 0.54 + Math.cos(w) * r, L * 0.46 + Math.sin(w) * r); x.rotate(w + (azar(i, 4) - 0.5) * 1.6);
      x.beginPath(); x.moveTo(-largo * 0.5, 0); x.quadraticCurveTo(0, -ancho, largo * 0.55, 0); x.quadraticCurveTo(0, ancho, -largo * 0.5, 0); x.closePath();
      if (x === forma) { x.fillStyle = '#fff'; x.fill(); } else {
        const q = x.createLinearGradient(0, -ancho, 0, ancho), t = (e: number) => `rgb(${Math.min(255, v * e)},${Math.min(255, v * e)},${Math.min(255, v * e * 0.9)})`; q.addColorStop(0, t(1.12)); q.addColorStop(0.48, t(1)); q.addColorStop(0.52, t(0.82)); q.addColorStop(1, t(0.9));
        x.fillStyle = q; x.fill(); x.strokeStyle = 'rgba(20,22,12,.35)'; x.lineWidth = 1; x.stroke(); x.strokeStyle = 'rgba(255,255,235,.35)'; x.beginPath(); x.moveTo(-largo * 0.45, 0); x.lineTo(largo * 0.45, 0); x.stroke();
      }
      x.restore();
    }
  }
  const rgb = tinta.getImageData(0, 0, L, L).data, al = forma.getImageData(0, 0, L, L).data, d = new Uint8Array(L * L * 4);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const o = (y * L + x) * 4, e = ((L - 1 - y) * L + x) * 4; d[e] = rgb[o]; d[e + 1] = rgb[o + 1]; d[e + 2] = rgb[o + 2]; d[e + 3] = al[o + 3]; } // los huecos guardan el color de la hoja: sin halo oscuro
  const t = new T.DataTexture(d, L, L); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

let hecho: T.Material | undefined;
export function materialPlanta(): T.Material {
  if (hecho) return hecho;
  const m = new T.MeshLambertMaterial({ map: typeof document === 'undefined' ? null : ramito(), color: new T.Color(1.9, 1.9, 1.9), vertexColors: true, side: T.DoubleSide, alphaTest: 0.5 }); bordeDeHojas(m);
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{ ${GLSL_RECORTE} }\nif (vMapUv.x < .05 && vMapUv.y < .05) diffuseColor.a = 1.;`);
    luzDeFollaje(s);
  };
  m.customProgramCacheKey = () => 'hojas-planta';
  return (hecho = m);
}
