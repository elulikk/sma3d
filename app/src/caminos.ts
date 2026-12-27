import type { Relieve } from './relieve';

/** datos/caminos.json (herramientas/14_caminos.py): el perfil de cada camino de montaña, ya alisado y empalmado con los que cruza. */
export interface DatosCaminos { tramos: [medio: number, puntos: number[]][] }

/** En cuántas partes se divide cada celda del relieve (20 m) por donde pasa un corte: triángulos de 1,25 m. */
export const PARTES = 16;
const BANQUINA = 1.3; // metros planos a cada lado de la calzada: sin eso, los triángulos del talud se comen el borde
const CAMPOS = 13; // por tramo: ax, az, dx, dz, largo², medio ancho, y dos valores (inicio y cambio) de altura, alcance y cuesta; el último, el alcance mayor
const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * El corte de los caminos en la ladera: calzada plana a lo ancho, cavada arriba y rellena abajo. Sin three.js, así se prueba solo.
 * Afuera de las celdas que toca un camino no cambia nada, ni cuesta: es mirar un número.
 */
export class Cortes {
  /** Por celda del relieve, su número de celda cortada; 0 si no la toca ningún camino. */
  readonly cual: Uint32Array;
  readonly celdas: number;
  private s: Float32Array; private desde: Uint32Array; private lista: Uint32Array;
  /** Lo que dejó la última cuenta de `en`: cuánto manda el corte (0 a 1) y cuánta tierra asoma (positivo cavado, negativo relleno). */
  influencia = 0; tierra = 0;

  constructor(r: Relieve, d: DatosCaminos) {
    const { n, paso } = r, s: number[] = [];
    for (const [medio, p] of d.tramos) for (let k = 0, x = 0, z = 0, y = 0; k < p.length; k += 5) {
      const ax = x, az = z, ay = y; x += p[k] / 10; z -= p[k + 1] / 10; y += p[k + 2] / 100;
      if (!k) continue;
      const dx = x - ax, dz = z - az, l = dx * dx + dz * dz, R0 = p[k - 2] / 10, R1 = p[k + 3] / 10, c0 = p[k - 1] / 100;
      if (l > 1e-4 && Math.max(R0, R1) > 0) s.push(ax, az, dx, dz, l, medio / 10 + BANQUINA, ay, y - ay, R0, R1 - R0, c0, p[k + 4] / 100 - c0, Math.max(R0, R1));
    }
    this.s = Float32Array.from(s); this.cual = new Uint32Array(n * n);
    const toca: number[] = []; let celdas = 0; // de a pares: celda, tramo
    for (let q = 0; q < s.length; q += CAMPOS) {
      const hasta = s[q + 5] + s[q + 12], cel = (v: number, o: number) => Math.min(n - 2, Math.max(0, Math.floor((v - o) / paso)));
      const x0 = Math.min(s[q], s[q] + s[q + 2]) - hasta, x1 = Math.max(s[q], s[q] + s[q + 2]) + hasta, z0 = Math.min(s[q + 1], s[q + 1] + s[q + 3]) - hasta, z1 = Math.max(s[q + 1], s[q + 1] + s[q + 3]) + hasta;
      for (let j = cel(z0, r.z0); j <= cel(z1, r.z0); j++) for (let i = cel(x0, r.x0); i <= cel(x1, r.x0); i++) {
        const cx = r.x0 + (i + 0.5) * paso - s[q], cz = r.z0 + (j + 0.5) * paso - s[q + 1], t = Math.min(1, Math.max(0, (cx * s[q + 2] + cz * s[q + 3]) / s[q + 4]));
        if (Math.hypot(cx - s[q + 2] * t, cz - s[q + 3] * t) > hasta + paso * 0.71) continue;
        const k = j * n + i; toca.push((this.cual[k] ||= ++celdas), q);
      }
    }
    this.celdas = celdas; this.desde = new Uint32Array(celdas + 2); this.lista = new Uint32Array(toca.length / 2);
    for (let k = 0; k < toca.length; k += 2) this.desde[toca[k] + 1]++;
    for (let k = 1; k < this.desde.length; k++) this.desde[k] += this.desde[k - 1];
    const o = this.desde.slice(); for (let k = 0; k < toca.length; k += 2) this.lista[o[toca[k]]++] = toca[k + 1];
  }

  /**
   * Altura con el corte en un punto de la celda cortada `c`; `base`, la del relieve sin cortar.
   * Cada tramo dice cuánto movería el terreno, y pesan más los que están más cerca: así cruces y zigzags empalman sin escalones.
   */
  en(c: number, x: number, z: number, base: number): number {
    const { s, lista } = this; let suma = 0, pesos = 0, manda = 0;
    for (let k = this.desde[c]; k < this.desde[c + 1]; k++) {
      const q = lista[k], px = x - s[q], pz = z - s[q + 1], corre = (px * s[q + 2] + pz * s[q + 3]) / s[q + 4], t = Math.min(1, Math.max(0, corre));
      const ex = px - s[q + 2] * t, ez = pz - s[q + 3] * t, d = Math.sqrt(ex * ex + ez * ez), a = s[q + 5], R = s[q + 8] + s[q + 9] * t, e = d - a;
      if (e >= R || R <= 0) continue;
      // Pasada la punta, la altura sigue con la misma pendiente (hasta un medio ancho): si se quedara en la de la punta, el pedazo vecino tiraría del piso y en las subidas quedaría ondulado
      const mas = a / Math.sqrt(s[q + 4]), y = s[q + 6] + s[q + 7] * Math.min(1 + mas, Math.max(-mas, corre)), cuesta = s[q + 10] + s[q + 11] * t, vale = suave(1, 3.5, R) * suave(0.04, 0.1, cuesta), f = e > 0 ? 1 - suave(R * 0.6, R, e) : 1;
      // La calzada es plana y en el borde la ladera quiebra: el talud sube bien parado hasta encontrarla. Para abajo, el relleno se tiende un poco más
      const hasta = e <= 0 ? y : base > y ? Math.min(base, y + e * (1.7 + 0.9 * cuesta)) : Math.max(base, y - e * (0.9 + cuesta));
      const u = (d * d) / (a * a) + 0.05, fuera = e > 0 ? e * e * 9 : 0, w = f / (u * u * (1 + fuera)); // sobre la calzada, casi nada de los vecinos
      suma += w * (hasta - base) * f * vale; pesos += w; manda = Math.max(manda, vale * (1 - suave(0, 2.5, e)));
    }
    const mueve = pesos > 0 ? suma / pesos : 0, m = Math.abs(mueve);
    this.influencia = Math.max(manda, suave(0.03, 0.3, m)); this.tierra = Math.max(manda * 0.75, suave(0.08, 0.5, m)) * (mueve > 0 ? -1 : 1);
    return base + mueve;
  }
}
