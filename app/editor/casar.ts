import * as T from 'three';
import { MUROS, TECHOS, type Lugar } from '../src/ediciones';
import { LIMITES, Propias, aMundo, alNivel, contorno, enMedida, planoDe, type CasaPropia, type FormaBase, type FormaTecho } from '../src/propias';
import { deslizador, muestras } from './cercar';
import type { Mundo } from './mundo';
import { MATERIALES } from './nombres';

const hacer = <K extends keyof HTMLElementTagNameMap>(que: K, props: Record<string, unknown> = {}, ...hijos: (Node | string)[]) => { const e = Object.assign(document.createElement(que), props); e.append(...hijos); return e; };
export type Estilo = Omit<CasaPropia, 'id' | 'en' | 'giro' | 'y'>;
export const ESTILO: Estilo = { base: 'rect', largo: 11, fondo: 7, pisos: 1, techo: 'dos-aguas', muro: 'madera', color: '#a68260', cubierta: 'chapa', color_cubierta: '#4b5a52' };
const COLORES_MURO = ['#a68260', '#7a5236', '#5a3f2c', '#efe7d6', '#d8c49a', '#b7b2a6', '#8f897d', '#9c4a3a', '#5f7462'], COLORES_TECHO = ['#4b5a52', '#7a2f2a', '#2f4a3a', '#3c4650', '#8d9296', '#6b4a34', '#2b2b2d'];

