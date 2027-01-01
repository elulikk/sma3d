/**
 * La tormenta de la parca: mientras se vuela como ella, el cielo se pone negro, la luz baja y cada tanto cae un relámpago. No toca la hora ni el
 * clima elegidos: es una capa encima (`HORA_U.horaTor`), y al salir se va sola. Suena metal (MusicaParca).
 */
import { HORA_U } from './hora';
import { MARGEN } from './ambienteSonido';

const ENTRA = 4, SALE = 3; // segundos

export class Tormenta {
  /** De 0 (no está) a 1 (cerrada del todo). */ k = 0;
  /** Brillo del relámpago, 0 a 1. */ rayo = 0;
  /** Sin destellos: para quien pide menos movimiento. */ calma = false;
  private va = 0; private reloj = 0; private falta = 3; private desde = 9;
  constructor(private azar: () => number = Math.random) {}

  /** Una vez por cuadro, después de `hora.paso`. `horaViva`: si la hora escribe las luces de noche en cada cuadro. */
  paso(dt: number, activa: boolean, horaViva: boolean) {
    if (!activa && !this.va) return;
    this.va = Math.min(1, Math.max(0, this.va + (activa ? dt / ENTRA : -dt / SALE)));
    const k = (this.k = this.va * this.va * (3 - 2 * this.va)); this.reloj = (this.reloj + dt) % 3600;
    // Relámpagos: un destello doble cada tanto, ya con el cielo cerrado
    if (activa && this.va > 0.7 && !this.calma && (this.falta -= dt) < 0) { this.falta = 4 + this.azar() * 9; this.desde = 0; }
    this.desde += dt; const d = this.desde;
    this.rayo = d > 0.6 ? 0 : k * Math.max(Math.exp(-d * 14), d > 0.16 ? 0.7 * Math.exp(-(d - 0.16) * 9) : 0);
    HORA_U.horaTor.value.set(k, this.rayo, this.reloj);
    // En lo oscuro se prenden las luces del pueblo, así se sigue viendo
    const c = HORA_U.horaCielo.value;
    if (horaViva) { c.z = Math.max(c.z, k); c.w = Math.max(c.w, 0.3 * k); } else { c.z = k; c.w = 0.3 * k; }
  }
}
export const tormenta = new Tormenta();

/**
 * El metal de la parca, en una vuelta sin fin (herramientas/metal.py). Se baja recién la primera vez que se usa la parca, entra y sale con fundido,
 * y cada vez arranca desde el principio.
 */
export class MusicaParca {
  /** 0 = apagada. */ volumen = 0.6;
  private c?: AudioContext; private g?: GainNode; private datos?: AudioBuffer | 'pidiendo'; private fuente?: AudioBufferSourceNode; private callada = 0;
  constructor(private ruta: string) {}

  /** `suena`: si corresponde música ahora. Una vez por cuadro. */
  paso(dt: number, suena: boolean) {
    const quiere = suena && this.volumen > 0 && !document.hidden;
    if (quiere && !this.c) { try { this.c = new AudioContext(); this.g = this.c.createGain(); this.g.gain.value = 0; this.g.connect(this.c.destination); } catch { this.c = undefined; } }
    const { c, g } = this; if (!c || !g) return;
    if (quiere) {
      if (c.state === 'suspended') void c.resume();
      this.callada = 0;
      if (!this.datos) void this.traer();
      else if (this.datos !== 'pidiendo' && !this.fuente) {
        const s = (this.fuente = c.createBufferSource()); s.buffer = this.datos; s.loop = true; s.loopStart = MARGEN; s.loopEnd = this.datos.duration - MARGEN; s.connect(g); s.start(0, MARGEN);
      }
    }
    if (c.state !== 'running') return;
    g.gain.setTargetAtTime(quiere ? this.volumen * 0.8 : 0, c.currentTime, quiere ? 0.9 : 0.6);
    if (!quiere && (this.callada += dt) > 3) { this.fuente?.stop(); this.fuente = undefined; void c.suspend(); }
  }
  /** Con la pestaña tapada no suena nada: el cuadro deja de correr, así que se corta acá. */
  pausar() { void this.c?.suspend(); }

  private async traer() {
    this.datos = 'pidiendo';
    try {
      const r = await fetch(this.ruta); if (!r.ok) throw new Error(`${r.status}`);
      this.datos = await this.c!.decodeAudioData(await r.arrayBuffer());
    } catch (e) { console.warn('metal', e); setTimeout(() => (this.datos = undefined), 30000); } // sin señal: se prueba más tarde
  }
}
