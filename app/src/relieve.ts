export interface Lago { nombre: string; cota: number; area: number[][][] }
export interface Mundo {
  x0: number; y1: number; paso: number; n: number;
  lagos: Lago[]; rios: number[][][];
  vias: [tipo: number, ancho: number, nombre: string, puntos: number[], clase?: string, puente?: boolean][];
  lugares: [clase: 'cerro' | 'barrio', nombre: string, x: number, y: number, mayor: number][];
}

/** Abre terreno.z ya descomprimido (herramientas/comprimir-terreno.mjs): cada altura es la diferencia con lo que anuncian sus vecinas, primero los bytes bajos y después los altos. */
export function abrirAlturas(b: Uint8Array, n: number): Float32Array {
  const m = n * n, u = new Uint16Array(m), h = new Float32Array(m);
  if (b.length !== m * 2) throw new Error(`terreno.z: ${b.length} bytes, se esperaban ${m * 2}`);
  for (let k = 0; k < m; k++) {
    const z = b[k] | (b[k + m] << 8), izq = k % n ? u[k - 1] : 0, arr = k >= n ? u[k - n] : 0, dia = k % n && k >= n ? u[k - n - 1] : 0;
    u[k] = izq + arr - dia + ((z >> 1) ^ -(z & 1)); h[k] = u[k] / 20;
  }
  return h;
}

/** Alturas en grilla regular. `altura` sigue los mismos triángulos que se dibujan, para no flotar ni hundirse. */
export class Relieve {
  readonly x0: number; readonly z0: number; readonly lado: number;
  private cortes?: CorteCaminos;
  constructor(readonly h: Float32Array, readonly n: number, readonly paso: number, x0: number, y1: number) {
    this.x0 = x0; this.z0 = -y1; this.lado = (n - 1) * paso;
  }
  altura(x: number, z: number): number {
    const { n, h } = this, m = n - 1.001;
    const u = Math.min(m, Math.max(0, (x - this.x0) / this.paso)), v = Math.min(m, Math.max(0, (z - this.z0) / this.paso));
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * n + i;
    const no = h[k], ne = h[k + 1], so = h[k + n], se = h[k + n + 1];
    // Diagonal de NE a SO
    const base = a + b <= 1 ? no + a * (ne - no) + b * (so - no) : se + (1 - a) * (so - se) + (1 - b) * (ne - se);
    return this.cortes?.altura(x, z, base) ?? base;
  }
  /** Activa cortes suaves de calzada en la misma consulta que usan jugadores, objetos y terreno. */
  cortarCaminos(m: Mundo, activo: boolean) { this.cortes = activo ? new CorteCaminos(this, m) : undefined; }
  adentro(x: number, z: number, margen = 0): boolean {
    return x > this.x0 + margen && z > this.z0 + margen && x < this.x0 + this.lado - margen && z < this.z0 + this.lado - margen;
  }
  /** Pendiente (dh/dx, dh/dz) promediada en `d` metros. */
  pendiente(x: number, z: number, d = 6): [number, number] {
    return [(this.altura(x + d, z) - this.altura(x - d, z)) / (2 * d), (this.altura(x, z + d) - this.altura(x, z - d)) / (2 * d)];
  }
}

type TramoCortado = { ax: number; az: number; dx: number; dz: number; largo2: number; medio: number; prioridad: number; perfil: Float32Array; inicio: number; paso: number; ladera: boolean };

