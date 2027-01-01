import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Jinete, type Postura } from './biciVista';
import { CamaraPie } from './camaraPie';
import { intocable } from './dios/dano';
import type { Entrada, Jugador } from './jugador';
import { CADERA, Salto, type Terreno } from './salto';

declare const __VERSION__: string;
/** Cuánto achicar cada modelo para que quede en metros: el avión de 24 m de largo y la vela de 7 m de punta a punta. */
const AVION_K = 0.65, VELA_K = 7 / 6963;
/** El arnés en el modelo del paracaídas, en sus unidades: ahí va colgado. */
const ARNES = new T.Vector3(-13832, -1167, -2892);

/** Las posturas: dónde van las manos y los pies, en metros, con la persona parada mirando a +z. */
const CAYENDO = { mano: new T.Vector3(0.62, 1.68, 0.12), pie: new T.Vector3(0.32, 0.28, -0.32) };
const PIQUE = { mano: new T.Vector3(0.34, 0.86, -0.18), pie: new T.Vector3(0.14, 0.05, -0.05) };
const COLGADO = { mano: new T.Vector3(0.3, 1.96, 0.08), pie: new T.Vector3(0.13, 0.08, 0.12) };

interface Casa extends Terreno { /** Para la cámara: ni casas ni cercos. */ libre(x: number, y: number, z: number): boolean; avisar(t: string): void }

/** El avión, la persona que salta, el paracaídas, la cámara y los sonidos. */
export class SaltoVista {
  readonly grupo = new T.Group(); readonly salto: Salto; activo = true;
  private avion = new T.Group(); private vela = new T.Group(); private cuerpo = new T.Group(); private marco = new T.Group();
  private postura: Postura = { asiento: new T.Vector3(0, CADERA, 0), puno: CAYENDO.mano.clone(), rodilla: [0, 1] };
  private jinete: Jinete; private pies = [new T.Vector3(), new T.Vector3()]; private pie = CAYENDO.pie.clone();
  private camara = new CamaraPie(); private pedido?: Promise<void>; private echado = 0; private apretado = true; private pedida = false; private abierta = 0; private resto = 0;
  private c?: AudioContext; private motor?: GainNode; private abre?: AudioBuffer; private sono = false;

  constructor(private casa: Casa, private boton: HTMLButtonElement) {
    this.salto = new Salto(casa);
    this.cuerpo.rotation.order = 'YXZ'; this.marco.position.y = -CADERA; this.cuerpo.add(this.marco); this.vela.rotation.order = 'YXZ';
    this.jinete = new Jinete(this.marco, this.postura);
    this.grupo.add(this.avion, this.cuerpo, this.vela); this.avion.visible = this.cuerpo.visible = this.vela.visible = false;
    boton.onclick = () => { this.pedida = true; boton.blur(); };
  }

  private cargar() {
    const traer = (n: string) => new GLTFLoader().loadAsync(`./texturas/salto/${n}.glb?v=${__VERSION__}`).then(({ scene }) => {
      const mate = new Map<string, T.Material>();
      scene.traverse((m) => {
        if (!(m instanceof T.Mesh)) return; const de = m.material as T.MeshStandardMaterial;
        if (!mate.has(de.name)) mate.set(de.name, new T.MeshLambertMaterial({ color: de.color, side: T.DoubleSide }));
        m.material = mate.get(de.name)!; m.frustumCulled = false;
      });
      return scene;
    });
    return (this.pedido ??= Promise.all([traer('avion'), traer('paracaidas'), this.jinete.cargar()]).then(([avion, vela]) => {
      // Sin la placa del arnés, que tapaba los hombros
      vela.traverse((m) => { if (m.name.startsWith('Box20180')) m.visible = false; });
      // El avión viene con la nariz hacia +x; se centra. La vela viene de costado: su ancho va sobre z
      avion.position.copy(new T.Box3().setFromObject(avion).getCenter(new T.Vector3())).negate();
      const a = new T.Group(); a.add(avion); a.scale.setScalar(AVION_K); a.rotation.y = Math.PI / 2; this.avion.add(a);
      vela.position.copy(ARNES).negate(); const v = new T.Group(); v.add(vela); v.scale.setScalar(VELA_K); v.rotation.y = Math.PI / 2; this.vela.add(v);
      intocable(this.grupo);
    }).catch((e) => { this.pedido = undefined; console.warn('salto', e); this.casa.avisar('No se pudo cargar el avión: revisá la conexión'); }));
  }

