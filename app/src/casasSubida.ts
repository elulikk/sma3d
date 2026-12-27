import * as T from 'three';
import type { Fotos } from './maqueta';
import type { Piezas } from './piezas';
import type { Suelo } from './singulares';
import { EJE, SUBIDA } from './subida';

// Las casas de las dos veredas de la subida al cementerio, una por una: paredes, techo, ventanas, puerta, balcones, garajes y chimeneas.
// La planta sale del mapa (este, norte); el aspecto, de capturas de calle solo miradas. Lo que no se ve en ellas es supuesto.

type Techo = 'calle' | 'largo' | 'cuatro' | 'propio'; // hastial a la calle, cumbrera paralela a la calle, cuatro aguas, o armado aparte
export interface Casa {
  id: string; planta: number[];
  muro: string; color: string; bajo?: [muro: string, color: string]; // material de la planta baja, si es otro
  techo: Techo; chapa: string; pisos: number; alto?: number; marco: number;
  balcon?: boolean; garajes?: number; chimenea?: boolean; puerta?: number; zocalo?: boolean;
}

const MIEL = '#a87c4e', OSCURA = '#6a4330', ROJIZA = '#8a5236', CREMA = '#e6dcc4', BLANCO = '#efece3', CLARA = '#c9ad84';
const MADERA_M = 0x5c3a24, NEGRO_M = 0x23262a, AZUL = 0x24477e;
const casa = (id: string, planta: number[], o: Partial<Casa>): Casa => ({ id, planta, muro: 'revoque', color: BLANCO, techo: 'largo', chapa: '#6d7378', pisos: 1, marco: MADERA_M, ...o });

