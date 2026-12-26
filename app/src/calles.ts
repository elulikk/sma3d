import type { Rampa } from './rampas';
import type { Mundo } from './relieve';
import { contornoRuta, sinRutas, type DatosRutas } from './rutasDatos';

/**
 * Calles y arroyos pintados en un lienzo que sigue al jugador. Rojo = asfalto, verde = tierra, azul = agua.
 * Verde y azul juntos, solo de cerca: donde se saca el terreno porque el cauce va hundido (arroyo.ts).
 * Los tres juntos, también solo de cerca: el tablero de un puente con rampa. El terreno se saca igual, y lo dibuja rampasMalla.ts más arriba.
 * Donde hay asfalto, y solo de cerca, verde y azul dicen otra cosa (ver asfalto.ts): verde, hasta 0,45, cuánto pisan las ruedas;
 * azul, 0,3 donde se estaciona y 1 en los parches.
 * Sobre el asfalto, verde alto (HORMIGON) dice que la calzada es de hormigón y para qué lado van los paños; y el azul, cuánto se
 * apartan de la traza del centro (ver `panos`).
 * Fuera del asfalto, un poco de azul (BANQUINA) con el verde dice que esa tierra es ripio gris de banquina; terreno.ts se lo resta a los dos.
 * El verde lleva además el detalle de la tierra: hasta TIERRA, cuánta hay (de cerca, en degradé hacia el borde, para que
 * terreno.ts lo recorte irregular); de TIERRA a 1, las huellas de las ruedas.
 */
export const TIERRA = 0.7;
export const BANQUINA = 0.2;
/**
 * Las calles de hormigón (herramientas/5_centro.py las saca de OpenStreetMap; la avenida además se ve así en fotos libres).
 * `rumbo`: el de la traza del centro, en grados desde el este; con él van casi todas. `verde`: paños largos a lo largo de la traza o
 * cruzados. `bocas`: metros de más a los lados, donde se junta con otra calle.
 */
export const HORMIGON = { rumbo: 23, verde: [0.75, 0.95], bocas: 4 };
/** Para qué lado van los paños de un tramo que va de (e1, n1) a (e2, n2): 0 a lo largo de la traza o 1 cruzados, y cuántos grados se aparta. */
export function panos([e1, n1, e2, n2]: number[]): [eje: number, giro: number] {
  const a = ((((Math.atan2(n2 - n1, e2 - e1) * 180) / Math.PI - HORMIGON.rumbo + 45) % 180) + 180) % 180;
  return [a < 90 ? 0 : 1, (a % 90) - 45];
}
const verde = (v: number) => `rgb(0,${Math.round(v * 255)},0)`;
const banquina = (cuanta: number) => `rgb(0,${Math.round((cuanta * TIERRA + BANQUINA) * 255)},${Math.round(BANQUINA * 255)})`;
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

interface Trazo { tipo: number; ancho: number; path: Path2D; parches: Path2D; x0: number; z0: number; x1: number; z1: number }
const COLOR = ['#f00', verde(TIERRA), '#00f'];
type Lapiz = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** Lo que hace falta para pintar. */
export interface DatosCalles { vias: Mundo['vias']; rios: number[][][]; asfalto: number[][][]; cauces: number[][][]; /** (e1, n1, e2, n2, ancho), en orden de pintado. */ hormigon: number[][]; tableros?: Tablero[]; rutas?: DatosRutas }
/** Puente de calle con rampa: el piso en triángulos y su eje. */
export interface Tablero { piso: number[]; rampa: Rampa; /** En vez de un puente, una cuadra de ripio adentro del asfalto del centro (editor). */ ripio?: { ancho: number; puntos: number[] } }
/** Un pedazo de mapa: `ox`, `oz` esquina noroeste y `lado` en metros; `px` de lienzo; `minPx` lo más fino que se dibuja; `fina`: la de cerca. */
export interface Hoja { ox: number; oz: number; lado: number; px: number; minPx: number; fina: boolean }

