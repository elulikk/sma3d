import * as T from 'three';
import type { Mundo } from './relieve';

/**
 * Calles y arroyos pintados en un lienzo que sigue al jugador. Rojo = asfalto, verde = tierra, azul = agua.
 * Verde y azul juntos, solo de cerca: donde se saca el terreno porque el cauce va hundido (arroyo.ts).
 * Donde hay asfalto, y solo de cerca, verde y azul dicen otra cosa (ver asfalto.ts): verde, hasta 0,45, cuánto pisan las ruedas;
 * azul, 0,3 donde se estaciona y 1 en los parches.
 * El verde lleva además el detalle de la tierra: hasta TIERRA, cuánta hay (de cerca, en degradé hacia el borde, para que
 * terreno.ts lo recorte irregular); de TIERRA a 1, las huellas de las ruedas.
 */
export const TIERRA = 0.7;
const verde = (v: number) => `rgb(0,${Math.round(v * 255)},0)`;
/** Cuánta tierra hay según lo que sobra del ancho de la calle, en metros. Se mete un poco debajo de los bordes de manzana, para que no quede luz. */
const ORILLA = [[2.4, 0.2], [1.8, 0.4], [1.2, 0.6], [0.7, 0.8], [0.2, 1]];
/** Anchos entre los que queda cada par de huellas: un auto por el medio, o uno por mano si entran dos. */
export const huellas = (ancho: number) => (ancho >= 6.5 ? [[5.2, 4.3], [2.4, 1.5]] : ancho >= 3 ? [[2.3, 1.3]] : []);

const calle = (pisan: number, azul: number) => `rgb(255,${Math.round(pisan * 255)},${Math.round(azul * 255)})`;
/** Parches de asfalto más nuevo: siempre los mismos para cada calle. Rectángulos a favor de la calle, y cada tanto una zanja de vereda a vereda. Son inventados. */
export function parches(ancho: number, p: number[], semilla: number): number[][] {
  let s = (semilla * 7919 + 17) % 2147483647; const azar = () => ((s = (s * 48271 + 11) % 2147483647) / 2147483647), l: number[][] = [];
  if (ancho < 5) return l;
  for (let i = 0, falta = 6 + azar() * 30; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], largo = Math.hypot(dx, dy), x = dx / largo, y = dy / largo;
    for (; falta < largo - 3; falta += 14 + azar() * 46) {
      const zanja = azar() < 0.3, a = zanja ? 0.35 + azar() * 0.2 : 0.6 + azar() * 1.3, b = zanja ? ancho / 2 - 0.35 : 0.45 + azar() * 0.6, o = zanja ? 0 : (azar() - 0.5) * (ancho - 2 * b - 1);
      const cx = p[i] + x * falta - y * o, cy = p[i + 1] + y * falta + x * o;
      if (falta > a + 1) l.push([[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([u, v]) => [cx + x * u - y * v, cy + y * u + x * v]));
    }
    falta = Math.max(4, falta - largo);
  }
  return l;
}

