import { ladoDe, type Cara, type Edificio } from './edificios';

/**
 * Un edificio sin terminar: losas y columnas de hormigón a la vista, pisos abiertos, algún paño de ladrillo hueco y los hierros
 * que asoman de las columnas. Con las texturas de los muros, sin materiales nuevos. Se pide con "obra" en el catálogo.
 */
export function armarObra(e: Edificio, cara: Cara) {
  const hormigon = e.color, losa = 0.24, n = e.anillos[0].length / 2, arriba = e.piso + e.pisos * e.alto;
  const paño = (t: string, c: string, A: number[], B: number[], C: number[], D: number[], u: number, v: number) => cara(t, c, [A, B, C, A, C, D], [[0, 0], [u, 0], [u, v], [0, 0], [u, v], [0, v]]);
  const muro = (t: string, c: string, a: number[], b: number[], z0: number, z1: number) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); paño(t, c, [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], L / 3, (z1 - z0) / 3);
  };
  /** Las losas tienen la planta del techo, puesta a otra altura. */
  const planta = (z: number) => {
    for (let i = 0; i < e.tejado.length; i += 9) {
      const p = [0, 3, 6].map((o) => [e.tejado[i + o], e.tejado[i + o + 1], z]);
      cara('revoque', hormigon, p, p.map((q) => [q[0] / 3, q[1] / 3]));
    }
  };
  for (let k = 0; k < n; k++) {
    const l = ladoDe(e, k), L = l.largo, at = (s: number, o: number) => l.p(s, o, 0).slice(0, 2);
    muro('revoque', hormigon, at(0, 0), at(L, 0), e.fondo, e.piso);
    for (let p = 1; p <= e.pisos; p++) muro('revoque', hormigon, at(0, 0.02), at(L, 0.02), e.piso + p * e.alto - losa, e.piso + p * e.alto);
    const paños = Math.max(1, Math.round(L / 3.6)), ancho = L / paños;
    // columnas al ras de cada lado, y entre ellas algunos paños de ladrillo hueco: enteros, a media altura o ninguno
    for (let i = 0; i < paños; i++) {
      for (let p = 0; p < e.pisos; p++) {
        const s = i * ancho, z = e.piso + p * e.alto, cual = (k * 7 + i * 3 + p * 5) % 6, medianera = !e.caras[k];
        const alto = medianera || (p === 0 && cual < 3) ? e.alto - losa : cual === 3 ? e.alto - losa : cual === 4 ? 1.1 : 0;
        if (alto) muro('ladrillo', '#ffffff', at(s + 0.15, -0.1), at(s + ancho - 0.15, -0.1), z, z + alto);
      }
    }
    for (let i = 0; i < paños; i++) {
      const s = Math.min(Math.max(i * ancho, 0.17), L - 0.17);
      const q = [at(s - 0.17, -0.02), at(s + 0.17, -0.02), at(s + 0.17, -0.34), at(s - 0.17, -0.34)];
      q.forEach((a, j) => muro('revoque', hormigon, a, q[(j + 1) % 4], e.piso, arriba));
      // hierros: cuatro varillas apenas abiertas que asoman de la punta
      for (const [ds, o] of [[-0.11, -0.08], [0.11, -0.08], [0.11, -0.28], [-0.11, -0.28]]) {
        const a = l.p(s + ds, o, arriba), b = l.p(s + ds * 1.4, o, arriba + 0.75 + 0.2 * ((i + k) % 3));
        paño('chapa', '#4a3a32', [a[0] - 0.012, a[1], a[2]], [a[0] + 0.012, a[1], a[2]], [b[0] + 0.012, b[1], b[2]], [b[0] - 0.012, b[1], b[2]], 0.01, 0.3);
        paño('chapa', '#4a3a32', [a[0], a[1] - 0.012, a[2]], [a[0], a[1] + 0.012, a[2]], [b[0], b[1] + 0.012, b[2]], [b[0], b[1] - 0.012, b[2]], 0.01, 0.3);
      }
    }
  }
  for (let p = 0; p <= e.pisos; p++) {
    planta(e.piso + p * e.alto);
    if (p) planta(e.piso + p * e.alto - losa);
  }
}
