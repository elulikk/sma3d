import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MaterialesEdificios } from './edificios';
import { Piezas, materialDe } from './piezas';
import type { Suelo } from './singulares';
import { azarDe } from './suelos';

// Piezas para modelar edificios a mano con las fotos de muro y techo de los demás: muros, vanos, balcones de acero, techos a dos y a cuatro aguas, y todo lo
// que va pegado a una pared. Lo usan elordi.ts y mamuschka.ts. En metros del lugar (singulares.ts): z crece hacia la calle.
export type Caja = [x0: number, x1: number, z0: number, z1: number];
/** El color medio de cada foto (edificios.json): el tinte es lo que falta para llegar al que se quiere. */
const MEDIO: Record<string, string> = { tablas: '#a68260', piedra: '#797975', chapa: '#cccccc', revoque: '#dcdcdc', tejuela: '#645a50', ladrillo: '#8f5f4d', sillar: '#ffffff' };

/** Caras con foto, juntas por material. */
export class Fotos {
  private lotes = new Map<string, T.BufferGeometry[]>();
  suma(que: string, g: T.BufferGeometry, color: string) {
    const p = g.index ? g.toNonIndexed() : g, n = p.getAttribute('position').count, c = new T.Color(color), m = new T.Color(MEDIO[que]), q = [c.r / m.r, c.g / m.g, c.b / m.b]; p.computeVertexNormals();
    const a = p.getAttribute('position'), h = p.getAttribute('normal'), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = h.getX(i), z = h.getZ(i); uv[2 * i] = (Math.abs(h.getY(i)) < 0.1 && Math.abs(x * z) > 0.3 ? a.getX(i) * z - a.getZ(i) * x /* pared en diagonal: a lo largo */ : Math.abs(x) > 0.5 ? a.getZ(i) : a.getX(i)) / 3; uv[2 * i + 1] = (Math.abs(h.getY(i)) > 0.9 ? a.getZ(i) : a.getY(i)) / 3; }
    p.setAttribute('uv', new T.BufferAttribute(uv, 2)); p.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, () => q).flat(), 3));
    this.lotes.set(que, [...(this.lotes.get(que) ?? []), p]);
  }
  bloque(que: string, color: string, [x0, x1, z0, z1]: Caja, y0: number, y1: number) { this.suma(que, new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), color); }
  juntas(): [string, T.BufferGeometry][] { return [...this.lotes].map(([k, l]) => [k, mergeGeometries(l)]); }
}

/** Hacia dónde mira una pared del lugar: s a +z (la calle), n a -z, e a +x y o a -x. */
export type Lado = 's' | 'n' | 'o' | 'e';
const DE_FABRICA = { alero: 0x8c5a33, canto: 0x6e4527, marco: 0x25282b, vidrio: 0x31434d, acero: 0x4b5156, cubierta: 'chapa', techo: '#30353c' };