  /** Arranca de nuevo desde el avión, que pasa cerca de (cx, cz). Acomoda al jugador adentro. */
  empezar(j: Jugador, cx: number, cz: number) {
    this.abrirSonido(); void this.cargar(); this.salto.empezar(cx, cz);
    j.giro = this.salto.avion.rumbo; j.cabeceo = -0.22; this.llevar(j);
    this.apretado = true; this.pedida = false; this.abierta = 0; this.resto = 0; this.sono = false; this.camara.saltar();
  }
  /** La llegada al entrar: cayendo derecho sobre (cx, cz). */
  llegar(j: Jugador, cx: number, cz: number, rumbo: number) {
    this.abrirSonido(); void this.cargar(); this.salto.llegar(cx, cz, rumbo);
    j.giro = rumbo; j.cabeceo = -0.42; this.llevar(j);
    this.apretado = true; this.pedida = false; this.abierta = 0; this.resto = 0; this.sono = false; this.echado = 1.35; this.camara.saltar(); this.camara.lejos = 6.5;
  }
  private llevar(j: Jugador) { const s = this.salto; j.x = s.x; j.y = s.y; j.z = s.z; j.vel = s.vel; }

  /** Un cuadro del salto. */
  paso(e: Entrada, j: Jugador, dt: number) {
    const s = this.salto, accion = (e.saltar && !this.apretado) || this.pedida; this.apretado = e.saltar; this.pedida = false;
    const antes = s.fase;
    j.giro += s.paso({ adelante: e.adelante, costado: e.costado, apurar: e.rapido || e.vertical < -0.5, accion }, j.giro, dt);
    if (antes === 'avion' && s.fase === 'libre') { j.cabeceo = -0.42; this.camara.saltar(); this.camara.lejos = 6.5; this.echado = 0; }
    if (antes === 'libre' && s.fase === 'planeo') { j.cabeceo = -0.25; this.sonar(); }
    this.llevar(j);
  }

  /** Lo que se ve y se oye, y la cámara. Va aunque ya se haya aterrizado: el paracaídas tarda en caerse. */
  siempre(dt: number, t: number) {
    const s = this.salto, a = s.avion, activo = s.fase !== 'piso';
    if (!activo && this.resto <= 0) return;
    this.avion.visible = a.recorrido < 5500 && activo;
    this.avion.position.set(a.x, a.y, a.z); this.avion.rotation.y = a.rumbo;
    const cae = s.fase === 'libre', colgado = s.fase === 'planeo';
    this.cuerpo.visible = cae || colgado;
    if (this.cuerpo.visible) {
      const pique = cae && s.vy < -55, p = colgado ? COLGADO : pique ? PIQUE : CAYENDO, k = 1 - Math.exp(-dt * 7);
      this.postura.puno.lerp(p.mano, k); this.pie.lerp(p.pie, k);
      this.echado += ((colgado ? 0.06 : pique ? 2.35 : 1.35) - this.echado) * (1 - Math.exp(-dt * (colgado ? 5 : 3)));
      const aleteo = cae ? Math.sin(t * 23) * 0.015 : 0;
      for (let i = 0; i < 2; i++) this.pies[i].set(this.pie.x * (i ? -1 : 1), this.pie.y + (i ? -aleteo : aleteo), this.pie.z);
      this.cuerpo.position.set(s.x, s.y, s.z); this.cuerpo.rotation.set(this.echado, s.rumbo + Math.PI, colgado ? 0 : Math.sin(t * 2.3) * 0.04);
      this.cuerpo.updateMatrixWorld(true); this.jinete.persona.grupo.visible = true; this.jinete.poner(this.pies, cae ? -0.3 : 0, 0);
    }
    // La vela: se despliega al abrir y, ya en el piso, se desinfla hacia un costado, achicándose para no tapar la vista
    if (colgado) { this.abierta = Math.min(1, this.abierta + dt / 0.8); this.resto = 0.9; } else if (!activo) this.resto -= dt;
    this.vela.visible = colgado || (!activo && this.resto > 0);
    if (this.vela.visible) {
      const k = this.abierta, tiron = 1 + Math.sin(k * Math.PI) * 0.15, cae2 = activo ? 0 : Math.min(1, (0.9 - this.resto) / 0.8), chica = 1 - cae2 * 0.9;
      this.vela.position.set(s.x, s.y + 0.45 - cae2 * 1.3, s.z); this.vela.rotation.set(0, s.rumbo + Math.PI, colgado ? Math.sin(t * 1.4) * 0.035 : cae2 * 1.5);
      this.vela.scale.set((0.15 + 0.85 * k) * tiron * chica, (0.4 + 0.6 * k) * chica, (0.2 + 0.8 * k) * tiron * chica);
    }
    this.motorA(activo ? (s.fase === 'avion' ? 1 : Math.max(0, 1 - Math.hypot(a.x - s.x, a.y - s.y, a.z - s.z) / 700) * 0.7) : 0);
    this.rotular();
  }