class Ventana {
  readonly textura: T.CanvasTexture;
  readonly caja = new T.Vector3(0, 0, 1); // esquina noroeste (x, z) y lado
  private c: CanvasRenderingContext2D;
  private cx = NaN; private cz = NaN;
  constructor(private vias: Trazo[], private rios: Path2D, private calzada: Path2D, private huecos: Path2D, private lado: number, private px: number, private minPx: number, aniso: number, private fina = false) {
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
    c.fillStyle = COLOR[2]; c.fill(this.rios, 'evenodd');
    const aca = this.vias.filter((v) => !(v.x1 < ox || v.z1 < oz || v.x0 > ox + lado || v.z0 > oz + lado));
    const trazar = (v: Trazo) => {
      // Lo más fino que un píxel se dibuja de un píxel pero más tenue, así de lejos no titila.
      const w = Math.max(v.ancho, this.minPx / e);
      c.globalAlpha = Math.min(1, Math.max(0.25, v.ancho / w));
      c.lineWidth = w; c.strokeStyle = COLOR[v.tipo]; c.stroke(v.path);
    };
    aca.filter((v) => v.tipo === 2 || (v.tipo === 1 && !this.fina)).forEach(trazar);
    c.globalAlpha = 1;
    if (this.fina) { c.lineWidth = 5; c.strokeStyle = '#000'; c.stroke(this.huecos); } // la orilla no lleva agua pintada
    if (this.fina) this.tierra(aca.filter((v) => v.tipo === 1));
    aca.filter((v) => v.tipo === 0).forEach(trazar); // el asfalto, arriba de la tierra
    c.globalAlpha = 1; c.fillStyle = COLOR[0]; c.fill(this.calzada, 'evenodd');
    if (this.fina) this.uso(aca.filter((v) => v.tipo === 0 && v.ancho >= 5));
    if (this.fina) { c.fillStyle = '#0ff'; c.fill(this.huecos, 'evenodd'); }
    // Borde negro: fuera de la ventana no hay nada.
    c.setTransform(1, 0, 0, 1, 0, 0); c.strokeStyle = '#000'; c.lineWidth = 4; c.strokeRect(0, 0, px, px);
    this.caja.set(ox, oz, lado);
    this.textura.needsUpdate = true;
  }
  /** Asfalto usado. Por capas y no calle por calle, así en los cruces nadie estaciona. */
  private uso(calles: Trazo[]) {
    const { c } = this, capa = (color: string, w: (v: Trazo) => number) => { c.strokeStyle = color; for (const v of calles) if (w(v) > 0) { c.lineWidth = w(v); c.stroke(v.path); } };
    c.lineCap = 'butt';
    capa(calle(0, 0.3), (v) => (v.ancho >= 7 ? v.ancho - 0.4 : 0)); capa(calle(0, 0), (v) => (v.ancho >= 7 ? v.ancho - 4 : 0));
    for (const i of [0, 1]) for (const j of [0, 1, 2, 3]) { // dos o cuatro huellas, más marcadas en el medio
      const w = (v: Trazo) => { const par = huellas(v.ancho >= 11 ? v.ancho * 0.64 : v.ancho)[i]; return par ? par[0] * (v.ancho >= 11 ? 1.15 : 1) - [0, 0.25, 0.65, 0.9][j] : 0; };
      capa(calle([0.2, 0.42, 0.2, 0][j], 0), w);
    }
    c.fillStyle = calle(0, 1); for (const v of calles) c.fill(v.parches);
    c.lineCap = 'round';
  }
  /** Calles de tierra vistas de cerca: primero todas las orillas y después las huellas, así en los cruces no se tapan. */
  private tierra(calles: Trazo[]) {
    const { c } = this;
    c.globalCompositeOperation = 'lighten';
    for (const [sobra, cuanta] of ORILLA) {
      c.strokeStyle = verde(cuanta * TIERRA);
      for (const v of calles) { const w = v.ancho + sobra * Math.min(1, v.ancho / 4); c.lineWidth = w; c.stroke(v.path); }
    }
    c.globalCompositeOperation = 'source-over';
    for (const v of calles) for (const par of huellas(v.ancho)) par.forEach((w, i) => { c.lineWidth = w; c.strokeStyle = verde(i ? TIERRA : 1); c.stroke(v.path); });
  }
}
interface Trazo { tipo: number; ancho: number; path: Path2D; parches: Path2D; x0: number; z0: number; x1: number; z1: number }
const COLOR = ['#f00', verde(TIERRA), '#00f'];

export class Vias {
  readonly lejos: Ventana; readonly medio: Ventana; readonly cerca: Ventana;
  readonly datos: Mundo['vias'];
  constructor(m: Mundo, asfalto: number[][][], cauces: number[][][], aniso: number) {
    this.datos = m.vias;
    const relleno = (pols: number[][][]) => {
      const f = new Path2D();
      for (const pol of pols) for (const a of pol) {
        for (let i = 0; i < a.length; i += 2) i ? f.lineTo(a[i], -a[i + 1]) : f.moveTo(a[i], -a[i + 1]);
        f.closePath();
      }
      return f;
    };
    const trazos = m.vias.map(([tipo, ancho, , p], k): Trazo => {
      const t: Trazo = { tipo, ancho, path: new Path2D(), parches: relleno(tipo ? [] : [parches(ancho, p, k)]), x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
      for (let i = 0; i < p.length; i += 2) {
        const x = p[i], z = -p[i + 1];
        i ? t.path.lineTo(x, z) : t.path.moveTo(x, z);
        t.x0 = Math.min(t.x0, x - ancho); t.x1 = Math.max(t.x1, x + ancho);
        t.z0 = Math.min(t.z0, z - ancho); t.z1 = Math.max(t.z1, z + ancho);
      }
      return t;
    }).sort((a, b) => (b.tipo - a.tipo) || (a.ancho - b.ancho)); // el asfalto y lo más ancho, arriba
    const rios = relleno(m.rios), calzada = relleno(asfalto), huecos = relleno(cauces);
    const lado = (m.n - 1) * m.paso;
    this.lejos = new Ventana(trazos, rios, calzada, huecos, lado, 4096, 1, aniso);
    this.lejos.centrar(m.x0 + lado / 2, -m.y1 + lado / 2);
    this.medio = new Ventana(trazos, rios, calzada, huecos, 4000, 2048, 1, aniso);
    this.cerca = new Ventana(trazos, rios, calzada, huecos, 520, 2048, 1, aniso, true);
  }
  seguir(x: number, z: number, sobreSuelo: number) {
    if (sobreSuelo < 2500) this.medio.centrar(x, z);
    if (sobreSuelo < 260) this.cerca.centrar(x, z);
  }
}
