import * as T from 'three';
import { MUROS, TECHOS, type Lugar } from '../src/ediciones';
import { LIMITES, Propias, aCasa, aMundo, alNivel, contorno, enMedida, planoDe, type CasaPropia, type FormaBase, type FormaTecho } from '../src/propias';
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
export type Lado = 'izquierda' | 'derecha' | 'atras' | 'frente' | 'ala' | 'ala-izquierda' | 'ala-derecha';
/** De dónde se puede tirar: el medio de cada pared, en metros de la casa, y para qué lado sale. El lado de afuera de una L es del cuerpo. */
export function lados(c: CasaPropia): { que: Lado; en: Lugar; sale: Lugar }[] {
  const X = c.largo / 2, Y = c.fondo / 2, a = c.base === 'rect' ? undefined : c.ala, l: ReturnType<typeof lados> = [{ que: 'izquierda', en: [-X, 0], sale: [-1, 0] }, { que: 'derecha', en: [X, 0], sale: [1, 0] }, { que: 'atras', en: [0, Y], sale: [0, 1] }];
  if (!a) return [...l, { que: 'frente', en: [0, -Y], sale: [0, -1] }];
  const i = a.corre - a.ancho / 2, d = a.corre + a.ancho / 2, v = -Y - a.largo / 2, libre = i + X > X - d ? (i - X) / 2 : (d + X) / 2; // la pared del frente que deja libre el ala
  l.push({ que: 'frente', en: [libre, -Y], sale: [0, -1] }, { que: 'ala', en: [a.corre, -Y - a.largo], sale: [0, -1] });
  if (i > -X + 0.02) l.push({ que: 'ala-izquierda', en: [i, v], sale: [-1, 0] }); if (d < X - 0.02) l.push({ que: 'ala-derecha', en: [d, v], sale: [1, 0] }); return l;
}
/** Corre una pared `du`, `dv` metros (en ejes de la casa). La de enfrente no se mueve, y en las medidas mínima y máxima se planta. */
export function estirar(c: CasaPropia, que: Lado, du: number, dv: number, base: (x: number, z: number) => number): CasaPropia {
  const r = (v: number) => Math.round(v * 10) / 10, tope = (v: number, [a, b]: readonly number[]) => Math.min(b, Math.max(a, v)), a = c.ala; let u = 0, v = 0, n: Partial<CasaPropia> = {};
  if (que === 'izquierda' || que === 'derecha') {
    const s = que === 'derecha' ? 1 : -1, largo = tope(Math.max(c.fondo, a ? a.ancho + (c.base === 'T' ? 2 : 1.5) : 0, r(c.largo + s * du)), LIMITES.largo); u = (s * (largo - c.largo)) / 2; n = { largo, ...(a ? { ala: { ...a, corre: a.corre - (c.base === 'T' ? u : 0) } } : {}) };
  } else if (que === 'atras' || que === 'frente') {
    const s = que === 'atras' ? 1 : -1, fondo = Math.min(c.largo, tope(Math.max(a?.ancho ?? 0, r(c.fondo + s * dv)), LIMITES.fondo)); v = (s * (fondo - c.fondo)) / 2; n = { fondo, ...(a && s < 0 ? { ala: { ...a, largo: tope(a.largo - (fondo - c.fondo), LIMITES.sale) } } : {}) }; // la punta del ala queda donde estaba
  } else if (a) {
    if (que === 'ala') n = { ala: { ...a, largo: tope(r(a.largo - dv), LIMITES.sale) } };
    else { const s = que === 'ala-derecha' ? 1 : -1, borde = c.largo / 2 - 1, fijo = a.corre - (s * a.ancho) / 2, ancho = tope(r(a.ancho + s * du), [LIMITES.ala[0], Math.max(LIMITES.ala[0], Math.min(LIMITES.ala[1], c.fondo, c.base === 'T' ? borde - s * fijo : c.largo - 1.5))]); n = { ala: { ...a, ancho, corre: fijo + (s * ancho) / 2 } }; }
  }
  const en = aMundo(c, u, v).map((q) => Math.round(q * 100) / 100) as Lugar; return cambiada(c, { ...n, en }, base);
}
/** Lo que se está midiendo, para mostrarlo mientras se tira. */
export function medidaDe(c: CasaPropia, que: Lado): string { const m = (v: number) => `${v.toFixed(1).replace('.', ',')} m`; return que === 'izquierda' || que === 'derecha' ? `Largo: ${m(c.largo)}` : que === 'atras' || que === 'frente' ? `Fondo: ${m(c.fondo)}` : que === 'ala' ? `El ala sale ${m(c.ala!.largo)}` : `Ancho del ala: ${m(c.ala!.ancho)}`; }
/** Qué pisa la casa, para avisar. Nunca lo impide. */
export function encima(c: CasaPropia, mundo: Pick<Mundo, 'pisa' | 'enPuente'>): string {
  const pisa = mundo.pisa(c.id, []), X = c.largo / 2, Y = c.fondo / 2, hay = new Set<string>(), mira = (u: number, v: number) => { const p = aMundo(c, u, v); hay.add(pisa(...p)); if (mundo.enPuente(p)) hay.add('puente'); };
  for (let u = -X; u <= X + 0.01; u += (2 * X) / Math.ceil(2 * X)) for (let v = -Y; v <= Y + 0.01; v += (2 * Y) / Math.ceil(2 * Y)) mira(u, v);
  if (c.ala) for (let u = -0.5; u <= 0.51; u += 1 / Math.ceil(c.ala.ancho)) for (let v = 0; v <= 1.01; v += 1 / Math.ceil(c.ala.largo)) mira(c.ala.corre + u * c.ala.ancho, -Y - v * c.ala.largo);
  const l = ([['puente', 'la rampa de un puente'], ['calle', 'una calle'], ['vereda', 'una vereda'], ['agua', 'el agua'], ['vecino', 'otro edificio']] as const).filter(([k]) => hay.has(k)).map(([, t]) => t); return l.length ? `Queda sobre ${l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0]}.` : '';
}
/** Hacia dónde conviene ponerla: en una ladera, a lo largo de la curva de nivel y con el frente cuesta abajo; en lo plano, de frente a la cámara. */
export function orientar([e, n]: Lugar, base: (x: number, z: number) => number, camara: { x: number; z: number }, calle: number | null = null): number {
  const d = 6, gx = (base(e + d, -n) - base(e - d, -n)) / (2 * d), gy = (base(e, -n - d) - base(e, -n + d)) / (2 * d), ladera = Math.hypot(gx, gy) > 0.12, [x, y] = ladera ? [-gx, -gy] : [camara.x - e, -camara.z - n], g = Math.atan2(x, -y); return ladera || calle === null ? g : calle + Math.round((g - calle) / (Math.PI / 2)) * (Math.PI / 2); // en lo llano, a escuadra con la calle
}

