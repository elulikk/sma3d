/** Truenos, estallidos y rugidos hechos con ruido, sin un solo archivo. Llegan más tarde de más lejos, como los de verdad. */
export class Sonido {
  activo = true; private c?: AudioContext; private ruido?: AudioBuffer; private sale?: GainNode; private vivos = new Set<AudioBufferSourceNode>();
  /** El navegador solo deja empezar desde un clic. */
  abrir() {
    if (this.c) { void this.c.resume(); return; }
    try {
      const c = (this.c = new AudioContext()), n = c.sampleRate * 4, b = (this.ruido = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0); let q = 0;
      for (let i = 0; i < n; i++) { q = q * 0.985 + (Math.random() * 2 - 1) * 0.12; d[i] = q * 1.6 + (Math.random() - 0.5) * 0.12; }
      this.sale = c.createGain(); this.sale.gain.value = 0.5; const tope = c.createDynamicsCompressor(); this.sale.connect(tope).connect(c.destination);
    } catch { this.c = undefined; }
  }
  /** `fuerza` 0 a 1; `dura` en segundos; `agudo`: hasta qué frecuencia; `lejos`: metros; `sube`: cuánto tarda en llegar a pleno. */
  golpe(fuerza: number, dura: number, agudo: number, lejos = 0, sube = 0.02) {
    const { c, sale, ruido } = this; if (!this.activo || !c || !sale || this.vivos.size > 14) return;
    const t = c.currentTime + Math.min(4, lejos / 340), v = fuerza / (1 + lejos / 900), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); if (v < 0.02) return;
    s.buffer = ruido!; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.5; f.type = 'lowpass'; f.frequency.setValueAtTime(agudo / (1 + lejos / 1500), t); f.frequency.exponentialRampToValueAtTime(60, t + dura);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + sube); g.gain.setTargetAtTime(0, t + sube + dura * 0.15, dura * 0.28);
    s.connect(f).connect(g).connect(sale); s.start(t, Math.random() * 3); s.stop(t + sube + dura * 1.6); this.vivos.add(s); s.onended = () => { this.vivos.delete(s); };
  }
  callar() { for (const s of this.vivos) try { s.stop(); } catch { /* todavía no había arrancado */ } this.vivos.clear(); }
}
