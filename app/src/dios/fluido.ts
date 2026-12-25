/** La lava como fluido espeso sobre una grilla: no sabe nada de three.js. Cada celda guarda cuánto hay (metros) y qué tan caliente está (1 recién salida, SOLIDA ya es roca). */
export const SOLIDA = 0.22;
const EMPUJE = 10, TOPE = 16, FRIO = 0.009, PELICULA = 0.03;
/** Los ocho vecinos: hacia dónde, a qué distancia y con cuánto ancho de paso. */
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], LEJOS = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2], ANCHO = [0.6, 0.6, 0.6, 0.6, 0.28, 0.28, 0.28, 0.28];

export class Fluido {
  /** El terreno sin lava, y el piso por el que corre: sube cuando la lava se endurece. */ readonly base: Float32Array; readonly suelo: Float32Array;
  readonly h: Float32Array; readonly t: Float32Array; /** Lo que se ve encendido. */ readonly brillo: Float32Array; readonly vx: Float32Array; readonly vz: Float32Array;
  /** Celdas que alguna vez tuvieron lava, y las que la recibieron desde la última vez que se miró. */ readonly mojada: Uint8Array; nuevas: number[] = [];
  /** Metros cúbicos que se fueron por el borde. */ fuera = 0; /** Celdas que todavía corren. */ activas = 0;
  /** Lo ocupado: columnas y filas. */ caja = { i0: 1e9, i1: -1, j0: 1e9, j1: -1 };
  private nivel: Float32Array; private dh: Float32Array; private de: Float32Array;
  constructor(readonly x0: number, readonly z0: number, readonly n: number, readonly lado: number) {
    const f = () => new Float32Array(n * n); this.base = f(); this.suelo = f(); this.h = f(); this.t = f(); this.brillo = f(); this.vx = f(); this.vz = f(); this.dh = f(); this.de = f(); this.nivel = f().fill(-1e9); this.mojada = new Uint8Array(n * n);
  }
  /** Apoya una celda en el terreno, sin lava. `agua`: hasta dónde llega el lago ahí. */
  apoyar(k: number, alto: number, agua = -1e9) { this.base[k] = this.suelo[k] = alto; this.nivel[k] = agua; this.h[k] = this.t[k] = this.brillo[k] = this.vx[k] = this.vz[k] = 0; }
  x(k: number) { return this.x0 + (k % this.n) * this.lado; }
  z(k: number) { return this.z0 + Math.floor(k / this.n) * this.lado; }
  celda(x: number, z: number) { const i = Math.round((x - this.x0) / this.lado), j = Math.round((z - this.z0) / this.lado); return i < 0 || j < 0 || i >= this.n || j >= this.n ? -1 : j * this.n + i; }
  /** Las celdas de un círculo. */
  *en(x: number, z: number, r: number) {
    const { n, lado } = this, a = Math.max(0, Math.ceil((x - r - this.x0) / lado)), b = Math.min(n - 1, Math.floor((x + r - this.x0) / lado)), c = Math.max(0, Math.ceil((z - r - this.z0) / lado)), d = Math.min(n - 1, Math.floor((z + r - this.z0) / lado));
    for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (Math.hypot(this.x0 + i * lado - x, this.z0 + j * lado - z) <= r) yield j * n + i;
  }
  /** Metros de lava, líquida y ya dura, en un punto. */
  espesor(x: number, z: number) {
    const u = (x - this.x0) / this.lado, v = (z - this.z0) / this.lado, i = Math.floor(u), j = Math.floor(v), { i0, i1, j0, j1 } = this.caja; if (i < i0 - 1 || i > i1 || j < j0 - 1 || j > j1 || i < 0 || j < 0 || i >= this.n - 1 || j >= this.n - 1) return 0;
    const k = j * this.n + i, a = u - i, b = v - j; return (this.alto(k) * (1 - a) + this.alto(k + 1) * a) * (1 - b) + (this.alto(k + this.n) * (1 - a) + this.alto(k + this.n + 1) * a) * b;
  }
  alto(k: number) { return this.suelo[k] - this.base[k] + this.h[k]; }
  get volumen() { let v = 0; for (let k = 0; k < this.h.length; k++) v += this.alto(k); return v * this.lado * this.lado; }

