import * as T from 'three';

/*
 * El tirador de lo elegido, todo en uno: flechas para correrlo (la verde, para subirlo y bajarlo), el aro para girarlo y el cubito para el tamaño. No hay modos: se hace lo que se agarra.
 * Las flechas van según `rumbo`: a la calle o norte-sur. Lo pegado a una pared se corre por ella.
 */
export type Modo = 'translate' | 'rotate' | 'scale';
type Eje = 'X' | 'Z' | 'Y' | 'plano' | 'giro' | 'tamanio';
/** Qué se puede hacer con lo elegido. */
export interface Puede { pared: boolean; gira: boolean; escala: boolean; /** Se puede subir y bajar. */ alza?: boolean }
const ROJO = 0xff5547, AZUL = 0x4b8dff, VERDE = 0x59cf6b, AMBAR = 0xffc14d, CLARO = 0xf4f0e6, ORDEN: Eje[] = ['tamanio', 'X', 'Z', 'Y', 'plano', 'giro'], ARRIBA = new T.Vector3(0, 1, 0);
const tinta = (color: number, opacity = 0.95) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });

/** El giro equivalente más chico: las flechas de una calle son iguales cada cuarto de vuelta. */
export const cuarto = (g: number) => g - Math.round(g / (Math.PI / 2)) * (Math.PI / 2);
const GRADO = Math.PI / 180;
/** Un giro que quedó casi a escuadra con las flechas (a menos de 4° de un octavo de vuelta) se acomoda justo. */
export function aEscuadra(g: number, marco: number): number { const n = marco + Math.round((g - marco) / (45 * GRADO)) * 45 * GRADO; return Math.abs(g - n) < 4 * GRADO ? n : g; }
/** De a 5°, contando desde las flechas: así una pared puede quedar justo paralela a la calle. */
export const dePasos = (g: number, marco: number) => marco + Math.round((g - marco) / (5 * GRADO)) * 5 * GRADO;
/** Metros sobre un eje donde pasa más cerca un rayo. Null si van casi parejos. */
export function sobreEje(r: T.Ray, en: T.Vector3, va: T.Vector3): number | null {
  const w = new T.Vector3().subVectors(en, r.origin), b = va.dot(r.direction), det = 1 - b * b; return det < 1e-3 ? null : (b * r.direction.dot(w) - va.dot(w)) / det;
}

