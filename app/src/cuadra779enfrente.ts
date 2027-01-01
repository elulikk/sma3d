import * as T from 'three';
import { ADORNOS } from './adornos';
import { CUADRA } from './cuadra779';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Obra, Punto, Suelo } from './singulares';

// Los dos de la vereda de enfrente de Tío Paco, en las mismas coordenadas de cuadra779.ts (miran a la avenida hacia -z): la casa de piedra rosada de la esquina
// de Drury (Registro Civil en el mapa), con hastial, postigos de madera, escudo sobre la puerta y el cuerpo en ochava, y el edificio turquesa de chapa retirado
// tras el cerco. Delante, sobre el asfalto, lo pintado: ARTE MAPUCHE. Todo a ojo, de capturas de calle solo miradas.
export { CUADRA };
export const PLANTAS: Record<string, Punto[]> = {
  '815953967': [[18.1, 20.1], [9.4, 20.1], [5.4, 24], [5.4, 34.9], [18.1, 35]],
  '451965882': [[43.7, 31], [43.9, 22], [33.1, 21.7], [32.9, 30.7]],
};
/** La puerta del Registro: el centro. */
export const PUERTA = { x: 10.45, z: 20.1 };

const MADERA = 0xb26a32, MARCO = 0xe8e4da, HIERRO = 0x26282a, PIEDRA = '#bba796', AGUA = '#63a9b3';

