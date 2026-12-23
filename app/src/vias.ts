import * as T from 'three';
import type { Mundo } from './relieve';

/** Calles y arroyos pintados en un lienzo que sigue al jugador. Rojo = asfalto, verde = tierra, azul = agua. */
class Ventana {
  readonly textura: T.CanvasTexture;
  readonly caja = new T.Vector3(0, 0, 1); // esquina noroeste (x, z) y lado
  private c: CanvasRenderingContext2D;
  private cx = NaN; private cz = NaN;
  constructor(private vias: Trazo[], private rios: Path2D, private calzada: Path2D, private lado: number, private px: number, private minPx: number, aniso: number) {
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = px;
    this.c = lienzo.getContext('2d', { alpha: false })!;
    this.textura = new T.CanvasTexture(lienzo);
    this.textura.flipY = false;
    this.textura.anisotropy = aniso;
  }
  centrar(x: number, z: number) {
    if (Math.max(Math.abs(x - this.cx), Math.abs(z - this.cz)) < this.lado * 0.15) return;
    this.cx = x; this.cz = z;
    const { c, px, lado } = this, e = px / lado, ox = x - lado / 2, oz = z - lado / 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000'; c.fillRect(0, 0, px, px);
    c.setTransform(e, 0, 0, e, -ox * e, -oz * e);
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = '#00f'; c.fill(this.rios, 'evenodd');
    for (const v of this.vias) {
      if (v.x1 < ox || v.z1 < oz || v.x0 > ox + lado || v.z0 > oz + lado) continue;
      // Lo más fino que un píxel se dibuja de un píxel pero más tenue, así de lejos no titila.
      const w = Math.max(v.ancho, this.minPx / e);
      c.globalAlpha = Math.min(1, Math.max(0.25, v.ancho / w));
      c.lineWidth = w; c.strokeStyle = COLOR[v.tipo]; c.stroke(v.path);
    }
    c.globalAlpha = 1; c.fillStyle = COLOR[0]; c.fill(this.calzada, 'evenodd');
    // Borde negro: fuera de la ventana no hay nada.
    c.setTransform(1, 0, 0, 1, 0, 0); c.strokeStyle = '#000'; c.lineWidth = 4; c.strokeRect(0, 0, px, px);
    this.caja.set(ox, oz, lado);
    this.textura.needsUpdate = true;
  }
}
interface Trazo { tipo: number; ancho: number; path: Path2D; x0: number; z0: number; x1: number; z1: number }
const COLOR = ['#f00', '#0f0', '#00f'];

export class Vias {
  readonly lejos: Ventana; readonly medio: Ventana; readonly cerca: Ventana;
  constructor(m: Mundo, asfalto: number[][][], aniso: number) {
    const trazos = m.vias.map(([tipo, ancho, , p]): Trazo => {
      const t: Trazo = { tipo, ancho, path: new Path2D(), x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
      for (let i = 0; i < p.length; i += 2) {
        const x = p[i], z = -p[i + 1];
        i ? t.path.lineTo(x, z) : t.path.moveTo(x, z);
        t.x0 = Math.min(t.x0, x - ancho); t.x1 = Math.max(t.x1, x + ancho);
        t.z0 = Math.min(t.z0, z - ancho); t.z1 = Math.max(t.z1, z + ancho);
      }
      return t;
    }).sort((a, b) => (b.tipo - a.tipo) || (a.ancho - b.ancho)); // el asfalto y lo más ancho, arriba
    const relleno = (pols: number[][][]) => {
      const f = new Path2D();
      for (const pol of pols) for (const a of pol) {
        for (let i = 0; i < a.length; i += 2) i ? f.lineTo(a[i], -a[i + 1]) : f.moveTo(a[i], -a[i + 1]);
        f.closePath();
      }
      return f;
    };
    const rios = relleno(m.rios), calzada = relleno(asfalto);
    const lado = (m.n - 1) * m.paso;
    this.lejos = new Ventana(trazos, rios, calzada, lado, 4096, 1, aniso);
    this.lejos.centrar(m.x0 + lado / 2, -m.y1 + lado / 2);
    this.medio = new Ventana(trazos, rios, calzada, 4000, 2048, 1, aniso);
    this.cerca = new Ventana(trazos, rios, calzada, 520, 2048, 1, aniso);
  }
  seguir(x: number, z: number, sobreSuelo: number) {
    if (sobreSuelo < 2500) this.medio.centrar(x, z);
    if (sobreSuelo < 260) this.cerca.centrar(x, z);
  }
}