  /** Sale lava nueva: `v` metros cúbicos repartidos alrededor de un punto. */
  echar(x: number, z: number, v: number) {
    const c = this.celda(x, z), { n } = this; if (c < 0) return; const i = c % n, j = (c - i) / n; if (i < 2 || j < 2 || i > n - 3 || j > n - 3) return;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = c + b * n + a, m = ((v / (this.lado * this.lado)) * (a && b ? 1 : a || b ? 2 : 4)) / 16; this.t[k] = (this.t[k] * this.h[k] + m) / (this.h[k] + m || 1); this.h[k] += m; }
    this.abarcar(i - 1, j - 1); this.abarcar(i + 1, j + 1);
  }
  private abarcar(i: number, j: number) { const c = this.caja; if (i < c.i0) c.i0 = i; if (i > c.i1) c.i1 = i; if (j < c.j0) c.j0 = j; if (j > c.j1) c.j1 = j; }

  /** Avanza un rato: corre hacia donde la superficie baja, tanto más rápido cuanto más honda, empinada y caliente. Fría aguanta sin moverse, hasta que se junta bastante. */
  paso(dt: number) {
    const { n, lado, h, t, suelo, dh, de, vx, vz, caja, nivel, brillo } = this; if (caja.i1 < 0) return;
    const i0 = Math.max(1, caja.i0), i1 = Math.min(n - 2, caja.i1), j0 = Math.max(1, caja.j0), j1 = Math.min(n - 2, caja.j1), va = [0, 0, 0, 0, 0, 0, 0, 0]; this.activas = 0;
    for (let j = j0; j <= j1; j++) for (let k = j * n + i0, i = i0; i <= i1; i++, k++) {
      const hk = h[k], tk = t[k]; if (hk < PELICULA || tk < SOLIDA) continue; this.activas++;
      const s = suelo[k] + hk, vivo = (tk - SOLIDA) / (1 - SOLIDA), corre = EMPUJE * (0.06 + 0.94 * vivo * vivo), aguanta = 0.03 + 0.3 * (1 - vivo) ** 2; let sale = 0, ux = 0, uz = 0;
      for (let q = 0; q < 8; q++) {
        va[q] = 0; const dx = DX[q], dz = DZ[q], d = LEJOS[q], ancho = ANCHO[q], o = k + dz * n + dx, ds = s - suelo[o] - h[o]; if (ds <= 0) continue;
        const cuesta = ds / (d * lado), libre = hk - aguanta / cuesta; if (libre <= 0) continue;
        const u = Math.min(TOPE, corre * libre * libre * cuesta), v = Math.min((u * hk * ancho * dt) / lado, ds * 0.11); va[q] = v; sale += v; ux += (u * dx * ancho) / d; uz += (u * dz * ancho) / d;
      }
      vx[k] += (ux - vx[k]) * 0.12; vz[k] += (uz - vz[k]) * 0.12; if (!sale) continue; const m = Math.min(1, (hk * 0.5) / sale);
      for (let q = 0; q < 8; q++) if (va[q]) { const v = va[q] * m, i2 = i + DX[q], j2 = j + DZ[q], o = j2 * n + i2; dh[k] -= v; de[k] -= v * tk; dh[o] += v; de[o] += v * tk; if (h[o] === 0) this.abarcar(i2, j2); }
    }
    const A = lado * lado; for (let j = Math.max(0, j0 - 1); j <= j1 + 1; j++) for (let k = j * n + i0 - 1, i = i0 - 1; i <= i1 + 1; i++, k++) {
      const m = h[k] + dh[k]; if (m > 0) {
        if (i === 0 || j === 0 || i === n - 1 || j === n - 1) { this.fuera += m * A; h[k] = t[k] = dh[k] = de[k] = 0; continue; } // se va de la grilla
        let c = (h[k] * t[k] + de[k]) / m; h[k] = m; c -= ((FRIO * dt) / Math.max(m, 0.4)) * (suelo[k] + m < nivel[k] ? 14 : 1); if (c < SOLIDA) { suelo[k] += m; h[k] = 0; c = 0; } t[k] = c; // se hizo roca: la próxima corre por encima
        if (!this.mojada[k] && this.alto(k) > 0.25) { this.mojada[k] = 1; this.nuevas.push(k); }
      }
      dh[k] = de[k] = 0; const b = h[k] > 0 ? t[k] * Math.min(1, h[k] / 0.6) : 0; brillo[k] += (b - brillo[k]) * Math.min(1, dt * (b > brillo[k] ? 2 : 0.09)); if (!h[k]) { vx[k] *= 0.9; vz[k] *= 0.9; }
    }
  }
}
