/**
 * El ruido de las roturas: paredes, derrumbes, madera, chapa y vidrio. Son grabaciones CC0 sueltas (herramientas/sonidos.py), chicas, que se bajan todas
 * juntas la primera vez que hacen falta. De lejos suenan más bajo, y no se amontonan: la misma no se repite enseguida y hay un tope de voces.
 */
export const ROTURAS = ['pared', 'derrumbe', 'escombros', 'madera', 'metal', 'vidrio', 'arbol', 'disparo', 'estallido'] as const;
export type Ruido = (typeof ROTURAS)[number];
declare const __VERSION__: string;
const VOCES = 8, REPITE = 0.09;

export class Golpes {
  activo = true; /** Desde dónde se escucha: la cámara. */ ojo?: { x: number; z: number };
  private c?: AudioContext; private sale?: AudioNode; private hay: Partial<Record<Ruido, AudioBuffer>> = {}; private antes: Partial<Record<Ruido, number>> = {}; private voces = 0;

  /** Desde un clic o una tecla: antes, el navegador no deja sonar. */
  abrir() {
    if (!this.activo) return; if (this.c) { if (this.c.state === 'suspended') void this.c.resume(); return; }
    try { const c = (this.c = new AudioContext()), tope = c.createDynamicsCompressor(); tope.connect(c.destination); this.sale = tope; } catch { this.c = undefined; return; }
    for (const r of ROTURAS) void this.traer(r);
  }
  private async traer(r: Ruido) {
    try { const res = await fetch(`./sonidos/rompe-${r}.mp3?v=${__VERSION__}`); if (!res.ok) throw new Error(`${res.status}`); this.hay[r] = await this.c!.decodeAudioData(await res.arrayBuffer()); }
    catch (e) { console.warn('rotura', r, e); }
  }
  /** `fuerza` 0 a 1; `donde`: dónde pasó; `tono`: más de 1, más agudo y corto. */
  sonar(que: Ruido, fuerza: number, donde?: { x: number; z: number }, tono = 1) {
    const { c, sale } = this, b = this.hay[que]; if (!this.activo || !c || !sale || !b || this.voces >= VOCES) return;
    const t = c.currentTime; if (t - (this.antes[que] ?? -9) < REPITE) return;
    const lejos = donde && this.ojo ? Math.hypot(donde.x - this.ojo.x, donde.z - this.ojo.z) : 0, v = Math.min(1, fuerza) / (1 + lejos / 40); if (v < 0.02) return;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = tono * (0.9 + Math.random() * 0.2); g.gain.value = v;
    s.connect(g).connect(sale); s.start(); this.antes[que] = t; this.voces++; s.onended = () => { this.voces--; };
  }
}
export const golpes = new Golpes();
