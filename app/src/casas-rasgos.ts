import { ladoDe, type Cara, type Edificio } from './edificios';

/**
 * Lo que hace que una casa sin ficha parezca de barrio. Qué lleva cada una (y dónde va la puerta) lo decide
 * herramientas/6_edificios.py; acá solo se dibuja, con las mismas texturas de los muros: no suma materiales ni pasadas.
 */
export const RASGO = { porche: 1, chimenea: 2, cano: 4, zocalo: 8, buhardilla: 16, lenera: 32 };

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

  if (bits & RASGO.lenera && kl >= 0) { // leña apilada contra la pared, con su techito
    const w = ladoDe(e, kl), c = w.largo / 2, m = 0.9, piso = e.fondo + 0.45, arriba = piso + 1.15;
    paño('madera', '#8f6038', w.p(c - m, 0.65, piso), w.p(c + m, 0.65, piso), w.p(c + m, 0.65, arriba), w.p(c - m, 0.65, arriba), 1.4, 1.1);
    for (const q of [-m, m]) paño('madera', '#6a482c', w.p(c + q, 0.02, piso), w.p(c + q, 0.65, piso), w.p(c + q, 0.65, arriba), w.p(c + q, 0.02, arriba), 0.3, 0.4);
    paño('chapa', '#55585e', w.p(c - m - 0.1, 0.85, arriba + 0.05), w.p(c + m + 0.1, 0.85, arriba + 0.05), w.p(c + m + 0.1, 0.02, arriba + 0.3), w.p(c - m - 0.1, 0.02, arriba + 0.3), 0.7, 0.3);
  }
}
