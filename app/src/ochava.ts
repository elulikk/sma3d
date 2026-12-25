import { ladoDe, type Cara, type Edificio } from './edificios';

/*
 * Frente principal en la ochava de una esquina ("frente_ochava" en texturas/edificios.json): dos torres cuadradas en las puntas y, entre ellas,
 * un muro de vidrio que se quiebra hacia afuera y termina en punta, un balcón curvo y la planta baja vidriada. Cada parte es opcional.
 * Reemplaza a la pared de ese lado. Usa las texturas de los muros: no suma pasadas de dibujo.
 */
export interface FrenteOchava {
  lado: number; // el del corte, contado como en `caras`
  torres?: { ancho: number; pisos: number; punta: number; aguja?: number }; // metros, pisos, alto del techo y de la aguja
  vidrio?: { alto: number; quiebre: number; punta: number }; // desde el primer piso hasta el arranque de la punta; cuánto sale el centro; alto de la punta
  balcon?: number; // cuánto sale en el centro
  banderas?: number; // argentinas chicas, en la baranda
  cartel?: string; // nombre en el medio del balcón
}

const MODULO = 3, PISO = 2.9;
const NEGRO = '#1c1e20', PERFIL = '#23282c', CREMA = '#e8e2d2', OSCURO = '#332a24', CELESTE = '#75aadb', BLANCO = '#f4f4f4';
/** Cuánto sale la cara de las torres y dónde arranca el vidrio, desde la línea de la ochava: por delante del alero del cuerpo. */
const TORRE = 0.4, VIDRIO = 0.3, VUELO = 0.45;
/** Parte de la imagen de la vidriera que es solo vidrio. */
const PAÑO = { u0: 0.145, u1: 0.56, v0: 0.165, v1: 0.775 };

