import * as T from 'three';
import { ADORNOS } from './adornos';
import { Piezas } from './piezas';
import { azarDe } from './suelos';

/*
 * El redondel de la plaza San Martín, por capturas de calle de 2016 (solo miradas): adoquines grises y rojizos, las entradas de losas claras con su raya
 * blanca, el anillo claro, el cantero del monumento con cordón de granito y rosales blancos, la grada blanca y los tres mástiles sobre su base curva.
 * Todo en metros del mundo; los rumbos se miden desde el monumento (0 = norte, 90 = este). Medidas a ojo.
 */
export const MONUMENTO = { e: 80.4, n: 69.7 };
/** Dónde desembocan los senderos y la entrada del lado de la avenida: rumbo y ancho. */
export const ENTRADAS: [rumbo: number, ancho: number][] = [[29, 4.5], [104, 4.5], [161, 9], [292, 4.5]];
export const MASTILES = { rumbo: 265, r: 13 };
export const GRADA = { rumbo: 200, r: 10 };

/** El punto del mundo (x, z) a `r` metros del monumento con ese rumbo. */
export const enPlaza = (rumbo: number, r: number): [number, number] => {
  const a = (rumbo * Math.PI) / 180;
  return [MONUMENTO.e + r * Math.sin(a), -(MONUMENTO.n + r * Math.cos(a))];
};

type Alto = (x: number, z: number) => number;

/** Baldosas de 40 x 20 cm trabadas; el lienzo cubre 4 m. */
function textura(tonos: string[], junta: string, ancho: number, alto: number, semilla: number) {
  const l = document.createElement('canvas'); l.width = l.height = 512; const c = l.getContext('2d')!;
  c.fillStyle = junta; c.fillRect(0, 0, 512, 512);
  const w = (ancho / 4) * 512, h = (alto / 4) * 512;
  for (let f = 0; f * h < 512; f++) for (let k = -1; k * w < 512; k++) {
    const x = k * w + (f % 2) * (w / 2), n = ((k + 100) % Math.round(512 / w)) + f * 31;
    c.fillStyle = tonos[Math.floor(azarDe(n, semilla) * tonos.length)]; c.fillRect(x + 1, f * h + 1, w - 2, h - 2);
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.09)'; c.fillRect(x + 2 + azarDe(n, i) * (w - 8), f * h + 2 + azarDe(n + i, 5) * (h - 8), 3, 3); }
  }
  const t = new T.CanvasTexture(l); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
  return t;
}

