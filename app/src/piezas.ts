import * as T from 'three';
import { darRelieve } from './normales';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Material = 'blanco' | 'techo' | 'vidrio' | 'madera' | 'piedra' | 'azul' | 'granito' | 'metal' | 'agua' | 'bronce' | 'verde' | 'tronco' | 'teja' | 'postigo' | 'amarillo' | 'menta' | 'barniz' | 'tabla' | 'laja' | 'gris' | 'grisoscuro' | 'celeste' | 'sillar' | 'ladrillo' | 'hoja' | 'rosa' | 'marron' | 'pintado' | 'banderin';
const COLORES: Record<Material, number> = { blanco: 0xf3f2ec, techo: 0x3b4148, vidrio: 0x1d2a33, madera: 0x8a4f2c, piedra: 0x9a978c, azul: 0x4a7396, granito: 0xffffff, metal: 0x8d9498, agua: 0x5d8c9c, bronce: 0x4f4a3a, verde: 0x41592c, tronco: 0xd9ad78, teja: 0x6e655a, postigo: 0x2c6a48, amarillo: 0xc9a43c, menta: 0x86bf9c, barniz: 0xc07a34, tabla: 0x9a5a36, laja: 0xc6b795, gris: 0x565b61, grisoscuro: 0x33373c, celeste: 0x74acdf, sillar: 0xaeaa9f, ladrillo: 0x8a5540, hoja: 0x4f7a38, rosa: 0xc94a5a, marron: 0x6b452f, pintado: 0xffffff, banderin: 0xffffff };
/** `pintado` y `banderin` llevan el color en cada vértice: muchos colores en un solo dibujo. */
export const conColor = (m: Material) => m === 'pintado' || m === 'banderin';
/** Aparte para poder apagarlos (ajuste "Banderines de la feria"); de dos caras, porque son un solo triángulo. */
const banderines = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide });
export const usarBanderines = (si: boolean) => { banderines.visible = si; };

/** Acomoda la textura según las medidas reales de cada cara: 3 m por imagen. */
function enMetros(g: T.BufferGeometry) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), u = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) u.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) + 1.3 : p.getX(i)) / 3, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / 3);
}

/** Junta formas simples por material, para armar modelos a mano de pocas caras. */
export class Piezas {
  private lotes = new Map<Material, T.BufferGeometry[]>();
  suma(m: Material, g: T.BufferGeometry, color: T.ColorRepresentation = 0xffffff) {
    const p = g.index ? g.toNonIndexed() : g; m === 'granito' ? enMetros(p) : p.deleteAttribute('uv');
    if (conColor(m)) { const c = new T.Color(color), n = p.getAttribute('position').count; p.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); }
    this.lotes.set(m, [...(this.lotes.get(m) ?? []), p]);
  }
  /** Caja apoyada en `y`, centrada en x, z. */
  caja(m: Material, ancho: number, alto: number, fondo: number, x: number, y: number, z: number, color?: T.ColorRepresentation) {
    this.suma(m, new T.BoxGeometry(ancho, alto, fondo).translate(x, y + alto / 2, z), color);
  }
  /** Otro modelo entero, puesto en su lugar. */
  incluir(otra: Piezas, en: T.Matrix4) { for (const [m, g] of otra.juntas()) this.lotes.set(m, [...(this.lotes.get(m) ?? []), g.applyMatrix4(en)]); }
  /** Una sola geometría por material. */
  juntas(): [Material, T.BufferGeometry][] { return [...this.lotes].map(([m, l]) => [m, mergeGeometries(l)]); }
  grupo(granito: T.Texture) {
    const g = new T.Group();
    for (const [m, geometria] of this.juntas()) {
      const malla = new T.Mesh(geometria, materialDe(m, granito));
      malla.castShadow = malla.receiveShadow = true; g.add(malla);
    }
    return g;
  }
}

const hechos = new Map<Material, T.Material>([['banderin', banderines]]);
export function materialDe(m: Material, granito: T.Texture): T.Material {
  if (!hechos.has(m)) {
    const nuevo = new T.MeshLambertMaterial({ color: COLORES[m], map: m === 'granito' ? granito : null, flatShading: true, vertexColors: conColor(m) }); hechos.set(m, nuevo);
    if (m === 'granito') darRelieve(nuevo, granito.userData.relieve);
  }
  return hechos.get(m)!;
}

export function cargarGranito(version: string): T.Texture {
  const t = new T.TextureLoader().load(`./texturas/edificios/granito.jpg?v=${version}`);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.userData.relieve = `./texturas/edificios/granito-n.jpg?v=${version}`;
  return t;
}