// Los dibujitos, en una caja de 44 x 40
const dib = (d: string) => `<svg viewBox="0 0 44 40" aria-hidden="true">${d}</svg>`;
const PISOS: [number, string, string][] = [1, 2, 3].map((n) => [n, n === 1 ? '1 piso' : `${n} pisos`, dib(`<path d="M7 ${35 - n * 8}L22 ${26 - n * 8}l15 9z"/><path class="t" d="M10 36V${36 - n * 8}M34 36V${36 - n * 8}M8 37h28${Array.from({ length: n - 1 }, (_, i) => `M10 ${29 - i * 8}h24`).join('')}"/>`)]);
const TECHO: [FormaTecho, string, string][] = [['plano', 'Plano', dib('<path d="M5 13h34v5H5z"/><path class="t" d="M9 20v16M35 20v16M8 37h28"/>')], ['dos-aguas', 'Dos aguas', dib('<path d="M3 21L22 5l19 16z"/><path class="t" d="M9 23v13M35 23v13M8 37h28"/>')], ['faldones', 'Faldones', dib('<path d="M3 21L13 7h18l10 14z"/><path class="t" d="M9 23v13M35 23v13M8 37h28"/>')]];
const BASE: [FormaBase, string, string][] = [['rect', 'Rectángulo', dib('<path d="M5 11h34v18H5z"/>')], ['L', 'En L', dib('<path d="M5 6h34v15H20v14H5z"/>')], ['T', 'En T', dib('<path d="M5 6h34v14H29v15H15V20H5z"/>')]];
function eleccion<V extends string | number>(titulo: string, l: [V, string, string][], v: V, alElegir: (v: V) => void): HTMLElement {
  return hacer('div', { className: 'eleccion' }, hacer('h3', {}, titulo), hacer('div', { className: 'dibujos', role: 'group', ariaLabel: titulo }, ...l.map(([k, nombre, svg]) => { const b = hacer('button', { type: 'button', onclick: () => alElegir(k) }); b.innerHTML = svg; b.append(hacer('span', {}, nombre)); b.setAttribute('aria-pressed', String(k === v)); return b; })));
}
/** Lo principal de una casa, con dibujitos. Sirve igual antes de ponerla y después. */
export const principales = (e: Estilo, cambia: (n: Partial<Estilo>) => void) => [eleccion('Pisos', PISOS, e.pisos, (pisos) => cambia({ pisos })), eleccion('Techo', TECHO, e.techo, (techo) => cambia({ techo })), eleccion('Base', BASE, e.base, (base) => cambia({ base }))];
/** Materiales, colores y medidas. `seguido`: viene de un deslizador, se junta en un solo paso para deshacer. */
export function detalles(c: CasaPropia, cambia: (n: Partial<CasaPropia>, seguido?: string) => void): HTMLElement[] {
  const material = (l: string[], v: string, pon: (m: string) => void) => hacer('div', { className: 'juntos materiales' }, ...l.map((m) => { const b = hacer('button', { type: 'button', textContent: MATERIALES[m], onclick: () => pon(m) }); b.setAttribute('aria-pressed', String(m === v)); return b; }));
  const a = c.ala, medida = (t: string, v: number, [min, max]: readonly number[], pon: (v: number) => Partial<CasaPropia>) => deslizador(v, min, max, (n) => cambia(pon(n), t), t);
  return [hacer('h3', {}, 'Paredes'), material(MUROS, c.muro, (muro) => cambia({ muro })), muestras(COLORES_MURO, c.color, (color, s) => cambia({ color }, s ? 'color' : undefined)),
    hacer('h3', {}, 'Techo'), material(TECHOS, c.cubierta, (cubierta) => cambia({ cubierta })), muestras(COLORES_TECHO, c.color_cubierta, (color_cubierta, s) => cambia({ color_cubierta }, s ? 'color techo' : undefined)),
    hacer('h3', {}, 'Medidas'), medida('Largo', c.largo, LIMITES.largo, (largo) => ({ largo })), medida('Fondo', c.fondo, LIMITES.fondo, (fondo) => ({ fondo })),
    ...(a ? [medida('Ancho del ala', a.ancho, LIMITES.ala, (ancho) => ({ ala: { ...a, ancho } })), medida('Largo del ala', a.largo, LIMITES.sale, (largo) => ({ ala: { ...a, largo } })), ...(c.base === 'L' ? [hacer('button', { type: 'button', textContent: 'Pasar el ala al otro lado', onclick: () => cambia({ ala: { ...a, corre: -a.corre } }) })] : [])] : [])];
}
/** Cambia una casa ya puesta. Si cambia la base, el suelo busca su altura de nuevo y conserva lo que se haya subido o bajado a mano. */
export function cambiada(c: CasaPropia, n: Partial<CasaPropia>, base: (x: number, z: number) => number): CasaPropia {
  const q = enMedida({ ...c, ...n }); if (n.y !== undefined) return q;
  const mano = c.y - alNivel(c, base).y; return { ...q, y: Math.round((alNivel(q, base).y + mano) * 100) / 100 };
}
/** Qué pisa la casa, para avisar. Nunca lo impide. */
export function encima(c: CasaPropia, mundo: Pick<Mundo, 'pisa' | 'enPuente'>): string {
  const pisa = mundo.pisa(c.id, []), X = c.largo / 2, Y = c.fondo / 2, hay = new Set<string>(), mira = (u: number, v: number) => { const p = aMundo(c, u, v); hay.add(pisa(...p)); if (mundo.enPuente(p)) hay.add('puente'); };
  for (let u = -X; u <= X + 0.01; u += (2 * X) / Math.ceil(2 * X)) for (let v = -Y; v <= Y + 0.01; v += (2 * Y) / Math.ceil(2 * Y)) mira(u, v);
  if (c.ala) for (let u = -0.5; u <= 0.51; u += 1 / Math.ceil(c.ala.ancho)) for (let v = 0; v <= 1.01; v += 1 / Math.ceil(c.ala.largo)) mira(c.ala.corre + u * c.ala.ancho, -Y - v * c.ala.largo);
  const l = ([['puente', 'la rampa de un puente'], ['calle', 'una calle'], ['vereda', 'una vereda'], ['agua', 'el agua'], ['vecino', 'otro edificio']] as const).filter(([k]) => hay.has(k)).map(([, t]) => t); return l.length ? `Queda sobre ${l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0]}.` : '';
}
/** Hacia dónde conviene ponerla: en una ladera, a lo largo de la curva de nivel y con el frente cuesta abajo; en lo plano, de frente a la cámara. */
export function orientar([e, n]: Lugar, base: (x: number, z: number) => number, camara: { x: number; z: number }): number {
  const d = 6, gx = (base(e + d, -n) - base(e - d, -n)) / (2 * d), gy = (base(e, -n - d) - base(e, -n + d)) / (2 * d), [x, y] = Math.hypot(gx, gy) > 0.12 ? [-gx, -gy] : [camara.x - e, -camara.z - n]; return Math.atan2(x, -y);
}

