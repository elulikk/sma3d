import type { Mando } from './auto';
import type { Entrada, Jugador } from './jugador';

/** Teclado, mouse y pantalla táctil, todo termina en una misma `Entrada`. */
export class Controles {
  activo = false;
  /** El mouse queda suelto, para apuntar: se mira arrastrando. */ suelto = false;
  /** Quién mueve la cámara en lugar del jugador (en radianes); si devuelve true, él no gira. */ desvio?: (dx: number, dy: number) => boolean;
  private alTeclear: (k: string) => void; private botones: boolean[] = [];
  private teclas = new Set<string>();
  private palanca = { x: 0, y: 0, correr: false }; private vertical = 0;
  private bola = document.querySelector<HTMLElement>('#palanca i')!;
  constructor(private lienzo: HTMLCanvasElement, private j: Jugador, alTeclear: (k: string) => void, private rueda?: (e: WheelEvent) => boolean) {
    this.alTeclear = alTeclear;
    addEventListener('keydown', (e) => {
      if (!this.activo || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
      this.teclas.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      if (!e.repeat) alTeclear(e.code);
    });
    addEventListener('keyup', (e) => this.teclas.delete(e.code));
    addEventListener('blur', () => this.soltar());
    this.mirar(); this.tactil();
  }
  soltar() { this.teclas.clear(); this.vertical = 0; this.centrar(); }
  private centrar() { this.palanca = { x: 0, y: 0, correr: false }; this.bola.style.transform = ''; this.bola.parentElement!.classList.remove('corre'); }

  leer(): Entrada {
    const t = (...k: string[]) => +k.some((c) => this.teclas.has(c));
    const lim = (v: number) => Math.max(-1, Math.min(1, v));
    return {
      adelante: lim(t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown') - this.palanca.y),
      costado: lim(t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft') + this.palanca.x),
      vertical: lim(t('Space', 'KeyE') - t('KeyQ') + this.vertical),
      rapido: !!t('ShiftLeft', 'ShiftRight') || this.palanca.correr,
      saltar: !!t('Space') || this.vertical > 0,
    };
  }

  /** Manejando: teclado, joystick (gatillos, palanca izquierda, A freno de mano, Y cámara) o los botones de la pantalla táctil. */
  conducir(dt: number): Mando {
    const t = (...k: string[]) => +k.some((c) => this.teclas.has(c)), m = { gas: Math.max(t('KeyW', 'ArrowUp'), +(this.vertical > 0)), freno: Math.max(t('KeyS', 'ArrowDown'), +(this.vertical < 0)), volante: t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft') + this.palanca.x * 1.4, mano: !!t('Space') || this.palanca.y > 0.8, rapido: !!t('ShiftLeft', 'ShiftRight') || this.palanca.correr };
    const j = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard');
    if (j) {
      const eje = (v: number) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88), b = (i: number) => j.buttons[i]?.value ?? 0; const x = eje(j.axes[0] ?? 0);
      m.gas = Math.max(m.gas, b(7)); m.freno = Math.max(m.freno, b(6)); m.volante += Math.sign(x) * Math.abs(x) ** 1.15; m.mano ||= b(0) > 0.5; m.rapido ||= b(1) > 0.5; const mx = eje(j.axes[2] ?? 0), my = eje(j.axes[3] ?? 0); if (mx || my) this.desvio?.(mx * dt * 2.6, my * dt * 1.6);
      for (const [i, k] of [[3, 'KeyE'], [8, 'KeyR']] as const) { const va = b(i) > 0.5; if (va && !this.botones[i]) this.alTeclear(k); this.botones[i] = va; }
    }
    m.volante = Math.max(-1, Math.min(1, m.volante)); return m;
  }

  private mirar() {
    const { lienzo, j } = this;
    const girar = (dx: number, dy: number, s: number) => {
      if (this.desvio?.(dx * s, dy * s)) return;
      j.giro -= dx * s; j.cabeceo = Math.max(-1.5, Math.min(1.5, j.cabeceo - dy * s));
    };
    let dedo = -1, x = 0, y = 0;
    lienzo.addEventListener('pointerdown', (e) => {
      if (!this.activo || dedo >= 0) return;
      dedo = e.pointerId; x = e.clientX; y = e.clientY; lienzo.setPointerCapture(dedo);
      if (e.pointerType === 'mouse' && !this.suelto) Promise.resolve(lienzo.requestPointerLock?.()).catch(() => {}); // si no se puede, se mira arrastrando
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === lienzo) return girar(e.movementX, e.movementY, 0.0022);
      if (e.pointerId !== dedo) return;
      girar(e.clientX - x, e.clientY - y, 0.0045); x = e.clientX; y = e.clientY;
    });
    for (const f of ['pointerup', 'pointercancel', 'lostpointercapture']) lienzo.addEventListener(f, (e) => { if ((e as PointerEvent).pointerId === dedo) dedo = -1; });
    lienzo.addEventListener('wheel', (e) => {
      e.preventDefault(); if (this.activo && this.rueda?.(e)) return;
      if (this.activo && j.modo === 'volar') j.crucero = Math.max(8, Math.min(400, j.crucero * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
    }, { passive: false });
  }

  private tactil() {
    const { bola } = this, p = bola.parentElement!;
    const mover = (e: PointerEvent) => {
      const b = p.getBoundingClientRect(), r = b.width / 2;
      let x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r;
      // Un poco de juego en el centro, para no caminar al apoyar el dedo; hasta el borde se camina y más allá se corre
      const l = Math.hypot(x, y), f = Math.min(1, Math.max(0, (l - 0.12) / 0.8)) / (l || 1), correr = l > 1.3;
      this.palanca = { x: x * f, y: y * f, correr }; p.classList.toggle('corre', correr); x /= Math.max(1, l); y /= Math.max(1, l); bola.style.transform = `translate(${x * r * 0.7}px,${y * r * 0.7}px)`;
    };
    let dedo = -1;
    p.addEventListener('pointerdown', (e) => { if (dedo >= 0) return; dedo = e.pointerId; p.setPointerCapture(dedo); mover(e); });
    p.addEventListener('pointermove', (e) => { if (e.pointerId === dedo) mover(e); });
    for (const f of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) p.addEventListener(f, (e) => { if (e.pointerId === dedo) { dedo = -1; this.centrar(); } });
    for (const [id, v] of [['tSube', 1], ['tBaja', -1]] as const) {
      const b = document.getElementById(id)!;
      b.addEventListener('pointerdown', (e) => { this.vertical = v; b.setPointerCapture(e.pointerId); }); // aunque el dedo se corra un poco, sigue apretado
      for (const f of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(f, () => (this.vertical = 0));
    }
  }
}
