import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Mando } from './auto';
import { CamaraAuto, VISTAS } from './autoVista';
import { Jinete } from './biciVista';
import { intocable } from './dios/dano';
import { Lancha, type Lugar } from './lancha';

declare const __VERSION__: string;
/** Largo de la lancha («Boat», de Poly by Google), en metros, y cuánto queda la quilla bajo el agua. */
const LARGO = 4.8, CALA = 0.04;
/** Dónde va sentado el que maneja, en metros desde el medio (+x derecha, +z popa): atrás del volante del modelo. */
const ASIENTO = new T.Vector3(0.24, 0, 1.12);

interface Casa {
  navega(x: number, z: number): boolean; cota: number; /** Donde se puede quedar parado al bajar. */ tierra(x: number, z: number): boolean;
  /** Para la cámara: nada de casas. */ libre(x: number, z: number): boolean; piso(x: number, z: number): number; amarre: Lugar; avisar(t: string): void;
}

/** La lancha dibujada, con el que la maneja, lo que se oye y cuándo se sube y se baja. Por fuera se usa igual que `Manejo` (manejo.ts). */
export class Barco {
  readonly grupo = new T.Group(); readonly auto: Lancha; readonly camara = new CamaraAuto();
  /** Si ya está en algún lado del lago. */ puesto = false; activo = true; private arriba = false; private dicho = false;
  private marco = new T.Group(); private jinete: Jinete; private pedido?: Promise<void>; private hay = false;
  private pies = [new T.Vector3(0.14, 0.03, 0.42), new T.Vector3(-0.14, 0.03, 0.42)];
  private c?: AudioContext; private sale?: GainNode; private motor?: AudioBufferSourceNode; private pidiendo = false;

  constructor(private casa: Casa) {
    this.auto = new Lancha((x, z) => casa.navega(x, z), casa.cota);
    this.grupo.rotation.order = 'YXZ'; this.grupo.visible = false;
    this.marco.position.copy(ASIENTO); this.marco.rotation.y = Math.PI; this.grupo.add(this.marco); // adentro del marco se mira a +z, como en la bici
    this.jinete = new Jinete(this.marco, { asiento: new T.Vector3(0, 0.46, 0), puno: new T.Vector3(0.13, 0.5, 0.48), rodilla: [1, 0.5] });
  }

