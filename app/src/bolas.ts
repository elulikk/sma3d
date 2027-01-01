import * as T from 'three';
import type { Derrumbe } from './derrumbe';
import { intocable } from './dios/dano';
import { golpes } from './golpes';
import type { Pieza } from './muebles';
import { Restos } from './restos';

/*
 * Las bolas de plasma del traje de vuelo (diseño propio, violetas). Salen de las manos hacia donde apunta la mira, y donde pegan estallan: abren boquetes en
 * las paredes, voltean árboles, mandan a volar lo que haya en la vereda y marcan el piso. Todo lo que rompen pasa por derrumbe.ts.
 */
const RAPIDEZ = 150, ALCANCE = 320, CADA = 0.28, PASO = 1.2, VIVAS = 14;

/** Contra qué se puede dar. */
export interface Blanco {
  piso(x: number, z: number): number; agua(x: number, z: number): number; /** Alto sobre el piso de la pared o el cerco que hay ahí; 0 si no hay. */ duro(x: number, z: number): number;
  troncos(x: number, z: number, d: number): { x: number; z: number; r: number; alto: number }[]; muebles(x: number, z: number, d: number): Pieza[]; romper(p: Pieza): void; cortar(x: number, z: number): boolean; cambioSombra(): void;
}
type Que = 'suelo' | 'agua' | 'duro' | 'arbol' | 'mueble';