/** Pinta calles y arroyos. No usa three.js ni la página, para poder andar en un hilo aparte (calles.worker.ts). */
export class Pintor {
  private trazos: Trazo[]; private rios: Path2D; private calzada: Path2D; private huecos: Path2D[]; private hormigon: number[][]; private tableros: Tablero[]; private losa: Path2D; private rutas: { x0: number; z0: number; x1: number; z1: number; asfalto: Path2D; /** De más ancha a más justa, como ORILLA; la última, justa. */ banquina: Path2D[] }[];
  constructor(d: DatosCalles) {
    const relleno = (pols: number[][][]) => {
      const f = new Path2D();
      for (const pol of pols) for (const a of pol) {
        for (let i = 0; i < a.length; i += 2) i ? f.lineTo(a[i], -a[i + 1]) : f.moveTo(a[i], -a[i + 1]);
        f.closePath();
      }
      return f;
    };
    this.trazos = sinRutas(d.vias, d.rutas).map(([[tipo, ancho, , p], k]): Trazo => {
      const t: Trazo = { tipo, ancho, path: new Path2D(), parches: relleno(tipo ? [] : [parches(ancho, p, k)]), x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
      for (let i = 0; i < p.length; i += 2) {
        const x = p[i], z = -p[i + 1];
        i ? t.path.lineTo(x, z) : t.path.moveTo(x, z);
        t.x0 = Math.min(t.x0, x - ancho); t.x1 = Math.max(t.x1, x + ancho);
        t.z0 = Math.min(t.z0, z - ancho); t.z1 = Math.max(t.z1, z + ancho);
      }
      return t;
    }).sort((a, b) => (b.tipo - a.tipo) || (a.ancho - b.ancho)); // el asfalto y lo más ancho, arriba
    this.rutas = (d.rutas?.tramos ?? []).map(({ p }) => {
      const e = p.filter((_, i) => i % 5 === 0), n = p.filter((_, i) => i % 5 === 1), m = 12, camino = (sobra?: number) => relleno([[contornoRuta(p, sobra)]]);
      return { x0: Math.min(...e) - m, x1: Math.max(...e) + m, z0: -Math.max(...n) - m, z1: -Math.min(...n) + m, asfalto: camino(), banquina: [...ORILLA.map(([sobra]) => sobra / 2), 0].map(camino) };
    });
    this.rios = relleno(d.rios); this.calzada = relleno(d.asfalto); this.huecos = d.cauces.map((h) => relleno([h])); this.hormigon = d.hormigon; this.tableros = d.tableros ?? [];
    this.losa = relleno([this.tableros.flatMap(({ piso: p }) => Array.from({ length: p.length / 6 }, (_, i) => { // todos para el mismo lado: así no quedan rayas entre uno y otro
      const [ax, ay, bx, by, ex, ey] = p.slice(i * 6, i * 6 + 6); return (bx - ax) * (ey - ay) > (ex - ax) * (by - ay) ? [ax, ay, bx, by, ex, ey] : [ax, ay, ex, ey, bx, by];
    }))]);
  }
  pintar(c: Lapiz, { ox, oz, lado, px, minPx, fina }: Hoja) {
    const { trazos, rios, calzada, huecos } = this, e = px / lado;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#000'; c.fillRect(0, 0, px, px);
    c.setTransform(e, 0, 0, e, -ox * e, -oz * e);
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = COLOR[2]; c.fill(rios, 'evenodd');
    const aca = trazos.filter((v) => !(v.x1 < ox || v.z1 < oz || v.x0 > ox + lado || v.z0 > oz + lado));
    const trazar = (v: Trazo) => {
      // Lo más fino que un píxel se dibuja de un píxel pero más tenue, así de lejos no titila.
      const w = Math.max(v.ancho, minPx / e);
      c.globalAlpha = Math.min(1, Math.max(0.25, v.ancho / w));
      c.lineWidth = w; c.strokeStyle = COLOR[v.tipo]; c.stroke(v.path);
    };
    aca.filter((v) => v.tipo === 2 || (v.tipo === 1 && !fina)).forEach(trazar);
    c.globalAlpha = 1;
    const rutas = this.rutas.filter((v) => !(v.x1 < ox || v.z1 < oz || v.x0 > ox + lado || v.z0 > oz + lado));
    if (!fina) { c.fillStyle = banquina(1); for (const v of rutas) c.fill(v.banquina.at(-1)!); }
    if (fina) { c.lineWidth = 5; c.strokeStyle = '#000'; for (const h of huecos) c.stroke(h); } // la orilla no lleva agua pintada
    if (fina) this.tierra(c, aca.filter((v) => v.tipo === 1));
    if (fina && rutas.length) { // después de los caminos de tierra: en la boca, sus huellas llegan hasta el asfalto
      c.globalCompositeOperation = 'lighten'; ORILLA.forEach(([, cuanta], i) => { c.fillStyle = banquina(cuanta); for (const v of rutas) c.fill(v.banquina[i]); }); c.globalCompositeOperation = 'source-over';
    }
    c.fillStyle = COLOR[0]; for (const v of rutas) c.fill(v.asfalto);
    aca.filter((v) => v.tipo === 0).forEach(trazar); // el asfalto, arriba de la tierra
    c.globalAlpha = 1; c.fillStyle = COLOR[0]; c.fill(calzada, 'evenodd');
    if (fina) this.uso(c, aca.filter((v) => v.tipo === 0 && v.ancho >= 5));
    this.losas(c, ox, oz, lado, fina);
    // Contra el cordón, el rojo baja apenas: ahí se junta el agua (terreno.ts). El borde de la calzada va 30 cm por debajo de la vereda (5_centro.py)
    if (fina) { c.save(); c.clip(calzada, 'evenodd'); c.globalCompositeOperation = 'darken'; c.strokeStyle = '#e6ffff'; c.lineWidth = 2.2; c.stroke(calzada); c.restore(); }
    for (const { rampa: { eje, hormigon } } of this.tableros) if (hormigon) { // la rampa también en paños
      const m = Math.floor(eje.length / 6) * 3, [lado, giro] = panos([eje[m - 3], eje[m - 2], eje[m + 3], eje[m + 4]]); c.lineCap = 'butt'; c.lineWidth = hormigon;
      c.strokeStyle = calle(HORMIGON.verde[lado], fina ? 0.25 + Math.max(-40, Math.min(40, giro)) / 180 : 0); c.beginPath();
      for (let i = 0; i < eje.length; i += 3) i ? c.lineTo(eje[i], -eje[i + 1]) : c.moveTo(eje[i], -eje[i + 1]);
      c.stroke();
    }
    for (const { ripio } of this.tableros) if (ripio) {
      const { ancho, puntos: p } = ripio; c.lineCap = 'butt';
      for (const [w, color] of [[Math.max(ancho + 0.6, minPx / e), COLOR[1]], ...(fina ? huellas(ancho).flatMap((par) => par.map((v, i) => [v, verde(i ? TIERRA : 1)])) : [])] as [number, string][]) {
        c.lineWidth = w; c.strokeStyle = color; c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], -p[i + 1]) : c.moveTo(p[i], -p[i + 1]); c.stroke();
      }
    }
    if (fina) { c.fillStyle = '#0ff'; for (const h of huecos) c.fill(h, 'evenodd'); c.fillStyle = '#fff'; c.fill(this.losa); }
    // Borde negro: fuera de la ventana no hay nada.
    c.setTransform(1, 0, 0, 1, 0, 0); c.strokeStyle = '#000'; c.lineWidth = 4; c.strokeRect(0, 0, px, px);
  }
  /**
   * Las calles de hormigón, recortadas al asfalto de las manzanas para no salirse a la tierra. Primero las bocas, anchas, y encima
   * cada calle a su ancho: en el cruce queda el dibujo de la que se pinta última. El giro solo hace falta de cerca.
   */
  private losas(c: Lapiz, ox: number, oz: number, lado: number, fina: boolean) {
    const aca = this.hormigon.filter(([ax, ay, bx, by]) => Math.max(ax, bx) > ox - 10 && Math.min(ax, bx) < ox + lado + 10 && Math.max(-ay, -by) > oz - 10 && Math.min(-ay, -by) < oz + lado + 10);
    if (!aca.length) return;
    c.save(); c.clip(this.calzada, 'evenodd');
    for (const [sobra, punta] of [[HORMIGON.bocas, 'round'], [0.6, 'butt']] as const) {
      c.lineCap = punta;
      for (const t of aca) {
        const [ax, ay, bx, by, ancho] = t, [eje, giro] = panos(t);
        c.strokeStyle = calle(HORMIGON.verde[eje], fina ? 0.25 + Math.max(-40, Math.min(40, giro)) / 180 : 0);
        c.lineWidth = ancho + sobra; c.beginPath(); c.moveTo(ax, -ay); c.lineTo(bx, -by); c.stroke();
      }
    }
    c.restore();
  }
  /** Asfalto usado. Por capas y no calle por calle, así en los cruces nadie estaciona. */
  private uso(c: Lapiz, calles: Trazo[]) {
    const capa = (color: string, w: (v: Trazo) => number) => { c.strokeStyle = color; for (const v of calles) if (w(v) > 0) { c.lineWidth = w(v); c.stroke(v.path); } };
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
  private tierra(c: Lapiz, calles: Trazo[]) {
    c.globalCompositeOperation = 'lighten';
    for (const [sobra, cuanta] of ORILLA) {
      c.strokeStyle = verde(cuanta * TIERRA);
      for (const v of calles) { const w = v.ancho + sobra * Math.min(1, v.ancho / 4); c.lineWidth = w; c.stroke(v.path); }
    }
    c.globalCompositeOperation = 'source-over';
    for (const v of calles) for (const par of huellas(v.ancho)) par.forEach((w, i) => { c.lineWidth = w; c.strokeStyle = verde(i ? TIERRA : 1); c.stroke(v.path); });
  }
}