/** Una franja de piso entre dos bordes (cada uno, función de 0 a 1), pegada al terreno, con la textura en metros del mundo. */
function franja(altura: Alto, borde0: (t: number) => [number, number], borde1: (t: number) => [number, number], pasos: number, cruces: number, sobre: number) {
  const pos: number[] = [], uv: number[] = [], ind: number[] = [];
  for (let i = 0; i <= pasos; i++) {
    const a = borde0(i / pasos), b = borde1(i / pasos);
    for (let j = 0; j <= cruces; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / cruces, z = a[1] + ((b[1] - a[1]) * j) / cruces;
      pos.push(x, altura(x, z) + sobre, z); uv.push(x / 4, -z / 4);
    }
  }
  const fila = cruces + 1;
  for (let i = 0; i < pasos; i++) for (let j = 0; j < cruces; j++) {
    const p = i * fila + j;
    ind.push(p, p + fila, p + 1, p + 1, p + fila, p + fila + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ind);
  // las normales, hacia arriba sea cual sea el orden de los bordes
  g.computeVertexNormals();
  if (g.getAttribute('normal').getY(0) < 0) { ind.reverse(); g.setIndex(ind); g.computeVertexNormals(); }
  return g;
}

export function plazaCentro(altura: Alto): { pisos: T.Group; gruesa: Piezas; fina: Piezas } {
  const grupo = new T.Group();
  const piso = (geo: T.BufferGeometry, map: T.Texture, orden: number) => {
    const q = new T.Mesh(geo, new T.MeshStandardMaterial({ map, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -orden, polygonOffsetUnits: -orden }));
    q.receiveShadow = true; grupo.add(q);
  };
  const adoquin = textura(['#8d8a86', '#9a958f', '#7f7d7b', '#a29b92', '#8f6f66', '#9c776a', '#858079'], '#5f5b56', 0.4, 0.2, 1);
  const losa = textura(['#c4c1ba', '#bfbcb5', '#c9c6bf'], '#a19d96', 2, 2, 7);
  const blanco = textura(['#dcdad4', '#d6d4ce'], '#b4b1aa', 1, 0.5, 11);
  const anillo = (r0: number, r1: number, sobre: number, map: T.Texture, orden: number) =>
    piso(franja(altura, (t) => enPlaza(t * 360, r0), (t) => enPlaza(t * 360, r1), 96, Math.max(1, Math.ceil((r1 - r0) / 3)), sobre), map, orden);
  anillo(5.6, 24.8, 0.205, adoquin, 2);
  anillo(13.6, 14.2, 0.215, blanco, 4);
  // las entradas: losas claras que se abren hacia afuera, con una raya blanca a cada lado
  for (const [rumbo, ancho] of ENTRADAS) {
    const a = (rumbo * Math.PI) / 180, lado = (r: number, x: number): [number, number] => { const [px, pz] = enPlaza(rumbo, r); return [px + Math.cos(a) * x, pz + Math.sin(a) * x]; };
    const tramo = (x0: number, x1: number, sobre: number, map: T.Texture, orden: number) =>
      piso(franja(altura, (t) => lado(14.2 + 10.8 * t, x0 * (1 + 0.25 * t)), (t) => lado(14.2 + 10.8 * t, x1 * (1 + 0.25 * t)), 10, Math.max(1, Math.ceil(Math.abs(x1 - x0) / 2)), sobre), map, orden);
    tramo(-ancho / 2, ancho / 2, 0.225, losa, 6);
    for (const s of [-1, 1]) tramo(s * (ancho / 2), s * (ancho / 2 + 0.35), 0.23, blanco, 8);
  }

  const p = new Piezas(), fino = new Piezas();
  /** Un tramo de arco macizo (para cordones, gradas y la base de los mástiles), apoyado en el suelo. */
  const arco = (de: number, hasta: number, r0: number, r1: number, alto: number, color: number, pasos: number) => {
    for (let i = 0; i < pasos; i++) {
      const u = de + ((hasta - de) * i) / pasos, v = de + ((hasta - de) * (i + 1)) / pasos, m = (u + v) / 2;
      const [x, z] = enPlaza(m, (r0 + r1) / 2), largo = (((v - u) * Math.PI) / 180) * ((r0 + r1) / 2);
      p.suma('pintado', new T.BoxGeometry(largo * 0.985, alto + 0.3, r1 - r0).rotateY((-m * Math.PI) / 180).translate(x, altura(x, z) + 0.2 + (alto - 0.3) / 2, z), color);
    }
  };
  // el cantero del monumento: cordón de granito y rosales blancos adentro
  arco(0, 360, 5.25, 5.7, 0.35, 0x8b8c8a, 48);
  for (let i = 0; i < 44; i++) {
    const [x, z] = enPlaza(i * 8.18 + azarDe(i, 2) * 5, 4.4 + azarDe(i, 3) * 0.6), y = altura(x, z) + 0.17, r = 0.22 + azarDe(i, 4) * 0.14;
    p.suma('pintado', new T.IcosahedronGeometry(r, 1).scale(1, 0.85, 1).translate(x, y + r * 0.7, z), [0x3f5c2c, 0x4a6a33, 0x36512a][i % 3]);
    for (let k = 0; k < 7; k++) fino.suma('pintado', new T.IcosahedronGeometry(0.055, 0).translate(x + (azarDe(i, k) - 0.5) * r * 1.8, y + r * (0.8 + azarDe(k, i) * 0.8), z + (azarDe(i + k, 9) - 0.5) * r * 1.8), 0xf3f1ea);
  }
  // la grada blanca: tres escalones curvos
  for (let k = 0; k < 3; k++) arco(GRADA.rumbo - 24, GRADA.rumbo + 24, GRADA.r - 0.55 * (k + 1), GRADA.r, 0.3 * (3 - k), k % 2 ? 0xd9d7d0 : 0xe4e2db, 10);
  // la base curva de los mástiles, de granito oscuro, y los tres mástiles con sus banderas
  const medio = (((3.6 / MASTILES.r) * 180) / Math.PI);
  arco(MASTILES.rumbo - medio, MASTILES.rumbo + medio, MASTILES.r - 0.55, MASTILES.r + 0.55, 0.55, 0x565b5e, 7);
  for (const [k, largo] of [[-1, 11], [0, 12.5], [1, 11]]) {
    const [x, z] = enPlaza(MASTILES.rumbo + k * medio * 0.75, MASTILES.r), y = altura(x, z) + 0.7;
    p.incluir(ADORNOS.mastil.modelo({ alto: largo }), new T.Matrix4().setPosition(x, y, z));
  }
  return { pisos: grupo, gruesa: p, fina: fino };
}