/** Suma luz sin tocar la transparencia de la imagen, que lleva otra cosa (render.ts). */
const LUZ = { transparent: true, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor } as const;
function mancha() {
  const L = 32, px = new Uint8Array(L * L * 4).fill(255); for (let i = 0; i < L * L; i++) px[i * 4 + 3] = 255 * Math.max(0, 1 - Math.hypot((i % L) - 15.5, Math.floor(i / L) - 15.5) / 15.5) ** 1.8;
  const t = new T.DataTexture(px, L, L); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
const ADELANTE = new T.Vector3(0, 0, 1), d = new T.Vector3();
interface Bola { g: T.Group; p: T.Vector3; dir: T.Vector3; v: number; andado: number }
interface Fogonazo { s: T.Sprite; t: number; tam: number }

export class Bolas {
  readonly grupo = new T.Group(); readonly restos: Restos; private l: Bola[] = []; private fogonazos: Fogonazo[] = []; private resta = 0; private mano = 0;
  /** Sacudón de la cámara por un estallido cercano, de 0 a 1. */ sacude = 0;
  private nucleo = new T.SphereGeometry(0.16, 10, 8); private cola = new T.ConeGeometry(0.13, 1, 8, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  private blanca = new T.MeshBasicMaterial({ color: 0xf4e8ff, toneMapped: false }); private estela = new T.MeshBasicMaterial({ color: 0x8a3dff, opacity: 0.55, ...LUZ }); private brillo = mancha();
  private halo = new T.SpriteMaterial({ map: this.brillo, color: 0x9d4dff, ...LUZ });

  constructor(private c: Blanco, private derrumbe: Derrumbe, granito: T.Texture) { this.restos = new Restos(c.piso, granito); this.grupo.add(this.restos.grupo); }

  /** Qué hay justo en ese punto, si hay algo. */
  private en(p: T.Vector3): Que | null {
    const { x, y, z } = p, piso = this.c.piso(x, z), alto = y - piso;
    if (y < this.c.agua(x, z)) return 'agua'; if (alto <= 0) return 'suelo';
    const muro = this.c.duro(x, z); if (muro && alto < muro + 2 && !this.derrumbe.rotura.hueco(x, z, y)) return 'duro';
    if (alto < 30) for (const t of this.c.troncos(x, z, 4)) { const a = Math.hypot(t.x - x, t.z - z); if (!this.derrumbe.rotura.roto(t.x, t.z) && (a < t.r + 0.4 && alto < t.alto * 0.75 || a < t.alto * 0.18 && alto > t.alto * 0.4 && alto < t.alto)) return 'arbol'; }
    if (alto < 6) for (const m of this.c.muebles(x, z, 2)) if (m.bultos.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.35)) return 'mueble';
    return null;
  }
  /** Adónde apunta una mirada: lo primero que toca desde `desde` metros, o lejos. */
  apuntar(ojo: T.Vector3, dir: T.Vector3, desde: number, sale: T.Vector3) {
    for (let s = desde; s < ALCANCE; s += s < 60 ? PASO : 3) if (this.en(sale.copy(ojo).addScaledVector(dir, s))) return sale;
    return sale.copy(ojo).addScaledVector(dir, ALCANCE);
  }

  /** Con el gatillo apretado: si ya se puede tirar otra, de qué mano sale (0 o 1). */
  listo(dt: number, apretado: boolean) { this.resta = Math.max(0, this.resta - dt); if (!apretado || this.resta > 0) return -1; this.resta = CADA; return (this.mano = 1 - this.mano); }
  /** Una bola desde `desde` hacia `hacia`. `arrastre`: la velocidad del que tira, para que no se la lleve por delante. */
  tirar(desde: T.Vector3, hacia: T.Vector3, arrastre: number) {
    const g = new T.Group(), halo = new T.Sprite(this.halo), cola = new T.Mesh(this.cola, this.estela); halo.scale.setScalar(1.5); cola.scale.set(1, 1, 0.1); g.add(new T.Mesh(this.nucleo, this.blanca), halo, cola);
    const dir = hacia.clone().sub(desde).normalize(); g.position.copy(desde); g.quaternion.setFromUnitVectors(ADELANTE, dir); intocable(g);
    this.l.push({ g, p: desde.clone(), dir, v: RAPIDEZ + arrastre, andado: 0 }); this.grupo.add(g); while (this.l.length > VIVAS) this.grupo.remove(this.l.shift()!.g);
    golpes.sonar('disparo', 0.55, undefined, 1.05); this.fogonazo(desde, 0.9);
  }

  private fogonazo(p: T.Vector3, tam: number) { const s = new T.Sprite(new T.SpriteMaterial({ map: this.brillo, color: 0xd9b3ff, ...LUZ })); s.position.copy(p); intocable(s); this.grupo.add(s); this.fogonazos.push({ s, t: 0, tam }); }

  private estallar(p: T.Vector3, dir: T.Vector3, que: Que, ojo: T.Vector3) {
    const { x, y, z } = p, l = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / l, dz = dir.z / l;
    this.fogonazo(p, 9); golpes.sonar('estallido', 1, p); this.sacude = Math.max(this.sacude, Math.max(0, 1 - p.distanceTo(ojo) / 60));
    if (que === 'agua') return;
    this.derrumbe.estallido(x, y, z, dx, dz);
    const piso = this.c.piso(x, z); let algo = que === 'duro';
    if (y - piso < 25) for (const t of this.c.troncos(x, z, 5)) if (!this.derrumbe.rotura.roto(t.x, t.z) && Math.hypot(t.x - x, t.z - z) < Math.max(t.r + 2, que === 'arbol' ? t.alto * 0.2 : 0) && y - piso < t.alto + 1) algo = this.derrumbe.arbol(t, dx, dz, 60) || algo;
    if (y - piso < 7) for (const m of this.c.muebles(x, z, 5)) {
      const b = m.bultos[0], ax = b.x - x, az = b.z - z, a = Math.hypot(ax, az); if (a > 4) continue;
      const fuerza = 14 * (1 - a / 6), vx = (ax / (a || 1)) * fuerza + dx * 4, vz = (az / (a || 1)) * fuerza + dz * 4;
      this.c.romper(m); this.restos.lanzar(m, x, z, vx, vz); this.derrumbe.trizas(m.tipo, b.x, this.c.piso(b.x, b.z) + 0.8, b.z, vx, vz, 0.8); if (/^(poste|farola)/.test(m.tipo)) this.c.cortar(m.m.elements[12], m.m.elements[14]); algo = true;
    }
    if (algo) this.c.cambioSombra();
  }

  /** Una vez por cuadro. */
  paso(dt: number, ojo: T.Vector3) {
    this.sacude *= Math.exp(-dt * 5);
    for (let i = this.l.length - 1; i >= 0; i--) {
      const b = this.l[i], largo = b.v * Math.min(0.05, dt), n = Math.max(1, Math.ceil(largo / PASO)); let que: Que | null = null;
      for (let k = 0; k < n && !que; k++) { d.copy(b.p).addScaledVector(b.dir, largo / n); que = this.en(d); b.p.copy(d); }
      b.andado += largo; b.g.position.copy(b.p); b.g.children[2].scale.z = Math.min(4, b.andado);
      if (que) this.estallar(b.p, b.dir, que, ojo); if (que || b.andado > ALCANCE) { this.grupo.remove(b.g); this.l.splice(i, 1); }
    }
    for (let i = this.fogonazos.length - 1; i >= 0; i--) {
      const f = this.fogonazos[i], dura = f.tam > 2 ? 0.35 : 0.12; f.t += dt; const k = f.t / dura;
      if (k >= 1) { this.grupo.remove(f.s); f.s.material.dispose(); this.fogonazos.splice(i, 1); continue; }
      f.s.scale.setScalar(f.tam * (0.35 + 0.65 * Math.sqrt(k))); f.s.material.opacity = (1 - k) ** 1.5;
    }
    this.restos.paso(dt);
  }
  get cuantas() { return this.l.length; }
}

/** El gatillo: el botón del mouse (ya tomado por el juego), la tecla X o el botón táctil, mientras `puede`. */
export function gatillo(lienzo: HTMLElement, boton: HTMLElement, puede: () => boolean) {
  let mouse = false, tecla = false, dedo = false; const probar = () => { if (puede()) golpes.abrir(); };
  lienzo.addEventListener('mousedown', (e) => { if (e.button === 0 && document.pointerLockElement === lienzo) { mouse = true; probar(); } });
  addEventListener('mouseup', () => (mouse = false));
  addEventListener('keydown', (e) => { if (e.code === 'KeyX' && !e.ctrlKey && !e.metaKey && !e.altKey) { tecla = true; probar(); } });
  addEventListener('keyup', (e) => { if (e.code === 'KeyX') tecla = false; });
  addEventListener('blur', () => (mouse = tecla = dedo = false));
  boton.addEventListener('pointerdown', (e) => { dedo = true; boton.setPointerCapture(e.pointerId); probar(); });
  for (const f of ['pointerup', 'pointercancel', 'lostpointercapture']) boton.addEventListener(f, () => (dedo = false));
  return () => (mouse || tecla || dedo) && puede();
}