export const CASAS: Casa[] = [
  // El complejo blanco, abajo a la derecha
  casa('1432741596', [826.9, 574.9, 824.5, 574.1, 824.9, 572.8, 820.7, 571.3, 820.8, 568.8, 822.3, 567.3, 820.5, 565.5, 820.8, 562.1, 825.4, 562.6, 823.9, 559.8, 824, 554.3, 830.8, 554.5, 833.6, 557.7, 835.8, 553.5, 837.6, 552.2, 838.2, 546.7, 844.6, 544.3, 851.1, 547.3, 841.2, 558.8, 840.8, 562.6, 833.4, 568.9, 830.5, 572.8], { techo: 'cuatro', pisos: 2, balcon: true, chimenea: true }),
  casa('1432741595', [839.3, 580.6, 839.2, 576.8, 836.9, 573.8, 837.8, 570.1, 840.4, 568.9, 842.5, 569.7, 842.4, 566.7, 843.3, 564.6, 845.4, 564.3, 845.9, 562.7, 844.7, 559.9, 846.6, 557.5, 848.5, 556.6, 851, 558.7, 853.8, 559.2, 853.7, 557.8, 852.7, 556.3, 853.9, 554.6, 855.6, 553.4, 860.6, 552, 864.4, 554.6, 853.5, 569.8, 852.4, 573.5, 848.5, 576.1, 847.1, 580.9, 842.5, 582.3], { techo: 'cuatro', pisos: 3, balcon: true }),
  casa('1432741594', [848.9, 583.6, 854.1, 574.7, 853.9, 573.8, 855.8, 571.2, 858.1, 572, 863.9, 563.5, 865.7, 564, 868.6, 569.2, 866.7, 571.8, 865.2, 570.7, 861.2, 576.3, 863.5, 578, 859, 584, 856.2, 584.1, 854.6, 586.9], { techo: 'cuatro', pisos: 3, balcon: true, chimenea: true }),
  casa('1395734544', [875.1, 595.1, 881.5, 578.1, 900.5, 587.6, 891.3, 602.9], { techo: 'largo', chapa: '#4a4f55', pisos: 2 }),
  // La vereda de enfrente, subiendo
  casa('4000015464', [814.5, 612.1, 817.3, 602.4, 821.6, 603.7, 818.8, 613.4], { color: '#d7d2c6', chapa: '#56606a' }),
  casa('1432741605', [812.6, 623.3, 814.6, 617.3, 819.3, 616.4, 830.4, 620.2, 833.4, 611.5, 851, 617.4, 846.9, 629.5, 838.5, 626.7, 836.9, 631.4], { muro: 'chapa', color: '#454a51', techo: 'propio', chapa: '#34383e', pisos: 1, alto: 5.4, marco: NEGRO_M }),
  casa('1432741342', [854.2, 639.6, 858, 630, 866.8, 633.4, 862.9, 643.1], { muro: 'tablas', color: '#b0703c', techo: 'calle', chapa: '#4a4a46', pisos: 2, balcon: true, chimenea: true, zocalo: true }),
  casa('1432741148', [891.1, 640.9, 893.1, 635.3, 897.3, 636.9, 895.3, 642.4], { color: BLANCO, techo: 'calle', chapa: '#5a3a2c', puerta: AZUL }),
  casa('1432741285', [893.4, 656, 892.9, 647.8, 902.1, 647.3, 901.9, 644.2, 909.1, 643.8, 909.8, 655.1], { color: BLANCO, techo: 'largo', chapa: '#6b4a3a', pisos: 2, puerta: AZUL, chimenea: true }),
  casa('1432744537', [916.8, 662.8, 921.4, 649.6, 931.8, 653.5, 927.3, 667], { muro: 'tablas', color: CLARA, bajo: ['revoque', CREMA], techo: 'calle', chapa: '#6e757c', pisos: 2, chimenea: true }),
  casa('1432744538', [930.6, 662.9, 933.8, 655, 947.1, 659.8, 944, 667.7], { muro: 'tablas', color: MIEL, bajo: ['revoque', CREMA], techo: 'calle', chapa: '#7f868c', pisos: 2 }),
  casa('1432744539', [945, 669.4, 948.3, 661, 958.2, 664.9, 956.4, 673], { muro: 'tablas', color: ROJIZA, bajo: ['revoque', '#d9d2c2'], techo: 'calle', chapa: '#8a9298', pisos: 2 }),
  casa('1432744540', [957.8, 672.4, 959.9, 666.4, 979.3, 673.3, 976, 678.8], { color: BLANCO, techo: 'largo', chapa: '#7a746a', pisos: 2, chimenea: true }),
  casa('1432744536', [984.6, 706.5, 983.1, 688, 994.6, 688.1, 994.1, 708.6], { muro: 'tablas', color: MIEL, techo: 'calle', chapa: '#3f4650', pisos: 2, balcon: true, zocalo: true }),
  casa('1432744524', [1072.8, 743, 1064.2, 740.6, 1068.3, 724.1, 1079, 727], { muro: 'tablas', color: '#b0703c', techo: 'calle', chapa: '#3a4a68', pisos: 2, balcon: true, chimenea: true, zocalo: true }),
  casa('4000017398', [1091.9, 742.8, 1085.9, 740.2, 1089.1, 732.4, 1095.2, 734.9], { muro: 'tablas', color: MIEL, techo: 'calle', chapa: '#4a4a46' }),
  casa('1432744521', [1101.6, 746.3, 1104.3, 735.1, 1112.8, 738.3, 1109, 749.3], { muro: 'chapa', color: '#8f969b', techo: 'largo', chapa: '#50565c' }),
  casa('1432744522', [1114.3, 745.7, 1117.6, 731.9, 1126.6, 740.6, 1125.7, 747.8], { color: '#b9b2a0', techo: 'calle', chapa: '#3a4a68', pisos: 2, chimenea: true }),
  casa('1432744523', [1128.8, 754.4, 1125.6, 749.3, 1133.3, 744.5, 1136.6, 751.2], { muro: 'tablas', color: OSCURA, techo: 'calle', chapa: '#3f4650', zocalo: true }),
  // Arriba: las cabañas de troncos con los garajes abajo
  casa('4000006974', [1146.8, 760.7, 1146.1, 756.7, 1153.2, 755.5, 1153.9, 759.5], { muro: 'tablas', color: '#7a4c32', techo: 'calle', chapa: '#35485f', pisos: 2, balcon: true }),
  casa('4000009245', [1182.8, 776.9, 1174.8, 775.8, 1176.2, 765.3, 1184.3, 766.4], { muro: 'tablas', color: OSCURA, bajo: ['piedra', '#8d877c'], techo: 'calle', chapa: '#39404a', pisos: 3, balcon: true, garajes: 2, chimenea: true }),
  casa('4000002615', [1192.7, 780.5, 1188.2, 779.3, 1190.1, 772.1, 1194.7, 773.3], { muro: 'tablas', color: ROJIZA, bajo: ['piedra', '#8d877c'], techo: 'calle', chapa: '#35485f', pisos: 3, balcon: true, garajes: 1 }),
  casa('4000002614', [1197.6, 781.6, 1193.5, 780.7, 1195, 773.8, 1199.2, 774.7], { muro: 'tablas', color: OSCURA, bajo: ['piedra', '#8d877c'], techo: 'calle', chapa: '#39404a', pisos: 3, balcon: true, garajes: 1, chimenea: true }),
  // Las casitas y galpones del lado del cementerio
  casa('4000017018', [1091, 680.4, 1097.8, 682.8, 1093.5, 695, 1086.6, 692.6], { techo: 'calle', chapa: '#3b3f45' }),
  casa('1432744516', [1108.8, 699.6, 1107.1, 685.3, 1116.1, 686.5, 1116.9, 700.9], { techo: 'largo', chapa: '#3b3f45', pisos: 2 }),
  casa('4000006479', [1126, 695, 1118.3, 690.8, 1122.4, 683.2, 1130.1, 687.4], { techo: 'calle', chapa: '#3f5a45' }),
  casa('4000007665', [1153.9, 707.2, 1159, 708.8, 1156.2, 717.3, 1151.1, 715.6], { color: '#d9d6c4', techo: 'calle', chapa: '#3f6a4c' }),
  casa('4000016427', [1154.7, 724.3, 1156.8, 719.6, 1162.7, 722.3, 1160.5, 727], { color: '#c9cdb9', techo: 'largo', chapa: '#3f6a4c' }),
  casa('4000012838', [1210.6, 736.6, 1213.3, 728.2, 1226.7, 732.4, 1224.1, 740.9], { muro: 'tablas', color: ROJIZA, techo: 'calle', chapa: '#6e3b30', pisos: 2, chimenea: true, zocalo: true }),
  casa('1432744512', [1229.4, 756.1, 1237.7, 736.5, 1243.9, 737.8, 1236.5, 760], { muro: 'tablas', color: OSCURA, techo: 'largo', chapa: '#6e3b30', pisos: 2, balcon: true }),
  casa('1432744511', [1250.9, 765.8, 1241.5, 759.7, 1251.4, 732.3, 1259.9, 736.5], { muro: 'tablas', color: MIEL, techo: 'largo', chapa: '#4a4a46', pisos: 2 }),
];

