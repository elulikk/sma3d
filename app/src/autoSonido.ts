/** El motor, las gomas y los golpes, hechos con osciladores y ruido: ni un archivo. El navegador solo deja empezar desde un clic o una tecla. */
export class SonidoAuto {
  activo = true; private c?: AudioContext; private sale?: GainNode; private motor: OscillatorNode[] = []; private filtro?: BiquadFilterNode; private gMotor?: GainNode; private gGoma?: GainNode; private fGoma?: BiquadFilterNode; private gPiso?: GainNode; private fPiso?: BiquadFilterNode; private ruido?: AudioBuffer; private golpes = 0;
  abrir() {
    if (!this.activo) return; if (this.c) { void this.c.resume(); return; }
    try {
      const c = (this.c = new AudioContext()), n = c.sampleRate * 2, b = (this.ruido = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.sale = c.createGain(); this.sale.gain.value = 0; this.sale.connect(c.createDynamicsCompressor()).connect(c.destination);
      const curva = new Float32Array(257); for (let i = 0; i < 257; i++) curva[i] = Math.tanh(((i - 128) / 128) * 2.4); const raspa = c.createWaveShaper(); raspa.curve = curva;
      this.filtro = c.createBiquadFilter(); this.filtro.type = 'lowpass'; this.filtro.Q.value = 1.2; this.gMotor = c.createGain(); this.gMotor.gain.value = 0;
      ([['sawtooth', 0.34], ['square', 0.2], ['sawtooth', 0.16], ['triangle', 0.5]] as const).forEach(([tipo, fuerza]) => { const o = c.createOscillator(), g = c.createGain(); o.type = tipo; g.gain.value = fuerza; o.connect(g).connect(raspa); o.start(); this.motor.push(o); });
      raspa.connect(this.filtro).connect(this.gMotor).connect(this.sale);
      const siseo = (tipo: BiquadFilterType, q: number) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; f.type = tipo; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(this.sale!); s.start(); return [f, g] as const; };
      [this.fGoma, this.gGoma] = siseo('bandpass', 7); [this.fPiso, this.gPiso] = siseo('lowpass', 0.5);
    } catch { this.c = undefined; }
  }
  /** `patina` 0 a 1; `suelto`: el piso es tierra o pasto. */
  paso(si: boolean, vueltas: number, gas: number, vel: number, patina: number, suelto: boolean, pisa: boolean, corte = 7200, de = { tono: 1, fuerza: 1 }) {
    const { c } = this; if (!c || !this.sale) return; const t = c.currentTime, ir = (p: AudioParam, v: number, k = 0.04) => p.setTargetAtTime(v, t, k);
    ir(this.sale.gain, si && this.activo ? 0.42 : 0, 0.08); if (!si || !this.activo) return; const f = (vueltas / 30) * de.tono; // cuatro cilindros: dos explosiones por vuelta
    [1, 0.5, 1.505, 0.25].forEach((k, i) => ir(this.motor[i].frequency, f * k, 0.02)); ir(this.filtro!.frequency, 260 + vueltas * 0.22 + gas * 1500); ir(this.gMotor!.gain, (0.17 + 0.23 * gas + (vueltas / corte) * 0.12) * de.fuerza);
    ir(this.gGoma!.gain, pisa ? patina ** 1.4 * (suelto ? 0.35 : 0.95) : 0, 0.05); ir(this.fGoma!.frequency, suelto ? 420 : 780 + 260 * patina + Math.sin(t * 31) * 25); this.fGoma!.Q.value = suelto ? 0.7 : 9;
    ir(this.gPiso!.gain, pisa ? Math.min(0.5, (vel / 45) * (suelto ? 0.9 : 0.4)) : Math.min(0.16, vel / 200)); ir(this.fPiso!.frequency, (suelto ? 320 : 480) + vel * 22);
  }
  /** Un golpe: `agudo` alto suena a chapa, bajo a goma o cubierta contra el cordón. */
  golpe(fuerza: number, agudo: number, dura: number, chapa = 0) {
    const { c, sale, ruido } = this; if (!this.activo || !c || !sale || !ruido || this.golpes > 9 || fuerza < 0.03) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = ruido; f.type = 'lowpass'; f.frequency.setValueAtTime(agudo, t); f.frequency.exponentialRampToValueAtTime(70, t + dura); g.gain.setValueAtTime(fuerza * 1.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + dura); s.connect(f).connect(g).connect(sale); s.start(t, Math.random()); s.stop(t + dura); this.golpes++; s.onended = () => { this.golpes--; };
    for (const k of chapa ? [1, 1.47, 2.09] : []) { const o = c.createOscillator(), q = c.createGain(); o.type = 'triangle'; o.frequency.value = chapa * k * (0.95 + Math.random() * 0.1); q.gain.setValueAtTime(fuerza * 0.22, t); q.gain.exponentialRampToValueAtTime(0.001, t + dura * 1.3); o.connect(q).connect(sale); o.start(t); o.stop(t + dura * 1.3); }
  }
}
