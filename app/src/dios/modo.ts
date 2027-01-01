import * as T from 'three';
import { traer } from '../cola';
import { Dano } from './dano';
import { ALCANCE, ONDA, Desastres, huella, type Fuerza, type Huella, type Lugar, type Poder } from './desastres';
import { golpes } from '../golpes';
import { apuntar } from './formas';
import { Sonido } from './sonido';

/** Los contornos que arma herramientas/huellas.mjs. */
export const abrirHuellas = (l: number[][]): Huella[] => l.map((e) => { let x = 0, y = 0; const a: number[] = []; for (let i = 0; i < e.length; i += 2) { x += e[i]; y += e[i + 1]; a.push(x / 10, y / 10); } return huella(a); });

const PODERES: [Poder, string, string][] = [['volcan', 'Volcán', 'Rompe la tierra, crece y larga lava'], ['meteorito', 'Meteorito', 'Un megacráter y una onda de fuego'], ['lluvia', 'Lluvia de meteoritos', 'Muchos y chicos'], ['tsunami', 'Tsunami', 'La ola sale del lago Lácar'], ['terremoto', 'Terremoto', 'Sacude y voltea edificios'], ['tornado', 'Tornado', 'Avanza hacia donde mirás'], ['rayo', 'Rayo', 'Cae y prende fuego']];
const TAMANOS = ['Chico', 'Grande', 'Apocalíptico'];
const crear = <K extends keyof HTMLElementTagNameMap>(tipo: K, clase = '', ...dentro: (Node | string)[]) => { const e = document.createElement(tipo); if (clase) e.className = clase; e.append(...dentro); return e; };
const icono = (id: string) => { const s = crear('span'); s.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#i-${id}"/></svg>`; return s.firstElementChild!; };

interface Afuera extends Omit<Lugar, 'dano' | 'sonido' | 'edificios' | 'destello'> {
  render: T.WebGLRenderer; camara: T.PerspectiveCamera; lienzo: HTMLElement; boton: HTMLElement; lugar: HTMLElement; /** La barra de la parca. */ barra: HTMLElement; /** Metros de risco sobre el terreno. */ enRisco(x: number, z: number): number; huellas: string; jugando(): boolean; rumbo(): number;
  /** Las casas de afuera del casco y los edificios especiales: llegan después. */ otras(): number[][];
  /** Congela la imagen mientras se preparan los sombreadores nuevos. */ tapar(): void; /** Se apretó «Reconstruir todo». */ reconstruido(): void;
}

/** El modo dios: el panel, la mira y los desastres. Apagado no gasta nada. */
export class ModoDios {
  abierto = false; readonly grupo = new T.Group(); readonly dano: Dano; private d?: Desastres; private sonido = new Sonido(); private poder: Poder = 'volcan'; private fuerza: Fuerza = 1; private mira?: T.Mesh; private donde: { x: number; y: number; z: number } | null = null;
  private huellas?: Huella[]; private pidiendo?: Promise<void>; private raton = new T.Vector2(); private hayRaton = false; private muestra?: T.Object3D; private destello = crear('div'); private quieto = matchMedia('(prefers-reduced-motion: reduce)').matches; private miro = 0;
  private parca = false; /** El poder que lleva la parca: ninguno hasta que se elige uno, aparte del que está marcado en el panel. */ private mano: Poder | null = null; private giro = 0; private poner = () => {}; private piso = (x: number, z: number) => this.d!.piso(x, z) + this.a.enRisco(x, z);
  private rehacer = crear('button', 'rehacer', 'Reconstruir todo');

  constructor(private a: Afuera) {
    this.dano = new Dano(a.render); this.destello.id = 'destello'; a.lienzo.after(this.destello); a.boton.onclick = () => { this.alternar(); a.boton.blur(); }; this.armarPanel(); this.armarBarra();
    let x = 0, y = 0, cuando = 0; const l = a.lienzo;
    l.addEventListener('pointerdown', (e) => { x = e.clientX; y = e.clientY; cuando = e.timeStamp; });
    l.addEventListener('pointermove', (e) => { this.raton.set(e.clientX, e.clientY); this.hayRaton = e.pointerType === 'mouse'; });
    l.addEventListener('mousedown', (e) => { if (e.button === 0 && this.parca && !this.abierto && document.pointerLockElement === l) this.tirar(); }); // el primer clic solo toma el mouse
    l.addEventListener('pointerup', (e) => { if (this.abierto && a.jugando() && e.button === 0 && Math.hypot(e.clientX - x, e.clientY - y) < 9 && e.timeStamp - cuando < 450) this.tocar(e.clientX, e.clientY); }); // arrastrar sigue siendo mirar
  }
  get desastres() { return this.d; }
  /** Si ahí ya no queda nada en pie. */
  arrasado(x: number, z: number) { return this.dano.activo && this.dano.celdas.tiene(x, z); }

  private armarPanel() {
    const { lugar } = this.a, lista = crear('div', 'poderes'), botones = PODERES.map(([p, nombre, que]) => { const b = crear('button', '', icono(p), crear('span', '', nombre)); b.title = que; b.onclick = () => { this.poder = p; this.poner(); b.blur(); }; lista.append(b); return b; });
    const tira = crear('div', 'tira'), radios = TAMANOS.map((n, i) => { const r = crear('input'); r.type = 'radio'; r.name = 'fuerza'; r.checked = i === 1; r.onchange = () => { this.fuerza = i as Fuerza; this.poner(); r.blur(); }; tira.append(crear('label', '', r, crear('span', '', n))); return r; }); tira.setAttribute('role', 'radiogroup'); tira.setAttribute('aria-label', 'Tamaño');
    this.poner = () => { botones.forEach((b, i) => b.setAttribute('aria-pressed', String(PODERES[i][0] === this.poder))); radios.forEach((r, i) => { r.checked = i === this.fuerza; }); };
    const suena = crear('input', 'llave'); suena.type = 'checkbox'; suena.checked = true; suena.setAttribute('role', 'switch'); suena.onchange = () => { this.sonido.activo = suena.checked; if (!suena.checked) this.sonido.callar(); suena.blur(); };
    this.rehacer.onclick = () => { this.reconstruir(); this.rehacer.blur(); }; lugar.append(lista, tira, crear('label', 'suena', 'Sonido', suena), this.rehacer); this.poner();
  }
  private reconstruir() { this.d?.reconstruir(); this.a.reconstruido(); this.a.avisar('Todo como estaba'); }

  /** Los poderes a mano para la parca. Los números quedan para cambiar de modo: se eligen con la rueda y se tiran con clic. */
  private armarBarra() {
    const boton = (id: string, nombre: string, que: string, tecla: string, hacer: () => void) => { const letra = crear('span', '', nombre), b = crear('button', '', icono(id), letra, ...(tecla ? [crear('kbd', '', tecla)] : [])); b.title = tecla ? `${que} (${tecla})` : que; b.onclick = () => { if (this.a.jugando()) hacer(); b.blur(); }; this.a.barra.append(b); return { b, letra }; };
    const nada = boton('nada', 'Nada', 'Ningún poder', '', () => { this.mano = null; this.poner(); }).b, l = PODERES.map(([p, nombre, que]) => boton(p, p === 'lluvia' ? 'Lluvia' : nombre, que, '', () => { this.mano = p; this.poner(); this.tirar(); })), t = boton('tamano', '', 'Tamaño del poder', 'T', () => this.agrandar()); boton('rehacer', 'Rehacer', 'Reconstruir todo', 'R', () => this.reconstruir());
    this.a.barra.addEventListener('wheel', (e) => { if (this.rueda(e)) e.preventDefault(); }, { passive: false });
    const antes = this.poner; this.poner = () => { antes(); nada.setAttribute('aria-pressed', String(!this.mano)); this.a.barra.classList.toggle('nada', !this.mano); l.forEach(({ b }, i) => b.setAttribute('aria-pressed', String(PODERES[i][0] === this.mano))); t.letra.textContent = ['Chico', 'Grande', 'Máximo'][this.fuerza]; }; this.poner();
  }
  private agrandar() { this.fuerza = ((this.fuerza + 1) % 3) as Fuerza; this.poner(); this.a.avisar(`Tamaño: ${TAMANOS[this.fuerza].toLowerCase()}`); }
  /** Una tecla de la parca. Falso si no es de ella. */
  tecla(k: string) { if (!this.parca || this.abierto || !this.a.jugando() || (k !== 'KeyT' && k !== 'KeyR')) return false; if (k === 'KeyT') this.agrandar(); else this.reconstruir(); return true; }
  /** La rueda pasa al poder que sigue, sin tirarlo; «Nada» va primero, y después del último se vuelve a él. Falso si no es de la parca. */
  rueda(e: Pick<WheelEvent, 'deltaY' | 'deltaMode'>) {
    if (!this.parca || this.abierto || !this.a.jugando()) return false; const d = e.deltaY * (e.deltaMode ? 40 : 1); if (d * this.giro < 0) this.giro = 0; this.giro += d; if (Math.abs(this.giro) < 60) return true; // un panel táctil manda muchos pasos chiquitos
    const n = PODERES.length + 1, i = PODERES.findIndex(([p]) => p === this.mano) + 1, s = (i + (this.giro > 0 ? 1 : n - 1)) % n; this.giro = 0; this.mano = s ? PODERES[s - 1][0] : null; this.poner(); return true;
  }
  /** Tira el poder que lleva la parca al medio de la pantalla. Sin ninguno, nada. */
  private tirar() { if (!this.mano) return; this.alistar(); const b = this.a.lienzo.getBoundingClientRect(); this.tocar(b.left + b.width / 2, b.top + b.height / 2, this.mano); }
  /** Al tomar o dejar la parca. */
  empuniar(si: boolean) { if (si === this.parca) return; this.parca = si; this.mano = null; this.poner(); if (si) { this.alistar(); this.a.avisar('Con la rueda elegís un poder y con clic lo tirás donde mirás'); } else this.guardar(); }

  /** Baja lo que falta y prepara los sombreadores, una sola vez mientras se usa. */
  private alistar() {
    this.sonido.abrir(); golpes.abrir(); void this.pedir();
    if (!this.d) { this.d = new Desastres({ ...this.a, dano: this.dano, sonido: this.sonido, edificios: () => this.edificios(), destello: (f) => this.brillar(f) }); this.muestra = this.d.muestras(); this.grupo.add(this.d.grupo); this.mira = this.nuevaMira(); this.grupo.add(this.mira); }
    if (!this.dano.activo) { this.a.tapar(); this.dano.prender(true); }
  }
  private guardar() { if (this.abierto || this.parca) return; if (this.mira) this.mira.visible = false; if (this.d && !this.d.hay) { this.a.tapar(); this.dano.prender(false); } }

  alternar(si = !this.abierto) {
    if (si === this.abierto || !this.a.jugando()) return; this.abierto = si; this.a.lugar.hidden = !si; this.a.boton.setAttribute('aria-pressed', String(si)); document.body.classList.toggle('dios', si);
    if (si) {
      document.exitPointerLock?.(); this.alistar();
      this.a.avisar('Elegí un poder y tocá dónde. Para mirar, arrastrá');
    } else this.guardar();
  }
  private pedir() { return (this.pidiendo ??= traer(this.a.huellas).then(async (b) => { this.huellas = abrirHuellas(JSON.parse(await b.text())); this.todas = undefined; }).catch((e) => { this.pidiendo = undefined; console.warn('huellas', e); })); }
  private todas?: Huella[]; private otras = -1;
  private edificios() { const o = this.a.otras(); if (!this.todas || o.length !== this.otras) { const antes = new Map((this.todas ?? []).map((h) => [h.a, h])); this.otras = o.length; this.todas = [...(this.huellas ?? []), ...o.map((a) => antes.get(a) ?? huella(a))]; } return this.todas; }

  /** Para preparar los sombreadores con la imagen tapada. */
  get preparar(): T.Object3D[] { return this.muestra && this.dano.activo ? [this.muestra] : []; }

  private brillar(f: number) { const e = this.destello; e.style.transition = 'none'; e.style.opacity = String(f * (this.quieto ? 0.25 : 1)); void e.offsetWidth; e.style.transition = 'opacity 1.1s ease-out'; e.style.opacity = '0'; }
  private rayo(x: number, y: number) {
    const { camara, lienzo } = this.a, b = lienzo.getBoundingClientRect(), v = new T.Vector3(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2, 0.5).unproject(camara).sub(camara.position).normalize(); return apuntar(this.piso, camara.position, v);
  }
  private tocar(x: number, y: number, poder = this.poder) {
    const p = this.rayo(x, y); if (!p) { this.a.avisar('Ahí no hay suelo: apuntá más abajo'); return; } if (!this.a.relieve.adentro(p.x, p.z, 600)) { this.a.avisar('Eso queda fuera del mapa'); return; }
    this.sonido.abrir(); void this.pedir().then(() => this.d!.lanzar(poder, p.x, p.z, this.fuerza, this.a.rumbo()));
  }

  private nuevaMira() { const n = 96, g = new T.BufferGeometry(), idx: number[] = [], uv: number[] = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array((n + 1) * 6), 3)); for (let k = 0; k <= n; k++) { uv.push(k / n, 0, k / n, 1); if (k) idx.push(k * 2 - 2, k * 2 - 1, k * 2, k * 2 - 1, k * 2 + 1, k * 2); } g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new T.Mesh(g, this.d!.m.mira); m.frustumCulled = m.visible = false; m.renderOrder = 1200; return m; }
  private ponerMira() {
    const m = this.mira!, centro = this.parca && !this.abierto, poder = centro ? this.mano : this.poder; if (!poder || !(centro || (this.abierto && this.hayRaton)) || document.querySelector('dialog[open]')) { m.visible = false; return; } if (this.miro++ % 2) return;
    const b = this.a.lienzo.getBoundingClientRect(), p = (this.donde = centro ? this.rayo(b.left + b.width / 2, b.top + b.height / 2) : this.rayo(this.raton.x, this.raton.y)); m.visible = !!p; if (!p) return; const r = ALCANCE[poder][this.fuerza] * (poder === 'meteorito' ? ONDA : 1), a = m.geometry.getAttribute('position'), ancho = Math.max(0.4, Math.hypot(p.x - this.a.ojo.x, p.y - this.a.ojo.y, p.z - this.a.ojo.z) * 0.006);
    for (let k = 0; k <= 96; k++) for (const s of [0, 1]) { const w = (k / 96) * Math.PI * 2, q = r + (s ? ancho : 0), x = p.x + Math.cos(w) * q, z = p.z + Math.sin(w) * q; a.setXYZ(k * 2 + s, x, this.piso(x, z) + 0.6, z); } a.needsUpdate = true;
  }
  get apuntado() { return this.donde; }

  /** Una vez por cuadro, con la cámara ubicada. */
  paso(dt: number) { if (!this.d || !this.dano.activo) return; this.ponerMira(); this.d.paso(dt); this.rehacer.disabled = !this.d.hay; }
}
