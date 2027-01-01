import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Jinete, type Postura } from './biciVista';
import { CamaraPie } from './camaraPie';
import { intocable } from './dios/dano';
import { Escoba, type Terreno } from './escoba';
import type { Entrada, Jugador } from './jugador';

declare const __VERSION__: string;
/** El modelo («Witch Broom», de MiniPoly): el largo del palo en sus unidades ya giradas, y por dónde va en él quien se sienta. */
const EJE = new T.Vector3(0.6446, 0.7629, -0.0502), CENTRO = new T.Vector3(0.103, 0.684, 0.0203), MONTA = new T.Vector3(0, -0.037, 0.12), K = 1.2;
/** Alto del palo sobre los pies, de parado. */ const ALTO_PALO = 0.8;

const EN_EL_AIRE = { pie: new T.Vector3(0.19, 0.24, -0.34), puno: new T.Vector3(0.06, ALTO_PALO + 0.02, 0.46) };
const PARADO = { pie: new T.Vector3(0.23, 0.02, 0.08), puno: new T.Vector3(0.06, ALTO_PALO + 0.02, 0.42) };

interface Casa extends Terreno { /** Para la cámara: ni casas ni cercos. */ libre(x: number, y: number, z: number): boolean; avisar(t: string): void }

/** La escoba dibujada, con quien la monta, la cámara y los sonidos. */
export class EscobaVista {
  readonly grupo = new T.Group(); readonly vuelo: Escoba; activo = true;
  /** Si alguien va montado. */ arriba = false; /** Pidió bajarse estando en el aire: primero aterriza. */ bajarse = false;
  private vuela = new T.Group(); private marco = new T.Group(); private sombra: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private postura: Postura = { asiento: new T.Vector3(0, ALTO_PALO + 0.07, -0.02), puno: PARADO.puno.clone(), rodilla: [0.5, 1] };
  private jinete: Jinete; private pies = [new T.Vector3(), new T.Vector3()]; private pie = PARADO.pie.clone();
  private camara = new CamaraPie(); private pedido?: Promise<void>; private hay = false; private puesta = false;
  private ladeo = 0; private pica = 0; private antes = 0; private dejada = 0;
  private c?: AudioContext; private viento?: GainNode; private silbido?: AudioBufferSourceNode; private sale?: AudioBuffer;

