import * as T from 'three';
import { dentroDe } from './relieve';

/** Piso de un cuadrado (ver chunks.ts). Las ternas son (este, norte, altura) relativas a `origen`. */
export interface DatosSuelo {
  origen: [number, number];
  veredas: { id: string; eje: [number, number]; desde: [number, number]; v: number[] }[];
  cordon: number[]; pasto: number[]; lote: number[]; cebra: number[];
}
/** texturas/veredas.json: qué piso lleva cada vereda. Se edita a mano (ver texturas/LEEME.md). */
export interface CatalogoVeredas {
  texturas: Record<string, { archivo: string; metros: number }>;
  veredas: Record<string, string>;
}

/** Textura que le toca a una vereda; si el catálogo no la nombra o apunta a algo que no existe, la común. */
export const texturaDe = (c: CatalogoVeredas, id: string) => (c.texturas[c.veredas[id]] ? c.veredas[id] : 'comun');

export const ENCIMA = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };

/** Materiales del piso, compartidos por todos los cuadrados: cada textura se baja una sola vez. */
export class MaterialesSuelo {
  readonly capas: Record<'cordon' | 'pasto' | 'lote' | 'cebra', T.Material>;
  private pisos = new Map<string, T.Material>();
  private cargador = new T.TextureLoader();
  constructor(readonly catalogo: CatalogoVeredas, ruido: T.Texture, private version: string) {
    this.capas = {
      cordon: granulado(ruido, [0.5, 0.49, 0.46], [0.36, 0.355, 0.34], 1.3),
      pasto: granulado(ruido, [0.135, 0.175, 0.06], [0.07, 0.1, 0.03], 2.1),
      lote: granulado(ruido, [0.2, 0.19, 0.1], [0.1, 0.125, 0.045], 3.3),
      cebra: new T.MeshLambertMaterial({ color: 0xcfcfc8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    };
  }
  vereda(nombre: string) {
    let m = this.pisos.get(nombre);
    if (!m) {
      const map = this.cargador.load(`./texturas/veredas/${this.catalogo.texturas[nombre].archivo}?v=${this.version}`);
      map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 16;
      this.pisos.set(nombre, (m = new T.MeshLambertMaterial({ map, ...ENCIMA })));
    }
    return m;
  }
}

/** Cordón, veredas, pasto y lotes de un cuadrado. */
export class Suelo {
  readonly grupo = new T.Group();
  constructor(private d: DatosSuelo, m: MaterialesSuelo) {
    const porTextura = new Map<string, { pos: number[]; uv: number[] }>();
    for (const v of d.veredas) {
      const nombre = texturaDe(m.catalogo, v.id), { metros } = m.catalogo.texturas[nombre];
      let l = porTextura.get(nombre); if (!l) porTextura.set(nombre, (l = { pos: [], uv: [] }));
      for (let i = 0; i < v.v.length; i += 3) {
        // La baldosa corre a lo largo de la vereda, medida en metros reales
        const dx = v.v[i] + d.origen[0] - v.desde[0], dy = v.v[i + 1] + d.origen[1] - v.desde[1];
        l.pos.push(v.v[i], v.v[i + 1], v.v[i + 2]);
        l.uv.push((dx * v.eje[0] + dy * v.eje[1]) / metros, (dy * v.eje[0] - dx * v.eje[1]) / metros);
      }
    }
    for (const [nombre, l] of porTextura) {
      const g = this.geometria(l.pos); g.setAttribute('uv', new T.Float32BufferAttribute(l.uv, 2));
      this.grupo.add(new T.Mesh(g, m.vereda(nombre)));
    }
    for (const capa of ['cordon', 'pasto', 'lote', 'cebra'] as const) if (d[capa].length) this.grupo.add(new T.Mesh(this.geometria(d[capa]), m.capas[capa]));
    this.grupo.traverse((o) => (o.receiveShadow = true));
  }

  private geometria(v: number[]) {
    const { origen: [ox, oy] } = this.d, p = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) { p[i] = v[i] + ox; p[i + 1] = v[i + 2]; p[i + 2] = -v[i + 1] - oy; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeVertexNormals();
    return g;
  }

  /** Nombre de la vereda que se está pisando, o null. */
  veredaEn(x: number, z: number): string | null {
    const px = x - this.d.origen[0], py = -z - this.d.origen[1];
    for (const { id, v } of this.d.veredas)
      for (let i = 0; i < v.length; i += 9)
        if (dentroDe([[v[i], v[i + 1], v[i + 3], v[i + 4], v[i + 6], v[i + 7]]], px, py)) return id;
    return null;
  }
  soltar() { this.grupo.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); }); }
}

/** Contorno de todas las manzanas con cordón. Va siempre cargado: de acá sale la altura del piso de árboles, carteles y jugador. */
export class Manzanas {
  private cajas: { m: number[]; x0: number; y0: number; x1: number; y1: number }[];
  constructor(manzanas: number[][], private alto: number) {
    this.cajas = manzanas.map((m) => ({ m, ...cajaDe(m) }));
  }
  /** Cuánto se levanta el piso en un punto (el alto del cordón arriba de una manzana). */
  escalon(x: number, z: number): number {
    const y = -z;
    for (const c of this.cajas) if (x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1 && dentroDe([c.m], x, y)) return this.alto;
    return 0;
  }
}

/** Límites de un anillo de pares (este, norte). */
export function cajaDe(a: number[]) {
  const c = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i < a.length; i += 2) { c.x0 = Math.min(c.x0, a[i]); c.x1 = Math.max(c.x1, a[i]); c.y0 = Math.min(c.y0, a[i + 1]); c.y1 = Math.max(c.y1, a[i + 1]); }
  return c;
}

/** Color entre dos tonos, mezclados con el ruido en metros del mundo. El promedio de los dos se usa de lejos (11_chunks.py). */
function granulado(ruido: T.Texture, a: number[], b: number[], metros: number) {
  const m = new T.MeshLambertMaterial(ENCIMA);
  m.onBeforeCompile = (s) => {
    s.uniforms.tRui = { value: ruido };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position;');
    const vec = (c: number[]) => `vec3(${c.map((v) => v.toFixed(3)).join(',')})`;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; uniform sampler2D tRui;')
      .replace('#include <map_fragment>', `
        float fino = 1. - smoothstep(30., 160., distance(vMundo, cameraPosition)); // de lejos se notaría la repetición
        float g = mix(.5, texture2D(tRui, vMundo.xz / ${metros.toFixed(2)}).r, fino) * .5 + texture2D(tRui, vMundo.zx / ${(metros * 11).toFixed(2)}).g * .5;
        diffuseColor.rgb = mix(${vec(b)}, ${vec(a)}, smoothstep(.25, .75, g));`);
  };
  m.customProgramCacheKey = () => `granulado${a}${b}${metros}`;
  return m;
}
