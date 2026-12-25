/** Cuánto se puede correr volando, y cuándo se rompe la barrera del sonido. Solo números, sin three.js, así se puede probar. */
export const SONIDO = 340;
/** Rozando el piso con edificios alrededor: 100 km/h. */
export const ENTRE_CASAS = 100 / 3.6;
const PISO = 58, CIELO = 700, SUBE = 1900; // m/s al ras en campo abierto, m/s arriba de todo, y en cuántos metros se abre
const suave = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Velocidad máxima en m/s. `alto`: metros sobre el piso; `cerca`: cuántos edificios hay alrededor, de 0 a 1. */
export function topeDe(alto: number, cerca = 0): number {
  const libre = PISO + (CIELO - PISO) * (1 - Math.exp(-Math.max(0, alto) / SUBE));
  return libre + (ENTRE_CASAS - libre) * Math.min(1, Math.max(0, cerca)) * (1 - suave(18, 75, alto));
}
/** Lo más que se acelera y se frena, en m/s². Llegar al sonido lleva unos quince segundos. */
export const ACELERA = { normal: 17, rapido: 25 };
export const frenaDe = (vel: number) => 110 + vel * 0.8;
/** Hacia dónde tiene que ir la velocidad en este cuadro para no pasarse de esa aceleración: `k` es la parte que se corrige por cuadro. */
export function objetivo(vel: number, quiere: number, acelera: number, dt: number, k: number): number {
  return quiere > vel ? Math.min(quiere, vel + (acelera * dt) / k) : Math.max(quiere, vel - (frenaDe(vel) * dt) / k);
}

/** Sigue la velocidad y avisa el momento justo en que se rompe la barrera. */
export class Barrera {
  /** Segundos desde que se rompió; -1 si no hay nada que mostrar. */ golpe = -1;
  /** Cono de vapor, de 0 a 1: aparece llegando al sonido y se va al pasarlo. */ cono = 0;
  private rota = false;
  /** Devuelve true solo en el cuadro en que se rompe. */
  paso(vel: number, dt: number, volando = true): boolean {
    if (this.golpe >= 0) { this.golpe += dt; if (this.golpe > 3) this.golpe = -1; }
    const meta = volando ? suave(SONIDO * 0.86, SONIDO * 0.98, vel) * (1 - suave(SONIDO * 1.03, SONIDO * 1.16, vel)) : 0;
    this.cono += (meta - this.cono) * (1 - Math.exp(-dt * 6));
    if (!volando || vel < SONIDO * 0.9) this.rota = false; // para volver a romperla hay que bajar de verdad
    if (!volando || this.rota || vel < SONIDO) return false;
    this.rota = true; this.golpe = 0; return true;
  }
  /** Sacudón de la cámara, de 0 a 1: tiembla al acercarse y pega fuerte al romperla. */
  get sacude() { return Math.max(this.cono * 0.3, this.golpe >= 0 ? Math.exp(-this.golpe * 3.2) : 0); }
}

/** Planeo del wingsuit: sin motor, la altura se cambia por velocidad y al revés. */
export const PLANEO = { cae: 0.33, roce: 0.00162, junto: 0.6, minima: 13, /** Paracaídas: m/s para adelante y para abajo. */ tela: 9, baja: 4.2, /** Lanzamiento: hasta qué altura y a qué velocidad. */ alto: 650, sube: 105 };
/** Ángulo real de vuelo (negativo = baja) mirando a `cabeceo`: despacio, las alas sostienen menos. */
export const senda = (cabeceo: number, vel: number) => Math.max(-1.5, cabeceo - Math.min(1.25, PLANEO.cae * (30 / Math.max(vel, 8)) ** 2 * 0.55 + PLANEO.cae * 0.45));
/** Cómo cambia la velocidad: la gravedad en la bajada menos el roce del aire. `junta`: brazos pegados al cuerpo; `frena`: abiertos del todo. */
export function planear(vel: number, angulo: number, dt: number, junta = false, frena = false): number {
  const roce = PLANEO.roce * (junta ? PLANEO.junto : frena ? 2.6 : 1);
  return Math.max(PLANEO.minima, vel + (-9.81 * Math.sin(angulo) - roce * vel * vel) * dt);
}
