import * as T from 'three';
import { dentroDe } from './relieve';

/** Lo que arma herramientas/5_centro.py. Las ternas son (este, norte, altura) relativas a `origen`. */
export interface DatosCentro {
  origen: [number, number]; alto: number;
  manzanas: number[][]; asfalto: number[][][];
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

/** Manzanas en relieve: cordón, veredas, pasto y lotes. */
export class Centro {
  readonly grupo = new T.Group();
  private caja: [number, number, number, number];
  private mitad: T.Vector3;

  constructor(private d: DatosCentro, catalogo: CatalogoVeredas, ruido: T.Texture, version: string) {
    const sueltas = d.manzanas.flat(), xs = sueltas.filter((_, i) => !(i % 2)), ys = sueltas.filter((_, i) => i % 2);
    this.caja = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    this.mitad = new T.Vector3((this.caja[0] + this.caja[2]) / 2, d.veredas[0].v[2], -(this.caja[1] + this.caja[3]) / 2);

    const cargador = new T.TextureLoader(), pisos = new Map<string, { material: T.Material; metros: number }>();
    const piso = (nombre: string) => {
      let p = pisos.get(nombre);
      if (!p) {
        const { archivo, metros } = catalogo.texturas[nombre];
        const map = cargador.load(`./texturas/veredas/${archivo}?v=${version}`);
        map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 16;
        pisos.set(nombre, (p = { metros, material: new T.MeshLambertMaterial({ map, ...ENCIMA }) }));
      }
      return p;
    };
    for (const v of d.veredas) {
      const { material, metros } = piso(texturaDe(catalogo, v.id));
      const g = this.geometria(v.v), uv = new Float32Array((v.v.length / 3) * 2);
      for (let i = 0; i < v.v.length / 3; i++) {
        // La baldosa corre a lo largo de la vereda, medida en metros reales
        const dx = v.v[i * 3] + d.origen[0] - v.desde[0], dy = v.v[i * 3 + 1] + d.origen[1] - v.desde[1];
        uv[i * 2] = (dx * v.eje[0] + dy * v.eje[1]) / metros; uv[i * 2 + 1] = (dy * v.eje[0] - dx * v.eje[1]) / metros;
      }
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      const m = new T.Mesh(g, material); m.name = v.id; this.grupo.add(m);
    }
    this.grupo.add(
      new T.Mesh(this.geometria(d.cordon), granulado(ruido, [0.5, 0.49, 0.46], [0.36, 0.355, 0.34], 1.3)),
      new T.Mesh(this.geometria(d.pasto), granulado(ruido, [0.135, 0.175, 0.06], [0.07, 0.1, 0.03], 2.1)),
      new T.Mesh(this.geometria(d.lote), granulado(ruido, [0.2, 0.19, 0.1], [0.1, 0.125, 0.045], 3.3)),
      new T.Mesh(this.geometria(d.cebra), new T.MeshLambertMaterial({ color: 0xcfcfc8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })),
    );
    this.grupo.traverse((o) => (o.receiveShadow = true));
  }

  private geometria(v: number[]) {
    const { origen: [ox, oy] } = this.d, p = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) { p[i] = v[i] + ox; p[i + 1] = v[i + 2]; p[i + 2] = -v[i + 1] - oy; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeVertexNormals();
    return g;
  }

  /** De lejos el relieve se dibuja con menos triángulos y esto quedaría flotando: ahí alcanza con lo pintado. */
  actualizar(camara: T.Vector3) { this.grupo.visible = camara.distanceTo(this.mitad) < 1400; }

  /** Cuánto se levanta el piso en un punto (el alto del cordón arriba de una manzana). */
  escalon(x: number, z: number): number {
    const [x0, y0, x1, y1] = this.caja;
    if (x < x0 || -z < y0 || x > x1 || -z > y1) return 0;
    return this.d.manzanas.some((m) => dentroDe([m], x, -z)) ? this.d.alto : 0;
  }

  /** Nombre de la vereda que se está pisando, o null. */
  veredaEn(x: number, z: number): string | null {
    if (!this.escalon(x, z)) return null;
    const px = x - this.d.origen[0], py = -z - this.d.origen[1];
    for (const { id, v } of this.d.veredas)
      for (let i = 0; i < v.length; i += 9)
        if (dentroDe([[v[i], v[i + 1], v[i + 3], v[i + 4], v[i + 6], v[i + 7]]], px, py)) return id;
    return null;
  }
}

const ENCIMA = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };

/** Color entre dos tonos, mezclados con el ruido en metros del mundo. */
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
