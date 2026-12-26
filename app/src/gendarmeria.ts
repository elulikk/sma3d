import * as T from 'three';
import { ADORNOS } from './adornos';
import { tendido, type Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Caja, Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Gendarmería Nacional (Escuadrón 33), la esquina de Roca y Belgrano: planta baja blanca con zócalo de piedra, primer piso de troncos barnizados, un piso retirado
// arriba, la puerta en arco en la ochava bajo un alero a dos aguas y el ala blanca de un piso que sigue por Roca. La planta es la de OpenStreetMap (836815424 y
// 836815425) con la ochava más ancha, como en las fotos del usuario; las medidas, los fondos y la cara de Belgrano más allá de la esquina son estimados.
// Desde la punta de la esquina: x corre a la derecha del que mira el frente de Roca (el cuerpo va hacia -x) y z es negativa hacia adentro, por Belgrano.
type P = [number, number];
export const GENDARMERIA: Lugar = { en: [294.24, 218.46], frente: 337 };
/** La ochava, de la punta de Roca a la de Belgrano. */
export const OCHAVA: [P, P] = [[-4.3, 0], [0, -4.3]];
export const PLANTA: P[] = [[-18.1, -10.9], [-17.9, 0], OCHAVA[0], OCHAVA[1], [0.1, -18.6], [-10.3, -18.5], [-10.2, -10.9]];
export const ALA: Caja = [-56.2, -18.1, -10.7, 0.5];

const BLANCO = '#f3f0e8', TRONCO = [0x8c4129, 0x96492e, 0x823a26, 0x9d5233], FONDO_TRONCO = 0x4a2317, MADERA = 0x6e3220, ALERO = 0x6a3521, MARCO = 0x7a3d26,
  VIDRIO = 0x2c353c, CORTINA = 0xd9d3c4, PIEDRA = [0x34332f, 0x41403b, 0x2b2b28, 0x4a4842], CHAPA = '#5b4a44', HIERRO = 0x222427, CELESTE = 0x86bfe6;
const PB = 3.55, PISO1 = 6.1;

/** El polígono corrido `d` metros hacia afuera (hacia la derecha del que camina por sus lados). */
function corrido(p: P[], d: number): P[] {
  const n = p.map((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l] as P; });
  return p.map((q, i) => { const a = n[(i + p.length - 1) % p.length], b = n[i], k = d / Math.max(0.2, 1 + a[0] * b[0] + a[1] * b[1]); return [q[0] + (a[0] + b[0]) * k, q[1] + (a[1] + b[1]) * k]; });
}
const prisma = (puntos: P[], desde: number, alto: number) => new T.ExtrudeGeometry(new T.Shape(puntos.map(([x, z]) => new T.Vector2(x, -z))), { depth: alto, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, desde, 0);

export function gendarmeria(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, tramo, barra, dosAguas, muro, tri } = maqueta(suelo, { marco: MARCO, vidrio: VIDRIO, alero: ALERO, canto: ALERO, cubierta: 'chapa', techo: CHAPA });
  const y = Math.min(piso([-17.9, -4.3, -3, 0]), piso([-3, 0, -18.6, -4.3])) - 0.05;

  /** Una cara a la calle, de `p` a `q`: las medidas van en metros desde `p`, la altura desde la vereda. */
  const cara = (p: P, q: P) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), t: P = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], n: P = [-t[1], t[0]], giro = Math.atan2(n[0], n[1]);
    const en = (pz: Piezas, color: T.ColorRepresentation, m0: number, m1: number, h: number, alto: number, sale: number, desde = 0) => tramo(pz, color, p, q, y + h, alto, sale, desde, m0 / l, m1 / l);
    /** Punto a `u` metros por la cara, `h` de alto y `s` hacia la calle. */
    const pt = (u: number, h: number, s: number): T.Vector3Tuple => [p[0] + t[0] * u + n[0] * s, y + h, p[1] + t[1] * u + n[1] * s];
    /** Una figura plana (x: metros por la cara; y: altura) con su grueso, asomando. */
    const figura = (pz: Piezas, color: T.ColorRepresentation, forma: T.Shape, grueso: number, s: number) => {
      const o = pt(0, 0, s); pz.suma('pintado', new T.ExtrudeGeometry(forma, { depth: grueso, bevelEnabled: false }).rotateY(giro).translate(o[0], o[1], o[2]), color);
    };
    /** Troncos acostados, uno arriba del otro. */
    const troncos = (h0: number, h1: number, s = 0.02, r = 0.115) => {
      const filas = Math.round((h1 - h0) / (r * 1.95)), paso = (h1 - h0) / filas;
      for (let k = 0; k < filas; k++) { const c = pt(l / 2, h0 + paso * (k + 0.5), s); g.suma('pintado', new T.CylinderGeometry(r, r, l + 0.08, 7).rotateZ(Math.PI / 2).rotateY(giro).translate(...c), TRONCO[Math.floor(azarDe(k, Math.round(l * 7)) * TRONCO.length)]); }
    };
    /** Zócalo de piedra oscura, con las lajas marcadas. */
    const zocalo = (huecos: P[] = []) => {
      let u = 0;
      for (const [h0, h1] of [...huecos, [l, l] as P]) {
        if (h0 - u > 0.05) {
          en(g, PIEDRA[2], u, h0, -0.8, 1.42, 0.07);
          for (let k = 0; k < 3; k++) for (let v = u + 0.02, i = 0; v < h0 - 0.1; i++) { const w = Math.min(h0 - 0.02 - v, 0.3 + 0.45 * azarDe(i, k + 3)); en(f, PIEDRA[Math.floor(azarDe(k + i * 3, Math.round(u * 5) + 1) * 4)], v, v + w - 0.03, 0.02 + k * 0.2, 0.17, 0.02, 0.07); v += w; }
        }
        u = h1;
      }
    };
    /** Las ménsulas que sostienen un alero. */
    const mensulas = (h: number, vuela: number, desde = 0.5, cada = 1.55) => {
      const k = Math.max(1, Math.round((l - desde * 2) / cada));
      for (let i = 0; i <= k; i++) { const u = desde + ((l - desde * 2) * i) / k; barra(g, MADERA, pt(u, h - 0.02, 0), pt(u, h - 0.02, vuela), 0.13); barra(f, MADERA, pt(u, h - 0.5, 0.06), pt(u, h - 0.06, vuela * 0.75), 0.1); }
    };
    /** Ventana de arriba, con su cajón de madera y la cortina. */
    const alta = (u: number, ancho = 1.15, h = 4.3, alto = 1.15) => {
      en(g, MARCO, u - ancho / 2 - 0.14, u + ancho / 2 + 0.14, h - 0.14, alto + 0.3, 0.24); en(g, VIDRIO, u - ancho / 2, u + ancho / 2, h, alto, 0.02, 0.24);
      en(f, CORTINA, u - ancho / 2 + 0.04, u - 0.12, h + 0.05, alto - 0.1, 0.012, 0.262); en(f, CORTINA, u + 0.18, u + ancho / 2 - 0.04, h + 0.05, alto - 0.1, 0.012, 0.262);
      en(f, 0xb9b1a2, u - 0.025, u + 0.025, h, alto, 0.03, 0.27); en(g, ALERO, u - ancho / 2 - 0.22, u + ancho / 2 + 0.22, h - 0.2, 0.09, 0.34); en(g, ALERO, u - ancho / 2 - 0.2, u + ancho / 2 + 0.2, h + alto + 0.14, 0.08, 0.36);
    };
    /** Ventana de planta baja con sus postigos de madera. */
    const postigos = (u: number) => {
      en(g, MARCO, u - 0.66, u + 0.66, 1.18, 1.3, 0.07); en(g, VIDRIO, u - 0.56, u + 0.56, 1.28, 1.1, 0.02, 0.07);
      for (const s of [-1, 1]) {
        en(g, MADERA, u + (s < 0 ? -0.62 : 0.1), u + (s < 0 ? -0.1 : 0.62), 1.22, 1.22, 0.05, 0.09);
        for (const d of [0.23, 0.36, 0.49]) en(f, FONDO_TRONCO, u + s * d - 0.008, u + s * d + 0.008, 1.26, 1.14, 0.01, 0.14);
      }
      en(g, 0xd8d4ca, u - 0.74, u + 0.74, 1.08, 0.1, 0.16);
    };
    return { l, giro, n, en, pt, figura, troncos, zocalo, mensulas, alta, postigos };
  };

  // ---------- el cuerpo: planta baja blanca, primer piso de troncos
  m.suma('revoque', prisma(PLANTA, y - 1.2, PB + 1.2), BLANCO);
  g.suma('pintado', prisma(PLANTA, y + PB, PISO1 - PB), FONDO_TRONCO);
  const roca = cara(PLANTA[1], PLANTA[2]), och = cara(PLANTA[2], PLANTA[3]), bel = cara(PLANTA[3], PLANTA[4]);
  for (const c of [roca, och, bel]) {
    c.troncos(PB, PISO1 - 0.02);
    c.en(g, ALERO, -0.05, c.l + 0.05, PB - 0.1, 0.14, 0.2);
    c.mensulas(PISO1, 0.68, c === och ? 0.35 : 0.5);
  }
  // las esquinas de la ochava, con su pieza de madera
  for (const p of [OCHAVA[0], OCHAVA[1]]) g.suma('pintado', new T.CylinderGeometry(0.15, 0.15, PISO1 - PB, 8).translate(p[0], y + (PB + PISO1) / 2, p[1]), MADERA);

  // Roca y Belgrano: ventanas arriba y con postigos abajo
  roca.zocalo(); for (const u of [1.9, 5.2, 8.5, 11.6]) { roca.alta(u); roca.postigos(u); }
  bel.zocalo(); for (const u of [1.9, 5.4, 8.9, 12.4]) { bel.alta(u); bel.postigos(u); }

  // ---------- la ochava
  const c = och.l / 2;
  och.zocalo([[c - 0.95, c + 0.95]]);
  for (const s of [-1, 1]) { // las dos ventanas al lado de la puerta
    const u = c + s * 1.78;
    och.en(g, MARCO, u - 0.72, u + 0.72, 1.3, 1.3, 0.08); och.en(g, VIDRIO, u - 0.62, u + 0.62, 1.4, 1.1, 0.02, 0.08); och.en(f, MARCO, u - 0.035, u + 0.035, 1.4, 1.1, 0.04, 0.09);
    och.en(g, 0xe4e1d8, u - 0.86, u + 0.86, 1.18, 0.12, 0.18);
  }
  // la puerta doble en arco
  const arco = (ancho: number, alto: number, flecha: number) => {
    const q = new T.Shape(); q.moveTo(c - ancho / 2, 0); q.lineTo(c + ancho / 2, 0); q.lineTo(c + ancho / 2, alto - flecha); q.quadraticCurveTo(c, alto + flecha, c - ancho / 2, alto - flecha); q.lineTo(c - ancho / 2, 0); return q;
  };
  och.figura(g, 0x5e2b1a, arco(1.9, 3.08, 0.36), 0.07, 0);
  och.figura(g, 0x8a3b24, arco(1.6, 2.92, 0.32), 0.05, 0.05);
  och.en(g, 0x5e2b1a, c - 0.8, c + 0.8, 2.38, 0.09, 0.05, 0.08);
  och.en(g, 0x4a2014, c - 0.015, c + 0.015, 0, 2.4, 0.02, 0.1);
  for (const s of [-1, 1]) {
    och.en(g, VIDRIO, c + s * 0.4 - 0.27, c + s * 0.4 + 0.27, 1.25, 1.02, 0.02, 0.1);
    for (const [h, a] of [[0.16, 0.36], [0.62, 0.36]]) for (const d of [0.23, 0.56]) och.en(f, 0x74301d, c + s * d - 0.13, c + s * d + 0.13, h, a, 0.03, 0.1);
    const o = och.pt(c + s * 0.16, 1.05, 0.15); f.suma('pintado', new T.SphereGeometry(0.055, 10, 8).translate(...o), 0xd9b35a); // los pomos de bronce
    const farol = och.pt(c + s * 1.02, 0, 0); g.incluir(ADORNOS['farol-pared'].modelo({ color: '#1f2224', base: 1.75 }), new T.Matrix4().makeRotationY(och.giro + Math.PI).setPosition(farol[0], y, farol[2]));
  }
  och.en(f, 0xf2f0ea, c - 0.48, c - 0.24, 1.32, 0.24, 0.01, 0.125); // el papel pegado en el vidrio
  och.en(g, 0x8b877d, c - 1.15, c + 1.15, -0.35, 0.38, 0.5); // el escalón

  // el alero a dos aguas sobre la puerta
  const alas = 2.05, sale = 1.2, hb = 3.08, ha = 4.32;
  for (const s of [-1, 1]) {
    const a = och.pt(c + s * alas, hb, 0), b = och.pt(c + s * alas, hb, sale), d = och.pt(c, ha, sale), e = och.pt(c, ha, 0);
    const sube = (v: T.Vector3Tuple, k: number): T.Vector3Tuple => [v[0], v[1] + k, v[2]];
    const caras = s < 0 ? [a, b, d, a, d, e] : [a, d, b, a, e, d];
    tri('chapa', CHAPA, caras.map((v) => sube(v, 0.13)));
    const abajo = new T.BufferGeometry(); abajo.setAttribute('position', new T.Float32BufferAttribute([caras[0], caras[2], caras[1], caras[3], caras[5], caras[4]].flat(), 3)); abajo.computeVertexNormals(); g.suma('pintado', abajo, 0x7a4128);
    barra(g, MADERA, sube(b, 0.05), sube(d, 0.05), 0.17); barra(g, MADERA, a, b, 0.14); // canto del frente y solera
    const pie = och.pt(c + s * 1.3, 2.35, 0.08), punta = och.pt(c + s * 1.3, hb + 0.45, sale - 0.2);
    barra(g, MADERA, pie, punta, 0.11); barra(g, MADERA, och.pt(c + s * 1.3, 2.3, 0.07), och.pt(c + s * 1.3, hb + 0.5, 0.07), 0.12);
    barra(f, MADERA, och.pt(c + s * 1.3, hb + 0.45, 0), punta, 0.1);
  }
  barra(g, MADERA, och.pt(c - 1.45, 3.45, sale - 0.06), och.pt(c + 1.45, 3.45, sale - 0.06), 0.12);
  barra(g, MADERA, och.pt(c, 3.45, sale - 0.06), och.pt(c, ha, sale - 0.06), 0.1);
  barra(g, MADERA, och.pt(c, ha + 0.12, 0), och.pt(c, ha + 0.12, sale + 0.05), 0.14);

  // banderas en sus mástiles inclinados: la argentina grande a la izquierda y dos banderines junto al cartel
  const mastil = (u: number, h: number, s: number, hasta: number, fuera: number) => { barra(g, HIERRO, och.pt(u, h, s), och.pt(u, hasta, fuera), 0.055); return och.pt(u, hasta, fuera); };
  mastil(c - 2.75, 1.7, 0.08, 4.7, 0.55); och.en(g, HIERRO, c - 2.82, c - 2.68, 1.62, 0.16, 0.14);
  for (let i = 0; i < 3; i++) { // cae en pliegues
    const d = 0.46 + 0.04 * i, h = 4.55 - i * 0.12;
    barra(g, [CELESTE, 0xf2f2ee, CELESTE][i], och.pt(c - 2.84 + i * 0.11, h, d), och.pt(c - 2.68 + i * 0.13, h - 1.75 + i * 0.2, 0.36 + 0.03 * i), 0.11);
  }
  for (const [u, color] of [[c - 1.82, CELESTE], [c + 1.82, 0xb9a84a]]) {
    mastil(u, 4.6, 0.15, 5.6, 0.5);
    och.en(g, color, u - 0.22, u - 0.02, 4.9, 0.55, 0.02, 0.4); och.en(f, 0xf2f2ee, u - 0.22, u - 0.02, 5.12, 0.16, 0.012, 0.425);
  }
  // placas y la boca de ventilación a la derecha de la puerta
  och.en(f, 0xc7c9c8, c + 2.55, c + 2.93, 1.95, 0.27, 0.03, 0.02); och.en(f, 0xc98a3e, c + 2.52, c + 3, 1.45, 0.3, 0.03, 0.02);
  { const o = och.pt(c + 2.72, 0.92, 0.04); f.suma('pintado', new T.CylinderGeometry(0.12, 0.12, 0.07, 14).rotateX(Math.PI / 2).rotateY(och.giro).translate(...o), 0x161718); }

  // ---------- el primer alero: la faja de chapa que sube hasta el piso retirado
  /** Faja inclinada entre dos contornos: chapa arriba y madera abajo. */
  const faja = (fuera: P[], h0: number, dentro: P[], h1: number) => {
    const chapa: T.Vector3Tuple[] = [], abajo: number[] = [];
    for (let i = 0; i < fuera.length; i++) {
      const j = (i + 1) % fuera.length, a: T.Vector3Tuple = [fuera[i][0], y + h0, fuera[i][1]], b: T.Vector3Tuple = [fuera[j][0], y + h0, fuera[j][1]], cc: T.Vector3Tuple = [dentro[j][0], y + h1, dentro[j][1]], d: T.Vector3Tuple = [dentro[i][0], y + h1, dentro[i][1]];
      for (const [p, q, r] of [[a, b, cc], [a, cc, d]]) {
        const arriba = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) > 0;
        chapa.push(p, arriba ? q : r, arriba ? r : q);
        for (const v of [p, arriba ? r : q, arriba ? q : r]) abajo.push(v[0], v[1] - 0.09, v[2]);
      }
      barra(g, ALERO, [a[0], a[1] - 0.04, a[2]], [b[0], b[1] - 0.04, b[2]], 0.14);
      barra(g, 0x3e302b, a, d, 0.09);
    }
    tri('chapa', CHAPA, chapa);
    const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(abajo, 3)); q.computeVertexNormals(); g.suma('pintado', q, ALERO);
  };
  const arriba = corrido(PLANTA, -1.1);
  faja(corrido(PLANTA, 0.75), PISO1 + 0.05, arriba, 6.85);

  // ---------- el piso retirado, con sus ventanas apaisadas, el techo y la antena
  g.suma('pintado', prisma(arriba, y + PISO1, 2.25), FONDO_TRONCO);
  for (let i = 0; i < arriba.length; i++) {
    const s = cara(arriba[i], arriba[(i + 1) % arriba.length]);
    s.troncos(6.75, 8.33);
    if (i >= 1 && i <= 3) {
      s.mensulas(8.33, 0.68, 0.3, 1.7);
      for (const u of i === 2 ? [s.l * 0.22, s.l * 0.78] : [s.l * 0.2, s.l * 0.5, s.l * 0.8]) {
        const w = i === 2 ? 1.25 : 1.5;
        s.en(g, MARCO, u - w / 2 - 0.1, u + w / 2 + 0.1, 7.2, 0.72, 0.2); s.en(g, 0xd5d8d8, u - w / 2, u + w / 2, 7.3, 0.52, 0.02, 0.2);
        for (let k = 1; k < 4; k++) s.en(f, MARCO, u - w / 2 + (k * w) / 4 - 0.02, u - w / 2 + (k * w) / 4 + 0.02, 7.3, 0.52, 0.02, 0.22);
      }
    }
  }
  const cumbre = corrido(PLANTA, -3);
  faja(corrido(PLANTA, -0.3), 8.4, cumbre, 9.25);
  m.suma('chapa', prisma(cumbre, y + 9.18, 0.07), CHAPA);
  g.incluir(ADORNOS.antena.modelo(), new T.Matrix4().makeTranslation(-5, y + 9.2, -6.4)); // la antena, sobre el techo

  // ---------- el ala blanca de un piso, por Roca
  const [x0, x1, z0, z1] = ALA, yb = y;
  muro('revoque', BLANCO, ALA, yb - 1.2, yb + 3.1); dosAguas(ALA, 'x', yb + 3.1, 0.34, 0.45, 'revoque', BLANCO);
  const ala = cara([x0, z1], [x1, z1]); void z0;
  ala.zocalo(); for (let u = 2.2; u < ala.l - 1; u += 3.7) ala.postigos(u);
  ala.en(g, ALERO, 0, ala.l, 3.02, 0.1, 0.1);

  // ---------- en la vereda: el cartel en su poste, el de estacionar, el cesto y una baranda de madera
  const poste = (x: number, z: number, alto: number, color: number, grosor = 0.14) => g.caja('pintado', grosor, alto, grosor, x, suelo(x, z) + 0.15, z, color);
  poste(3.9, -5.9, 3.15, 0x54301d, 0.18);
  const s0 = suelo(3.9, -5.9) + 0.15;
  barra(g, 0x54301d, [3.3, s0 + 3, -5.3], [4.1, s0 + 3, -6.1], 0.12);
  g.suma('pintado', new T.BoxGeometry(1.35, 0.7, 0.07).rotateY(Math.PI / 4).translate(3.42, s0 + 2.5, -5.42), 0x5a321e);
  poste(-9.6, 4.6, 2.5, 0x9ca0a4, 0.07); g.caja('pintado', 0.05, 0.55, 0.45, -9.6, suelo(-9.6, 4.6) + 2.1, 4.6, 0x23589c); f.caja('pintado', 0.07, 0.3, 0.22, -9.6, suelo(-9.6, 4.6) + 2.22, 4.6, 0xf0efe9);
  g.suma('pintado', new T.CylinderGeometry(0.24, 0.2, 0.8, 14).translate(-8.4, suelo(-8.4, 4.5) + 0.6, 4.5), 0x2b2e31);
  for (const x of [-7.6, -5.9]) poste(x, 3.7, 0.9, 0x54301d, 0.12);
  barra(g, 0x6b3d25, [-7.75, suelo(-7.6, 3.7) + 1, 3.7], [-5.75, suelo(-5.9, 3.7) + 1, 3.7], 0.11);

  const p = new Piezas(); vereda(p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Losas de la vereda hasta el cordón redondeado de la esquina, dejando libres los alcorques. */
const SUBE = 0.17, CORDON: P[] = [[-4.3, 5.35], [3.4, 5.35], [4.7, 5.15], [5.9, 4.65], [6.9, 3.85], [7.65, 2.85], [8.15, 1.65], [8.25, 0.4], [8.25, -4.3]];
export const ALCORQUES: P[] = [[6.8, -16.7], [-13, 4.7]];
function vereda(p: Piezas, suelo: Suelo) {
  const gris = (i: number, k: number) => new T.Color(0x969188).multiplyScalar(0.92 + 0.15 * azarDe(i * 5 + 1, k * 3 + 2)).getHex();
  const losas = (x0: number, x1: number, z0: number, z1: number) => {
    const nx = Math.max(1, Math.round((x1 - x0) / 0.9)), nz = Math.max(1, Math.round((z1 - z0) / 0.9)), w = (x1 - x0) / nx, l = (z1 - z0) / nz, pano = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]];
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const cx = x0 + (i + 0.5) * w, cz = z0 + (k + 0.5) * l;
      if (ALCORQUES.some(([x, z]) => Math.abs(cx - x) < w / 2 + 0.6 && Math.abs(cz - z) < l / 2 + 0.6)) continue;
      tendido(p, 0x605d57, suelo, pano(x0 + i * w, x0 + (i + 1) * w, z0 + k * l, z0 + (k + 1) * l), SUBE - 0.006, 1.6);
      tendido(p, gris(i, k), suelo, pano(x0 + i * w + 0.01, x0 + (i + 1) * w - 0.01, z0 + k * l + 0.01, z0 + (k + 1) * l - 0.01), SUBE, 2);
    }
  };
  losas(-18.1, -4.3, 0, 5.35); losas(0, 8.25, -18.6, -4.3);
  const n = CORDON.length - 1, [a, b] = OCHAVA, en = (u: number): P => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  for (let i = 0; i < n; i++) tendido(p, gris(i, 4), suelo, [en(i / n), en((i + 1) / n), CORDON[i + 1], CORDON[i]], SUBE + 0.004, 0.8);
}

