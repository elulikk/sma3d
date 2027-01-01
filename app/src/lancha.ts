import type { Mando } from './auto';

/*
 * La física de la lancha, fácil a propósito y nada realista: acelera enseguida, dobla hasta quieta, derrapa un poco y contra la costa rebota sin
 * romperse. No sabe nada de three.js, así se puede probar sola; lo que se ve y se oye está en lanchaVista.ts.
 */
export const LANCHA = { /** m/s. */ punta: 20, turbo: 33, atras: 5 };
/** Los puntos del casco que no pueden tocar tierra: [hacia la proa, hacia la derecha], en metros. */
export const CASCO: [number, number][] = [[2.45, 0], [1.7, -0.85], [1.7, 0.85], [0, -1.15], [0, 1.15], [-2.45, -1], [-2.45, 0], [-2.45, 1]];
export interface Lugar { x: number; z: number; giro: number }
const hacia = (v: number, meta: number, paso: number) => (v < meta ? Math.min(meta, v + paso) : Math.max(meta, v - paso));

export class Lancha {
  x = 0; y = 0; z = 0; giro = 0; vx = 0; vz = 0; vira = 0; cabeceo = 0; rolido = 0; gas = 0;
  /** Para el tablero y la cámara, que la leen como a un auto (autoVista.ts). */ marcha: 1 | -1 = 1; vueltas = 0;
  /** Fuerza del golpe de este cuadro contra la costa, de 0 a 1. */ choque = 0;
  readonly ficha = { camara: { distancia: 8.5, mira: 1.2, capot: [-0.95, 1.45] as [number, number] }, motor: { corte: 1 } };
  readonly ruedas = [{ superficie: 'asfalto' }];
  private t = 0;
  /** `navega`: si en ese punto hay agua suficiente y nada en el medio. `cota`: la del lago. */
  constructor(private navega: (x: number, z: number) => boolean, readonly cota: number) { this.y = cota; }

  get vel() { return Math.hypot(this.vx, this.vz); }
  /** Velocidad hacia la proa; negativa, para atrás. */ get avance() { return -this.vx * Math.sin(this.giro) - this.vz * Math.cos(this.giro); }
  punto(largo: number, lado: number): [number, number] { const s = Math.sin(this.giro), c = Math.cos(this.giro); return [this.x - s * largo + c * lado, this.z - c * largo - s * lado]; }

  /** Si con la proa hacia `giro` el casco entero queda en el agua. */
  entra(x: number, z: number, giro: number) {
    const s = Math.sin(giro), c = Math.cos(giro);
    return CASCO.every(([l, d]) => this.navega(x - s * l + c * d, z - c * l - s * d));
  }

  poner(x: number, z: number, giro: number) { this.x = x; this.z = z; this.giro = giro; this.vx = this.vz = this.vira = this.cabeceo = this.rolido = this.gas = this.vueltas = this.choque = 0; this.y = this.cota; }

  /** El lugar más cercano donde entra, con la proa hacia donde haya más agua por delante; null si en `radio` metros no hay. */
  buscar(x: number, z: number, radio: number): Lugar | null {
    for (let d = 0; d <= radio; d += d < 40 ? 2 : 8)
      for (let k = 0; k < (d ? 24 : 1); k++) {
        const X = x + Math.cos(k * 0.2618) * d, Z = z + Math.sin(k * 0.2618) * d; if (!this.navega(X, Z)) continue;
        let mejor: Lugar | null = null, largo = -1;
        for (let i = 0; i < 16; i++) {
          const giro = i * 0.3927; if (!this.entra(X, Z, giro)) continue;
          let libre = 0; while (libre < 60 && this.navega(X - Math.sin(giro) * (libre + 4), Z - Math.cos(giro) * (libre + 4))) libre += 4;
          if (libre > largo) { largo = libre; mejor = { x: X, z: Z, giro }; }
        }
        if (mejor) return mejor;
      }
    return null;
  }