export function cuadra779enfrente(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: Record<'registro' | 'turquesa', number> } {
  const { g, f, m, piso, pega, barra, vano, muro, dosAguas, cuatroAguas, tri, tramo } = maqueta(suelo, { alero: 0x6a4426, canto: 0x2f3842, marco: MARCO, vidrio: 0x35454f, techo: '#47586b' });
  const y = { registro: piso([5.4, 18.1, 20.1, 35]) - 0.03, turquesa: piso([33, 43.9, 21.7, 31]) - 0.03 };

  // ================= la casa de piedra
  {
    const b = y.registro, H = 3.35;
    muro('piedra', PIEDRA, [9.4, 18.1, 20.1, 35], b - 1, b + H);
    dosAguas([9.4, 18.1, 20.1, 35], 'z', b + H, 0.78, 0.45, 'piedra', PIEDRA);
    // el cuerpo de la ochava, con su chapa azul a varias aguas
    m.suma('piedra', new T.ExtrudeGeometry(new T.Shape(([[9.4, 20.1], [5.4, 24], [5.4, 34.9], [9.4, 34.9]] as Punto[]).map(([x, z]) => new T.Vector2(x, -z))), { depth: H + 0.8, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, b - 1, 0), PIEDRA);
    cuatroAguas([6.2, 9.4, 23.4, 34.9], b + H - 0.2, 0.75, 0.45);
    tri('chapa', '#47586b', [[9.4, b + H + 1.15, 23.4], [9.5, b + H - 0.05, 19.75], [5.05, b + H - 0.05, 23.85]]);
    // zócalo de piedra más oscura
    pega(g, 0x77716a, 'n', 20.1, 13.75, b - 0.4, 8.7, 0.85, 0.06); tramo(g, 0x77716a, [5.4, 24], [9.4, 20.1], b - 0.4, 0.85, 0.06);
    // dos ventanas con postigos de madera cerrados (con la Z de las tablas) y la ventanita del hastial
    const postigo = (u: number) => {
      pega(g, 0x6a6058, 'n', 20.1, u, b + 0.9, 1.62, 1.45, 0.05); pega(g, MADERA, 'n', 20.1, u, b + 0.98, 1.45, 1.3, 0.09);
      pega(f, 0x5a3418, 'n', 20.1, u, b + 0.98, 0.04, 1.3, 0.02, 0.09); for (const h of [1.06, 2.12]) pega(f, 0x8a4c22, 'n', 20.1, u, b + h, 1.4, 0.09, 0.03, 0.09);
      for (const s of [-1, 1]) barra(f, 0x8a4c22, [u + s * 0.68, b + 1.14, 19.97], [u + s * 0.06, b + 2.1, 19.97], 0.07);
      pega(g, 0x8f8478, 'n', 20.1, u, b + 0.78, 1.75, 0.12, 0.16);
    };
    postigo(16.2); postigo(13.1);
    vano('n', 20.1, 13.75, b + 3.75, 1.05, 1.15, 3); pega(f, MARCO, 'n', 20.1, 13.75, b + 4.32, 1.05, 0.05, 0.05, 0.05);
    // la puerta, hundida entre jambas de piedra, con la reja y el escudo arriba
    muro('piedra', '#ab998a', [9.4, 9.8, 19.75, 20.1], b - 0.5, b + 2.75); muro('piedra', '#ab998a', [11.1, 11.5, 19.75, 20.1], b - 0.5, b + 2.75); muro('piedra', '#ab998a', [9.4, 11.5, 19.75, 20.1], b + 2.75, b + 4.05);
    pega(g, 0x7a4a26, 'n', 20.1, PUERTA.x, b + 0.2, 1.25, 2.4, 0.05);
    for (const s of [-1, 1]) { pega(f, 0x5a3418, 'n', 20.1, PUERTA.x + s * 0.31, b + 0.35, 0.46, 2.1, 0.02, 0.05); pega(f, HIERRO, 'n', 20.1, PUERTA.x + s * 0.28, b + 1.75, 0.16, 0.3, 0.02, 0.07); }
    for (let i = 0; i <= 10; i++) barra(f, HIERRO, [9.82 + i * 0.126, b + 0.2, 19.8], [9.82 + i * 0.126, b + 1.65, 19.8], 0.025);
    for (const h of [0.35, 1.5]) barra(f, HIERRO, [9.8, b + h, 19.8], [11.1, b + h, 19.8], 0.04);
    muro('piedra', '#8f877d', [9.6, 11.3, 19.2, 19.75], b - 0.5, b + 0.2);
    g.suma('pintado', new T.CylinderGeometry(0.36, 0.36, 0.06, 20).scale(1, 1, 1.25).rotateX(Math.PI / 2).translate(PUERTA.x, b + 3.4, 19.7), 0xf0ece0);
    f.suma('pintado', new T.CylinderGeometry(0.25, 0.25, 0.04, 20).rotateX(Math.PI / 2).translate(PUERTA.x, b + 3.45, 19.66), 0x74acdf); f.suma('pintado', new T.SphereGeometry(0.08, 8, 6).translate(PUERTA.x, b + 3.45, 19.63), 0xe8b93c);
    g.caja('pintado', 0.22, 0.32, 0.18, PUERTA.x, b + 2.35, 19.9, HIERRO); f.caja('pintado', 0.14, 0.2, 0.2, PUERTA.x, b + 2.4, 19.9, 0xffe2a8);
    for (const u of [9, 12, 17.5]) pega(f, MARCO, 'n', 20.1, u, b + 2.25, 0.3, 0.2, 0.03);
    // la ventana de la ochava, también con postigo
    tramo(g, 0x6a6058, [5.4, 24], [9.4, 20.1], b + 0.9, 1.45, 0.05, 0, 0.36, 0.64); tramo(g, MADERA, [5.4, 24], [9.4, 20.1], b + 0.98, 1.3, 0.09, 0, 0.38, 0.62);
    muro('piedra', '#a8978a', [15.1, 15.9, 27, 27.8], b + H + 0.8, b + H + 3.6); g.caja('pintado', 0.9, 0.1, 0.9, 15.5, b + H + 3.6, 27.4, 0x3a3e44);
  }

  // ================= el turquesa: tres volúmenes de chapa escalonados, con los techos a un agua
  {
    const b = y.turquesa, Z = 21.9;
    const cuerpo = (x0: number, x1: number, z0: number, z1: number, h0: number, h1: number) => { // h0: alto en x0, h1: en x1
      muro('chapa', AGUA, [x0, x1, z0, z1], b - 1, b + Math.min(h0, h1));
      for (const z of [z0, z1]) tri('chapa', AGUA, z === z0 ? [[x0, b + Math.min(h0, h1), z], [x0, b + h0, z], [x1, b + h1, z]] : [[x0, b + Math.min(h0, h1), z], [x1, b + h1, z], [x0, b + h0, z]]);
      if (h0 === Math.min(h0, h1)) tri('chapa', AGUA, [[x0, b + h0, z0], [x1, b + h0, z0], [x1, b + h1, z0]]);
      tri('chapa', '#4d8a92', [[x0 - 0.15, b + h0 + 0.08, z0 - 0.25], [x0 - 0.15, b + h0 + 0.08, z1 + 0.25], [x1 + 0.15, b + h1 + 0.08, z1 + 0.25], [x0 - 0.15, b + h0 + 0.08, z0 - 0.25], [x1 + 0.15, b + h1 + 0.08, z1 + 0.25], [x1 + 0.15, b + h1 + 0.08, z0 - 0.25]]);
      barra(g, 0x3c6f76, [x0 - 0.15, b + h0 + 0.05, z0 - 0.25], [x1 + 0.15, b + h1 + 0.05, z0 - 0.25], 0.12);
    };
    cuerpo(37, 43.8, Z, 31, 5.6, 6.5); cuerpo(34.6, 37.6, Z + 0.35, 28.5, 8.4, 7.6); cuerpo(33, 34.6, Z + 0.1, 30.7, 5.4, 5.9);
    // ventanas de marco de madera, la tira de paños de abajo y el cartel (sin texto: no se lee)
    const ventana = (u: number, h: number, ancho: number, alto: number, at = Z) => { pega(g, MADERA, 'n', at, u, h - 0.09, ancho + 0.18, alto + 0.18, 0.06); pega(g, 0x35454f, 'n', at, u, h, ancho, alto, 0.02, 0.06); pega(f, MADERA, 'n', at, u, h, 0.06, alto, 0.05, 0.06); };
    ventana(41.6, b + 3.3, 1.5, 1.35); ventana(35.9, b + 3.3, 0.9, 1.35, Z + 0.35);
    for (let x = 34; x < 43.4; x += 1.05) ventana(x, b + 0.95, 0.82, 0.72, x < 34.6 ? Z + 0.1 : x < 37 ? Z + 0.35 : Z);
    pega(g, 0xf2f1ec, 'n', Z, 38.7, b + 3.1, 2.7, 1.5, 0.08); pega(f, 0x9a6a4a, 'n', Z, 38.05, b + 3.35, 1.1, 1, 0.02, 0.08); for (const h of [4.2, 3.9, 3.6]) pega(f, 0x5a6a70, 'n', Z, 39.4, b + h, 1, 0.08, 0.02, 0.08);
    // la entrada de madera con su hastialito
    muro('tablas', '#a8713f', [42.1, 43.7, Z - 0.9, Z], b - 0.5, b + 2.35); dosAguas([42, 43.8, Z - 1.1, Z], 'z', b + 2.35, 0.75, 0.2, 'tablas', '#a8713f');
    vano('n', Z - 0.9, 42.9, b, 1, 2.1, 2);
  }

  // ================= la vereda y la calle
  const en = (x: number, z: number, alza = 0.17) => suelo(x, z) + alza;
  const pone = (que: string, datos: Record<string, unknown>, x: number, z: number, alza = 0.17, giro = 0) => g.incluir(ADORNOS[que].modelo(datos as never), new T.Matrix4().makeRotationY(giro).setPosition(x, en(x, z, alza), z));
  for (const x of [17.4, 19.3]) pone('contenedor', { color: '#2f6b3c' }, x, 12.15, 0.05);
  { // el pilar de piedra de la entrada del jardín y el atril del plano, turquesa con techito
    muro('piedra', '#8f877d', [22.3, 23, 18.7, 19.3], en(22.6, 19) - 0.5, en(22.6, 19) + 2.3); g.caja('pintado', 0.8, 0.14, 0.7, 22.65, en(22.6, 19) + 2.3, 19, 0x77716a);
    const x = 31.2, z = 18.2, s = en(x, z); g.caja('pintado', 0.95, 1, 0.5, x, s, z, 0x2f8f86); g.caja('pintado', 1.15, 0.65, 0.12, x, s + 1.05, z - 0.08, 0x8a5a34); f.caja('pintado', 0.95, 0.46, 0.14, x, s + 1.14, z - 0.08, 0xdfe6df); g.caja('pintado', 1.3, 0.09, 0.6, x, s + 1.72, z - 0.05, 0x6a4426);
  }
  { // el atril informativo, el cesto negro y el poste azul de la parada frente a la casa de piedra
    let x = 12.4, z = 14.3, s = en(x, z); barra(g, HIERRO, [x, s, z], [x, s + 1.05, z], 0.07); g.suma('pintado', new T.BoxGeometry(0.75, 0.05, 0.45).rotateX(-0.5).translate(x, s + 1.12, z), 0x3a3e44);
    x = 9.6; s = en(x, z); g.suma('pintado', new T.CylinderGeometry(0.24, 0.2, 0.6, 10).translate(x, s + 0.38, z), 0x1b1d1f);
    x = 7.4; s = en(x, 13.6); barra(g, 0x1f4fa0, [x, s, 13.6], [x, s + 2.6, 13.6], 0.08); g.caja('pintado', 0.36, 0.75, 0.05, x, s + 1.85, 13.6, 0x1f4fa0);
  }
  return { gruesa: g, fina: f, piso: new Piezas(), fotos: m, y };
}

/** Lo pintado sobre el asfalto, frente a la casa de piedra: ARTE MAPUCHE, para leerlo desde la calle. */
export function pintadaArteMapuche(suelo: Suelo): T.Group {
  const g = new T.Group();
  for (const [texto, x, z, ancho] of [['ARTE', 13.6, 11.7, 2.4], ['MAPUCHE', 12.4, 10.6, 4.2]] as const) {
    const l = document.createElement('canvas'); l.width = 512; l.height = Math.round((512 * 0.8) / ancho); const c = l.getContext('2d')!;
    c.fillStyle = 'rgba(232,232,226,0.72)'; c.font = `700 ${Math.round(l.height * 0.9)}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, 256, l.height * 0.55, 500);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(ancho, 0.8, 8, 1).rotateX(-Math.PI / 2).rotateY(Math.PI), new T.MeshLambertMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }));
    const a = q.geometry.getAttribute('position'); for (let i = 0; i < a.count; i++) a.setY(i, suelo(x + a.getX(i), z + a.getZ(i)) + 0.05);
    q.position.set(x, 0, z); q.receiveShadow = true; g.add(q);
  }
  return g;
}