export class Gizmo extends T.EventDispatcher<{ change: object; mouseDown: { copia: boolean }; objectChange: object; mouseUp: object }> {
  object: T.Object3D | undefined; axis: Eje | null = null; enabled = true; tirando = false;
  private puede: Puede = { pared: false, gira: true, escala: true }; private raiz = new T.Group(); private manijas = new Map<Eje, { ve: T.Group; toca: T.Mesh[]; tinta: T.MeshBasicMaterial; color: number; opaca: number }>(); private rayo = new T.Raycaster();
  /** Para dónde van las flechas ahora. */
  marco = 0; private vista = ''; private de = { p: new T.Vector3(), q: new T.Quaternion(), s: 1, t: 0, en: new T.Vector3(), x: 0, y: 0, modo: 'translate' as Modo };
  /** `rumbo`: para dónde van las flechas en un lugar, en radianes. */
  constructor(private camara: T.PerspectiveCamera, private lienzo: HTMLElement, private rumbo: (x: number, z: number) => number) {
    super(); const nada = tinta(0, 0), pone = (e: Eje, color: number, opaca: number, ve: T.BufferGeometry[], toca: T.BufferGeometry[]) => {
      const m = tinta(color, opaca), g = new T.Group(); for (const q of ve) { const o = new T.Mesh(q, m); o.renderOrder = e === 'plano' ? 1 : 2; g.add(o); } const l = toca.map((q) => { const o = new T.Mesh(q, nada); o.visible = false; g.add(o); return o; }); g.name = e; this.raiz.add(g); this.manijas.set(e, { ve: g, toca: l, tinta: m, color, opaca });
    };
    const flecha = (gira: (g: T.BufferGeometry) => T.BufferGeometry) => [1, -1].flatMap((k) => [new T.CylinderGeometry(0.016, 0.016, 0.62, 8).translate(0, 0.56, 0), new T.ConeGeometry(0.075, 0.22, 16).translate(0, 0.97, 0)].map((g) => gira(k < 0 ? g.rotateX(Math.PI) : g))), dedo = (gira: (g: T.BufferGeometry) => T.BufferGeometry) => [1, -1].map((k) => gira(new T.CylinderGeometry(0.11, 0.11, 0.86, 8).translate(0, 0.67 * k, 0)));
    const aX = (g: T.BufferGeometry) => g.rotateZ(-Math.PI / 2), aZ = (g: T.BufferGeometry) => g.rotateX(Math.PI / 2), igual = (g: T.BufferGeometry) => g;
    pone('X', ROJO, 0.95, flecha(aX), dedo(aX)); pone('Z', AZUL, 0.95, flecha(aZ), dedo(aZ)); pone('Y', VERDE, 0.95, flecha(igual), dedo(igual));
    pone('plano', CLARO, 0.45, [new T.BoxGeometry(0.3, 0.02, 0.3)], [new T.BoxGeometry(0.36, 0.06, 0.36)]);
    pone('giro', AMBAR, 0.9, [new T.TorusGeometry(1.3, 0.02, 8, 80).rotateX(Math.PI / 2)], [new T.TorusGeometry(1.3, 0.1, 6, 40).rotateX(Math.PI / 2)]);
    pone('tamanio', CLARO, 1, [new T.BoxGeometry(0.16, 0.16, 0.16)], [new T.BoxGeometry(0.26, 0.26, 0.26)]);
    const { raiz } = this, orden = raiz.updateMatrixWorld.bind(raiz); raiz.updateMatrixWorld = (f) => { this.acomodar(); orden(f); }; raiz.visible = false;
    lienzo.addEventListener('pointerdown', (e) => { if (e.button || e.shiftKey || !this.enabled || !this.object) return; this.buscar(e); if (this.axis && this.agarrar(e)) lienzo.setPointerCapture(e.pointerId); });
    lienzo.addEventListener('pointermove', (e) => { if (this.tirando && !(e.buttons & 1)) return this.soltar(); if (!this.enabled || !this.object) return; if (this.tirando) this.tirar(e); else if (!e.buttons) this.buscar(e); });
    for (const q of ['pointerup', 'pointercancel'] as const) lienzo.addEventListener(q, () => this.soltar());
  }
  /** Deja lo agarrado donde está. Con otro botón apretado, soltar el izquierdo llega como un movimiento y no como `pointerup`; y si la ventana pierde el foco, no llega nada. */
  soltar() { if (!this.tirando) return; try { this.dispatchEvent({ type: 'mouseUp' }); } finally { this.tirando = false; this.axis = null; this.pintar(); } }
  getHelper() { return this.raiz; }
  /** Qué se está haciendo con lo que se agarró. */
  getMode(): Modo { return this.tirando ? this.de.modo : 'translate'; }
  attach(o: T.Object3D) { this.object = o; this.raiz.visible = true; this.vista = ''; }
  detach() { this.object = undefined; this.axis = null; this.raiz.visible = false; }
  permitir(p: Puede) { this.puede = p; this.vista = ''; }
  /** Vuelve a mirar para dónde van las flechas. */
  orientar() { this.vista = ''; this.dispatchEvent({ type: 'change' }); }
  private se(e: Eje) { const { pared, gira, escala, alza } = this.puede; return e === 'giro' ? gira && !pared : e === 'tamanio' ? escala : e === 'Y' ? pared || !!alza : e === 'Z' ? !pared : true; }