type V = [number, number, number];
type P2 = [number, number];

/** La pared que mira a la calle: la más larga de las que dan la cara al eje. */
export function frenteDe(planta: P2[]) {
  let area = 0; planta.forEach(([x, z], i) => { const [a, b] = planta[(i + 1) % planta.length]; area += x * b - a * z; });
  const paredes = planta.map((a, i) => {
    const b = planta[(i + 1) % planta.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const n: P2 = area > 0 ? [u[1], -u[0]] : [-u[1], u[0]]; return { a, b, l, u, n };
  });
  const eje = EJE.map(([e, n]): P2 => [e - SUBIDA.en[0], SUBIDA.en[1] - n]);
  const haciaLaCalle = (x: number, z: number): P2 => {
    let mejor = Infinity, q: P2 = [0, 1];
    for (let i = 0; i + 1 < eje.length; i++) {
      const [ax, az] = eje[i], dx = eje[i + 1][0] - ax, dz = eje[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), ex = ax + dx * t - x, ez = az + dz * t - z, d = Math.hypot(ex, ez);
      if (d < mejor) { mejor = d; q = [ex / d, ez / d]; }
    }
    return q;
  };
  const puntaje = (p: (typeof paredes)[number]) => { const [x, z] = haciaLaCalle((p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2); return (p.n[0] * x + p.n[1] * z) * Math.min(p.l, 12); };
  const frente = paredes.reduce((m, p) => (puntaje(p) > puntaje(m) ? p : m));
  return { paredes, frente };
}

/** Lo fino se apaga de lejos, y la subida es larga: va en tres zonas, cada una medida desde su centro (este, norte). */
export const ZONAS: [number, number][] = [[865, 610], [1020, 680], [1185, 745]];
export const zonaDe = (e: number) => (e < 945 ? 0 : e < 1105 ? 1 : 2);

export function casasSubida(suelo: Suelo, g: Piezas, fino: Piezas[], m: Fotos) {
  /** Un polígono plano mirando hacia `mira`. */
  const paño = (mat: string | null, color: string | number, pts: V[], mira: V, p: Piezas = g) => {
    const [a, b, c] = pts.map((q) => new T.Vector3(...q)), n = b.sub(a).cross(c.sub(a)), orden = n.dot(new T.Vector3(...mira)) < 0 ? [...pts].reverse() : pts;
    const pos: number[] = []; for (let i = 1; i + 1 < orden.length; i++) pos.push(...orden[0], ...orden[i], ...orden[i + 1]);
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    if (mat) m.suma(mat, q, color as string); else { q.computeVertexNormals(); p.suma('pintado', q, color); }
  };
  const barra = (p: Piezas, color: number, a: V, b: V, grosor: number) => {
    const va = new T.Vector3(...a), d = new T.Vector3(...b).sub(va), l = d.length(); if (l < 0.01) return;
    p.suma('pintado', new T.BoxGeometry(grosor, l, grosor).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate(...va.addScaledVector(d, l / 2).toArray()), color);
  };

  /** El frente de la carnicería, de izquierda a derecha como se lo mira desde la calle, y el techito del costado. */
  function carniceria(p: ReturnType<typeof frenteDe>['frente'], piso: number, f: Piezas) {
    const en = (t: number, d: number, y: number): V => [p.a[0] + p.u[0] * t + p.n[0] * d, piso + y, p.a[1] + p.u[1] * t + p.n[1] * d];
    const caja = (q: Piezas, color: number, t: number, y: number, ancho: number, alto: number, sale: number, d = 0) =>
      q.suma('pintado', new T.BoxGeometry(ancho, alto, sale).rotateY(-Math.atan2(p.u[1], p.u[0])).translate(...en(t, d + sale / 2, y + alto / 2)), color);
    // La heladera de hielo con su alerito azul, y los carteles de bebidas
    caja(g, 0xe9ebe6, 2.7, 0, 1.7, 1.95, 0.55); caja(f, 0xb8bcb8, 2.7, 1.15, 0.9, 0.5, 0.03, 0.55); caja(g, 0x2f5f9e, 2.7, 2.3, 2.1, 0.08, 0.75);
    caja(g, 0xece9df, 2.9, 2.75, 1.9, 0.75, 0.05); for (let i = 0; i < 5; i++) caja(f, [0xa83a2c, 0x3f7a45, 0xc99a2e, 0x6e2f5a, 0x2f5a8c][i], 2.25 + i * 0.33, 2.85, 0.22, 0.32, 0.02, 0.05);
    caja(g, 0xe9d9a0, 5.1, 2.9, 0.62, 1.25, 0.06); caja(f, 0xc0472f, 5.1, 3.25, 0.5, 0.55, 0.02, 0.06); caja(f, 0xd8d4cc, 1.0, 2.85, 0.5, 0.28, 0.04);
    // La entrada: tres paños vidriados con afiches y la puerta abierta al medio
    caja(g, 0x17191c, 9.0, 0, 4.5, 2.75, 0.07);
    for (const t of [7.55, 9.0, 10.45]) { caja(g, t === 9.0 ? 0x0c0d0e : 0x34505c, t, 0.08, 1.2, 2.4, 0.03, 0.07); caja(f, 0x55585c, t, 2.5, 1.3, 0.08, 0.04, 0.09); }
    for (const [t, y, a, h, color] of [[7.3, 1.35, 0.55, 0.85, 0xe0a52c], [7.75, 0.6, 0.45, 0.55, 0x7fae5a], [7.45, 2.05, 0.6, 0.3, 0xd9d4c8], [10.25, 1.55, 0.35, 0.25, 0xe9e6dc], [10.65, 1.55, 0.35, 0.25, 0xe9e6dc], [10.25, 1.2, 0.35, 0.25, 0xd8c25a], [10.65, 1.2, 0.35, 0.25, 0xc4432e], [10.45, 0.55, 0.7, 0.35, 0xe7d9a8]])
      caja(f, color, t, y, a, h, 0.02, 0.11);
    caja(g, 0x1d2f55, 7.6, 0, 1.0, 0.55, 0.45, 0.15); // el exhibidor de la entrada
    caja(g, 0x141518, 15.0, 0, 1.05, 2.25, 0.06); caja(f, 0xb9b4a6, 15.35, 1.05, 0.07, 0.14, 0.04, 0.06);
    // Las dos sillas plegables rojas y la mesita
    for (const t of [12.3, 14.0]) {
      for (const dt of [-0.24, 0.24]) { barra(f, 0x8d9094, en(t + dt, 0.55, 0), en(t + dt, 1.0, 0.62), 0.04); barra(f, 0x8d9094, en(t + dt, 1.0, 0), en(t + dt, 0.55, 0.62), 0.04); barra(f, 0x8d9094, en(t + dt, 0.55, 0.6), en(t + dt, 0.5, 1.08), 0.04); }
      caja(g, 0xc4392b, t, 0.56, 0.54, 0.06, 0.5, 0.52); caja(g, 0xc4392b, t, 0.82, 0.54, 0.26, 0.04, 0.48);
    }
    caja(g, 0x7a2f28, 13.15, 0.7, 0.62, 0.05, 0.62, 0.48); barra(f, 0x8d9094, en(12.9, 0.55, 0), en(13.4, 1.0, 0.7), 0.04); barra(f, 0x8d9094, en(13.4, 0.55, 0), en(12.9, 1.0, 0.7), 0.04);
    // La vereda de cemento y el poste blanco de la esquina
    for (let t = 0; t < p.l - 0.1; t += p.l / 8) { const q = [[t, 0], [t + p.l / 8, 0], [t + p.l / 8, 3], [t, 3]].map(([a, d]): V => { const [x, , z] = en(a, d, 0); return [x, suelo(x, z) + 0.08, z]; }); paño(null, 0xa9a49a, q, [0, 1, 0]); }
    const [px, , pz] = en(p.l + 0.6, 3.2, 0); g.caja('pintado', 0.34, 2.3, 0.34, px, suelo(px, pz), pz, 0xe8e6de);
    // El techito del costado izquierdo: chapa verde grisácea sobre postes
    const chapa = [en(0, 0.2, 2.85), en(0, -6.5, 2.85), en(-3, -6.5, 2.4), en(-3, 0.2, 2.4)];
    paño('chapa', '#6f8a80', chapa, [0, 1, 0]); paño(null, 0x5c4030, chapa.map(([x, y, z]): V => [x, y - 0.08, z]), [0, -1, 0]);
    for (let i = 0; i < 4; i++) barra(g, 0x4c3626, chapa[i], chapa[(i + 1) % 4], 0.12);
    for (const d of [0.05, -3.1, -6.3]) { const [x, , z] = en(-2.85, d, 0); barra(g, 0x6b4a34, [x, suelo(x, z) - 0.1, z], [x, piso + 2.38, z], 0.13); }
  }

  for (const c of CASAS) {
    const f = fino[zonaDe(c.planta[0])];
    const planta: P2[] = []; for (let i = 0; i < c.planta.length; i += 2) planta.push([c.planta[i] - SUBIDA.en[0], SUBIDA.en[1] - c.planta[i + 1]]);
    const { paredes, frente } = frenteDe(planta), { a, u, n, l } = frente;
    /** A `t` metros de la punta de una pared, `d` hacia afuera y a la altura `y`. */
    const sobre = (p: typeof frente, t: number, y: number, d = 0): V => [p.a[0] + p.u[0] * t + p.n[0] * d, y, p.a[1] + p.u[1] * t + p.n[1] * d];
    const pieza = (q: Piezas, color: number, p: typeof frente, t: number, y: number, ancho: number, alto: number, sale: number, d = 0) =>
      q.suma('pintado', new T.BoxGeometry(ancho, alto, sale).rotateY(-Math.atan2(p.u[1], p.u[0])).translate(...sobre(p, t, y + alto / 2, d + sale / 2)), color);

    // El piso, al nivel de la calle: el del medio del frente. Las paredes bajan hasta lo más hondo del terreno.
    const piso = suelo(...((q: V): P2 => [q[0], q[2]])(sobre(frente, l / 2, 0))) + 0.15, hondo = Math.min(piso, ...planta.map(([x, z]) => suelo(x, z))) - 0.3;
    const alto = c.alto ?? c.pisos * 2.75 + 0.35, tope = piso + alto, [bm, bc] = c.bajo ?? [c.muro, c.color];
    for (const p of paredes) {
      const corte = c.bajo ? piso + 2.75 : hondo;
      if (c.bajo) paño(bm, bc, [sobre(p, 0, hondo), sobre(p, p.l, hondo), sobre(p, p.l, corte), sobre(p, 0, corte)], [p.n[0], 0, p.n[1]]);
      paño(c.muro, c.color, [sobre(p, 0, corte), sobre(p, p.l, corte), sobre(p, p.l, tope), sobre(p, 0, tope)], [p.n[0], 0, p.n[1]]);
      if (c.zocalo) paño('piedra', '#8d877c', [sobre(p, 0, hondo, 0.06), sobre(p, p.l, hondo, 0.06), sobre(p, p.l, piso + 0.7, 0.06), sobre(p, 0, piso + 0.7, 0.06)], [p.n[0], 0, p.n[1]]);
      pieza(f, c.marco, p, 0.06, piso, 0.14, alto, 0.05); // esquinero
    }

    // Aberturas: en todas las paredes largas; en el frente van además la puerta y los garajes
    const vano = (p: typeof frente, t: number, y: number, ancho: number, h: number) => {
      pieza(g, c.marco, p, t, y - 0.09, ancho + 0.18, h + 0.18, 0.05); pieza(g, 0x2b3c47, p, t, y, ancho, h, 0.03, 0.05);
      pieza(f, c.marco, p, t, y, 0.06, h, 0.02, 0.08); pieza(f, c.marco, p, t, y + h * 0.62, ancho, 0.05, 0.02, 0.08); pieza(f, 0x9a9890, p, t, y - 0.15, ancho + 0.3, 0.07, 0.14);
    };
    for (const p of paredes) {
      if (p.l < 2.4 || c.techo === 'propio') continue;
      const esFrente = p === frente, cuantos = Math.max(1, Math.floor((p.l - 0.6) / 2.6)), paso = p.l / cuantos, medio = Math.floor((cuantos - 1) / 2);
      for (let k = 0; k < c.pisos; k++) for (let i = 0; i < cuantos; i++) {
        const t = paso * (i + 0.5), y = piso + k * 2.75;
        if (esFrente && k === 0 && c.garajes) continue;
        if (esFrente && k === 0 && i === medio) {
          pieza(g, c.marco, p, t, piso, 1.16, 2.24, 0.06); pieza(g, c.puerta ?? 0x6d4228, p, t, piso, 0.96, 2.14, 0.03, 0.06); pieza(f, 0xd8c690, p, t + 0.32, piso + 1.05, 0.06, 0.14, 0.04, 0.09);
          paño(null, c.chapa, [sobre(p, t - 0.8, piso + 2.62), sobre(p, t + 0.8, piso + 2.62), sobre(p, t + 0.8, piso + 2.36, 0.85), sobre(p, t - 0.8, piso + 2.36, 0.85)], [0, 1, 0]); // alerito
          continue;
        }
        if (esFrente && k > 0 && c.balcon) vano(p, t, y + 0.12, 1.15, 2.05); else vano(p, t, y + 0.95, Math.min(1.2, paso - 0.7), 1.15);
      }
    }
    for (let i = 0; i < (c.garajes ?? 0); i++) {
      const t = (l / c.garajes!) * (i + 0.5), ancho = Math.min(2.8, l / c.garajes! - 0.5);
      pieza(g, 0x3b2417, frente, t, piso, ancho + 0.2, 2.45, 0.06); pieza(g, 0x8a4a2c, frente, t, piso, ancho, 2.33, 0.03, 0.06);
      for (let x = -ancho / 2 + 0.3; x < ancho / 2; x += 0.3) pieza(f, 0x5e301c, frente, t + x, piso, 0.035, 2.33, 0.02, 0.09);
    }
    // Balcones de troncos, con las cruces en la baranda
    if (c.balcon) for (let k = 1; k < c.pisos; k++) {
      const y = piso + k * 2.75, t0 = 0.3, t1 = l - 0.3, sale = 1.15, TRONCO = 0x7a4a2a;
      pieza(g, 0x5c3a24, frente, l / 2, y - 0.1, t1 - t0, 0.16, sale);
      barra(g, TRONCO, sobre(frente, t0, y + 1.02, sale - 0.06), sobre(frente, t1, y + 1.02, sale - 0.06), 0.11);
      const tramos = Math.max(1, Math.round((t1 - t0) / 1.3)), ancho = (t1 - t0) / tramos;
      for (let i = 0; i <= tramos; i++) barra(g, TRONCO, sobre(frente, t0 + i * ancho, y, sale - 0.06), sobre(frente, t0 + i * ancho, y + 1.02, sale - 0.06), 0.1);
      for (let i = 0; i < tramos; i++) for (const [p, q] of [[0.08, 0.98], [0.98, 0.08]]) barra(f, TRONCO, sobre(frente, t0 + i * ancho, y + p, sale - 0.06), sobre(frente, t0 + (i + 1) * ancho, y + q, sale - 0.06), 0.065);
      for (const t of [t0, t1]) barra(g, TRONCO, sobre(frente, t, y + 1.02), sobre(frente, t, y + 1.02, sale - 0.06), 0.09);
    }

    // El techo, sobre la caja que envuelve la planta, orientada con el frente
    const us = planta.map(([x, z]) => (x - a[0]) * u[0] + (z - a[1]) * u[1]), ns = planta.map(([x, z]) => (x - a[0]) * n[0] + (z - a[1]) * n[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), n0 = Math.min(...ns), n1 = Math.max(...ns), V0 = 0.45;
    const en = (t: number, d: number, y: number): V => [a[0] + u[0] * t + n[0] * d, y, a[1] + u[1] * t + n[1] * d];
    const faldon = (pts: V[]) => { paño('chapa', c.chapa, pts, [0, 1, 0]); paño(null, 0x6e4527, pts.map(([x, y, z]): V => [x, y - 0.09, z]), [0, -1, 0]); for (let i = 0; i < pts.length; i++) barra(g, 0x3a2a1e, pts[i], pts[(i + 1) % pts.length], 0.12); };
    /** Dos aguas entre `s0` y `s1`, con la cumbrera hacia la calle (`aLaCalle`) o a lo largo de ella. */
    const dos = (s0: number, s1: number, aLaCalle: boolean, pend: number) => {
      const w = aLaCalle ? s1 - s0 : n1 - n0, sube = (w / 2) * pend, cum = tope + sube, ale = tope - V0 * pend;
      if (aLaCalle) {
        const mid = (s0 + s1) / 2;
        faldon([en(s0 - V0, n0 - V0, ale), en(s0 - V0, n1 + V0, ale), en(mid, n1 + V0, cum + 0.05), en(mid, n0 - V0, cum + 0.05)]);
        faldon([en(s1 + V0, n0 - V0, ale), en(s1 + V0, n1 + V0, ale), en(mid, n1 + V0, cum + 0.05), en(mid, n0 - V0, cum + 0.05)]);
        for (const [d, s] of [[n1, 1], [n0, -1]]) paño(c.muro, c.color, [en(s0, d, tope), en(s1, d, tope), en(mid, d, cum)], [n[0] * s, 0, n[1] * s]);
        if (w > 4 && sube > 1.5) vano({ a: [a[0] + n[0] * n1, a[1] + n[1] * n1], b: a, l, u, n }, mid, tope + 0.15, 0.9, Math.min(0.9, sube - 0.8));
      } else {
        const mid = (n0 + n1) / 2;
        faldon([en(s0 - V0, n0 - V0, ale), en(s1 + V0, n0 - V0, ale), en(s1 + V0, mid, cum + 0.05), en(s0 - V0, mid, cum + 0.05)]);
        faldon([en(s0 - V0, n1 + V0, ale), en(s1 + V0, n1 + V0, ale), en(s1 + V0, mid, cum + 0.05), en(s0 - V0, mid, cum + 0.05)]);
        for (const [t, s] of [[s0, -1], [s1, 1]]) paño(c.muro, c.color, [en(t, n0, tope), en(t, n1, tope), en(t, mid, cum)], [u[0] * s, 0, u[1] * s]);
      }
      return cum;
    };
    let cima: number;
    if (c.techo === 'calle') cima = dos(u0, u1, true, 0.75);
    else if (c.techo === 'largo') cima = dos(u0, u1, false, 0.6);
    else if (c.techo === 'propio') { // la carnicería: azotea de chapa sobre la planta y, al frente, los dos cuerpos que sobresalen con su hastial
      cima = tope;
      for (const t of T.ShapeUtils.triangulateShape(planta.map(([x, z]) => new T.Vector2(x, z)), [])) paño('chapa', c.chapa, t.map((i): V => [planta[i][0], tope, planta[i][1]]), [0, 1, 0]);
      for (const [s0, s1] of [[l * 0.34, l * 0.625], [l * 0.695, l]]) {
        const y0 = piso + 3.35, y1 = tope + 0.25, mid = (s0 + s1) / 2, cum = y1 + (s1 - s0) * 0.22, SALE = 0.6, FONDO = -7, V1 = SALE + 0.3;
        paño('chapa', '#4b5058', [en(s0, SALE, y0), en(s1, SALE, y0), en(s1, SALE, y1), en(mid, SALE, cum), en(s0, SALE, y1)], [n[0], 0, n[1]]);
        for (const [t, k] of [[s0, -1], [s1, 1]]) paño('chapa', '#3a3e45', [en(t, 0, y0), en(t, SALE, y0), en(t, SALE, y1), en(t, FONDO, y1)], [u[0] * k, 0, u[1] * k]);
        paño(null, 0x1c1e22, [en(s0, 0, y0), en(s1, 0, y0), en(s1, SALE, y0), en(s0, SALE, y0)], [0, -1, 0]);
        for (const [t, k] of [[s0, -0.3], [s1, 0.3]]) faldon([en(t + k, V1, y1 - 0.12), en(mid, V1, cum + 0.05), en(mid, FONDO, cum + 0.05), en(t + k, FONDO, y1 - 0.12)]);
      }
      carniceria(frente, piso, f);
    }
    else {
      const W = u1 - u0, F = n1 - n0, medio = Math.min(W, F) / 2, pend = 0.45, ale = tope - 0.05; cima = tope + medio * pend;
      const A = en(u0 - V0, n0 - V0, ale), B = en(u1 + V0, n0 - V0, ale), C = en(u1 + V0, n1 + V0, ale), D = en(u0 - V0, n1 + V0, ale);
      const P = W > F ? en(u0 + medio, (n0 + n1) / 2, cima) : en((u0 + u1) / 2, n0 + medio, cima), Q = W > F ? en(u1 - medio, (n0 + n1) / 2, cima) : en((u0 + u1) / 2, n1 - medio, cima);
      if (W > F) { faldon([D, C, Q, P]); faldon([B, A, P, Q]); faldon([A, D, P]); faldon([C, B, Q]); } else { faldon([A, D, Q, P]); faldon([C, B, P, Q]); faldon([D, C, Q]); faldon([B, A, P]); }
    }
    if (c.chimenea) {
      const [x, , z] = en(u0 + (u1 - u0) * 0.78, (n0 + n1) / 2 - 0.6, 0), y1 = cima + 0.7;
      m.bloque('piedra', '#8d877c', [x - 0.4, x + 0.4, z - 0.4, z + 0.4], tope - 0.5, y1); g.caja('pintado', 1, 0.12, 1, x, y1, z, 0x3a3a3a);
    }
  }
}