  paso(m: Mando, dt: number) {
    const s = Math.sin(this.giro), c = Math.cos(this.giro); let avance = this.avance, costado = this.vx * c - this.vz * s;
    this.gas = m.gas; this.marcha = m.freno > 0.1 && avance < 0.5 ? -1 : 1;
    if (m.mano) avance = hacia(avance, 0, 16 * dt);
    else if (m.freno > 0.1) avance = avance > 0.3 ? hacia(avance, 0, 13 * m.freno * dt) : hacia(avance, -LANCHA.atras * m.freno, 4 * dt);
    else if (m.gas > 0.05) { const meta = (m.rapido ? LANCHA.turbo : LANCHA.punta) * m.gas; avance = hacia(avance, meta, (avance > meta ? 5 : m.rapido ? 12 : 8) * dt); }
    else avance *= Math.exp(-dt * 0.55); // soltando, sigue de largo un buen rato
    costado *= Math.exp(-dt * 2.6);
    this.vx = -s * avance + c * costado; this.vz = -c * avance - s * costado;
    // Dobla hasta quieta, como con un motor de proa; para atrás, al revés, como el auto
    const dobla = -m.volante * (0.85 + 0.55 * Math.min(1, Math.abs(avance) / 8)) * (1 - 0.35 * Math.min(1, Math.max(0, avance - 20) / 13)) * (avance < -0.5 ? -1 : 1);
    this.vira += (dobla - this.vira) * (1 - Math.exp(-dt * 5));
    this.choque = 0; this.girar(this.giro + this.vira * dt); this.avanzar(this.vx * dt, this.vz * dt); this.flotar(dt);
  }

  /** Gira; si así el casco se mete en la costa, se corre un poco para hacerse lugar, y si no hay cómo, no gira. */
  private girar(giro: number) {
    if (this.entra(this.x, this.z, giro)) { this.giro = giro; return; }
    for (const d of [0.12, 0.35]) for (let k = 0; k < 8; k++) { const x = this.x + Math.cos(k * 0.785) * d, z = this.z + Math.sin(k * 0.785) * d; if (this.entra(x, z, giro)) { this.x = x; this.z = z; this.giro = giro; return; } }
    this.vira = 0;
  }

  /** De a medio metro, para no saltarse un muelle; contra algo resbala por el costado y, de frente, rebota. */
  private avanzar(dx: number, dz: number) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.5));
    for (let i = 0; i < n; i++) {
      const x = this.x + dx / n, z = this.z + dz / n;
      if (this.entra(x, z, this.giro)) { this.x = x; this.z = z; continue; }
      const fuerza = Math.min(1, this.vel / 22);
      if (this.entra(x, this.z, this.giro) && Math.abs(dx) > Math.abs(dz) * 0.35) { this.x = x; this.vz *= -0.2; this.vx *= 0.93; }
      else if (this.entra(this.x, z, this.giro) && Math.abs(dz) > Math.abs(dx) * 0.35) { this.z = z; this.vx *= -0.2; this.vz *= 0.93; }
      else { this.vx *= -0.3; this.vz *= -0.3; }
      this.choque = fuerza; return;
    }
  }

  /** El vaivén del agua, la trompa que se levanta al arrancar y el ladeo en las curvas. También quieta. */
  flotar(dt: number) {
    this.t += dt; const v = Math.max(0, this.avance), corre = Math.min(1, v / 14), k = 1 - Math.exp(-dt * 4);
    this.vueltas = Math.min(1, this.vel / LANCHA.turbo);
    const trompa = (v < 9 ? 0.1 * (v / 9) : 0.1 - 0.06 * Math.min(1, (v - 9) / 10)) + Math.sin(this.t * 1.7) * 0.012 * (1 - corre);
    this.cabeceo += (trompa - this.cabeceo) * k;
    this.rolido += (Math.max(-0.2, Math.min(0.2, this.vira * v * 0.012)) + Math.sin(this.t * 1.13) * 0.018 * (1 - corre) - this.rolido) * k;
    // La popa no se hunde al levantar la trompa; y ligero va dando saltitos
    this.y = this.cota + Math.max(0, this.cabeceo) * 2.3 + Math.sin(this.t * 2.1) * 0.03 * (1 - corre) + Math.abs(Math.sin(this.t * 6.5)) * 0.05 * Math.min(1, v / 25);
  }
}
