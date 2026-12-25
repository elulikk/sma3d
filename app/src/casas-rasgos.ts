import { ladoDe, type Cara, type Edificio } from './edificios';

/**
 * Lo que hace que una casa sin ficha parezca de barrio. Qué lleva cada una (y dónde va la puerta) lo decide
 * herramientas/6_edificios.py; acá solo se dibuja, con las mismas texturas de los muros: no suma materiales ni pasadas.
 */
export const RASGO = { porche: 1, chimenea: 2, cano: 4, zocalo: 8, buhardilla: 16, lenera: 32, testero: 64 };

const PUERTAS = ['#6e4428', '#8a5a34', '#4a3020', '#a8743e', '#5a6e58', '#7a3a2a', '#3f5670'];

export function armarCasa(e: Edificio, casa: number[], cara: Cara) {
  const [k, donde, bits, kl] = casa;
  let h = 2166136261;
  for (let i = 0; i < e.id.length; i++) h = Math.imul(h ^ e.id.charCodeAt(i), 16777619) >>> 0;
  const alero = e.piso + e.pisos * e.alto, l = ladoDe(e, k), s = Math.min(Math.max(donde, 0.6), l.largo - 0.6);
  const paño = (t: string, c: string, A: number[], B: number[], C: number[], D: number[], u = 0.3, v = 0.3) => cara(t, c, [A, B, C, A, C, D], [[0, 0], [u, 0], [u, v], [0, 0], [u, v], [0, v]]);
  /** Los cuatro costados de un poste o un caño parado, y la tapa. */
  const prisma = (t: string, c: string, x0: number, y0: number, x1: number, y1: number, z0: number, z1: number) => {
    const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    q.forEach((a, i) => { const b = q[(i + 1) % 4]; paño(t, c, [...a, z0], [...b, z0], [...b, z1], [...a, z1], 0.2, (z1 - z0) / 3); });
    paño('chapa', '#2e3034', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0.2, 0.2);
  };

  if (bits & RASGO.testero) { // tablas paradas sobre el hastial, apenas salidas de la pared
    const tono = ['#9a6038', '#7a4a2c', '#b87c46', '#5e3e2a'][(h >>> 17) % 4];
    const g = e.anillos[0], gx = g.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0) / (g.length / 2), gy = g.filter((_, i) => i % 2 === 1).reduce((a, b) => a + b, 0) / (g.length / 2);
    for (let i = 0; i < e.cierre.length; i += 9) {
      const p = [0, 3, 6].map((o) => [e.cierre[i + o], e.cierre[i + o + 1], e.cierre[i + o + 2] + alero]);
      const base = Math.min(...p.map((q) => q[2])), largo = Math.max(...p.map((q) => Math.hypot(q[0] - p[0][0], q[1] - p[0][1])));
      if (Math.max(...p.map((q) => q[2])) - base < 0.4 || largo < 0.6) continue;
      const q = p.find((r) => Math.hypot(r[0] - p[0][0], r[1] - p[0][1]) > largo - 0.01)!;
      let nx = (q[1] - p[0][1]) / largo, ny = -(q[0] - p[0][0]) / largo;
      if (nx * (p[0][0] + q[0] - 2 * gx) + ny * (p[0][1] + q[1] - 2 * gy) < 0) { nx = -nx; ny = -ny; }
      cara('madera', tono, p.map((r) => [r[0] + nx * 0.04, r[1] + ny * 0.04, r[2]]),
        p.map((r) => [(r[2] - alero) / 1.5, Math.hypot(r[0] - p[0][0], r[1] - p[0][1]) / 1.5]));
    }
  }

  // puerta, con su marco
  const z = e.piso, P = (a: number, o: number, alto: number) => l.p(s + a, o, z + alto);
  paño('madera', '#e2d5c0', P(-0.56, 0.04, 0), P(0.56, 0.04, 0), P(0.56, 0.04, 2.22), P(-0.56, 0.04, 2.22), 0.35, 0.75);
  paño('madera', PUERTAS[h % PUERTAS.length], P(-0.46, 0.06, 0), P(0.46, 0.06, 0), P(0.46, 0.06, 2.13), P(-0.46, 0.06, 2.13), 0.3, 0.7);
  if (z - e.fondo > 0.75) paño('piedra', '#ffffff', P(-0.6, 0.08, e.fondo - z), P(0.6, 0.08, e.fondo - z), P(0.6, 0.08, 0), P(-0.6, 0.08, 0), 0.4, (z - e.fondo) / 3);

  if (bits & RASGO.porche) {
    const ancho = Math.min(2.1 + ((h >>> 3) % 3) * 0.35, l.largo - 0.1), m = ancho / 2, c = Math.min(Math.max(s, m), l.largo - m), sale = 1.15, a = z + 2.4, techo = e.techo, tinte = e.tinte;
    if ((h >>> 5) % 2) { // a dos aguas
      const cima = a + 0.6;
      for (const q of [-1, 1]) {
        paño(techo, tinte, l.p(c + q * m, 0.02, a), l.p(c + q * m, sale + 0.2, a), l.p(c, sale + 0.2, cima), l.p(c, 0.02, cima), 0.45, 0.45);
        paño('madera', '#6e4e38', l.p(c + q * m, sale + 0.2, a - 0.16), l.p(c, sale + 0.2, cima - 0.16), l.p(c, sale + 0.2, cima), l.p(c + q * m, sale + 0.2, a), 0.45, 0.05);
      }
    } else { // de un agua
      paño(techo, tinte, l.p(c - m, sale + 0.2, a), l.p(c + m, sale + 0.2, a), l.p(c + m, 0.02, a + 0.5), l.p(c - m, 0.02, a + 0.5), ancho / 3, 0.45);
      paño('madera', '#6e4e38', l.p(c - m, sale + 0.2, a - 0.16), l.p(c + m, sale + 0.2, a - 0.16), l.p(c + m, sale + 0.2, a), l.p(c - m, sale + 0.2, a), ancho / 3, 0.05);
    }
    for (const q of [-1, 1]) { const [x, y] = l.p(c + q * (m - 0.12), sale, 0); prisma('madera', '#8a6244', x - 0.07, y - 0.07, x + 0.07, y + 0.07, e.fondo, a); }
  }

  if (bits & RASGO.zocalo) {
    for (let j = 0, n = e.caras.length; j < n; j++) {
      if (!e.caras[j]) continue;
      const w = ladoDe(e, j), arriba = e.piso + 0.55;
      const tramos = j === k ? [[-0.05, s - 0.58], [s + 0.58, w.largo + 0.05]] : [[-0.05, w.largo + 0.05]];
      for (const [a, b] of tramos) if (b - a > 0.2) paño('piedra', '#ffffff', w.p(a, 0.05, e.fondo), w.p(b, 0.05, e.fondo), w.p(b, 0.05, arriba), w.p(a, 0.05, arriba), (b - a) / 3, (arriba - e.fondo) / 3);
    }
  }

  // lo del techo: hace falta saber hasta dónde sube
  let cumbre = 0;
  for (let i = 2; i < e.tejado.length; i += 3) cumbre = Math.max(cumbre, e.tejado[i]);
  const r = e.anillos[0], cx = r.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0) / (r.length / 2), cy = r.filter((_, i) => i % 2 === 1).reduce((a, b) => a + b, 0) / (r.length / 2);
  /** Altura del techo sobre un punto, o null si cae afuera. */
  const tejado = (x: number, y: number): number | null => {
    const t = e.tejado;
    let alto: number | null = null;
    for (let i = 0; i < t.length; i += 9) {
      const [ax, ay, az, bx, by, bz, qx, qy, qz] = [t[i], t[i + 1], t[i + 2], t[i + 3], t[i + 4], t[i + 5], t[i + 6], t[i + 7], t[i + 8]];
      const d = (by - qy) * (ax - qx) + (qx - bx) * (ay - qy);
      if (Math.abs(d) < 1e-6) continue;
      const u = ((by - qy) * (x - qx) + (qx - bx) * (y - qy)) / d, w = ((qy - ay) * (x - qx) + (ax - qx) * (y - qy)) / d;
      if (u >= -0.001 && w >= -0.001 && u + w <= 1.001) alto = Math.max(alto ?? -Infinity, u * az + w * bz + (1 - u - w) * qz);
    }
    return alto;
  };

  if (bits & (RASGO.chimenea | RASGO.cano)) {
    const piedra = !!(bits & RASGO.chimenea), ancho = piedra ? 0.3 : 0.09, lado = (h >>> 9) % 2 ? 1 : -1;
    const x = cx + lado * (0.7 + ((h >>> 11) % 4) * 0.25), y = cy + ((h >>> 13) % 2 ? 0.6 : -0.6), base = tejado(x, y);
    if (base !== null) {
      const hasta = alero + Math.max(cumbre + (piedra ? 0.45 : 0.25), base + (piedra ? 0.8 : 1.1));
      prisma(piedra ? 'piedra' : 'chapa', piedra ? '#ffffff' : '#55585e', x - ancho, y - ancho, x + ancho, y + ancho, alero + base - 0.1, hasta);
    }
  }

  if (bits & RASGO.buhardilla && cumbre > 1.1) { // una ventanita con su techo, del lado de la calle
    const nx = l.p(0, 1, 0)[0] - l.p(0, 0, 0)[0], ny = l.p(0, 1, 0)[1] - l.p(0, 0, 0)[1];
    let fondo = 0;
    for (let i = 0; i < r.length; i += 2) fondo = Math.max(fondo, (r[i] - cx) * nx + (r[i + 1] - cy) * ny);
    const tx = -ny, ty = nx, q = (a: number, o: number, alto: number) => [cx + tx * a + nx * o, cy + ty * a + ny * o, alero + alto];
    const o = fondo * 0.55, [x, y] = q(0, o, 0), base = tejado(x, y);
    if (base !== null && base < cumbre - 0.5) {
      const m = 0.65, a = base + 0.95, cima = a + 0.4, atras = o - 1.5;
      paño(e.muro === 'piedra' ? 'revoque' : e.muro, e.muro === 'piedra' ? '#e6ddcc' : e.color, q(-m, o, base - 0.25), q(m, o, base - 0.25), q(m, o, a), q(-m, o, a), 0.4, 0.4);
      paño('vidriera', '#ffffff', q(-0.4, o + 0.03, base + 0.15), q(0.4, o + 0.03, base + 0.15), q(0.4, o + 0.03, base + 0.8), q(-0.4, o + 0.03, base + 0.8), 0.35, 0.6);
      cara('madera', '#8a6244', [q(-m, o, a), q(m, o, a), q(0, o, cima)], [[0, 0], [0.4, 0], [0.2, 0.2]]);
      for (const g of [-1, 1]) {
        paño(e.techo, e.tinte, q(g * (m + 0.2), atras, a - 0.1), q(g * (m + 0.2), o + 0.2, a - 0.1), q(0, o + 0.2, cima + 0.06), q(0, atras, cima + 0.06), 0.5, 0.3);
        paño(e.muro === 'piedra' ? 'revoque' : e.muro, e.muro === 'piedra' ? '#e6ddcc' : e.color, q(g * m, atras, a - 0.1), q(g * m, o, base - 0.25), q(g * m, o, a), q(g * m, atras, a), 0.4, 0.3);
      }
    }
  }

  // leña apilada con su techito, entre dos ventanas: la textura del muro repite una por módulo, así que el paño lleno está en la junta
  if (bits & RASGO.lenera && kl >= 0) {
    const w = ladoDe(e, kl), mods = Math.round(w.largo / 3);
    if (mods >= 2) {
      const mod = w.largo / mods, c = mod * Math.floor(mods / 2), m = Math.min(0.75, 0.24 * mod - 0.12), piso = e.fondo + 0.45, arriba = piso + 1.15;
      paño('madera', '#8f6038', w.p(c - m, 0.65, piso), w.p(c + m, 0.65, piso), w.p(c + m, 0.65, arriba), w.p(c - m, 0.65, arriba), 1.4, 1.1);
      for (const q of [-m, m]) paño('madera', '#6a482c', w.p(c + q, 0.02, piso), w.p(c + q, 0.65, piso), w.p(c + q, 0.65, arriba), w.p(c + q, 0.02, arriba), 0.3, 0.4);
      paño('chapa', '#55585e', w.p(c - m - 0.08, 0.85, arriba + 0.05), w.p(c + m + 0.08, 0.85, arriba + 0.05), w.p(c + m + 0.08, 0.02, arriba + 0.3), w.p(c - m - 0.08, 0.02, arriba + 0.3), 0.7, 0.3);
    }
  }
}