interface Con { mundo: Mundo; poner: (c: CasaPropia) => void; avisar: (t: string) => void; dibujar: () => void; nuevoId: () => string; suelo: (x: number, y: number) => T.Vector3 | null; salir: () => void }
const BIEN = 0x8fd18a, OJO = 0xffb03a;
/** La herramienta Casa: su bandeja, la casa que sigue al cursor y el contorno del suelo que va a quedar plano. */
export class Casar {
  activa = false; estilo: Estilo = { ...ESTILO }; private gira = 0; private raton: { x: number; y: number } | null = null; private espera = false;
  private grupo = new T.Group(); private obra: ReturnType<Propias['armar']> | null = null; private clave = ''; private borde = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: BIEN, toneMapped: false, fog: false })); private ultima: CasaPropia | null = null; private aviso = '';
  constructor(private con: Con, private bandeja: HTMLElement) { this.grupo.visible = this.borde.visible = false; this.borde.frustumCulled = false; }
  /** Recién con el mapa abierto hay materiales para dibujarla. */
  armar() { this.con.mundo.escena.add(this.grupo); this.con.mundo.encima.add(this.borde); }
  usar(si: boolean) { if (si === this.activa) return; this.activa = si; this.gira = 0; this.raton = null; this.esconder(); this.bandeja.hidden = !si; if (si) this.pintar(); this.con.dibujar(); }
  private pintar() {
    const cambia = (n: Partial<Estilo>) => { this.estilo = { ...this.estilo, ...n }; this.pintar(); this.seguir(); };
    this.bandeja.replaceChildren(hacer('div', { className: 'casa' }, ...principales(this.estilo, cambia)), hacer('p', { role: 'status' }, this.aviso || 'Hacé clic donde la quieras, también en la montaña: el suelo se acomoda solo. R la gira, Esc termina.'));
  }
  private en(p: T.Vector3): CasaPropia {
    const base = (x: number, z: number) => this.con.mundo.relieve.natural(x, z), en: Lugar = [Math.round(p.x * 100) / 100, Math.round(-p.z * 100) / 100], g = orientar(en, base, this.con.mundo.camara.position) + this.gira;
    return alNivel(enMedida({ id: 'nueva', ...this.estilo, en, giro: Math.round(Math.atan2(Math.sin(g), Math.cos(g)) * 1000) / 1000, y: 0 }), base);
  }
  /** Muestra una casa donde todavía no está: la que se va a poner, o la que se arrastra. No toca el terreno. */
  previa(c: CasaPropia): string {
    const { id: _, en: __, giro: ___, y: ____, ...forma } = c, clave = JSON.stringify(forma);
    if (clave !== this.clave) { this.vaciar(); this.obra = this.con.mundo.propias.armar({ ...c, en: [0, 0], giro: 0, y: 0 }, false); this.grupo.add(this.obra.grupo); this.clave = clave; }
    const sube = this.con.mundo.chunks.escalon(c.en[0], -c.en[1]); this.grupo.position.set(c.en[0], c.y + sube, -c.en[1]); this.grupo.rotation.y = c.giro;
    const aviso = encima(c, this.con.mundo), v: number[] = [], y = c.y + sube + 0.1;
    for (const [x, z, a, b] of planoDe(c).rect) { const k = Math.cos(c.giro), s = Math.sin(c.giro), q = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([m, n]) => [x + m * k + n * s, z - m * s + n * k]); q.forEach((p, i) => { const r = q[(i + 1) % 4]; v.push(p[0], y, p[1], r[0], y, r[1]); }); }
    const l = contorno(c); l.forEach((p, i) => { const [a, b] = aMundo(c, ...p), [d, e] = aMundo(c, ...l[(i + 1) % l.length]); v.push(a, y, -b, d, y, -e); });
    this.borde.geometry.dispose(); this.borde.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)); (this.borde.material as T.LineBasicMaterial).color.set(aviso ? OJO : BIEN); this.grupo.visible = this.borde.visible = true; this.con.dibujar(); return aviso;
  }
  esconder() { this.grupo.visible = this.borde.visible = false; this.ultima = null; if (this.aviso) { this.aviso = ''; if (this.activa) this.pintar(); } this.con.dibujar(); }
  private vaciar() { if (this.obra) { this.grupo.remove(this.obra.grupo); this.con.mundo.propias.soltar(this.obra); this.obra = null; } this.clave = ''; }
  pasar(x: number, y: number) { this.raton = { x, y }; if (this.espera) return; this.espera = true; requestAnimationFrame(() => { this.espera = false; this.seguir(); }); }
  private seguir() {
    if (!this.activa || !this.raton) return; const p = this.con.suelo(this.raton.x, this.raton.y); if (!p) return this.esconder();
    const c = this.en(p), aviso = this.previa(c); this.ultima = c; if (aviso !== this.aviso) { this.aviso = aviso; this.pintar(); }
  }
  tecla(k: string): boolean { if (k !== 'KeyR') return false; this.gira += Math.PI / 12; this.seguir(); return true; }
  clic(x: number, y: number) {
    this.raton = { x, y }; this.seguir(); const c = this.ultima; if (!c) return this.con.avisar('Ahí no hay suelo cerca. Acercate un poco y probá de nuevo.');
    this.con.salir(); this.con.poner({ ...c, id: this.con.nuevoId() });
  }
}