  private rotular() {
    const f = this.salto.fase, texto = f === 'avion' ? '¡Saltar!' : f === 'libre' ? 'Abrir paracaídas' : '';
    this.boton.hidden = !texto; if (texto && this.boton.firstChild!.textContent !== texto) this.boton.firstChild!.textContent = texto;
  }

  /** La cámara: alrededor del avión, o atrás del que salta. */
  seguir(c: T.PerspectiveCamera, j: Jugador, dt: number) {
    const s = this.salto;
    if (s.fase === 'avion') {
      const cp = Math.cos(j.cabeceo), d = 38 + Math.max(0, 1 - c.aspect) * 18;
      c.position.set(s.x + Math.sin(j.giro) * cp * d, s.y - Math.sin(j.cabeceo) * d + 3, s.z + Math.cos(j.giro) * cp * d);
      c.position.y = Math.max(c.position.y, this.casa.suelo(c.position.x, c.position.z) + 2); c.rotation.set(j.cabeceo, j.giro, 0);
      return;
    }
    this.camara.lejos = s.fase === 'planeo' ? 11 : 6.5;
    const alto = s.alto;
    this.camara.seguir(c, { x: s.x, y: s.y + (s.fase === 'planeo' ? 1.6 : 0.5), z: s.z, giro: j.giro, cabeceo: j.cabeceo }, dt,
      (x, y, z) => (alto > 60 ? y > this.casa.suelo(x, z) + 0.5 : this.casa.libre(x, y, z)));
  }

  /** Se deja de saltar (aterrizó o se eligió otra cosa). Con `ya`, sin esperar a que caiga la vela. */
  terminar(ya: boolean) {
    this.boton.hidden = true; this.cuerpo.visible = this.avion.visible = false; this.motorA(0);
    if (ya) { this.resto = 0; this.vela.visible = false; this.salto.fase = 'piso'; }
  }

  // ---------- sonidos: grabaciones CC0 (herramientas/sonidos.py)
  private abrirSonido() {
    if (!this.activo) return; if (this.c) { void this.c.resume(); return; }
    try {
      const c = (this.c = new AudioContext()), g = (this.motor = c.createGain()); g.gain.value = 0; g.connect(c.destination);
      const bajar = async (n: string) => { const r = await fetch(`./sonidos/${n}.mp3?v=${__VERSION__}`); if (!r.ok) throw new Error(`${r.status}`); return c.decodeAudioData(await r.arrayBuffer()); };
      void bajar('avion').then((b) => { const q = c.createBufferSource(); q.buffer = b; q.loop = true; q.loopStart = 0.5; q.loopEnd = b.duration - 0.5; q.connect(g); q.start(0, 0.5); }).catch((e) => console.warn('avion', e));
      void bajar('paracaidas').then((b) => (this.abre = b)).catch((e) => console.warn('paracaidas', e));
    } catch { this.c = undefined; }
  }
  private motorA(v: number) { if (this.c && this.motor) this.motor.gain.setTargetAtTime(this.activo ? v * 0.35 : 0, this.c.currentTime, 0.2); }
  private sonar() {
    const c = this.c; if (!c || !this.abre || !this.activo || this.sono) return; this.sono = true;
    const q = c.createBufferSource(), g = c.createGain(); q.buffer = this.abre; g.gain.value = 0.8; q.connect(g).connect(c.destination); q.start();
  }
  callar() { void this.c?.suspend(); }
  oir() { if (this.activo) void this.c?.resume(); }
}