  constructor(private casa: Casa) {
    this.vuelo = new Escoba(casa);
    this.grupo.rotation.order = 'YXZ'; this.grupo.visible = false; this.grupo.add(this.vuela);
    // Se inclina alrededor del palo, no de los pies
    this.vuela.position.y = ALTO_PALO; this.marco.position.y = -ALTO_PALO; this.vuela.add(this.marco);
    this.jinete = new Jinete(this.marco, this.postura);
    this.sombra = new T.Mesh(new T.PlaneGeometry(0.7, 1.9).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14 }));
    const px = new Uint8Array(32 * 32 * 4).fill(255);
    for (let i = 0; i < 1024; i++) px[i * 4 + 1] = 255 * Math.max(0, 1 - Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 15.5) ** 0.7; // borde difuso (alphaMap usa el verde)
    const mancha = new T.DataTexture(px, 32, 32); mancha.magFilter = mancha.minFilter = T.LinearFilter; mancha.needsUpdate = true; this.sombra.material.alphaMap = mancha;
    this.sombra.renderOrder = 7; this.sombra.visible = false;
  }

  /** La sombra va aparte: se queda en el piso. */ get suelta() { return this.sombra; }

  /** Baja el modelo antes de que haga falta. */
  precargar() { return this.cargar(); }
  private cargar() {
    return (this.pedido ??= Promise.all([new GLTFLoader().loadAsync(`./texturas/escoba/escoba.glb?v=${__VERSION__}`), this.jinete.cargar()]).then(([{ scene }]) => this.armar(scene))
      .catch((e) => { this.pedido = undefined; console.warn('escoba', e); this.casa.avisar('No se pudo cargar la escoba: revisá la conexión'); }));
  }
  private armar(modelo: T.Object3D) {
    modelo.traverse((m) => {
      if (!(m instanceof T.Mesh)) return; const de = m.material as T.MeshStandardMaterial;
      m.material = new T.MeshLambertMaterial({ map: de.map, color: de.color }); m.receiveShadow = true;
    });
    // En el archivo el palo cruza en diagonal: se lleva a lo largo de +z (la punta adelante) con la rosca hacia arriba
    const f = EJE.clone().normalize(), l = new T.Vector3(0, 0, 1).addScaledVector(f, -f.z).normalize(), up = new T.Vector3().crossVectors(f, l);
    const gira = new T.Group(), corre = new T.Group(), palo = new T.Group();
    modelo.position.copy(CENTRO).negate(); gira.add(modelo); gira.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(l, up, f).transpose());
    corre.position.copy(MONTA).negate(); corre.add(gira); palo.add(corre); palo.scale.setScalar(K); palo.position.y = ALTO_PALO;
    this.marco.add(palo); intocable(this.grupo); intocable(this.sombra); this.hay = true;
  }

  /** Se monta en (x, y de los pies, z). Si la dejó cerca, va hasta ella. */
  subir(x: number, y: number, z: number, rumbo: number) {
    this.abrirSonido(); void this.cargar();
    const e = this.vuelo; if (this.puesta && Math.hypot(e.x - x, e.z - z) < 45 && y - this.casa.suelo(x, z) < 6) { x = e.x; y = e.y; z = e.z; }
    e.montar(x, y, z, rumbo); this.arriba = this.puesta = true; this.bajarse = false; this.ladeo = this.pica = 0; this.antes = rumbo; this.camara.saltar(); this.camara.lejos = 4.6; this.sonar();
  }
  /** Queda esperando ahí, sin nadie arriba. */
  dejar(x: number, z: number, rumbo: number) { void this.cargar(); this.vuelo.montar(x, this.casa.suelo(x, z), z, rumbo); this.puesta = true; this.bajar(); }
  /** A otro lado (viajando por el mapa). */
  traer(x: number, z: number, rumbo: number) { this.vuelo.montar(x, this.casa.suelo(x, z) + 40, z, rumbo); this.camara.saltar(); }
  /** Se baja: queda flotando ahí abajo. */
  bajar() {
    this.arriba = this.bajarse = false; this.callar(); const e = this.vuelo; e.vx = e.vy = e.vz = 0; e.enPiso = true; e.bajando = false; e.y = e.piso(); this.dejada = 0;
  }

  /** Un cuadro volando. */
  paso(m: Entrada, j: Jugador, dt: number) {
    const e = this.vuelo, estaba = e.enPiso;
    e.paso(m, j.giro, j.cabeceo, dt); if (estaba && !e.enPiso) this.sonar();
    j.x = e.x; j.y = e.y + 1.5; j.z = e.z; j.vel = e.vel;
  }

  /** Lo que se ve y se oye, montado o no. */
  siempre(dt: number, t: number) {
    const e = this.vuelo; this.grupo.visible = this.hay && this.puesta; this.sombra.visible = false;
    this.soplar(this.arriba && !e.enPiso ? e.vel : 0);
    if (!this.grupo.visible) return;
    const k = 1 - Math.exp(-dt * 7), vuela = this.arriba && !e.enPiso;
    const dobla = dt > 0 ? Math.atan2(Math.sin(e.rumbo - this.antes), Math.cos(e.rumbo - this.antes)) / dt : 0; this.antes = e.rumbo;
    const apura = Math.min(1, e.vel / 40);
    this.ladeo += ((vuela ? T.MathUtils.clamp(-dobla * 0.3, -0.6, 0.6) : 0) - this.ladeo) * (1 - Math.exp(-dt * 5));
    this.pica += ((vuela ? -T.MathUtils.clamp(Math.atan2(e.vy, Math.max(6, Math.hypot(e.vx, e.vz))), -0.6, 0.6) : 0) - this.pica) * k;
    const vaiven = vuela ? Math.sin(t * 2.1) * 0.05 * (1 - apura) : 0;
    // Sin nadie, flota acostada a la altura de la rodilla
    this.dejada = this.arriba ? 0 : Math.min(1, this.dejada + dt);
    this.grupo.position.set(e.x, e.y + vaiven - this.dejada * 0.3 + (this.arriba ? 0 : Math.sin(t * 1.6) * 0.04), e.z); this.grupo.rotation.set(0, e.rumbo + Math.PI, 0);
    this.vuela.rotation.set(this.pica, 0, this.ladeo);
    this.jinete.persona.grupo.visible = this.arriba;
    if (this.arriba) {
      const p = e.enPiso ? PARADO : EN_EL_AIRE; this.pie.lerp(p.pie, k); this.postura.puno.lerp(p.puno, k);
      const cuelga = vuela ? Math.sin(t * 3.3) * 0.015 * (1 - apura) : 0;
      for (let i = 0; i < 2; i++) this.pies[i].set(this.pie.x * (i ? -1 : 1), this.pie.y + (i ? -cuelga : cuelga), this.pie.z - apura * (vuela ? 0.12 : 0));
      this.grupo.updateMatrixWorld(true); this.jinete.poner(this.pies, e.enPiso ? 0.15 : 0.45 + 0.45 * apura, 0);
    }
    const piso = e.piso(), alto = Math.max(0, e.y - piso);
    this.sombra.visible = alto < 40; this.sombra.position.set(e.x, piso + 0.04, e.z); this.sombra.rotation.y = e.rumbo; this.sombra.material.opacity = 0.4 * Math.max(0, 1 - alto / 40);
  }

  /** La cámara, atrás de quien vuela. */
  seguir(c: T.PerspectiveCamera, j: Jugador, dt: number) {
    const e = this.vuelo, alto = e.alto;
    this.camara.seguir(c, { x: e.x, y: e.y + 1.95, z: e.z, giro: j.giro, cabeceo: j.cabeceo }, dt, (x, y, z) => (alto > 30 ? y > this.casa.suelo(x, z) + 0.5 : this.casa.libre(x, y, z)));
  }

  // ---------- sonidos: grabaciones CC0 (herramientas/sonidos.py)
  private abrirSonido() {
    if (!this.activo) return; if (this.c) { void this.c.resume(); return; }
    try {
      const c = (this.c = new AudioContext()), g = (this.viento = c.createGain()); g.gain.value = 0; g.connect(c.destination);
      const bajar = async (n: string) => { const r = await fetch(`./sonidos/${n}.mp3?v=${__VERSION__}`); if (!r.ok) throw new Error(`${r.status}`); return c.decodeAudioData(await r.arrayBuffer()); };
      void bajar('escoba').then((b) => { const q = (this.silbido = c.createBufferSource()); q.buffer = b; q.loop = true; q.loopStart = 0.5; q.loopEnd = b.duration - 0.5; q.connect(g); q.start(0, 0.5); }).catch((e) => console.warn('escoba', e));
      void bajar('escoba-sale').then((b) => { this.sale = b; this.sonar(); }).catch((e) => console.warn('escoba-sale', e));
    } catch { this.c = undefined; }
  }
  /** El remolino del despegue. */
  private sonar() {
    const c = this.c; if (!c || !this.sale || !this.activo || !this.arriba) return;
    const q = c.createBufferSource(), g = c.createGain(); q.buffer = this.sale; g.gain.value = 0.5; q.connect(g).connect(c.destination); q.start();
  }
  /** El viento, más fuerte y agudo cuanto más rápido. */
  private soplar(vel: number) {
    const { c, viento, silbido } = this; if (!c || !viento) return;
    const k = Math.min(1, vel / 45); silbido?.playbackRate.setTargetAtTime(0.8 + 0.6 * k, c.currentTime, 0.3);
    viento.gain.setTargetAtTime(this.activo && this.arriba ? (vel > 0 ? 0.08 + 0.4 * k : 0) : 0, c.currentTime, 0.2);
  }
  callar() { void this.c?.suspend(); }
  oir() { if (this.activo) void this.c?.resume(); }
}