/** Tipos de cerco: tablas altas, tablas bajas, postes con alambre y ligustro. No frenan al caminar. */
export const CERCO = { tablas: 1, bajas: 2, alambre: 3, ligustro: 4 };

const VERDES = ['#86c04e', '#a2d860', '#c2ee74', '#94cc66', '#d6f486'];

export function armarCerco([tipo, ...tiras]: [number, ...number[][]], cara: Cara) {
  /** Un paño parado entre dos puntos del terreno, de la altura `z0` a la `z1` sobre él. */
  const paño = (t: string, c: string, a: number[], b: number[], z0: number, z1: number, u: number, v: number, parado = false) => {
    const q = [[a[0], a[1], a[2] + z0], [b[0], b[1], b[2] + z0], [b[0], b[1], b[2] + z1], [a[0], a[1], a[2] + z1]];
    const uv = parado ? [[0, 0], [0, u], [v, u], [v, 0]] : [[0, 0], [u, 0], [u, v], [0, v]];
    cara(t, c, [q[0], q[1], q[2], q[0], q[2], q[3]], [0, 1, 2, 0, 2, 3].map((i) => uv[i]));
  };
  const tono = ['#8a6a4a', '#6e5138', '#a08060'][Math.abs(Math.round(tiras[0][0] + tiras[0][1])) % 3];
  /** Un seto: cortes cada 70 cm, cada uno con su alto, su ancho y su verde, para que no parezca una caja. */
  const seto = (a: number[], b: number[], primero: boolean, ultimo: boolean) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], largo = Math.hypot(dx, dy), n = Math.max(1, Math.round(largo / 0.7)), nx = -dy / largo, ny = dx / largo;
    const azar = (p: number[], k: number) => { const s = Math.sin(p[0] * 12.9898 + p[1] * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
    /** El corte en un punto: pie y coronilla de cada cara. Sale del lugar, así dos tramos seguidos se juntan. */
    const corte = (j: number) => {
      const p = [a[0] + dx * j / n, a[1] + dy * j / n, a[2] + (b[2] - a[2]) * j / n];
      const en = (o: number, z: number) => [p[0] + nx * o, p[1] + ny * o, p[2] + z];
      return { p, a: en(0, -0.1), b: en(-0.02 - 0.16 * azar(p, 1), 0.55 + 0.4 * azar(p, 2)), c: en(0.18, 0.72 + 0.4 * azar(p, 3)), d: en(0.36 + 0.16 * azar(p, 4), 0.55 + 0.4 * azar(p, 5)), e: en(0.36, -0.1) };
    };
    // cada triángulo con su verde: el costado queda moteado sin sumar nada
    const cuatro = (c: string, q: number[][], u: number) => {
      const otro = VERDES[(VERDES.indexOf(c) + 2) % VERDES.length];
      cara('tejuela', c, [q[0], q[1], q[2]], [[0, 0], [u, 0], [u, u]]); cara('tejuela', otro, [q[0], q[2], q[3]], [[0, 0], [u, u], [0, u]]);
    };
    let x = corte(0);
    for (let j = 1; j <= n; j++) {
      const y = corte(j), verde = (k: number) => VERDES[Math.floor(azar(x.p, k) * VERDES.length)];
      cuatro(verde(6), [x.a, y.a, y.b, x.b], 0.55);
      cuatro(verde(7), [x.b, y.b, y.c, x.c], 0.45);
      cuatro(verde(8), [x.c, y.c, y.d, x.d], 0.45);
      cuatro(verde(9), [x.d, y.d, y.e, x.e], 0.55);
      if (primero && j === 1) cuatro(verde(10), [x.a, x.b, x.d, x.e], 0.5);
      if (ultimo && j === n) cuatro(verde(11), [y.a, y.b, y.d, y.e], 0.5);
      // hojas sueltas que rompen el borde, arriba y a los costados
      for (let k = 0; k < 12; k++) {
        const u = azar(x.p, 20 + k), [de, a2] = k % 3 === 0 ? [x.b, y.b] : k % 3 === 1 ? [x.c, y.c] : [x.d, y.d], alto = 0.55 + 0.45 * azar(x.p, 40 + k);
        const p = [de[0] + (a2[0] - de[0]) * u, de[1] + (a2[1] - de[1]) * u, (de[2] + (a2[2] - de[2]) * u) - (k > 4 ? 0.55 * azar(x.p, 60 + k) : 0)];
        const fuera = (k % 3 === 0 ? -1 : k % 3 === 2 ? 1 : 0) * 0.11, t = 0.09 + 0.07 * alto;
        cara('tejuela', VERDES[Math.floor(azar(x.p, 80 + k) * VERDES.length)], [[p[0] - dx / largo * t, p[1] - dy / largo * t, p[2] - 0.05], [p[0] + dx / largo * t, p[1] + dy / largo * t, p[2] - 0.05], [p[0] + nx * fuera, p[1] + ny * fuera, p[2] + t * 1.4]], [[0, 0], [0.5, 0], [0.25, 0.5]]);
      }
      x = y;
    }
  };
  for (const t of tiras) for (let i = 0; i + 5 < t.length; i += 3) {
    const a = t.slice(i, i + 3), b = t.slice(i + 3, i + 6), largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (largo < 0.1) continue;
    const poste = (p: number[], alto: number) => { const x = (b[0] - a[0]) / largo * 0.07, y = (b[1] - a[1]) / largo * 0.07; paño('madera', '#5a4230', [p[0] - x, p[1] - y, p[2]], [p[0] + x, p[1] + y, p[2]], -0.1, alto, 0.1, alto / 2); };
    if (tipo === CERCO.ligustro) {
      seto(a, b, i === 0, i + 6 >= t.length);
    } else if (tipo === CERCO.alambre) {
      for (const z of [0.55, 0.95]) paño('chapa', '#5a5c60', a, b, z, z + 0.025, largo, 0.05);
      poste(a, 1.15); poste(b, 1.15);
    } else {
      const alto = tipo === CERCO.tablas ? 1.65 : 0.95;
      paño('madera', tono, a, b, 0.08, alto, largo / 1.8, alto / 1.8, true);
      poste(a, alto + 0.12); poste(b, alto + 0.12);
    }
  }
}