export function maqueta(suelo: Suelo, estilo: Partial<typeof DE_FABRICA> = {}) {
  const o = { ...DE_FABRICA, ...estilo }, g = new Piezas(), f = new Piezas(), m = new Fotos();
  /** El piso de un cuerpo: un poco por encima de lo más alto del terreno en sus esquinas. */
  const piso = (c: Caja) => Math.max(suelo(c[0], c[2]), suelo(c[1], c[2]), suelo(c[0], c[3]), suelo(c[1], c[3])) + 0.2;
  /** Pieza pegada a una pared: `at` es el plano de la pared, `u` su centro a lo largo y `sale` cuánto asoma. */
  const pega = (p: Piezas, color: T.ColorRepresentation, l: Lado, at: number, u: number, y: number, ancho: number, alto: number, sale: number, desde = 0) => {
    const c = at + (l === 's' || l === 'e' ? 1 : -1) * (desde + sale / 2);
    if (l === 's' || l === 'n') p.caja('pintado', ancho, alto, sale, u, y, c, color); else p.caja('pintado', sale, alto, ancho, c, y, u, color);
  };
  const barra = (p: Piezas, color: T.ColorRepresentation, a: T.Vector3Tuple, b: T.Vector3Tuple, grosor: number) => {
    const va = new T.Vector3(...a), d = new T.Vector3(...b).sub(va), l = d.length();
    p.suma('pintado', new T.BoxGeometry(grosor, l, grosor).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate(...va.addScaledVector(d, l / 2).toArray()), color);
  };
  const vano = (l: Lado, at: number, u: number, y: number, ancho: number, alto: number, hojas = 1) => {
    pega(g, o.marco, l, at, u, y - 0.07, ancho + 0.16, alto + 0.14, 0.05); pega(g, o.vidrio, l, at, u, y, ancho, alto, 0.02, 0.05);
    for (let i = 1; i < hojas; i++) pega(f, o.marco, l, at, u - ancho / 2 + (i * ancho) / hojas, y, 0.07, alto, 0.05, 0.05);
    pega(f, 0x8b8b86, l, at, u, y - 0.14, ancho + 0.3, 0.07, 0.14);
  };
  /** Balcón de acero: losa fina, cruces y pasamanos de madera. */
  const balcon = (l: Lado, at: number, u: number, y: number, ancho: number, sale = 1.3, puerta = true) => {
    if (puerta) vano(l, at, u, y + 0.08, Math.min(1.7, ancho - 0.6), 2.15, 2);
    pega(g, o.acero, l, at, u, y - 0.16, ancho, 0.2, sale); const s = l === 's' || l === 'e' ? 1 : -1, en = (a: number, h: number, d: number): T.Vector3Tuple => (l === 's' || l === 'n' ? [a, h, at + s * d] : [at + s * d, h, a]);
    const a = u - ancho / 2 + 0.05, b = u + ancho / 2 - 0.05, d = sale - 0.05, n = Math.max(1, Math.round(ancho / 1.5));
    for (const [p, q] of [[en(a, 0, d), en(b, 0, d)], [en(a, 0, 0), en(a, 0, d)], [en(b, 0, 0), en(b, 0, d)]]) {
      const alza = (v: T.Vector3Tuple, h: number): T.Vector3Tuple => [v[0], y + h, v[2]]; barra(g, 0x9a6a3a, alza(p, 1.05), alza(q, 1.05), 0.07); barra(f, o.acero, alza(p, 0.14), alza(q, 0.14), 0.04);
      const tramos = p[0] === en(a, 0, d)[0] && p[2] === en(a, 0, d)[2] ? n : 1;
      for (let i = 0; i < tramos; i++) { const c = (k: number, h: number): T.Vector3Tuple => [p[0] + ((q[0] - p[0]) * k) / tramos, y + h, p[2] + ((q[2] - p[2]) * k) / tramos]; barra(f, o.acero, c(i, 0.14), c(i + 1, 1.02), 0.035); barra(f, o.acero, c(i, 1.02), c(i + 1, 0.14), 0.035); barra(g, o.acero, c(i, 0), c(i, 1.05), 0.05); barra(g, o.acero, c(i + 1, 0), c(i + 1, 1.05), 0.05); }
    }
  };
  const tri = (que: string, color: string, puntos: T.Vector3Tuple[]) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(puntos.flat(), 3)); m.suma(que, q, color); };
  /** Alero: cielorraso de madera y el canto oscuro de la chapa. */
  const cornisa = ([x0, x1, z0, z1]: Caja, y: number) => { g.caja('pintado', x1 - x0, 0.1, z1 - z0, (x0 + x1) / 2, y - 0.1, (z0 + z1) / 2, o.alero); g.caja('pintado', x1 - x0 + 0.06, 0.16, z1 - z0 + 0.06, (x0 + x1) / 2, y, (z0 + z1) / 2, o.canto); };
  const cuatroAguas = ([a, b, c, d]: Caja, y: number, pend: number, vuelo: number) => {
    const q: Caja = [a - vuelo, b + vuelo, c - vuelo, d + vuelo], [x0, x1, z0, z1] = q; cornisa(q, y); const h = y + 0.16, medio = Math.min(x1 - x0, z1 - z0) / 2, t = h + medio * pend, enX = x1 - x0 > z1 - z0, zm = (z0 + z1) / 2, xm = (x0 + x1) / 2;
    const p: T.Vector3Tuple = enX ? [x0 + medio, t, zm] : [xm, t, z0 + medio], r: T.Vector3Tuple = enX ? [x1 - medio, t, zm] : [xm, t, z1 - medio], A: T.Vector3Tuple = [x0, h, z0], B: T.Vector3Tuple = [x1, h, z0], C: T.Vector3Tuple = [x1, h, z1], D: T.Vector3Tuple = [x0, h, z1];
    tri(o.cubierta, o.techo, enX ? [D, C, r, D, r, p, B, A, p, B, p, r, A, D, p, C, B, r] : [A, D, r, A, r, p, C, B, p, C, p, r, D, C, r, B, A, p]);
  };
  /** A dos aguas con sus hastiales. `eje`: hacia dónde corre la cumbrera. `que`: con qué se cierra el triángulo. */
  const dosAguas = ([x0, x1, z0, z1]: Caja, eje: 'x' | 'z', y: number, pend: number, vuelo: number, que = 'piedra', color = '#75777a', techo = o.techo) => {
    const W = eje === 'x' ? z1 - z0 : x1 - x0, L = eje === 'x' ? x1 - x0 : z1 - z0, sube = (W / 2) * pend, media = W / 2 + vuelo, falda = Math.hypot(media, media * pend), giro = Math.atan(pend), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const lugar = (q: T.BufferGeometry) => (eje === 'x' ? q.rotateY(Math.PI / 2) : q).translate(cx, y, cz);
    m.suma(que, lugar(new T.ExtrudeGeometry(new T.Shape([[-W / 2, 0], [W / 2, 0], [0, sube]].map(([u, v]) => new T.Vector2(u, v))), { depth: L, bevelEnabled: false }).translate(0, 0, -L / 2)), color);
    for (const s of [-1, 1]) {
      const faldon = (grueso: number, sobre: number, ancho = falda, largo = L + 2 * vuelo) => lugar(new T.BoxGeometry(ancho, grueso, largo).translate(0, sobre, 0).rotateZ(-s * giro).translate((s * media) / 2, sube - (media * pend) / 2 + 0.1, 0));
      m.suma(o.cubierta, faldon(0.07, 0.11), techo); g.suma('pintado', faldon(0.14, 0), o.alero);
    }
    g.suma('pintado', lugar(new T.BoxGeometry(0.35, 0.1, L + 2 * vuelo + 0.04).translate(0, sube + 0.26, 0)), 0x20242a);
  };
  const muro = (que: string, color: string, c: Caja, y0: number, y1: number) => m.bloque(que, color, c, y0, y1);
  /** Pieza a lo largo de un tramo cualquiera (una ochava): de `a` a `b`, asomando `sale` hacia la derecha del que camina de a hacia b: hacia (-dz, dx). */
  const tramo = (p: Piezas, color: T.ColorRepresentation, a: [number, number], b: [number, number], y: number, alto: number, sale: number, desde = 0, u0 = 0, u1 = 1) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), u = (u0 + u1) / 2, d = desde + sale / 2;
    p.suma('pintado', new T.BoxGeometry(l * (u1 - u0), alto, sale).rotateY(-Math.atan2(dz, dx)).translate(a[0] + dx * u - (dz / l) * d, y + alto / 2, a[1] + dz * u + (dx / l) * d), color);
  };
  return { g, f, m, piso, pega, barra, vano, balcon, tri, cornisa, cuatroAguas, dosAguas, muro, tramo };
}