/** El cartel tallado, el escudo ovalado y el del poste: letras comunes y dibujos hechos acá. */
export function cartelesGendarmeria(y: number): T.Group {
  const g = new T.Group(), [a, b] = OCHAVA, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, k = Math.SQRT1_2;
  const hoja = (w: number, h: number, dibuja: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const l = document.createElement('canvas'); l.width = 1024; l.height = Math.round((1024 * h) / w); const c = l.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; dibuja(c, l.width, l.height);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.4 })); g.add(q); return q;
  };
  const sobre = (q: T.Mesh, alto: number, sale: number) => { q.rotation.y = Math.PI / 4; q.position.set(mx + k * sale, y + alto, mz + k * sale); };

  // la tabla de madera con los bordes irregulares
  sobre(hoja(3, 1.05, (c, w, h) => {
    c.beginPath(); c.moveTo(w * 0.02, h * 0.07);
    for (let i = 1; i <= 12; i++) c.lineTo((w * i) / 12 - w * 0.02, h * (0.02 + 0.07 * azarDe(i, 1)));
    for (let i = 1; i <= 4; i++) c.lineTo(w * (0.95 + 0.045 * azarDe(i, 2)), (h * i) / 4.3);
    for (let i = 11; i >= 0; i--) c.lineTo((w * i) / 12 + w * 0.02, h * (0.9 + 0.08 * azarDe(i, 3)));
    for (let i = 3; i >= 1; i--) c.lineTo(w * 0.05 * azarDe(i, 4), (h * i) / 4);
    c.closePath(); c.fillStyle = '#c4762f'; c.fill(); c.save(); c.clip();
    for (let i = 0; i < 40; i++) { c.strokeStyle = i % 2 ? 'rgba(120,60,20,.35)' : 'rgba(255,200,120,.3)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, h * azarDe(i, 5)); c.bezierCurveTo(w * 0.3, h * azarDe(i, 6), w * 0.6, h * azarDe(i, 7), w, h * azarDe(i, 5)); c.stroke(); }
    c.restore(); c.lineWidth = 8; c.strokeStyle = '#7a4218'; c.stroke();
    c.fillStyle = '#33230f'; c.font = `700 ${h * 0.15}px Georgia, serif`; c.fillText('GENDARMERIA NACIONAL ARGENTINA', w / 2, h * 0.2, w * 0.88);
    c.fillText('Escuadrón 33 "San Martín de los Andes"', w / 2, h * 0.79, w * 0.9);
    c.fillStyle = '#9c5a22'; c.beginPath(); c.ellipse(w / 2, h * 0.49, w * 0.17, h * 0.17, 0, 0, 7); c.fill();
    c.fillStyle = '#e8b53c'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w / 2 + s * w * 0.075, h * 0.46, w * 0.035, h * 0.06, 0, 0, 7); c.fill(); }
    c.fillStyle = '#f4f1e8'; c.beginPath(); c.arc(w / 2, h * 0.47, h * 0.09, 0, 7); c.fill(); c.fillStyle = '#7fb6de'; c.beginPath(); c.arc(w / 2, h * 0.47, h * 0.06, Math.PI, 0); c.fill();
    c.strokeStyle = '#3d7a34'; c.lineWidth = h * 0.035; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w / 2, h * 0.62); c.quadraticCurveTo(w / 2 + s * w * 0.06, h * 0.63, w / 2 + s * w * 0.12, h * 0.52); c.stroke(); }
  }), 5.2, 0.34);

  // el escudo ovalado, en el frente del alero
  sobre(hoja(0.76, 0.96, (c, w, h) => {
    const ovalo = (rx: number, ry: number, color: string) => { c.fillStyle = color; c.beginPath(); c.ellipse(w / 2, h / 2, rx, ry, 0, 0, 7); c.fill(); };
    ovalo(w * 0.49, h * 0.49, '#f4f2ea'); c.lineWidth = w * 0.012; c.strokeStyle = '#2b2b2b'; c.stroke();
    const vuelta = (texto: string, desde: number, hasta: number, abajo: boolean) => {
      c.fillStyle = '#20242a'; c.font = `700 ${w * 0.085}px Arial, sans-serif`;
      for (let i = 0; i < texto.length; i++) { const q = desde + ((hasta - desde) * (i + 0.5)) / texto.length; c.save(); c.translate(w / 2 + Math.cos(q) * w * 0.4, h / 2 + Math.sin(q) * h * 0.41); c.rotate(q + (abajo ? -Math.PI / 2 : Math.PI / 2)); c.fillText(texto[i], 0, 0); c.restore(); }
    };
    vuelta('REPUBLICA ARGENTINA', Math.PI * 1.05, Math.PI * 1.95, false); vuelta('GENDARMERIA NACIONAL', Math.PI * 0.97, Math.PI * 0.03, true);
    ovalo(w * 0.27, h * 0.3, '#5c8a4a'); ovalo(w * 0.2, h * 0.25, '#f4f2ea');
    c.save(); c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.18, h * 0.23, 0, 0, 7); c.clip(); c.fillStyle = '#7fb6de'; c.fillRect(0, 0, w, h / 2); c.restore();
    c.fillStyle = '#e8b53c'; c.beginPath(); c.arc(w / 2, h * 0.27, w * 0.07, 0, 7); c.fill();
    c.fillStyle = '#b4453a'; c.beginPath(); c.arc(w / 2, h * 0.43, w * 0.045, 0, 7); c.fill(); c.fillRect(w * 0.487, h * 0.45, w * 0.026, h * 0.19);
  }), 3.8, 1.28);

  // el cartel del poste, de los dos lados
  for (const s of [-1, 1]) {
    const q = hoja(1.25, 0.62, (c, w, h) => { c.fillStyle = '#5a321e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9c49a'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#f3e7c8'; c.font = `700 ${h * 0.27}px Georgia, serif`; c.fillText('Gendarmería', w / 2, h * 0.35, w * 0.86); c.fillText('Nacional', w / 2, h * 0.68, w * 0.86); });
    q.rotation.y = Math.PI / 4 + (s < 0 ? Math.PI : 0); q.position.set(3.42 + s * k * 0.045, y + 2.5, -5.42 + s * k * 0.045);
  }
  return g;
}
