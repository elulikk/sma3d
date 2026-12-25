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
  // ---------- lo de los locales comunes (sin `vidrio`). Las medidas son metros
  en?: number; // el centro, desde el comienzo del lado; si no está, el medio
  sobre?: boolean; // se suma a la pared que ya hay, en vez de reemplazarla (`frentes` de la ficha)
  toldo?: { ancho: number; z: number; sale: number; cae: number; color: string; rayas?: string };
  puerta?: { ancho: number; alto: number; color?: string; arco?: boolean };
  vidriera?: { ancho: number; alto: number; antepecho: number; color?: string }; // `color`: el de los marcos
  ventanas?: { s: number; z: number; ancho: number; alto: number; tipo?: 'arco' | 'postigos'; color?: string }[]; // `s`, desde el centro; `z`, sobre el piso
  hastial?: Hastial;
  portico?: { ancho: number; sale: number; alto: number; punta: number }; // dos postes y techito a dos aguas con su cercha
  letrero?: { texto?: string; ancho: number; alto: number; z: number; o: number; fondo: string; letra: string; borde?: string }; // sin texto es un tablero liso
}
/** Frente que sube por delante del alero y termina en punta. `desde`: el piso donde arranca; `sube`: pared recta sobre el alero; `hondo`: cuánto entra en el techo. */
export interface Hastial { ancho: number; desde: number; sube: number; punta: number; hondo: number; vuelo?: number; forma?: 'quebrada' | 'chanfle'; cercha?: boolean; muro?: string; color?: string }
/** La línea del techo del hastial, de punta a punta, en (s desde el centro, metros sobre el alero). */
export function perfil(h: Hastial): P2[] {
  const m = h.ancho / 2, medio: P2[] = h.forma === 'quebrada' ? [[-m, 0], [-m * 0.74, 0.62], [0, 1]] : h.forma === 'chanfle' ? [[-m, 0], [-m * 0.42, 0.86], [0, 1]] : [[-m, 0], [0, 1]];
  const izq = medio.map(([s, z]): P2 => [s, h.sube + z * h.punta]);
  return [...izq, ...izq.slice(0, -1).reverse().map(([s, z]): P2 => [-s, z])];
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
  if (!f.vidrio) { armarLocal(e, f, cara); return; }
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

/**
 * Cuerpo que se suma al edificio, con techo de una sola caída: `en`, su centro en metros desde el comienzo del lado; sale `sale` de la pared y entra
 * `hondo`; va de `desde` a `alto` metros sobre el piso, y `atras` es la altura del fondo.
 */
export interface Volumen { lado: number; en: number; ancho: number; sale: number; hondo: number; desde: number; alto: number; atras: number; muro: string; color: string; techo?: string; ventanas?: { s: number; z: number; ancho: number; alto: number }[]; marco?: string }
export function armarVolumen(e: Edificio, v: Volumen, cara: Cara) {
  const l = ladoDe(e, v.lado), m = v.ancho / 2, z0 = v.desde ? e.piso + v.desde : e.fondo, z1 = e.piso + v.alto, z2 = e.piso + v.atras, w = v.ancho / MODULO, h = v.sale + v.hondo, g = h / MODULO, y = (z: number) => (z - z0) / PISO;
  const q = (s: number, o: number, z: number) => l.p(v.en + s, o, z), cuatro = (t: string, color: string, P: number[][], uv: number[][]) => cara(t, color, [0, 1, 2, 0, 2, 3].map((i) => P[i]), [0, 1, 2, 0, 2, 3].map((i) => uv[i]));
  cuatro(v.muro, v.color, [q(-m, v.sale, z0), q(m, v.sale, z0), q(m, v.sale, z1), q(-m, v.sale, z1)], [[0, 0], [w, 0], [w, y(z1)], [0, y(z1)]]);
  cuatro(v.muro, v.color, [q(-m, -v.hondo, z0), q(m, -v.hondo, z0), q(m, -v.hondo, z2), q(-m, -v.hondo, z2)], [[0, 0], [w, 0], [w, y(z2)], [0, y(z2)]]);
  for (const s of [-m, m]) cuatro(v.muro, v.color, [q(s, v.sale, z0), q(s, -v.hondo, z0), q(s, -v.hondo, z2), q(s, v.sale, z1)], [[0, 0], [g, 0], [g, y(z2)], [0, y(z1)]]);
  const b = 0.18, k = ((z2 - z1) / h) * b, T = [q(-m - b, v.sale + b, z1 - k + 0.05), q(m + b, v.sale + b, z1 - k + 0.05), q(m + b, -v.hondo, z2 + 0.05), q(-m - b, -v.hondo, z2 + 0.05)];
  cuatro('chapa', v.techo ?? e.tinte, T, [[0, 0], [w, 0], [w, g], [0, g]]); cuatro('chapa', v.techo ?? e.tinte, [T[0], T[1], T[1], T[0]].map((r, i) => (i < 2 ? [r[0], r[1], r[2] - 0.16] : r)), [[0, 0], [w, 0], [w, 0.05], [0, 0.05]]);
  for (const { s, z, ancho, alto } of v.ventanas ?? []) { // al frente; `s`, desde el centro; `z`, sobre el piso del edificio
    const a = ancho / 2, y0 = e.piso + z, y1 = y0 + alto, n = Math.max(1, Math.round(ancho)), r = 0.08, { u0, u1, v0, v1 } = PAÑO, plano = (t: string, color: string, s0: number, s1: number, o: number, h0: number, h1: number, uv: number[][]) => cuatro(t, color, [q(s0, o, h0), q(s1, o, h0), q(s1, o, h1), q(s0, o, h1)], uv);
    plano('madera', v.marco ?? e.detalle?.madera ?? '#c4935c', s - a - r, s + a + r, v.sale + 0.03, y0 - r, y1 + r, [[0, 0], [ancho / MODULO, 0], [ancho / MODULO, alto / PISO], [0, alto / PISO]]);
    for (let i = 0; i < n; i++) plano('vidriera', '#ffffff', s - a + (i * ancho) / n + 0.03, s - a + ((i + 1) * ancho) / n - 0.03, v.sale + 0.05, y0, y1, [[i + u0, v0], [i + u1, v0], [i + u1, v1], [i + u0, v1]]);
  }
  if (v.desde) cuatro(v.muro, v.color, [q(-m, -v.hondo, z0), q(m, -v.hondo, z0), q(m, v.sale, z0), q(-m, v.sale, z0)], [[0, 0], [w, 0], [w, g], [0, g]]);
}

/** Un marco casi blanco no sale sobre la foto de la madera: queda marrón. Va sobre la del revoque. */
const pintura = (color: string) => ([1, 3, 5].every((i) => parseInt(color.slice(i, i + 2), 16) > 190) && color !== '#ffffff' ? 'revoque' : 'madera');

/** Frente de un local común en la ochava: pared, vidriera, puerta, ventanas, hastial, pórtico y tablero del letrero (las letras, en edificios.ts). */
function armarLocal(e: Edificio, f: FrenteOchava, cara: Cara) {
  const l = ladoDe(e, f.lado), { largo } = l, c = f.en ?? largo / 2, p = (s: number, o: number, z: number) => l.p(c + s, o, z), alero = e.piso + e.pisos * e.alto, miel = e.detalle?.madera ?? '#c4935c', h = f.hastial, vuelo = h?.vuelo ?? 0.5;
  const paño = (t: string, color: string, A: number[], B: number[], C: number[], D: number[], u: number, v: number) => cara(t, color, [A, B, C, A, C, D], [[0, 0], [u, 0], [u, v], [0, 0], [u, v], [0, v]]);
  const pared = (t: string, color: string, [s0, o0]: P2, [s1, o1]: P2, z0: number, z1: number) => paño(t, color, p(s0, o0, z0), p(s1, o1, z0), p(s1, o1, z1), p(s0, o0, z1), Math.hypot(s1 - s0, o1 - o0) / MODULO, (z1 - z0) / PISO);
  const piso = (t: string, color: string, s0: number, s1: number, o0: number, o1: number, z: number) => paño(t, color, p(s0, o0, z), p(s1, o0, z), p(s1, o1, z), p(s0, o1, z), (s1 - s0) / MODULO, (o1 - o0) / MODULO);
  /** Sin la cara de atrás. */
  const caja = (color: string, s0: number, s1: number, o0: number, o1: number, z0: number, z1: number, t = pintura(color)) => {
    pared(t, color, [s0, o1], [s1, o1], z0, z1); pared(t, color, [s1, o1], [s1, o0], z0, z1); pared(t, color, [s0, o0], [s0, o1], z0, z1); piso(t, color, s0, s1, o0, o1, z1); piso(t, color, s0, s1, o0, o1, z0);
  };
  /** Viga entre dos puntos (s, z) de un plano paralelo al frente; `g`: su alto. */
  const viga = ([s0, z0]: P2, [s1, z1]: P2, o0: number, o1: number, g: number, color: string) => {
    const v = Math.hypot(s1 - s0, z1 - z0), x = (-(z1 - z0) / v) * g / 2, y = ((s1 - s0) / v) * g / 2, q = (s: number, z: number, k: number, o: number) => p(s + x * k, o, z + y * k);
    for (const o of [o0, o1]) paño('madera', color, q(s0, z0, -1, o), q(s1, z1, -1, o), q(s1, z1, 1, o), q(s0, z0, 1, o), v / MODULO, g / PISO);
    for (const k of [-1, 1]) paño('madera', color, q(s0, z0, k, o0), q(s1, z1, k, o0), q(s1, z1, k, o1), q(s0, z0, k, o1), v / MODULO, 0.05);
  };
  const { u0, u1, v0, v1 } = PAÑO;
  const vidrio = (s0: number, s1: number, o: number, z0: number, z1: number, k: number) => { const a = k + u0, b = k + u1; cara('vidriera', '#ffffff', [p(s0, o, z0), p(s1, o, z0), p(s1, o, z1), p(s0, o, z0), p(s1, o, z1), p(s0, o, z1)], [[a, v0], [b, v0], [b, v1], [a, v0], [b, v1], [a, v1]]); };
  /** Medio punto sobre una abertura. */
  const arco = (s: number, z: number, r: number, o: number, t: string, color: string) => {
    for (let i = 0; i < 10; i++) {
      const [a, b] = [(i * Math.PI) / 10, ((i + 1) * Math.PI) / 10], u = (g: number) => u0 + (u1 - u0) * (0.5 + Math.cos(g) / 2), v = (g: number) => v0 + (v1 - v0) * Math.sin(g);
      cara(t, color, [p(s, o, z), p(s + r * Math.cos(a), o, z + r * Math.sin(a)), p(s + r * Math.cos(b), o, z + r * Math.sin(b))], [[(u0 + u1) / 2, v0], [u(a), v(a)], [u(b), v(b)]]);
    }
  };
  /** Cuánto sale la pared a esa altura: el hastial va por delante del alero. */
  const sale = (z: number) => (h && z >= e.piso + h.desde * e.alto - 0.01 ? vuelo : 0);

  // ---------- la pared, por pisos, con los materiales de la ficha
  const bajo = e.bajo === 'vidriera' ? 'piedra' : e.bajo, colorBajo = e.color_bajo ?? (bajo === e.muro ? e.color : '#ffffff');
  for (let q = 0; q < e.pisos; q++) {
    const ultimo = q > 0 && q === e.pisos - 1 && e.ultimo, t = ultimo || (q ? e.muro : bajo), color = ultimo ? e.color_ultimo! : q ? e.color : colorBajo, z0 = q ? e.piso + q * e.alto : e.fondo, z1 = e.piso + (q + 1) * e.alto;
    if (!f.sobre) pared(t, color, [-c, 0], [largo - c, 0], z0, z1);
    if (h && q >= h.desde) { const m = h.ancho / 2; pared(t, color, [-m, vuelo], [m, vuelo], z0, z1); for (const s of [-m, m]) pared(t, color, [s, 0], [s, vuelo], z0, z1); }
  }
  if (h) {
    const m = h.ancho / 2, t = h.muro ?? (e.muro === 'revoque' ? 'madera' : e.muro), color = h.color ?? (h.muro || e.muro === 'revoque' ? miel : e.color), l0 = perfil(h), borde: P2[] = [[-m, 0], ...l0, [m, 0]], hondo = -h.hondo;
    if (h.desde) piso('madera', miel, -m, m, 0, vuelo, e.piso + h.desde * e.alto);
    for (const o of [vuelo, hondo]) for (let i = 0; i + 1 < borde.length; i++) { // la cara de adelante y la de atrás
      const [a, b] = [borde[i], borde[i + 1]]; if (Math.abs(a[0] * b[1] - b[0] * a[1]) < 1e-6) continue;
      cara(t, color, [p(0, o, alero), p(...pon(a, o, alero)), p(...pon(b, o, alero))], [[m / MODULO, 0], [(a[0] + m) / MODULO, a[1] / PISO], [(b[0] + m) / MODULO, b[1] / PISO]]);
    }
    if (h.sube) for (const s of [-m, m]) pared(t, color, [s, hondo], [s, vuelo], alero, alero + h.sube);
    // el techito sigue la línea del hastial, con vuelo adelante y a los costados
    const [A, B] = l0, k = 0.3 / Math.hypot(B[0] - A[0], B[1] - A[1]), fuera: P2 = [A[0] - (B[0] - A[0]) * k, A[1] - (B[1] - A[1]) * k], linea: P2[] = [fuera, ...l0.slice(1, -1), [-fuera[0], fuera[1]]], o1 = vuelo + 0.5, z = alero + 0.1;
    for (let i = 0; i + 1 < linea.length; i++) {
      const [a, b] = [linea[i], linea[i + 1]], v = Math.hypot(b[0] - a[0], b[1] - a[1]) / MODULO, w = (o1 - hondo) / MODULO;
      paño(e.techo, e.tinte, p(a[0], hondo, z + a[1]), p(a[0], o1, z + a[1]), p(b[0], o1, z + b[1]), p(b[0], hondo, z + b[1]), w, v);
      paño('madera', miel, p(a[0], o1, z + a[1] - 0.24), p(b[0], o1, z + b[1] - 0.24), p(b[0], o1, z + b[1]), p(a[0], o1, z + a[1]), v, 0.08);
      paño('madera', miel, p(a[0], vuelo, z + a[1] - 0.06), p(a[0], o1, z + a[1] - 0.06), p(b[0], o1, z + b[1] - 0.06), p(b[0], vuelo, z + b[1] - 0.06), 0.16, v); // cielorraso del vuelo
    }
    if (h.cercha) cercha(m, alero + h.sube - 0.05, h.punta, vuelo + 0.3, vuelo + 0.42);
  }
  /** Tirante, pendolón y dos tornapuntas. */
  function cercha(m: number, z: number, punta: number, o0: number, o1: number) {
    const y = z + punta * 0.42, x = m * 0.58;
    viga([-x, y], [x, y], o0, o1, 0.16, miel); viga([0, y], [0, z + punta], o0 + 0.01, o1 - 0.01, 0.14, miel);
    for (const s of [-1, 1]) viga([0, y], [s * x * 0.5, z + punta * 0.7], o0 + 0.02, o1 - 0.02, 0.11, miel);
  }

  // ---------- vidriera y puerta
  const pu = f.puerta, V = f.vidriera, o = sale(e.piso), media = pu ? pu.ancho / 2 + 0.12 : 0;
  if (V) {
    const w = V.ancho / 2, z0 = e.piso + V.antepecho, z1 = e.piso + V.alto, marco = V.color ?? miel;
    for (const [a, b] of pu ? [[-w, -media], [media, w]] : [[-w, w]]) {
      if (b - a < 0.4) continue;
      const n = Math.max(1, Math.round((b - a) / 1.3)), paso = (b - a) / n;
      caja(marco, a, b, o, o + 0.05, z0 - 0.08, z1 + 0.08);
      for (let i = 0; i < n; i++) vidrio(a + i * paso + 0.06, a + (i + 1) * paso - 0.06, o + 0.07, z0, z1, i);
    }
  }
  if (pu) {
    const w = pu.ancho / 2, color = pu.color ?? miel, z0 = e.piso + 0.02, r = pu.arco ? w : 0, z1 = e.piso + pu.alto - r;
    caja(color, -w - 0.12, w + 0.12, o, o + 0.08, z0, z1 + (r ? 0 : 0.12)); if (r) { arco(0, z1, w + 0.12, o + 0.08, pintura(color), color); arco(0, z1, w, o + 0.1, 'vidriera', '#ffffff'); }
    const hojas = pu.ancho > 1.15 ? 2 : 1, paso = pu.ancho / hojas;
    for (let i = 0; i < hojas; i++) { // cada hoja: vidrio con su marco y zócalo, y un manijón
      const a = -w + i * paso, b = a + paso, mano = hojas === 1 ? b - 0.13 : i ? a + 0.13 : b - 0.13;
      caja(color, a + 0.01, b - 0.01, o + 0.08, o + 0.11, z0, z1); vidrio(a + 0.1, b - 0.1, o + 0.125, z0 + 0.3, z1 - 0.1, i); caja('#26282a', mano - 0.015, mano + 0.015, o + 0.12, o + 0.17, z0 + 0.85, z0 + 1.25);
    }
    piso('piedra', '#ffffff', -w - 0.3, w + 0.3, o, o + 0.55, e.piso + 0.03); pared('piedra', '#ffffff', [-w - 0.3, o + 0.55], [w + 0.3, o + 0.55], e.fondo, e.piso + 0.03); // umbral
    for (const s of [-w - 0.3, w + 0.3]) pared('piedra', '#ffffff', [s, o], [s, o + 0.55], e.fondo, e.piso + 0.03);
  }
  for (const v of f.ventanas ?? []) {
    const w = v.ancho / 2, z0 = e.piso + v.z, z1 = z0 + v.alto, q = sale(z0), color = v.color ?? miel;
    caja(color, v.s - w - 0.09, v.s + w + 0.09, q, q + 0.05, z0 - 0.09, z1 + (v.tipo === 'arco' ? 0 : 0.09));
    if (v.tipo === 'postigos') { // cerrados, con sus travesaños en Z
      for (const s of [-1, 1]) {
        const a = v.s + (s < 0 ? -w : 0.015), b = a + w - 0.015; pared('madera', color, [a, q + 0.07], [b, q + 0.07], z0, z1);
        for (const y of [0.18, v.alto - 0.18]) viga([a + 0.04, z0 + y], [b - 0.04, z0 + y], q + 0.07, q + 0.1, 0.1, OSCURO); viga([s < 0 ? a + 0.08 : b - 0.08, z0 + 0.22], [s < 0 ? b - 0.08 : a + 0.08, z1 - 0.22], q + 0.07, q + 0.095, 0.09, OSCURO);
      }
      continue;
    }
    const n = Math.max(1, Math.round(v.ancho / 1.0)), paso = v.ancho / n;
    for (let i = 0; i < n; i++) vidrio(v.s - w + i * paso + 0.03, v.s - w + (i + 1) * paso - 0.03, q + 0.07, z0, z1, i);
    if (v.tipo === 'arco') { arco(v.s, z1, w + 0.09, q + 0.05, pintura(color), color); arco(v.s, z1 + 0.03, w - 0.03, q + 0.07, 'vidriera', '#ffffff'); }
  }

  if (f.portico) {
    const { ancho, sale: s1, alto, punta } = f.portico, m = ancho / 2, z = e.piso + alto, vuela = 0.4, baja = (vuela * punta) / m, v = Math.hypot(m + vuela, punta + baja) / MODULO, o1 = s1 + 0.35;
    for (const k of [-1, 1]) {
      const A = p(k * (m + vuela), 0.02, z - baja + 0.1), B = p(k * (m + vuela), o1, z - baja + 0.1), C = p(0, o1, z + punta + 0.1), D = p(0, 0.02, z + punta + 0.1), baje = (q: number[], y: number) => [q[0], q[1], q[2] - y];
      paño(e.techo, e.tinte, A, B, C, D, o1 / MODULO, v); paño('madera', miel, baje(A, 0.07), baje(B, 0.07), baje(C, 0.07), baje(D, 0.07), o1 / MODULO, v);
      paño('madera', miel, baje(B, 0.24), baje(C, 0.24), C, B, v, 0.08);
      caja(miel, k * m - 0.13, k * m + 0.13, s1 - 0.26, s1, e.fondo, z); caja(miel, k * m - 0.09, k * m + 0.09, 0.02, s1 - 0.03, z - 0.24, z - 0.02); // poste y viga hasta la pared
      viga([k * m, z - 0.85], [k * (m - 0.7), z - 0.12], s1 - 0.19, s1 - 0.07, 0.12, miel); // riostra
    }
    caja(miel, -m, m, s1 - 0.21, s1 - 0.05, z - 0.22, z - 0.01); cercha(m, z, punta, s1 - 0.18, s1 - 0.08);
  }
  if (f.toldo) { // la tela inclinada, su volado y los costados
    const { ancho, z, sale: s1, cae, color, rayas } = f.toldo, m = ancho / 2, n = rayas ? Math.max(2, Math.round(ancho / 0.3)) : 1, a = e.piso + z, q = sale(a - cae);
    for (let i = 0; i < n; i++) {
      const [s0, s2] = [-m + (ancho * i) / n, -m + (ancho * (i + 1)) / n], tono = rayas && i % 2 ? rayas : color;
      paño('revoque', tono, p(s0, q + s1, a - cae), p(s2, q + s1, a - cae), p(s2, q + 0.02, a), p(s0, q + 0.02, a), 0.1, 0.3); pared('revoque', tono, [s0, q + s1], [s2, q + s1], a - cae - 0.22, a - cae);
    }
    for (const s of [-m, m]) cara('revoque', color, [p(s, q + 0.02, a - cae), p(s, q + s1, a - cae), p(s, q + 0.02, a)], [[0, 0], [0.3, 0], [0, 0.3]]);
  }
  if (f.letrero) { const { ancho, alto, z, o: q, borde, fondo } = f.letrero; caja(borde ?? OSCURO, -ancho / 2, ancho / 2, q - 0.08, q, e.piso + z, e.piso + z + alto); if (!f.letrero.texto) pared('revoque', fondo, [-ancho / 2 + 0.06, q + 0.015], [ancho / 2 - 0.06, q + 0.015], e.piso + z + 0.06, e.piso + z + alto - 0.06); }
}
const pon = ([s, z]: P2, o: number, base: number): [number, number, number] => [s, o, base + z];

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
