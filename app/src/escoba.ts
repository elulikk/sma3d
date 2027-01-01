/**
 * Volar en escoba: se monta, despega sola, va para donde se mira y se posa en el piso o en un techo.
 * Fácil a propósito, nada realista. No sabe nada de three.js, así se puede probar solo.
 */
export interface MandoEscoba { adelante: number; costado: number; vertical: number; rapido: boolean }
export interface Terreno {
  /** Piso, sin contar el agua. */ suelo(x: number, z: number): number; /** Altura del agua ahí; -Infinity si no hay. */ agua(x: number, z: number): number;
  /** Por dónde hay que pasar por encima de lo que haya (techo de un edificio); -Infinity si no hay nada. */ techo(x: number, z: number): number;
  adentro(x: number, z: number): boolean;
}

export const VUELO = { vel: 18, rapido: 45, /** Metros que sube sola al montarse. */ despegue: 3, sube: 5, /** Sobre el agua no se moja los pies. */ agua: 0.6 };

export class Escoba {
  x = 0; y = 0; z = 0; /** `y`: donde quedan los pies parado en el piso. */ vx = 0; vy = 0; vz = 0;
  /** Hacia dónde apunta, con la misma medida que `Jugador.giro`. */ rumbo = 0;
  enPiso = false; /** Bajando sola hasta posarse. */ bajando = false; protected sube?: number;

  constructor(protected terreno: Terreno) {}

  get vel() { return Math.hypot(this.vx, this.vy, this.vz); }
  protected sobreAgua(x: number, z: number) { return this.terreno.agua(x, z) > this.terreno.suelo(x, z) + 0.05; }
  /** Lo más bajo que puede ir en un punto. */
  piso(x = this.x, z = this.z) {
    const t = this.terreno, s = t.suelo(x, z);
    return Math.max(s, this.sobreAgua(x, z) ? t.agua(x, z) + VUELO.agua : s, t.techo(x, z));
  }
  /** Metros sobre lo que tiene abajo. */ get alto() { return Math.max(0, this.y - this.piso()); }

  /** Se monta acá, con los pies a la altura `y`. Si está cerca del piso, despega. */
  montar(x: number, y: number, z: number, rumbo: number) {
    this.x = x; this.z = z; this.rumbo = rumbo; this.vx = this.vy = this.vz = 0; this.enPiso = this.bajando = false;
    const p = this.piso(); this.y = Math.max(y, p); this.sube = this.y - p < VUELO.despegue ? p + VUELO.despegue : undefined;
  }

  /** Baja sola hasta posarse. Devuelve false si abajo hay agua. */
  aterrizar() {
    if (this.sobreAgua(this.x, this.z) && this.terreno.techo(this.x, this.z) === -Infinity) return false;
    if (!this.enPiso) { this.bajando = true; this.sube = undefined; } return true;
  }

  /** Un cuadro. `giro` y `cabeceo`: para dónde mira la cámara. */
  paso(m: MandoEscoba, giro: number, cabeceo: number, dt: number) {
    if (this.bajando && (m.vertical > 0 || m.adelante > 0.2)) this.bajando = false;
    if (this.enPiso) {
      if (m.vertical <= 0 && m.adelante <= 0.2) { this.y = this.piso(); return; }
      this.enPiso = false; this.sube = this.piso() + VUELO.despegue;
    }
    if (m.vertical < 0) this.sube = undefined;
    const v = m.rapido ? VUELO.rapido : VUELO.vel, c = Math.cos(cabeceo), fx = -Math.sin(giro), fz = -Math.cos(giro);
    // Mirando apenas para abajo no pierde altura: la cámara normal ya mira un poco así
    const inclina = Math.sign(cabeceo) * Math.max(0, Math.abs(cabeceo) - 0.12);
    const ad = this.bajando ? 0 : m.adelante < 0 ? m.adelante * 0.3 : m.adelante, co = this.bajando ? 0 : m.costado * 0.6;
    let dx = fx * c * ad - fz * co, dy = Math.sin(inclina) * ad, dz = fz * c * ad + fx * co;
    const l = Math.max(1, Math.hypot(dx, dy, dz)), k = 1 - Math.exp(-dt * 2.5); dx /= l; dy /= l; dz /= l;
    let quiereY = dy * v + m.vertical * (m.rapido ? VUELO.sube * 3 : VUELO.sube);
    if (this.sube !== undefined) { if (this.y >= this.sube - 0.05) this.sube = undefined; else quiereY = Math.max(quiereY, Math.min(4, (this.sube - this.y) * 2 + 0.5)); }
    if (this.bajando) quiereY = -Math.max(2, this.alto * 1.2); // de muy alto baja rápido y llega suave
    this.vx += (dx * v - this.vx) * k; this.vz += (dz * v - this.vz) * k; this.vy += (quiereY - this.vy) * (1 - Math.exp(-dt * 5));
    const x = this.x + this.vx * dt, z = this.z + this.vz * dt;
    if (this.terreno.adentro(x, z)) { this.x = x; this.z = z; } else this.vx = this.vz = 0;
    const piso = this.piso(); let y = Math.min(7000, this.y + this.vy * dt);
    if (y < piso) {
      // Una casa o una loma adelante: la pasa por arriba, sin saltar de golpe
      y = piso - y > 0.4 ? Math.max(y + (piso - y) * (1 - Math.exp(-dt * 8)), this.terreno.suelo(this.x, this.z)) : piso; this.vy = Math.max(0, this.vy);
    }
    this.y = y;
    if ((this.bajando || m.vertical < 0) && y <= piso + 0.05 && !(this.sobreAgua(this.x, this.z) && this.terreno.techo(this.x, this.z) === -Infinity)) {
      this.enPiso = true; this.bajando = false; this.y = piso; this.vx = this.vy = this.vz = 0;
    }
    // Apunta para donde mira, mientras se mueve
    if (!this.enPiso && (Math.hypot(this.vx, this.vz) > 0.5 || m.costado)) this.rumbo += Math.atan2(Math.sin(giro - this.rumbo), Math.cos(giro - this.rumbo)) * (1 - Math.exp(-dt * 6));
  }
}