type P2 = [number, number];
/** Recorta un polígono convexo (x, y) y deja lo que está debajo de la recta que pasa por (0, h0) con pendiente m. */
export function debajo(pol: P2[], h0: number, m: number): P2[] {
  const sobra = ([x, y]: P2) => y - h0 - m * x, sale: P2[] = [];
  pol.forEach((a, i) => {
    const b = pol[(i + 1) % pol.length], da = sobra(a), db = sobra(b);
    if (da <= 0) sale.push(a);
    if (da < 0 !== db < 0 && da !== db) { const t = da / (da - db); if (t > 0 && t < 1) sale.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  });
  return sale;
}

/** Dónde queda cada cosa, en metros del lado (`s` a lo largo, `o` hacia la calle) y de altura. Lo comparten el dibujo, el cartel y las pruebas. */
export function medidas(e: Edificio, f: FrenteOchava) {
  const l = ladoDe(e, f.lado), W = f.torres?.ancho ?? 0, a = W, b = l.largo - W, medio = l.largo / 2, base = e.piso + PISO + 0.05;
  const arranque = base + (f.vidrio?.alto ?? 0), cima = arranque + (f.vidrio?.punta ?? 0), sale = f.balcon ?? 0;
  /** El borde del balcón: de la cara de una torre a la de la otra, con la panza en el medio. */
  const balcon = (s: number) => TORRE + (sale - TORRE) * (1 - ((s - medio) / ((b - a) / 2)) ** 2);
  return { l, W, a, b, medio, base, arranque, cima, sale, balcon, cartel: { ancho: 2.7, alto: 0.84, z: base + 0.06, o: sale + 0.12 } };
}

/** `pilar`: la variante de pilar del edificio (variantes.ts), que corre el dibujo de los interiores. */
export function armarOchava(e: Edificio, f: FrenteOchava, cara: Cara, pilar: number) {
  const { l, W, a, b, medio, base, arranque, cima, sale, balcon, cartel } = medidas(e, f), { p, largo } = l, alero = e.piso + e.pisos * e.alto;
  const paño = (t: string, color: string, A: number[], B: number[], C: number[], D: number[], u: number, v: number) => cara(t, color, [A, B, C, A, C, D], [[0, 0], [u, 0], [u, v], [0, 0], [u, v], [0, v]]);
  /** Pared entre dos puntos (s, o) de la planta. */
  const pared = (t: string, color: string, [s0, o0]: P2, [s1, o1]: P2, z0: number, z1: number) =>
    paño(t, color, p(s0, o0, z0), p(s1, o1, z0), p(s1, o1, z1), p(s0, o0, z1), Math.hypot(s1 - s0, o1 - o0) / MODULO, (z1 - z0) / PISO);
  const piso = (t: string, color: string, s0: number, s1: number, o0: number, o1: number, z: number) => paño(t, color, p(s0, o0, z), p(s1, o0, z), p(s1, o1, z), p(s0, o1, z), (s1 - s0) / MODULO, (o1 - o0) / MODULO);
  const caja = (t: string, color: string, s0: number, s1: number, o0: number, o1: number, z0: number, z1: number) => {
    pared(t, color, [s0, o1], [s1, o1], z0, z1); pared(t, color, [s1, o1], [s1, o0], z0, z1); pared(t, color, [s0, o0], [s0, o1], z0, z1);
    piso(t, color, s0, s1, o0, o1, z1); piso(t, color, s0, s1, o0, o1, z0);
  };
  /** Un rectángulo de vidrio, sin marco. `k`, entero: cada paño refleja apenas distinto (render.ts). `tramo`: qué parte del dibujo le toca. */
  const vidrio = (color: string, A: number[], B: number[], C: number[], D: number[], k: number, [x0, x1] = [0, 1]) => {
    const u = (x: number) => k + PAÑO.u0 + (PAÑO.u1 - PAÑO.u0) * x, { v0, v1 } = PAÑO;
    cara('vidriera', color, [A, B, C, A, C, D], [[u(x0), v0], [u(x1), v0], [u(x1), v1], [u(x0), v0], [u(x1), v1], [u(x0), v1]]);
  };
  /** Las cuatro caras de una caja en planta, cada una con sus dos puntas y hacia dónde mira. */
  const vuelta = (s0: number, s1: number, o0: number, o1: number): [P2, P2, P2][] => [[[s0, o1], [s1, o1], [0, 1]], [[s1, o1], [s1, o0], [1, 0]], [[s1, o0], [s0, o0], [0, -1]], [[s0, o0], [s0, o1], [-1, 0]]];
  /** Franja corrida de ventanitas con sus parantes, apenas salida de la pared. */
  const franja = ([[s0, o0], [s1, o1], [ns, no]]: [P2, P2, P2], z0: number, z1: number, margen: number) => {
    const L = Math.hypot(s1 - s0, o1 - o0), ds = (s1 - s0) / L, dn = (o1 - o0) / L, n = Math.max(1, Math.round((L - 2 * margen) / 0.72)), paso = (L - 2 * margen) / n;
    const q = (x: number, fuera: number): P2 => [s0 + ds * x + ns * fuera, o0 + dn * x + no * fuera];
    pared('madera', OSCURO, q(margen - 0.07, 0.03), q(L - margen + 0.07, 0.03), z0 - 0.07, z1 + 0.07);
    for (let i = 0; i < n; i++) {
      const A = q(margen + i * paso + 0.035, 0.05), B = q(margen + (i + 1) * paso - 0.035, 0.05);
      vidrio('#c4ced4', p(...A, z0), p(...B, z0), p(...B, z1), p(...A, z1), i, [0.1, 0.7]);
    }
  };
  /** Techo de cuatro faldones iguales o a cuatro aguas bajas sobre una caja, con cenefa y cielorraso. */
  const sombrero = (s0: number, s1: number, o0: number, o1: number, z: number, alto: number, vuela: number) => {
    const [S0, S1, O0, O1] = [s0 - vuela, s1 + vuela, o0 - vuela, o1 + vuela], hondo = (O1 - O0) / 2, corre = Math.min(hondo, (S1 - S0) / 2), falda = Math.hypot(hondo, alto) / MODULO, om = (O0 + O1) / 2;
    const cumbre = [p(S0 + corre, om, z + alto), p(S1 - corre, om, z + alto)], punta = S1 - S0 - 2 * corre < 0.05, ancho = (S1 - S0) / MODULO, alto2 = (2 * hondo) / MODULO;
    const F0 = p(S0, O1, z), F1 = p(S1, O1, z), D0 = p(S0, O0, z), D1 = p(S1, O0, z);
    for (const [A, B, C, D] of [[F0, F1, cumbre[1], cumbre[0]], [D1, D0, cumbre[0], cumbre[1]]]) {
      if (punta) cara(e.techo, e.tinte, [A, B, C], [[0, 0], [ancho, 0], [ancho / 2, falda]]);
      else cara(e.techo, e.tinte, [A, B, C, A, C, D], [[0, 0], [ancho, 0], [ancho - corre / MODULO, falda], [0, 0], [ancho - corre / MODULO, falda], [corre / MODULO, falda]]);
    }
    cara(e.techo, e.tinte, [F1, D1, cumbre[1]], [[0, 0], [alto2, 0], [alto2 / 2, falda]]); cara(e.techo, e.tinte, [D0, F0, cumbre[0]], [[0, 0], [alto2, 0], [alto2 / 2, falda]]);
    for (const [A, B] of vuelta(S0, S1, O0, O1)) pared('madera', e.color, A, B, z - 0.2, z);
    piso('madera', '#8a6238', S0, S1, O0, O1, z - 0.19);
  };

  // ---------- las torres
  if (f.torres) for (const s0 of [0, largo - W]) {
    const s1 = s0 + W, o0 = TORRE - W, tope = e.piso + f.torres.pisos * PISO, c = (s0 + s1) / 2, m = W * 0.31;
    vuelta(s0, s1, o0, TORRE).forEach((q, i) => {
      pared('madera', e.color, q[0], q[1], i === 2 ? e.piso + PISO : e.fondo, tope);
      franja(q, tope - 0.98, tope - 0.38, 0.22);
    });
    caja('madera', OSCURO, c - m - 0.07, c + m + 0.07, TORRE, TORRE + 0.05, tope - 2.47, tope - 1.53); // el cartel claro, sin letras
    pared('revoque', CREMA, [c - m, TORRE + 0.07], [c + m, TORRE + 0.07], tope - 2.4, tope - 1.6);
    caja('madera', OSCURO, c - m - 0.1, c + m + 0.1, TORRE, TORRE + 0.05, e.fondo, e.piso + 2.55); // el paño oscuro de abajo
    sombrero(s0, s1, o0, TORRE, tope, f.torres.punta, 0.6);
    const aguja = f.torres.aguja ?? 1.3, om = TORRE - W / 2, z = tope + f.torres.punta - 0.12; // dos chapitas cruzadas
    pared('chapa', '#aeb4b8', [c - 0.035, om], [c + 0.035, om], z, z + aguja); pared('chapa', '#aeb4b8', [c, om - 0.035], [c, om + 0.035], z, z + aguja);
  }

  // ---------- el muro de vidrio, y detrás un cuerpo con otra franja de ventanas
  if (f.vidrio) {
    const { alto, quiebre, punta } = f.vidrio, media = medio - a, total = alto + punta, filas = Math.max(1, Math.round(alto / 0.8)), hf = alto / filas, cols = Math.max(1, Math.round(media / 1.02));
    for (const lado of [-1, 1]) { // x va del borde (0) al quiebre (1)
      const q = (x: number, z: number, fuera = 0) => p(medio + lado * media * (1 - x), VIDRIO + quiebre * x + fuera, base + z), techo = (x: number) => alto + punta * x;
      for (let i = 0; i < cols; i++) for (let j = 0; j * hf < total; j++) {
        const x0 = i / cols, x1 = (i + 1) / cols, pol = debajo([[x0, j * hf], [x1, j * hf], [x1, (j + 1) * hf], [x0, (j + 1) * hf]], alto, punta);
        for (let k = 1; k + 1 < pol.length; k++) {
          const t = [pol[0], pol[k], pol[k + 1]]; if (Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])) < 1e-6) continue;
          cara('vidriera', '#a9b6bf', t.map(([x, z]) => q(x, z)), t.map(([x, z]) => [i + (lado > 0 ? cols : 0) + PAÑO.u0 + (PAÑO.u1 - PAÑO.u0) * x, j + PAÑO.v0 + (PAÑO.v1 - PAÑO.v0) * (z / total)]));
        }
      }
      const g = 0.03 / media; // medio ancho de un parante
      for (let i = 0; i <= cols; i++) { const x = Math.min(1 - g, Math.max(g, i / cols)); paño('revoque', PERFIL, q(x - g, 0, 0.04), q(x + g, 0, 0.04), q(x + g, techo(x + g), 0.04), q(x - g, techo(x - g), 0.04), 0.02, 1); }
      for (let j = 1; j * hf < total - 0.2; j++) { const z = j * hf, x = Math.max(0, (z - alto) / punta); paño('revoque', PERFIL, q(x, z - 0.03, 0.035), q(1, z - 0.03, 0.035), q(1, z + 0.03, 0.035), q(x, z + 0.03, 0.035), 1, 0.02); }
      // el techito a dos aguas, su borde de madera y el cielorraso del vuelo
      const r = (x: number, o: number, z: number) => p(medio + lado * media * (1 - x), o, z), o0 = VIDRIO + VUELO, o1 = o0 + quiebre, fondo = -3.4, falda = Math.hypot(media, punta) / MODULO, z0 = arranque + 0.12, z1 = cima + 0.12;
      paño(e.techo, e.tinte, r(0, fondo, z0), r(0, o0, z0), r(1, o1, z1), r(1, fondo, z1), (o0 - fondo) / MODULO, falda);
      paño('madera', e.color, r(0, o0, z0 - 0.38), r(1, o1, z1 - 0.38), r(1, o1, z1), r(0, o0, z0), falda, 0.13);
      paño('madera', e.color, r(0, VIDRIO, z0 - 0.38), r(1, VIDRIO + quiebre, z1 - 0.38), r(1, o1, z1 - 0.38), r(0, o0, z0 - 0.38), falda, 0.15);
    }
    const s0 = a + 0.06, s1 = b - 0.06, o1 = -3, o0 = o1 - 5.5, z = cima - 0.45;
    vuelta(s0, s1, o0, o1).forEach((q, i) => { pared('madera', e.color, q[0], q[1], alero - 0.3, z); franja(q, z - 0.95, z - 0.3, i % 2 ? 0.7 : 0.25); });
    sombrero(s0, s1, o0, o1, z, 0.95, 0.3);
  }

  // ---------- la planta baja: vidrio de piso a dintel entre postes de madera
  const cielo = base - 0.27, dintel = e.piso + 2.4, n = Math.max(2, 2 * Math.round((b - a) / 2.8)), paso = (b - a) / n, mesas = (2 - pilar + 3) % 3; // `mesas`: el interior pintado con mesas y lámparas
  pared('madera', OSCURO, [a, 0], [b, 0], e.fondo, e.piso + 0.12); pared('madera', e.color, [a, 0], [b, 0], dintel, base);
  for (let i = 0; i < n; i++) {
    const s0 = a + i * paso + 0.09, s1 = a + (i + 1) * paso - 0.09, puerta = i === n / 2 - 1 || i === n / 2, sm = (s0 + s1) / 2;
    vidrio('#ffffff', p(s0, 0.02, e.piso + 0.12), p(s1, 0.02, e.piso + 0.12), p(s1, 0.02, dintel), p(s0, 0.02, dintel), mesas);
    if (puerta) for (const [u0, u1, z0, z1] of [[s0, s1, e.piso + 0.12, e.piso + 0.3], [s0, s0 + 0.09, e.piso + 0.3, dintel], [s1 - 0.09, s1, e.piso + 0.3, dintel]]) pared('madera', e.color, [u0, 0.05], [u1, 0.05], z0, z1); // el marco de las dos hojas
    else pared('madera', e.color, [sm - 0.025, 0.045], [sm + 0.025, 0.045], e.piso + 0.12, dintel);
  }
  for (let i = 0; i <= n; i++) { const s = Math.min(b - 0.1, Math.max(a + 0.1, a + i * paso)); caja('madera', e.color, s - 0.09, s + 0.09, 0, 0.14, e.fondo, cielo); }

  // ---------- el balcón curvo, de hierro negro
  if (sale) {
    const tramos = 12, puntos = Array.from({ length: tramos + 1 }, (_, i): P2 => { const s = a + ((b - a) * i) / tramos; return [s, balcon(s)]; });
    const corrido = (fuera: number): P2[] => puntos.map(([s, o]) => [s, o + fuera]);
    const cinta = (l: P2[], z0: number, z1: number, t = 'revoque', color = NEGRO) => { for (let i = 0; i < tramos; i++) pared(t, color, l[i], l[i + 1], z0, z1); };
    const tapa = (z: number, t: string, color: string, dentro: (o: number) => number) => { for (let i = 0; i < tramos; i++) { const [A, B] = [puntos[i], puntos[i + 1]]; paño(t, color, p(A[0], dentro(A[1]), z), p(B[0], dentro(B[1]), z), p(...B, z), p(...A, z), 0.25, 0.6); } };
    tapa(base, 'madera', OSCURO, () => 0); tapa(base - 0.26, 'madera', '#8a6238', () => 0); cinta(puntos, base - 0.26, base);
    for (const [z0, z1] of [[0.08, 0.12], [0.98, 1.05]]) cinta(corrido(-0.05), base + z0, base + z1);
    tapa(base + 1.05, 'revoque', NEGRO, (o) => o - 0.08);
    const barrotes = Math.round((b - a) / 0.2);
    for (let i = 1; i < barrotes; i++) { const s = a + ((b - a) * i) / barrotes, o = balcon(s) - 0.05; pared('revoque', NEGRO, [s - 0.013, o], [s + 0.013, o], base + 0.12, base + 0.98); }
    const banderas = f.banderas ?? 0;
    for (let i = 0; i < banderas; i++) { // en un palito inclinado hacia la calle
      const x = (i + 0.5) / banderas, s = a + (b - a) * x, o = balcon(s), z = base + 1.0, alto = 0.17, k = 0.45, en = (u: number, h: number) => p(s + u, o + h * k, z + h);
      paño('revoque', '#d8dadc', en(-0.015, 0), en(0.015, 0), en(0.015, 1.15), en(-0.015, 1.15), 0.02, 0.4);
      [CELESTE, BLANCO, CELESTE].forEach((c, q) => paño('revoque', c, en(0.015, 0.6 + q * alto), en(0.77, 0.55 + q * alto), en(0.77, 0.55 + (q + 1) * alto), en(0.015, 0.6 + (q + 1) * alto), 0.25, 0.06));
    }
    if (banderas) for (const x of [0.17, 0.83]) { // y dos verticales, colgadas de la baranda
      const s = a + (b - a) * x, ancho = 0.2;
      [CELESTE, BLANCO, CELESTE].forEach((c, q) => { const u = s + (q - 1.5) * ancho; pared('revoque', c, [u, balcon(u) + 0.05], [u + ancho, balcon(u + ancho) + 0.05], base - 0.45, base + 1.03); });
    }
    if (f.cartel) caja('madera', '#17181a', medio - cartel.ancho / 2, medio + cartel.ancho / 2, sale - 0.12, cartel.o - 0.02, cartel.z, cartel.z + cartel.alto);
  }
}

