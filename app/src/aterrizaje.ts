import type { Jugador } from './jugador';

const PARADO = 1.7, GOLPE = 1.45, suave = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** Del vuelo a pie, de un solo golpe: cae cada vez más rápido, clava la rodilla y la cámara entra en los ojos. */
export class Aterrizaje {
  /** Segundos desde que tocó el piso; negativo mientras cae. */ golpe = -1;
  private t = 0; private x0: number; private y0: number; private z0: number; private cab: number; private dura: number;
  private x: number; private y: number; private z: number; private fin: { x: number; y: number; z: number };
  constructor(j: Jugador) {
    this.fin = j.dondeCaer(); this.x = this.x0 = j.x; this.y = this.y0 = j.y; this.z = this.z0 = j.z; this.cab = j.cabeceo;
    this.dura = Math.min(3, Math.max(0.7, 0.45 + Math.sqrt(Math.max(0, j.y - this.fin.y)) * 0.11));
  }
  /** Si lo movieron desde afuera (mapa, cambio de modo), ya no vale. */
  vale(j: Jugador) { return j.modo === 'volar' && Math.hypot(j.x - this.x, j.y - this.y, j.z - this.z) < 0.01; }
  /** Avanza y deja al jugador en su lugar; devuelve true cuando terminó y ya se puede caminar. */
  paso(j: Jugador, dt: number): boolean {
    this.t += dt;
    if (this.golpe < 0) {
      const s = Math.min(1, this.t / this.dura), h = suave(s), { x, z } = this.fin, y = this.fin.y + PARADO, antes = j.y;
      j.x = this.x0 + (x - this.x0) * h; j.z = this.z0 + (z - this.z0) * h; j.y = y + (this.y0 - y) * (1 - s * s);
      j.cabeceo = this.cab + (-0.13 - this.cab) * h; j.inclinacion *= Math.exp(-dt * 6); j.vel = Math.abs(antes - j.y) / dt;
      if (s === 1) { this.golpe = 0; j.vel = 0; }
    } else { this.golpe += dt; j.vel = 0; }
    this.x = j.x; this.y = j.y; this.z = j.z;
    return this.golpe >= GOLPE;
  }
  /** Cuánto falta para tocar el piso, de 1 a 0. */
  get resta() { return this.golpe >= 0 ? 0 : 1 - Math.min(1, this.t / this.dura); }
  /** Parte de la distancia de la cámara: 1 = atrás del traje, 0 = en los ojos. */
  get lejos() { return 1 - suave((this.golpe - 0.75) / (GOLPE - 0.8)); }
  /** Metros que tiembla la cámara. */
  get temblor() { return this.golpe < 0 ? 0 : 0.09 * Math.exp(-this.golpe * 7) * Math.sin(this.golpe * 70); }
}
