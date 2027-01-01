import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Jinete, type Postura } from './biciVista';
import { CamaraPie } from './camaraPie';
import { intocable } from './dios/dano';
import type { Terreno } from './escoba';
import { Hipogrifo } from './hipogrifo';
import { armarHipogrifo, type Modelo } from './hipogrifoModelo';
import type { Entrada, Jugador } from './jugador';

declare const __VERSION__: string;
interface Casa extends Terreno { /** Para la cámara: ni casas ni cercos. */ libre(x: number, y: number, z: number): boolean; avisar(t: string): void }
const suave = (dt: number, k: number) => 1 - Math.exp(-dt * k);

/** El hipogrifo dibujado, con quien lo monta, la cámara y los sonidos. Misma forma que EscobaVista. */
export class HipogrifoVista {
  readonly grupo = new T.Group(); readonly vuelo: Hipogrifo; activo = true;
  /** Si alguien va montado. */ arriba = false; /** Pidió bajarse estando en el aire: primero aterriza. */ bajarse = false;
  private cuerpo = new T.Group(); private marco = new T.Group(); private silla = new T.Group(); private sombra: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private postura: Postura = { asiento: new T.Vector3(), puno: new T.Vector3(), rodilla: [0.5, 1] };
  private jinete: Jinete; private pies = [new T.Vector3(), new T.Vector3()]; private modelo?: Modelo;
  private camara = new CamaraPie(); private pedido?: Promise<void>; private puesto = false;
  private abierta = 0; private fase = 0; private ladeo = 0; private pica = 0; private antes = 0;
  private c?: AudioContext; private viento?: GainNode; private silbido?: AudioBufferSourceNode; private aletazos: AudioBuffer[] = []; private chillido?: AudioBuffer; private golpe = 0;

