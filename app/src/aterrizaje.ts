import { OJOS, type Jugador } from './jugador';

const PARADO = OJOS.caminar, GOLPE = 1.45, GRAVEDAD = 45, VUELCO = 0.2, PASOS = 40, suave = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
type Punto = [number, number, number];

/** Del vuelo a pie, de un solo golpe: se tira en picada a la velocidad que traía, sin frenar nunca, clava la rodilla y la cámara entra en los ojos. */
export class Aterrizaje {
  /** Segundos desde que tocó el piso; negativo mientras cae. */ golpe = -1;
  /** Qué tan fuerte pega, de 0,6 (desde quieto y bajito) a 1,6. */ fuerza = 0.6;
  private t = 0; private dura: number; private v0: number; private a: number; private curva: Punto[] = []; private largo: number[] = [0];
  private x = 0; private y = 0; private z = 0;
  constructor(j: Jugador) {
    const { x: vx, y: vy, z: vz } = j.velocidad, plano = Math.hypot(vx, vz), v = Math.hypot(vx, vy, vz), alto = Math.max(0, j.y - j.suelo());
    // Cae hacia adelante: más lejos cuanto más rápido y más alto venía. Si adelante sube el cerro, más cerca.
    let d = plano > 1 ? Math.min(plano * 0.6, alto * 0.8, 200) : 0, fin = j.claro(j.x + (d ? (vx / plano) * d : 0), j.z + (d ? (vz / plano) * d : 0));
    while (d > 1 && fin.y + PARADO > j.y - alto * 0.4) { d /= 2; fin = j.claro(j.x + (vx / plano) * d, j.z + (vz / plano) * d); }
    // Curva: sale en la dirección en que volaba y termina casi vertical
    const P: Punto = [j.x, j.y, j.z], F: Punto = [fin.x, fin.y + PARADO, fin.z];
    const Q: Punto = [j.x + (d ? (vx / plano) * d : 0), Math.max(F[1] + (P[1] - F[1]) * 0.35, P[1] + (d ? Math.min(0, vy / plano) * d : 0)), j.z + (d ? (vz / plano) * d : 0)];
    for (let i = 0; i <= PASOS; i++) {
      const s = i / PASOS, p = P.map((c, k) => (1 - s) * (1 - s) * c + 2 * s * (1 - s) * Q[k] + s * s * F[k]) as Punto; this.curva.push(p);
      if (i) { const q = this.curva[i - 1]; this.largo.push(this.largo[i - 1] + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); }
    }
    // Arranca a la velocidad que traía y solo acelera; desde muy arriba, lo necesario para no tardar más de dos segundos y pico
    const L = this.largo[PASOS], tope = 1.5 + Math.min(1, L / 1500);
    this.v0 = Math.max(v, 12); this.a = Math.max(GRAVEDAD, (2 * (L - this.v0 * tope)) / (tope * tope));
    this.dura = (Math.sqrt(this.v0 * this.v0 + 2 * this.a * L) - this.v0) / this.a;
    this.x = j.x; this.y = j.y; this.z = j.z;
  }
  /** Si lo movieron desde afuera (mapa, cambio de modo), ya no vale. */
  vale(j: Jugador) { return j.modo === 'volar' && Math.hypot(j.x - this.x, j.y - this.y, j.z - this.z) < 0.01; }
  /** Avanza y deja al jugador en su lugar; devuelve true cuando terminó y ya se puede caminar. */
  paso(j: Jugador, dt: number): boolean {
    this.t += dt; j.inclinacion *= Math.exp(-dt * 6);
    if (this.golpe < 0) {
      const t = Math.min(this.t, this.dura), s = this.v0 * t + (this.a * t * t) / 2, { curva, largo } = this; j.vel = this.v0 + this.a * t;
      let i = 1; while (i < PASOS && largo[i] < s) i++;
      const A = curva[i - 1], B = curva[i], k = this.t >= this.dura ? 1 : Math.min(1, (s - largo[i - 1]) / Math.max(1e-6, largo[i] - largo[i - 1]));
      j.x = A[0] + (B[0] - A[0]) * k; j.z = A[2] + (B[2] - A[2]) * k; j.y = Math.max(A[1] + (B[1] - A[1]) * k, j.suelo() + PARADO);
      const baja = Math.max(-1.05, Math.atan2(B[1] - A[1], Math.hypot(B[0] - A[0], B[2] - A[2]))); // se ve venir el piso
      j.cabeceo += (Math.min(j.cabeceo, baja) - j.cabeceo) * (1 - Math.exp(-dt * 6));
      if (this.t >= this.dura) { this.golpe = 0; this.fuerza = Math.min(1.6, Math.max(0.6, j.vel / 110)); j.vel = 0; }
    } else { this.golpe += dt; j.vel = 0; j.cabeceo += (-0.13 - j.cabeceo) * (1 - Math.exp(-dt * 7)); }
    this.x = j.x; this.y = j.y; this.z = j.z;
    return this.golpe >= GOLPE;
  }
  /** Lo último antes de tocar, cuando gira para caer con los pies: de 1 a 0. Antes vale 1. */
  get resta() { return this.golpe >= 0 ? 0 : Math.min(1, (this.dura - this.t) / VUELCO); }
  /** Parte de la distancia de la cámara: 1 = atrás del traje, 0 = en los ojos. */
  get lejos() { return 1 - suave((this.golpe - 0.75) / (GOLPE - 0.8)); }
  /** Sacudón de la cámara: metros de costado y para arriba, y radianes de giro. */
  get temblor(): Punto {
    if (this.golpe < 0) return [0, 0, 0];
    const g = this.golpe, k = this.fuerza * Math.exp(-g * 5.5); return [0.13 * k * Math.sin(g * 61 + 1), -0.24 * k * Math.cos(g * 47), 0.03 * k * Math.sin(g * 53)];
  }
}