interface Con { mundo: Mundo; poner: (c: CasaPropia) => void; avisar: (t: string) => void; dibujar: () => void; nuevoId: () => string; suelo: (x: number, y: number) => T.Vector3 | null; salir: () => void }
const BIEN = 0x8fd18a, OJO = 0xffb03a;
/** La herramienta Casa: su bandeja, la casa que sigue al cursor y el contorno del suelo que va a quedar plano. */
export class Casar {
  activa = false; estilo: Estilo = { ...ESTILO }; private gira = 0; private raton: { x: number; y: number } | null = null; private espera = false;
  private grupo = new T.Group(); private obra: ReturnType<Propias['armar']> | null = null; private clave = ''; private borde = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: BIEN, toneMapped: false, fog: false })); private ultima: CasaPropia | null = null; private aviso = '';
  constructor(private con: Con, private bandeja: HTMLElement) { this.grupo.visible = this.borde.visible = false; this.borde.frustumCulled = false; }
  /** Recién con el mapa abierto hay materiales para dibujarla. */
  armar() { this.con.mundo.escena.add(this.grupo); this.con.mundo.encima.add(this.borde, this.manijas); }
  usar(si: boolean) { if (si === this.activa) return; this.activa = si; this.gira = 0; this.raton = null; this.esconder(); this.bandeja.hidden = !si; if (si) this.pintar(); this.con.dibujar(); }
  private pintar() {
    const cambia = (n: Partial<Estilo>) => { this.estilo = { ...this.estilo, ...n }; this.pintar(); this.seguir(); };
    this.bandeja.replaceChildren(hacer('div', { className: 'casa' }, ...principales(this.estilo, cambia)), hacer('p', { role: 'status' }, this.aviso || 'Hacé clic donde la quieras, también en la montaña: el suelo se acomoda solo. R la gira, Esc termina.'));
  }
  private en(p: T.Vector3): CasaPropia {
    const base = (x: number, z: number) => this.con.mundo.relieve.natural(x, z), en: Lugar = [Math.round(p.x * 100) / 100, Math.round(-p.z * 100) / 100], g = orientar(en, base, this.con.mundo.camara.position, this.con.mundo.rumbo(en)) + this.gira;
    return alNivel(enMedida({ id: 'nueva', ...this.estilo, en, giro: Math.round(Math.atan2(Math.sin(g), Math.cos(g)) * 1000) / 1000, y: 0 }), base);
  }
  // ---------- las manijas de la casa elegida
  private manijas = new T.Group(); private bola = new T.SphereGeometry(1, 20, 14); private si = new T.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false, fog: false }); private viva = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false });
  private agarre: { c: CasaPropia; que: Lado; desde: Lugar; y: number; ahora: CasaPropia } | null = null; private tirando = false;
  marcar(c: CasaPropia | null) {
    this.manijas.clear(); if (!c) return; const sube = this.con.mundo.chunks.escalon(c.en[0], -c.en[1]);
    for (const l of lados(c)) { const o = new T.Mesh(this.bola, l.que === this.agarre?.que ? this.viva : this.si), [e, n] = aMundo(c, l.en[0] + l.sale[0] * 0.9, l.en[1] + l.sale[1] * 0.9); o.position.set(e, c.y + sube + 1.3, -n); o.userData.que = l.que; this.manijas.add(o); } this.medir();
  }
  /** Siempre del mismo tamaño en pantalla. */
  medir() { const { position: p } = this.con.mundo.camara; for (const o of this.manijas.children) o.scale.setScalar(Math.max(0.12, o.position.distanceTo(p) * 0.012 * this.con.mundo.estira)); }
  /** La manija que hay bajo el cursor. */
  sobre(r: T.Ray): T.Object3D | null { let mejor: T.Object3D | null = null, d = 1.6; for (const o of this.manijas.children) { const t = r.distanceToPoint(o.position) / o.scale.x; if (t < d) { d = t; mejor = o; } } return mejor; }
  /** Dónde cruza el rayo la altura de la manija, en metros de la casa. */
  private punto(r: T.Ray, c: CasaPropia, y: number): Lugar | null { const p = r.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), new T.Vector3()); return p && p.distanceTo(r.origin) < 2000 ? aCasa(c, p.x, -p.z) : null; }
  get tira() { return !!this.agarre; }
  agarrar(r: T.Ray, c: CasaPropia): boolean { const o = this.sobre(r), desde = o && this.punto(r, c, o.position.y); if (!o || !desde) return false; this.agarre = { c, que: o.userData.que, desde, y: o.position.y, ahora: c }; return true; }
  /** Devuelve qué mostrar: la medida, y si pisa algo. */
  tirar(r: T.Ray): string {
    const g = this.agarre, p = g && this.punto(r, g.c, g.y); if (!g || !p) return ''; const c = estirar(g.c, g.que, p[0] - g.desde[0], p[1] - g.desde[1], (x, z) => this.con.mundo.relieve.natural(x, z)); g.ahora = c; this.tirando = true; const aviso = this.previa(c); this.marcar(c); return [medidaDe(c, g.que), aviso].filter(Boolean).join(' · ');
  }
  /** Suelta la manija. Devuelve la casa si cambió. */
  largar(cancela = false): CasaPropia | null { const g = this.agarre, hubo = this.tirando; this.agarre = null; this.tirando = false; if (!g) return null; if (hubo) this.esconder(); this.marcar(g.c); const igual = (['largo', 'fondo'] as const).every((k) => g.c[k] === g.ahora[k]) && JSON.stringify(g.c.ala) === JSON.stringify(g.ahora.ala); return cancela || !hubo || igual ? null : g.ahora; }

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
  /** La figura que se está estirando o llevando, mientras se arrastra. */
  get figura() { return this.grupo.visible ? this.grupo : null; }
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