  constructor(private casa: Casa) {
    this.vuelo = new Hipogrifo(casa);
    this.grupo.rotation.order = 'YXZ'; this.grupo.visible = false; this.grupo.add(this.cuerpo); this.marco.add(this.silla);
    this.jinete = new Jinete(this.silla, this.postura);
    this.sombra = new T.Mesh(new T.PlaneGeometry(1.5, 3).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14 }));
    const px = new Uint8Array(32 * 32 * 4).fill(255);
    for (let i = 0; i < 1024; i++) px[i * 4 + 1] = 255 * Math.max(0, 1 - Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 15.5) ** 0.7; // borde difuso (alphaMap usa el verde)
    const mancha = new T.DataTexture(px, 32, 32); mancha.magFilter = mancha.minFilter = T.LinearFilter; mancha.needsUpdate = true; this.sombra.material.alphaMap = mancha;
    this.sombra.renderOrder = 7; this.sombra.visible = false;
  }

  /** La sombra va aparte: se queda en el piso. */ get suelta() { return this.sombra; }

  /** Baja el modelo antes de que haga falta. */
  precargar() { return this.cargar(); }
  private cargar() {
    return (this.pedido ??= Promise.all([new GLTFLoader().loadAsync(`./texturas/hipogrifo/caballo.glb?v=${__VERSION__}`), this.jinete.cargar()]).then(([g]) => this.armar(g.scene, g.animations))
      .catch((e) => { this.pedido = undefined; console.warn('hipogrifo', e); this.casa.avisar('No se pudo cargar el hipogrifo: revisá la conexión'); }));
  }
  private armar(escena: T.Object3D, clips: T.AnimationClip[]) {
    const m = (this.modelo = armarHipogrifo(escena, clips));
    this.cuerpo.add(m.grupo); m.lomo.add(this.marco); intocable(this.grupo); intocable(this.sombra);
    this.postura.asiento.set(0, m.asiento + 0.06, -0.08); this.postura.puno.set(0.1, m.asiento + 0.3, 0.42);
  }

  /** Se monta en (x, y de los pies, z). Si lo dejó cerca, va hasta él. */
  subir(x: number, y: number, z: number, rumbo: number) {
    this.abrirSonido(); void this.cargar();
    const h = this.vuelo; if (this.puesto && Math.hypot(h.x - x, h.z - z) < 45 && y - this.casa.suelo(x, z) < 6) { x = h.x; y = h.y; z = h.z; }
    h.montar(x, y, z, rumbo); this.arriba = this.puesto = true; this.bajarse = false; this.ladeo = this.pica = 0; this.abierta = h.enPiso ? 0 : 1; this.antes = rumbo; this.camara.saltar(); this.camara.lejos = 6.4; this.chillar();
  }
  /** Queda esperando ahí, sin nadie arriba. */
  dejar(x: number, z: number, rumbo: number) { void this.cargar(); this.vuelo.montar(x, this.casa.suelo(x, z), z, rumbo); this.puesto = true; this.bajar(); }
  /** A otro lado (viajando por el mapa). */
  traer(x: number, z: number, rumbo: number) { this.vuelo.montar(x, this.casa.suelo(x, z) + 40, z, rumbo); this.camara.saltar(); }
  /** Se baja: el hipogrifo queda esperando ahí abajo. */
  bajar() {
    this.arriba = this.bajarse = false; this.callar(); const h = this.vuelo; h.vx = h.vy = h.vz = 0; h.enPiso = true; h.bajando = false; h.y = h.piso();
  }

  /** Un cuadro montado. */
  paso(m: Entrada, j: Jugador, dt: number) {
    const h = this.vuelo, estaba = h.enPiso;
    h.paso(m, j.giro, j.cabeceo, dt); if (estaba && !h.enPiso) this.chillar();
    j.x = h.x; j.y = h.y + 2.2; j.z = h.z; j.vel = h.vel;
  }

  /** Lo que se ve y se oye, montado o no. */
  siempre(dt: number, t: number) {
    const h = this.vuelo, m = this.modelo; this.grupo.visible = !!m && this.puesto; this.sombra.visible = false;
    this.soplar(this.arriba && !h.enPiso ? h.vel : 0);
    if (!this.grupo.visible || !m) return;
    const vuela = !h.enPiso, apura = Math.min(1, h.vel / 40);
    this.abierta += ((vuela ? 1 : 0) - this.abierta) * suave(dt, vuela ? 6 : 3.5);
    const dobla = dt > 0 ? Math.atan2(Math.sin(h.rumbo - this.antes), Math.cos(h.rumbo - this.antes)) / dt : 0; this.antes = h.rumbo;
    this.ladeo += ((vuela ? T.MathUtils.clamp(-dobla * 0.25, -0.5, 0.5) : 0) - this.ladeo) * suave(dt, 5);
    this.pica += ((vuela ? -T.MathUtils.clamp(Math.atan2(h.vy, Math.max(8, Math.hypot(h.vx, h.vz))), -0.5, 0.5) : 0) - this.pica) * suave(dt, 7);

    // El aleteo: fuerte subiendo o flotando, casi planeo a toda velocidad
    const planea = apura > 0.75 && h.vy < 1 ? 1 : h.vy < -3 ? 0.9 : 0, antes = this.fase;
    this.fase += dt * (7.2 - 2 * apura + Math.max(0, h.vy) * 0.25);
    const fuerza = (1 - planea * 0.85) * this.abierta, s = Math.sin(this.fase);
    if (this.arriba && vuela && fuerza > 0.4 && Math.floor((this.fase - 1.6) / (2 * Math.PI)) > Math.floor((antes - 1.6) / (2 * Math.PI))) this.aletear();
    const k = this.abierta;
    for (const al of m.alas) {
      // Extendidas baten; plegadas van hacia atrás, pegadas al cuerpo y paradas de canto
      al.raiz.rotation.set(T.MathUtils.lerp(-1.95, -0.22 - s * 0.14 * fuerza, k), T.MathUtils.lerp(1.5, 0.12, k), T.MathUtils.lerp(0.06, 0.12 + s * 0.55 * fuerza, k));
      al.mano.rotation.set(0, T.MathUtils.lerp(0.06, 0.18 + planea * 0.15, k), T.MathUtils.lerp(0, Math.sin(this.fase - 0.9) * 0.5 * fuerza + 0.04, k));
      al.mano.scale.x = T.MathUtils.lerp(0.5, 1, k); al.raiz.scale.setScalar(T.MathUtils.lerp(0.9, 1, k));
    }
    m.animar(vuela ? 0 : h.vel, this.abierta, dt);

    const vaiven = vuela ? -s * 0.12 * fuerza : 0;
    this.grupo.position.set(h.x, h.y + vaiven, h.z); this.grupo.rotation.set(0, h.rumbo + Math.PI, 0);
    this.cuerpo.position.y = 1.2; m.grupo.position.y = -1.2; this.cuerpo.rotation.set(this.pica, 0, this.ladeo); // se inclina por el medio del cuerpo
    this.jinete.persona.grupo.visible = this.arriba;
    if (this.arriba) {
      for (let i = 0; i < 2; i++) this.pies[i].set(0.4 * (i ? -1 : 1), this.postura.asiento.y - 0.62, this.postura.asiento.z + 0.28);
      this.grupo.updateMatrixWorld(true); this.jinete.poner(this.pies, vuela ? 0.3 + 0.4 * apura : 0.08 + Math.min(0.35, h.vel * 0.025), 0);
    }
    const piso = h.piso(), alto = Math.max(0, h.y - piso);
    this.sombra.visible = alto < 50; this.sombra.position.set(h.x, piso + 0.04, h.z); this.sombra.rotation.y = h.rumbo; this.sombra.scale.x = 1 + this.abierta * 1.4; this.sombra.material.opacity = 0.4 * Math.max(0, 1 - alto / 50);
  }

  /** La cámara, atrás de quien vuela. */
  seguir(c: T.PerspectiveCamera, j: Jugador, dt: number) {
    const h = this.vuelo, alto = h.alto;
    this.camara.seguir(c, { x: h.x, y: h.y + 2.9, z: h.z, giro: j.giro, cabeceo: j.cabeceo }, dt, (x, y, z) => (alto > 30 ? y > this.casa.suelo(x, z) + 0.5 : this.casa.libre(x, y, z)));
  }

  // ---------- sonidos: grabaciones CC0 (herramientas/sonidos.py)
  private abrirSonido() {
    if (!this.activo) return; if (this.c) { void this.c.resume(); return; }
    try {
      const c = (this.c = new AudioContext()), g = (this.viento = c.createGain()); g.gain.value = 0; g.connect(c.destination);
      const bajar = async (n: string) => { const r = await fetch(`./sonidos/${n}.mp3?v=${__VERSION__}`); if (!r.ok) throw new Error(`${r.status}`); return c.decodeAudioData(await r.arrayBuffer()); };
      const falta = (e: unknown) => console.warn('hipogrifo', e);
      void bajar('escoba').then((b) => { const q = (this.silbido = c.createBufferSource()); q.buffer = b; q.loop = true; q.loopStart = 0.5; q.loopEnd = b.duration - 0.5; q.connect(g); q.start(0, 0.5); }).catch(falta);
      for (const n of ['aletazo1', 'aletazo2']) void bajar(n).then((b) => this.aletazos.push(b)).catch(falta);
      void bajar('chillido').then((b) => { this.chillido = b; this.chillar(); }).catch(falta);
    } catch { this.c = undefined; }
  }
  private tocar(b: AudioBuffer | undefined, volumen: number, tono = 1) {
    const c = this.c; if (!c || !b || !this.activo || !this.arriba) return;
    const q = c.createBufferSource(), g = c.createGain(); q.buffer = b; q.playbackRate.value = tono; g.gain.value = volumen; q.connect(g).connect(c.destination); q.start();
  }
  /** El grito de águila, al montarlo y al despegar. */
  private chillar() { this.tocar(this.chillido, 0.3, 0.92); }
  private aletear() { this.tocar(this.aletazos[this.golpe++ % (this.aletazos.length || 1)], 0.35, 0.8 + Math.random() * 0.1); }
  private soplar(vel: number) {
    const { c, viento, silbido } = this; if (!c || !viento) return;
    const k = Math.min(1, vel / 45); silbido?.playbackRate.setTargetAtTime(0.75 + 0.5 * k, c.currentTime, 0.3);
    viento.gain.setTargetAtTime(this.activo && this.arriba ? (vel > 0 ? 0.04 + 0.35 * k : 0) : 0, c.currentTime, 0.2);
  }
  callar() { void this.c?.suspend(); }
  oir() { if (this.activo) void this.c?.resume(); }
}
