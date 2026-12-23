import type { Entrada, Jugador } from './jugador';

/** Teclado, mouse y pantalla táctil, todo termina en una misma `Entrada`. */
export class Controles {
  activo = false;
  private teclas = new Set<string>();
  private palanca = { x: 0, y: 0 }; private vertical = 0;
  constructor(private lienzo: HTMLCanvasElement, private j: Jugador, alTeclear: (k: string) => void) {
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
  soltar() { this.teclas.clear(); this.palanca.x = this.palanca.y = this.vertical = 0; }

  leer(): Entrada {
    const t = (...k: string[]) => +k.some((c) => this.teclas.has(c));
    const lim = (v: number) => Math.max(-1, Math.min(1, v));
    return {
      adelante: lim(t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown') - this.palanca.y),
      costado: lim(t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft') + this.palanca.x),
      vertical: lim(t('Space', 'KeyE') - t('KeyQ') + this.vertical),
      rapido: !!t('ShiftLeft', 'ShiftRight') || Math.hypot(this.palanca.x, this.palanca.y) > 0.97,
      saltar: !!t('Space') || this.vertical > 0,
    };
  }

  private mirar() {
    const { lienzo, j } = this;
    const girar = (dx: number, dy: number, s: number) => {
      j.giro -= dx * s; j.cabeceo = Math.max(-1.5, Math.min(1.5, j.cabeceo - dy * s));
    };
    let dedo = -1, x = 0, y = 0;
    lienzo.addEventListener('pointerdown', (e) => {
      if (!this.activo || dedo >= 0) return;
      dedo = e.pointerId; x = e.clientX; y = e.clientY; lienzo.setPointerCapture(dedo);
      if (e.pointerType === 'mouse') Promise.resolve(lienzo.requestPointerLock?.()).catch(() => {}); // si no se puede, se mira arrastrando
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === lienzo) return girar(e.movementX, e.movementY, 0.0022);
      if (e.pointerId !== dedo) return;
      girar(e.clientX - x, e.clientY - y, 0.0045); x = e.clientX; y = e.clientY;
    });
    for (const f of ['pointerup', 'pointercancel']) lienzo.addEventListener(f, (e) => { if ((e as PointerEvent).pointerId === dedo) dedo = -1; });
    lienzo.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.activo && j.modo === 'volar') j.crucero = Math.max(8, Math.min(400, j.crucero * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
    }, { passive: false });
  }

  private tactil() {
    const p = document.getElementById('palanca')!, bola = p.firstElementChild as HTMLElement;
    const mover = (e: PointerEvent) => {
      const b = p.getBoundingClientRect(), r = b.width / 2;
      let x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r;
      const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l;
      this.palanca = { x, y }; bola.style.transform = `translate(${x * r * 0.7}px,${y * r * 0.7}px)`;
    };
    p.addEventListener('pointerdown', (e) => { p.setPointerCapture(e.pointerId); mover(e); });
    p.addEventListener('pointermove', (e) => { if (p.hasPointerCapture(e.pointerId)) mover(e); });
    for (const f of ['pointerup', 'pointercancel']) p.addEventListener(f, () => { this.palanca = { x: 0, y: 0 }; bola.style.transform = ''; });
    for (const [id, v] of [['tSube', 1], ['tBaja', -1]] as const) {
      const b = document.getElementById(id)!;
      b.addEventListener('pointerdown', () => (this.vertical = v));
      for (const f of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(f, () => (this.vertical = 0));
    }
  }
}