// ---------- letras góticas para el cartel
/**
 * Trazos de pluma ancha, en unidades de una décima de la altura de la "u", con y hacia arriba. No se usa una tipografía: la gótica no está en todas
 * las computadoras. Cada letra: su ancho y sus trazos; los que empiezan con `false` son de línea fina.
 */
const TRAZOS: Record<string, [number, (P2 | false)[][]]> = {
  D: [11.5, [[[-1, 12], [1.6, 14.2], [6, 13.4], [8.6, 10.4], [8.6, 4.4], [5.4, 0.6], [0.6, 1.2], [-1, 2.2]], [[1.8, 13], [1.8, 1.6]], [false, [4.6, 12.6], [4.6, 1.8]]]],
  u: [7.4, [[[-1.3, 9.2], [0, 8], [0, 1.7], [1.6, 0.4], [4.4, 1.9]], [[3.4, 9.2], [4.7, 8], [4.7, 1.6], [6, 0.5]]]],
  b: [7.2, [[[-1.2, 15.2], [0, 14], [0, 1.8], [2.4, 0.3], [4.7, 2.2], [4.7, 7.7], [3.1, 9.4], [0.4, 7.6]]]],
  l: [3.9, [[[-1.2, 15.2], [0, 14], [0, 1.7], [1.5, 0.4]]]],
  i: [3.9, [[[-1.3, 9.2], [0, 8], [0, 1.7], [1.5, 0.4]], [[-0.5, 12.9], [0.6, 12.1]]]],
  n: [7.4, [[[-1.3, 9.2], [0, 8], [0, 1.6], [1, 0.7]], [[0, 7.4], [3.2, 9.3], [4.7, 8], [4.7, 1.7], [6, 0.5]]]],
};
export const hayGotica = (texto: string) => [...texto].every((c) => c in TRAZOS);
/** Escribe `texto` centrado en (cx, cy), con las mayúsculas de `alto` píxeles. Devuelve el ancho que ocupó. */
export function escribirGotica(x: CanvasRenderingContext2D, texto: string, cx: number, cy: number, alto: number): number {
  const u = alto / 15, largo = [...texto].reduce((n, c) => n + TRAZOS[c][0], 0) * u;
  let x0 = cx - largo / 2 + 1.3 * u;
  for (const c of texto) {
    for (const t of TRAZOS[c][1]) {
      const fino = t[0] === false, l = (fino ? t.slice(1) : t) as P2[], w = (fino ? 0.35 : 1.25) * u, px = Math.cos(0.7) * w, py = -Math.sin(0.7) * w; // la pluma, siempre a unos 40°
      for (let i = 0; i + 1 < l.length; i++) {
        const [ax, ay, bx, by] = [x0 + l[i][0] * u, cy + (7.4 - l[i][1]) * u, x0 + l[i + 1][0] * u, cy + (7.4 - l[i + 1][1]) * u];
        x.beginPath(); x.moveTo(ax - px, ay - py); x.lineTo(ax + px, ay + py); x.lineTo(bx + px, by + py); x.lineTo(bx - px, by - py); x.closePath(); x.fill(); x.stroke();
      }
    }
    x0 += TRAZOS[c][0] * u;
  }
  return largo;
}
