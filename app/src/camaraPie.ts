import type { PerspectiveCamera } from 'three';

const PASO = 0.15, CORTA = 0.7;

/** La cámara que sigue al que camina: desde atrás y un poco sobre el hombro, sin meterse en las paredes ni bajo el piso. */
export class CamaraPie {
  /** Distancia elegida con la rueda, en metros. */ lejos = 3.9;
  private dist = 0;
  /** Vuelve a salir desde los ojos (al entrar al modo o al saltar a otro lugar). */
  saltar() { this.dist = 0; }
  acercar(factor: number) { this.lejos = Math.min(7, Math.max(1.6, this.lejos * factor)); }
  /** Si quedó tan cerca que la persona taparía todo. */
  get encima() { return this.dist < CORTA; }

  /** `ojo`: los ojos del que camina; `libre`: si en ese punto puede estar la cámara. */
  seguir(c: PerspectiveCamera, ojo: { x: number; y: number; z: number; giro: number; cabeceo: number }, dt: number, libre: (x: number, y: number, z: number) => boolean) {
    const { giro: g, cabeceo: p } = ojo, cp = Math.cos(p), fx = -Math.sin(g) * cp, fy = Math.sin(p), fz = -Math.cos(g) * cp;
    // El hombro: se corre a la derecha solo si ahí hay lugar
    let x = ojo.x, z = ojo.z; const y = ojo.y + 0.1, h = 0.4 * Math.min(1, c.aspect), X = x + Math.cos(g) * h, Z = z - Math.sin(g) * h; // parado el celular, más al medio
    if (libre(x + Math.cos(g) * (h + 0.15), y, z - Math.sin(g) * (h + 0.15))) { x = X; z = Z; }
    const quiere = this.lejos + Math.max(0, 1 - c.aspect) * 1.5; let hay = 0; // con el celular parado, un poco más lejos
    while (hay < quiere) { const k = Math.min(quiere, hay + PASO); if (!libre(x - fx * k, y - fy * k, z - fz * k)) break; hay = k; }
    // Contra una pared se acerca enseguida; al despejarse se aleja de a poco
    this.dist = hay < this.dist ? hay : this.dist + (hay - this.dist) * (1 - Math.exp(-dt * 4));
    c.position.set(x - fx * this.dist, y - fy * this.dist, z - fz * this.dist);
    c.rotation.set(p, g, 0);
  }
}