/** Perfil de calzada suavizado y consulta espacial por celdas de 250 m. No altera caminos angostos. */
class CorteCaminos {
  private celdas = new Map<string, TramoCortado[]>();
  private static readonly CELDA = 50;
  constructor(r: Relieve, m: Mundo) {
    const meter = (s: TramoCortado) => {
      const x0 = Math.floor((Math.min(s.ax, s.ax + s.dx) - s.medio - 14) / CorteCaminos.CELDA), x1 = Math.floor((Math.max(s.ax, s.ax + s.dx) + s.medio + 14) / CorteCaminos.CELDA);
      const z0 = Math.floor((Math.min(s.az, s.az + s.dz) - s.medio - 14) / CorteCaminos.CELDA), z1 = Math.floor((Math.max(s.az, s.az + s.dz) + s.medio + 14) / CorteCaminos.CELDA);
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { const k = `${x},${z}`, a = this.celdas.get(k) ?? []; a.push(s); this.celdas.set(k, a); }
    };
    for (const via of m.vias) {
      const [, ancho, , p, clase, puente] = via;
      if (!clase || puente || p.length < 4) continue;
      const prioridad = ({ track: 1, unclassified: 2, tertiary: 3, tertiary_link: 3, secondary: 4, secondary_link: 4, primary: 5, primary_link: 5, path: 0.12 } as Record<string, number>)[clase] ?? 0;
      if (!prioridad) continue;
      const puntos: [number, number, number][] = [];
      for (let i = 0; i + 1 < p.length; i += 2) {
        const x = p[i], z = -p[i + 1], previo = puntos.at(-1);
        if (!previo) puntos.push([x, z, 0]);
        else puntos.push([x, z, previo[2] + Math.hypot(x - previo[0], z - previo[1])]);
      }
      if (puntos.length < 2) continue;
      const ds = 12, total = puntos.at(-1)![2], perfil = new Float32Array(Math.ceil(total / ds) + 1);
      const originales = new Float32Array(perfil.length); let k = 0;
      for (let i = 0; i < originales.length; i++) {
        const s = i * ds; while (k + 1 < puntos.length && puntos[k + 1][2] < s) k++;
        const a = puntos[k], b = puntos[Math.min(k + 1, puntos.length - 1)], t = Math.max(0, Math.min(1, (s - a[2]) / Math.max(0.001, b[2] - a[2])));
        originales[i] = r.altura(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
      }
      // Promedio gaussiano de 36 m: limpia los dientes del DEM sin aplanar una ladera entera.
      for (let i = 0; i < perfil.length; i++) { let suma = 0, peso = 0; for (let j = Math.max(0, i - 3); j <= Math.min(perfil.length - 1, i + 3); j++) { const w = Math.exp(-(((j - i) * ds) ** 2) / (2 * 18 ** 2)); suma += originales[j] * w; peso += w; } perfil[i] = suma / peso; }
      for (let i = 0; i + 1 < puntos.length; i++) {
        const a = puntos[i], b = puntos[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], largo2 = dx * dx + dz * dz;
        if (largo2 < 0.01) continue;
        const medio = (clase === 'path' ? Math.max(0.6, ancho / 2) : Math.max(1.5, ancho / 2));
        const ladera = Math.abs(r.altura((a[0] + b[0]) / 2 - dz / Math.sqrt(largo2) * 10, (a[1] + b[1]) / 2 + dx / Math.sqrt(largo2) * 10) - r.altura((a[0] + b[0]) / 2 + dz / Math.sqrt(largo2) * 10, (a[1] + b[1]) / 2 - dx / Math.sqrt(largo2) * 10)) > 0.45;
        const s: TramoCortado = { ax: a[0], az: a[1], dx, dz, largo2, medio, prioridad, perfil, inicio: a[2], paso: ds, ladera }; meter(s);
      }
    }
  }
  altura(x: number, z: number, base: number) {
    const k = `${Math.floor(x / CorteCaminos.CELDA)},${Math.floor(z / CorteCaminos.CELDA)}`, lista = this.celdas.get(k); if (!lista) return base;
    let mejor = base, cambio = 0, prioridadMejor = 0;
    for (const s of lista) {
      if (!s.ladera) continue;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.largo2)), px = s.ax + t * s.dx, pz = s.az + t * s.dz, d = Math.hypot(x - px, z - pz);
      const ancho = s.medio, borde = ancho + 12; if (d >= borde) continue;
      const u = (s.inicio + t * Math.sqrt(s.largo2)) / s.paso, i = Math.min(s.perfil.length - 2, Math.max(0, Math.floor(u))), f = u - i, calzada = s.perfil[i] * (1 - f) + s.perfil[i + 1] * f;
      const q = d <= ancho ? 1 : 1 - (3 * ((d - ancho) / 12) ** 2 - 2 * ((d - ancho) / 12) ** 3);
      const bruto = (calzada - base) * q, delta = s.prioridad < 1 ? Math.max(-0.15, Math.min(0.15, bruto)) : bruto;
      if (s.prioridad > prioridadMejor || (s.prioridad === prioridadMejor && Math.abs(delta) > Math.abs(cambio))) { prioridadMejor = s.prioridad; cambio = delta; mejor = base + delta; }
    }
    return mejor;
  }
}

export function dentroDe(anillos: number[][], x: number, y: number): boolean {
  let s = false;
  for (const a of anillos)
    for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2)
      if (a[i + 1] > y !== a[j + 1] > y && x < ((a[j] - a[i]) * (y - a[i + 1])) / (a[j + 1] - a[i + 1]) + a[i]) s = !s;
  return s;
}

/** Cota del agua en un punto, o -Infinity si no hay lago. */
export function cotaAgua(lagos: Lago[], x: number, z: number): number {
  for (const l of lagos) for (const p of l.area) if (dentroDe(p, x, -z)) return l.cota;
  return -Infinity;
}

/** Punto más cercano sobre una calle asfaltada, mirando a lo largo de ella hacia el lago (oeste). */
export function calleCercana(m: Mundo, x: number, z: number) {
  let mejor = Infinity, r = { x, z, giro: Math.PI / 2 };
  for (const [tipo, ancho, , p] of m.vias) {
    if (tipo !== 0 || ancho < 5) continue;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = -p[i + 1], dx = p[i + 2] - ax, dz = -p[i + 3] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d >= mejor) continue;
      mejor = d; const s = dx > 0 ? -1 : 1;
      r = { x: ax + dx * t, z: az + dz * t, giro: Math.atan2(-dx * s, -dz * s) };
    }
  }
  return r;
}