  /** Lo pone sobre lo elegido, siempre del mismo tamaño en pantalla. */
  private acomodar() {
    const { object: o, raiz, camara, puede } = this; if (!o) return; const { x, y, z } = o.position, clave = `${x} ${z} ${o.quaternion.y} ${o.quaternion.w}`;
    if (!this.tirando && clave !== this.vista) { this.vista = clave; this.marco = puede.pared ? this.giro(o.quaternion) : cuarto(this.rumbo(x, z)); for (const [e, m] of this.manijas) m.ve.visible = this.se(e); }
    raiz.position.set(x, y, z); raiz.rotation.set(0, puede.pared && this.tirando ? this.giro(o.quaternion) : this.marco, 0); raiz.scale.setScalar(Math.max(0.01, raiz.position.distanceTo(camara.position) * Math.tan((Math.PI * camara.fov) / 360) * 0.38));
    this.manijas.get('plano')!.ve.rotation.x = puede.pared ? Math.PI / 2 : 0; this.manijas.get('tamanio')!.ve.position.set(0.62, puede.pared ? 0.62 : 0, puede.pared ? 0 : 0.62);
  }
  private giro(q: T.Quaternion) { return new T.Euler().setFromQuaternion(q, 'YXZ').y; }
  private apuntar(e: { clientX: number; clientY: number }): T.Ray { const b = this.lienzo.getBoundingClientRect(); this.camara.updateMatrixWorld(); this.rayo.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.camara); return this.rayo.ray; }
  private buscar(e: PointerEvent) {
    if (!this.raiz.visible) return; this.apuntar(e); this.raiz.updateMatrixWorld(true); const era = this.axis; this.axis = ORDEN.find((k) => this.se(k) && this.rayo.intersectObjects(this.manijas.get(k)!.toca, false).length > 0) ?? null; if (era !== this.axis) this.pintar();
  }
  private pintar() { for (const [e, m] of this.manijas) { const si = e === this.axis; m.tinta.color.set(si ? 0xffef9a : m.color); m.tinta.opacity = si ? 1 : this.tirando ? m.opaca * 0.35 : m.opaca; } this.dispatchEvent({ type: 'change' }); }
  private va(): T.Vector3 { return this.axis === 'Y' ? ARRIBA.clone() : new T.Vector3(this.axis === 'X' ? 1 : 0, 0, this.axis === 'Z' ? 1 : 0).applyAxisAngle(ARRIBA, this.marco); }
  /** Dónde toca el rayo el plano en que se mueve: el piso, o la pared. */
  private enPlano(r: T.Ray): T.Vector3 | null { const n = this.puede.pared ? new T.Vector3(0, 0, 1).applyAxisAngle(ARRIBA, this.marco) : ARRIBA; const p = r.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(n, this.de.p), new T.Vector3()); return p && p.distanceTo(r.origin) < 3000 ? p : null; }
  private centro() { const p = this.de.p.clone().project(this.camara), b = this.lienzo.getBoundingClientRect(); return [b.left + ((p.x + 1) / 2) * b.width, b.top + ((1 - p.y) / 2) * b.height]; }
  private agarrar(e: PointerEvent): boolean {
    const o = this.object!, d = this.de, r = this.apuntar(e); d.p.copy(o.position); d.q.copy(o.quaternion); d.s = o.scale.x; d.x = e.clientX; d.y = e.clientY; d.modo = this.axis === 'giro' ? 'rotate' : this.axis === 'tamanio' ? 'scale' : 'translate';
    if (d.modo === 'scale') { const [x, y] = this.centro(); d.t = Math.max(8, Math.hypot(e.clientX - x, e.clientY - y)); }
    else if (this.axis === 'plano' || d.modo === 'rotate') { const p = this.enPlano(r); if (!p) return false; d.en.copy(p); }
    else { const t = sobreEje(r, d.p, this.va()); if (t === null) return false; d.t = t; }
    this.tirando = true; this.pintar(); this.dispatchEvent({ type: 'mouseDown', copia: e.altKey }); return true;
  }
  private tirar(e: PointerEvent) {
    const o = this.object!, d = this.de, r = this.apuntar(e);
    if (d.modo === 'scale') { const [x, y] = this.centro(); o.scale.setScalar(d.s * Math.max(0.05, Math.hypot(e.clientX - x, e.clientY - y) / d.t)); }
    else if (d.modo === 'rotate') {
      let g = (e.clientX - d.x) * 0.01; if (Math.abs(r.direction.y) > 0.12) { const p = this.enPlano(r); if (!p) return; g = Math.atan2(-(p.z - d.p.z), p.x - d.p.x) - Math.atan2(-(d.en.z - d.p.z), d.en.x - d.p.x); } // casi al ras del piso, con el cursor de costado
      o.quaternion.setFromAxisAngle(ARRIBA, g).multiply(d.q);
    } else if (this.axis === 'plano') { const p = this.enPlano(r); if (!p) return; o.position.copy(d.p).add(p.sub(d.en)); }
    else { const t = sobreEje(r, d.p, this.va()); if (t === null || Math.abs(t - d.t) > 3000) return; o.position.copy(d.p).addScaledVector(this.va(), t - d.t); }
    this.dispatchEvent({ type: 'objectChange' }); this.dispatchEvent({ type: 'change' });
  }
}
