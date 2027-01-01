/**
 * El hipogrifo (medio águila, medio caballo): vuela como la escoba (escoba.ts) y además camina y galopa en tierra.
 * Fácil a propósito. No sabe nada de three.js, así se puede probar solo.
 */
import { Escoba, type MandoEscoba } from './escoba';

export const ANDAR = { paso: 4.5, galope: 13, /** Hasta cuánta agua vadea. */ vado: 0.8 };

export class Hipogrifo extends Escoba {
  /** Si lo montan cerca del piso, se queda parado: despega cuando se lo pidan. */
  override montar(x: number, y: number, z: number, rumbo: number) {
    super.montar(x, y, z, rumbo);
    if (y - this.piso() < 1.5 && !this.hondo(x, z)) { this.enPiso = true; this.sube = undefined; this.y = this.piso(); }
  }
  private hondo(x: number, z: number) { return this.terreno.agua(x, z) - this.terreno.suelo(x, z) > ANDAR.vado && this.terreno.techo(x, z) === -Infinity; }

  override paso(m: MandoEscoba, giro: number, cabeceo: number, dt: number) {
    if (!this.enPiso || m.vertical > 0) { super.paso(m, giro, cabeceo, dt); return; }
    const fx = -Math.sin(giro), fz = -Math.cos(giro), ad = m.adelante < 0 ? m.adelante * 0.4 : m.adelante, co = m.costado * 0.7;
    let dx = fx * ad - fz * co, dz = fz * ad + fx * co; const l = Math.max(1, Math.hypot(dx, dz)), v = m.rapido ? ANDAR.galope : ANDAR.paso, k = 1 - Math.exp(-dt * 6);
    dx /= l; dz /= l; this.vy = 0; this.vx += (dx * v - this.vx) * k; this.vz += (dz * v - this.vz) * k;
    // Ni adentro de una casa ni al agua honda: contra eso resbala por el otro eje
    const puede = (x: number, z: number) => this.terreno.adentro(x, z) && this.terreno.techo(x, z) <= this.y + 1 && !this.hondo(x, z);
    const x = this.x + this.vx * dt, z = this.z + this.vz * dt;
    if (puede(x, z)) { this.x = x; this.z = z; }
    else if (puede(x, this.z)) { this.x = x; this.vz = 0; } else if (puede(this.x, z)) { this.z = z; this.vx = 0; } else this.vx = this.vz = 0;
    const piso = this.piso();
    // Caminando fuera de un techo sale volando, no cae de golpe
    if (piso < this.y - 1.5) { this.enPiso = false; return; }
    this.y = piso;
    // De cara a donde camina (para atrás recula)
    if (Math.hypot(this.vx, this.vz) > 0.3) {
      const s = ad < 0 ? 1 : -1, quiere = Math.atan2(s * this.vx, s * this.vz);
      this.rumbo += Math.atan2(Math.sin(quiere - this.rumbo), Math.cos(quiere - this.rumbo)) * (1 - Math.exp(-dt * 7));
    }
  }
}