  /** Baja el modelo antes de que haga falta. */
  precargar() { return this.cargar(); }
  private cargar() {
    return (this.pedido ??= Promise.all([new GLTFLoader().loadAsync(`./texturas/auto/lancha.glb?v=${__VERSION__}`), this.jinete.cargar()]).then(([{ scene }]) => this.armar(scene))
      .catch((e) => { this.pedido = undefined; console.warn('lancha', e); this.casa.avisar('No se pudo cargar la lancha: revisá la conexión'); }));
  }
  private armar(modelo: T.Object3D) {
    const mate = new Map<string, T.Material>();
    modelo.traverse((m) => {
      if (!(m instanceof T.Mesh)) return; const de = m.material as T.MeshStandardMaterial;
      if (!mate.has(de.name)) mate.set(de.name, new T.MeshLambertMaterial({ color: de.color }));
      m.material = mate.get(de.name)!; m.receiveShadow = true;
    });
    // El modelo tiene la proa hacia -x: se centra, se lleva a su largo y se gira para que mire a -z
    const caja = new T.Box3().setFromObject(modelo), medio = caja.getCenter(new T.Vector3()), k = LARGO / (caja.max.x - caja.min.x), casco = new T.Group();
    modelo.position.set(-medio.x, -caja.min.y, -medio.z); casco.add(modelo); casco.scale.setScalar(k); casco.rotation.y = -Math.PI / 2; casco.position.y = -CALA;
    const bulto = (color: number, w: number, h: number, d: number, x: number, y: number, z: number) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color })); q.position.set(x, y, z); q.receiveShadow = true; this.grupo.add(q); };
    bulto(0xe6e3da, 0.46, 0.34, 0.36, ASIENTO.x, 0.19, ASIENTO.z + 0.04); // el asiento
    // El motor fuera de borda, en la popa
    bulto(0x22262b, 0.36, 0.32, 0.48, 0, 0.42, LARGO / 2 + 0.08); bulto(0xa5aab0, 0.38, 0.05, 0.5, 0, 0.47, LARGO / 2 + 0.08); bulto(0x22262b, 0.12, 0.55, 0.16, 0, 0, LARGO / 2 + 0.1);
    this.grupo.add(casco); intocable(this.grupo); this.hay = true;
  }

  /** Se sube: a la que quedó cerca; si no, se la arrima al agua que haya al lado, y si no hay agua cerca, está en el muelle. */
  subir(x: number, z: number, _giro?: number) {
    this.abrirSonido(); void this.cargar();
    if (!this.puesto || Math.hypot(this.auto.x - x, this.auto.z - z) > 45) {
      const p = this.auto.buscar(x, z, 60); const q = p ?? this.casa.amarre; this.auto.poner(q.x, q.z, q.giro);
      if (!p) this.casa.avisar('La lancha estaba en el muelle del Lácar');
    }
    this.puesto = this.arriba = true; this.camara.saltar();
  }
  /** A otro lado (viajando por el mapa): al agua más cercana, o al muelle. */
  traer(x: number, z: number, _giro?: number) { const p = this.auto.buscar(x, z, 300), q = p ?? this.casa.amarre; this.auto.poner(q.x, q.z, q.giro); if (!p) this.casa.avisar('Por ahí no hay lago: de vuelta al muelle'); this.camara.saltar(); }
  /** La tecla R. */ enderezar() { const q = this.casa.amarre; this.auto.poner(q.x, q.z, q.giro); this.camara.saltar(); this.casa.avisar('De vuelta al muelle'); }

  /** Dónde queda el que se baja. A pie (`vuela` en falso) es la tierra más cercana, y la lancha queda arrimada ahí. */
  bajar(vuela = false): [number, number] {
    this.arriba = false; this.callar(); const a = this.auto; a.vx = a.vz = a.vira = 0;
    if (vuela) return [a.x, a.z];
    for (let d = 1.5; d < 3000; d += d < 60 ? 1 : 6)
      for (let k = 0; k < 32; k++) {
        const x = a.x + Math.cos(k * 0.19635) * d, z = a.z + Math.sin(k * 0.19635) * d; if (!this.casa.tierra(x, z)) continue;
        if (d > 12) { const p = a.buscar(x, z, 40); if (p) a.poner(p.x, p.z, p.giro); this.casa.avisar('Te dejó en la costa'); }
        return [x, z];
      }
    return [a.x, a.z];
  }

  otraVista() { const i = VISTAS.findIndex(([v]) => v === this.camara.cual), [v, nombre] = VISTAS[(i + 1) % VISTAS.length]; this.camara.cual = v; this.camara.saltar(); return v === 'capot' ? 'Desde los ojos' : nombre; }
  get marcha() { return ''; }

  /** Un cuadro navegando. */
  paso(m: Mando, dt: number) {
    const a = this.auto; a.paso(m, dt); if (a.choque > 0.15) this.camara.sacudir(a.choque * 0.5); this.zumbar(m.gas);
  }
  /** Un cuadro, se navegue o no. La que nadie usó todavía espera en el muelle. `a` pie: para avisar cómo subirse. */
  siempre(dt: number, x: number, z: number, aPie: boolean) {
    const a = this.auto, m = this.casa.amarre;
    if (!this.puesto) { if (Math.hypot(x - m.x, z - m.z) > 400) return; a.poner(m.x, m.z, m.giro); this.puesto = true; }
    const d = Math.hypot(a.x - x, a.z - z); if (d < 600) void this.cargar();
    this.grupo.visible = this.hay && d < 1500; if (!this.grupo.visible) return;
    if (!this.arriba) a.flotar(dt);
    this.grupo.position.set(a.x, a.y, a.z); this.grupo.rotation.set(a.cabeceo, a.giro, a.rolido);
    this.jinete.persona.grupo.visible = this.arriba && this.camara.cual !== 'capot';
    if (this.arriba) { this.grupo.updateMatrixWorld(true); this.jinete.poner(this.pies, 0.08, 0); }
    if (aPie && d < 9 && !this.dicho) { this.dicho = true; this.casa.avisar(matchMedia('(pointer: coarse)').matches ? 'Tocá «Lancha» para subirte' : 'Apretá 6 para subirte a la lancha'); } else if (d > 40) this.dicho = false;
  }
  seguir(camara: T.PerspectiveCamera, dt: number, sacudon: number) { this.camara.seguir(camara, this.auto, dt, sacudon, this.casa.libre, this.casa.piso); }
  /** Por dónde va la popa, para la estela (salpicadura.ts); null si va muy despacio. */
  get estela() { const a = this.auto; if (!this.arriba || a.vel < 2.5) return null; const [x, z] = a.punto(-2.3, 0); return { x, y: a.cota + 0.5, z, vel: a.vel }; }

  // ---------- el motor: la grabación de un fuera de borda, más aguda cuanto más corre
  private abrirSonido() {
    if (!this.activo) return; if (this.c) { void this.c.resume(); return; }
    try { const c = (this.c = new AudioContext()); this.sale = c.createGain(); this.sale.gain.value = 0; this.sale.connect(c.destination); } catch { this.c = undefined; }
  }
  private async traerMotor() {
    const c = this.c!; this.pidiendo = true;
    try {
      const r = await fetch(`./sonidos/lancha.mp3?v=${__VERSION__}`); if (!r.ok) throw new Error(`${r.status}`);
      const b = await c.decodeAudioData(await r.arrayBuffer()), s = c.createBufferSource();
      s.buffer = b; s.loop = true; s.loopStart = 0.5; s.loopEnd = b.duration - 0.5; s.connect(this.sale!); s.start(0, 0.5); this.motor = s;
    } catch (e) { console.warn('lancha', e); setTimeout(() => (this.pidiendo = false), 30000); }
  }
  private zumbar(gas: number) {
    const { c, sale, motor, auto } = this; if (!c || !sale) return; if (c.state === 'suspended' && !document.hidden) void c.resume();
    if (!motor) { if (!this.pidiendo && this.activo) void this.traerMotor(); return; }
    const k = Math.min(1, auto.vel / 30); motor.playbackRate.setTargetAtTime(0.62 + 0.55 * k + 0.12 * gas, c.currentTime, 0.25);
    sale.gain.setTargetAtTime(this.activo ? 0.22 + 0.22 * k + 0.12 * gas : 0, c.currentTime, 0.15);
  }
  callar() { if (this.c && this.sale) this.sale.gain.setTargetAtTime(0, this.c.currentTime, 0.1); }
}