/** Sillares pardos con junta clara, de medidas desparejas: 3 m por imagen, dibujados acá. */
let hecho: T.Material | null = null;
function sillar(): T.Material {
  if (hecho) return hecho;
  const L = 768, l = document.createElement('canvas'); l.width = l.height = L; const c = l.getContext('2d')!; c.fillStyle = '#a89c90'; c.fillRect(0, 0, L, L);
  const TONOS = ['#6f5f58', '#7d6c64', '#5f5150', '#87766b', '#745f62', '#665b59']; let y = 0, k = 0;
  while (y < L) {
    let h = 62 + Math.round(azarDe(k, 1) * 46); if (L - y - h < 60) h = L - y; let x = Math.round(azarDe(k, 2) * 90); const x0 = x;
    while (x < x0 + L) {
      let w = 70 + Math.round(azarDe(x, y + 3) * 110); if (x0 + L - x - w < 64) w = x0 + L - x;
      for (const d of [0, -L]) { const partido = h > 84 && azarDe(x, y + 9) < 0.35; for (const [yy, hh] of partido ? [[y, h / 2], [y + h / 2, h / 2]] : [[y, h]]) {
        c.fillStyle = TONOS[Math.floor(azarDe(x + yy, y + 5) * TONOS.length)]; c.beginPath(); c.roundRect(x + d + 4, yy + 4, w - 8, hh - 8, 6); c.fill();
        for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? 'rgba(255,240,225,.07)' : 'rgba(0,0,0,.09)'; c.fillRect(x + d + 8 + azarDe(i, x + y) * (w - 34), yy + 7 + azarDe(i + 20, x + y) * (hh - 22), 10 + azarDe(i, y) * 16, 3 + azarDe(i, x) * 7); }
      } }
      x += w;
    }
    y += h; k++;
  }
  const map = new T.CanvasTexture(l); map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  return (hecho = new T.MeshLambertMaterial({ map, vertexColors: true }));
}

/** Las caras con foto usan los mismos materiales que los demás edificios. La vereda va aparte: tapa a la del mapa, que ya se dibuja con prioridad (ENCIMA, en centro.ts). */
export function conFotos({ fotos: m, piso }: { fotos: Fotos; piso: Piezas }, materiales: MaterialesEdificios, granito: T.Texture): T.Group {
  const g = new T.Group(), encima = materialDe('pintado', granito).clone(); Object.assign(encima, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  for (const [, geo] of piso.juntas()) { const q = new T.Mesh(geo, encima); q.receiveShadow = true; g.add(q); } for (const [que, geo] of m.juntas()) { const q = new T.Mesh(geo, que === 'sillar' ? sillar() : materiales.de(que)); q.castShadow = q.receiveShadow = true; g.add(q); } return g;
}
