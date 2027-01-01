import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Auto } from './auto';
import { intocable } from './dios/dano';
import { Personaje } from './personaje';
import type { Vehiculo } from './vehiculos';

declare const __VERSION__: string;
/** Medidas del modelo («Bike», de Poly by Google), en sus unidades: el piso, el medio entre los ejes, los ejes y la caja pedalera. */
const PISO = -506.8, MEDIO = 5, EJE_Y = -190, EJE_Z = [505, -495], CAJA: [number, number] = [-190, -70], RADIO = 316.8;
/** Dónde va cada cosa del que pedalea, en metros desde el medio de la bici, mirando a +z (su izquierda es +x). */
const ASIENTO = new T.Vector3(0, 1.08, -0.22), PUNO = new T.Vector3(0.215, 1.01, 0.27), TOBILLO = 0.095;
/** Parado, se corre adelante del asiento para llegar al piso. */ const BAJADO = new T.Vector3(0.05, -0.12, 0.12);
/** Metros que avanza por vuelta de pedal. */ const VUELTA = 5;

const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), d = new T.Vector3(), e = new T.Vector3(), q = new T.Quaternion(), r = new T.Quaternion(), s = new T.Quaternion();

/** Gira un hueso hasta que lo que apunta en `de` apunte en `hasta` (direcciones del mundo). */
function volcar(h: T.Object3D, de: T.Vector3, hasta: T.Vector3) {
  q.setFromUnitVectors(de.normalize(), hasta.normalize()); h.parent!.getWorldQuaternion(r); s.copy(r).invert();
  h.quaternion.premultiply(r).premultiply(q).premultiply(s); h.updateMatrixWorld(true);
}
/** Dos huesos que llevan la punta `fin` hasta `meta`, doblando la articulación del medio hacia `codo`. */
export function alcanzar(raiz: T.Object3D, medio: T.Object3D, fin: T.Object3D, meta: T.Vector3, codo: T.Vector3) {
  raiz.getWorldPosition(a); medio.getWorldPosition(b); fin.getWorldPosition(c); const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
  d.subVectors(meta, a); const l = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, d.length())); d.normalize();
  const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); e.copy(codo).addScaledVector(d, -codo.dot(d)).normalize().multiplyScalar(h).addScaledVector(d, x).add(a);
  volcar(raiz, b.sub(a), e.sub(a)); medio.getWorldPosition(b); fin.getWorldPosition(c); volcar(medio, c.sub(b), d.copy(meta).sub(b));
}

/** Dónde va sentado y agarrado, y para dónde doblan las rodillas ([arriba, adelante]); por omisión, en la bici. */
export interface Postura { asiento: T.Vector3; puno: T.Vector3; rodilla: [number, number] }
const EN_BICI: Postura = { asiento: ASIENTO, puno: PUNO, rodilla: [0.2, 1] };

/** El que va sentado: la misma persona de la tercera persona, con los huesos acomodados a mano (no tiene animación de sentado). Lo usan la bici y la lancha. */
export class Jinete {
  readonly persona = new Personaje(); private base: [T.Object3D, T.Vector3, T.Quaternion][] = []; private huesos!: Record<string, T.Object3D>; private pie = new Map<string, T.Vector3>();
  constructor(private marco: T.Group, private postura: Postura = EN_BICI) { marco.add(this.persona.grupo); this.persona.grupo.visible = false; }
  cargar() { return this.persona.cargar().then(() => this.preparar()); }
  private preparar() {
    const p = this.persona, h = (n: string) => p.hueso(n)!; p.sinSombra(); p.rumbo = -Math.PI; p.poner(0, 0, 0); p.animar(0, 0);
    this.huesos = Object.fromEntries(['Hips', 'Abdomen', 'Torso', 'Head', 'UpperArmL', 'LowerArmL', 'WristL', 'UpperArmR', 'LowerArmR', 'WristR', 'UpperLegL', 'LowerLegL', 'LowerLegL_end', 'FootL', 'UpperLegR', 'LowerLegR', 'LowerLegR_end', 'FootR'].map((n) => [n, h(n)]));
    p.grupo.traverse((o) => { if ((o as T.Bone).isBone) this.base.push([o, o.position.clone(), o.quaternion.clone()]); });
    // El pie no cuelga de la pierna: se guarda a cuánto está del tobillo, parado
    p.grupo.updateMatrixWorld(true); for (const l of ['L', 'R']) this.pie.set(l, h(`Foot${l}`).getWorldPosition(new T.Vector3()).sub(h(`LowerLeg${l}_end`).getWorldPosition(new T.Vector3())).applyQuaternion(this.marco.getWorldQuaternion(new T.Quaternion()).invert()));
    p.grupo.visible = true;
  }
  /** `pies`: dónde va cada uno, [izquierdo, derecho], en el marco de la bici. `echado`: cuánto se tira hacia adelante, en radianes. */
  poner(pies: readonly T.Vector3[], echado: number, parado: number) {
    if (!this.huesos) return; const { huesos: h, marco } = this, g = this.persona.grupo; for (const [o, p, giro] of this.base) { o.position.copy(p); o.quaternion.copy(giro); }
    g.position.set(0, 0, 0); marco.updateMatrixWorld(true);
    const m = marco.matrixWorld, giro = marco.getWorldQuaternion(new T.Quaternion()), lado = new T.Vector3(1, 0, 0).applyQuaternion(giro), dir = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyQuaternion(giro);
    const cadera = marco.worldToLocal(h.Hips.getWorldPosition(new T.Vector3())); // medida con la persona todavía en el origen
    g.position.copy(this.postura.asiento).addScaledVector(BAJADO, parado).sub(cadera); g.updateMatrixWorld(true);
    const inclinar = (o: T.Object3D, cuanto: number) => { o.parent!.getWorldQuaternion(r); s.copy(r).invert(); q.setFromAxisAngle(lado, cuanto); o.quaternion.premultiply(r).premultiply(q).premultiply(s); o.updateMatrixWorld(true); };
    inclinar(h.Abdomen, echado * 0.6); inclinar(h.Torso, echado * 0.4); inclinar(h.Head, -echado * 0.75);
    (['L', 'R'] as const).forEach((l, i) => {
      const k = i ? -1 : 1, { puno, rodilla } = this.postura, mano = new T.Vector3(puno.x * k, puno.y, puno.z).applyMatrix4(m);
      alcanzar(h[`UpperArm${l}`], h[`LowerArm${l}`], h[`Wrist${l}`], mano, dir(k * 0.7, -0.6, -0.3));
      const tobillo = new T.Vector3().copy(pies[i]); tobillo.y += TOBILLO; tobillo.z -= 0.05;
      alcanzar(h[`UpperLeg${l}`], h[`LowerLeg${l}`], h[`LowerLeg${l}_end`], tobillo.clone().applyMatrix4(m), dir(k * 0.12, ...rodilla));
      const f = h[`Foot${l}`]; f.position.copy(tobillo.add(this.pie.get(l)!).applyMatrix4(m)); f.parent!.worldToLocal(f.position); f.updateMatrixWorld(true);
    });
  }
}

/** La bicicleta dibujada, con el que la pedalea. Misma forma que AutoVista, para que `Manejo` use cualquiera. */
export class BiciVista {
  readonly grupo = new T.Group(); readonly suelto = new T.Group();
  /** El marco del dibujo mira a +z; `ladeo` inclina bici y persona sobre las ruedas. */ private carro = new T.Group(); private ladeo = new T.Group(); private bici = new T.Group();
  private jinete = new Jinete(this.ladeo); private ruedas: T.Group[] = []; private platos?: T.Group; private pedales: T.Object3D[] = []; private pedido?: Promise<void>;
  private angulo = 0; private cuanto = 0; private apoya = 1; private sombra: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  constructor(_suelo?: (x: number, z: number) => number) {
    this.grupo.visible = this.suelto.visible = false; this.grupo.rotation.order = 'YXZ'; this.carro.rotation.y = Math.PI; this.ladeo.add(this.bici); this.carro.add(this.ladeo); this.grupo.add(this.carro);
    this.sombra = new T.Mesh(new T.PlaneGeometry(0.75, 2.1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14,
      blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // ver render.ts
      vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; void main(){ gl_FragColor = vec4(0., 0., 0., .55 * (1. - smoothstep(.2, 1., length(v)))); }' }));
    this.sombra.renderOrder = 7; this.suelto.add(this.sombra);
  }
  get hay() { return !!this.platos && this.jinete.persona.hay; }
  cargar(f: Vehiculo): Promise<void> {
    return (this.pedido ??= Promise.all([new GLTFLoader().loadAsync(`./texturas/auto/${f.modelo.archivo}?v=${__VERSION__}`), this.jinete.cargar()]).then(([{ scene }]) => this.armar(scene, f.medidas.rueda))
      .catch((e) => { this.pedido = undefined; throw e; }));
  }
  private armar(modelo: T.Object3D, rueda: number) {
    const k = rueda / RADIO, mate = new Map<string, T.Material>();
    modelo.traverse((m) => {
      if (!(m instanceof T.Mesh)) return; const de = m.material as T.MeshStandardMaterial;
      if (!mate.has(de.name)) mate.set(de.name, new T.MeshLambertMaterial({ color: de.color, map: de.map }));
      if (de.map) de.map.anisotropy = 8; m.material = mate.get(de.name)!; m.receiveShadow = true;
    });
    const punto = (y: number, z: number) => new T.Vector3(0, (y - PISO) * k, (z - MEDIO) * k);
    // Cada parte del modelo, ya en metros y girando sobre `centro` (en unidades del modelo)
    const parte = (nombre: string, y: number, z: number, donde: T.Object3D = this.bici) => {
      const o = modelo.getObjectByName(nombre)!, g = new T.Group(), dentro = new T.Group(); g.position.copy(punto(y, z)); dentro.scale.setScalar(k); dentro.position.set(0, -y * k, -z * k); dentro.add(o); g.add(dentro); donde.add(g); return g;
    };
    for (const n of ['Frame', 'Helm', 'Saddle', 'a', 'b', 'c']) parte(n, PISO, MEDIO);
    this.ruedas = ['Wheel_a', 'Wheel_b'].map((n, i) => parte(n, EJE_Y, EJE_Z[i]));
    this.platos = parte('Pedal_c', ...CAJA);
    // Los pedales giran alrededor de la caja sin darse vuelta: se guarda dónde están en el modelo
    this.pedales = ['Pedal_b', 'Pedal_a'].map((n) => { // [izquierdo, derecho]
      const o = modelo.getObjectByName(n)!, caja = new T.Box3().setFromObject(o), m = caja.getCenter(new T.Vector3()), g = parte(n, m.y, m.z);
      g.userData = { x: m.x * k, y: (m.y - CAJA[0]) * k, z: (m.z - CAJA[1]) * k }; return g;
    });
    intocable(this.grupo);
  }
  ver(si: boolean) { this.grupo.visible = this.suelto.visible = si && this.hay; }
  /** En primera persona la persona no tiene que tapar la vista. */ desdeArriba(si: boolean) { this.grupo.visible = this.hay; this.jinete.persona.grupo.visible = !si; }

  /** Un cuadro andando. */
  poner(v: Auto, dt: number) {
    if (!this.hay) return; const vel = Math.abs(v.avance), anda = v.gas > 0.1 && v.marcha > 0 && vel > 0.1;
    // Pedalea solo cuando empuja; soltando, las bielas quedan parejas y va de largo
    if (anda) this.angulo += Math.min(11, (Math.max(vel, 1.5) / VUELTA) * 6.283) * dt;
    this.cuanto += (Math.min(1, vel / 11) - this.cuanto) * (1 - Math.exp(-dt * 4));
    this.apoya += ((v.vel < 0.4 && v.gas < 0.1 ? 1 : 0) - this.apoya) * (1 - Math.exp(-dt * 7));
    const dobla = Math.max(-0.5, Math.min(0.5, Math.atan((v.avance * v.vira) / 9.81))), vaiven = anda ? Math.sin(this.angulo) * 0.035 * (1 - Math.min(1, vel / 9) * 0.6) : 0;
    // Parado, se ladea un poco y apoya el pie izquierdo
    const ladeo = dobla + vaiven - 0.09 * this.apoya; this.ladeo.rotation.z += (ladeo - this.ladeo.rotation.z) * (1 - Math.exp(-dt * 10));
    this.colocar(v);
    v.ruedas.forEach((r, i) => { if (i === 0) this.ruedas[0].rotation.x = r.gira; if (i === 2) this.ruedas[1].rotation.x = r.gira; });
    const pies = this.mover();
    if (this.apoya > 0.01) pies[0].lerp(new T.Vector3(0.3, -0.3 * Math.sin(this.ladeo.rotation.z), 0.08), this.apoya);
    this.jinete.poner(pies, 0.5 + 0.22 * this.cuanto, this.apoya);
  }
  /** Se bajó: queda parada, apoyada en la pata, y sin nadie. */
  dejar(v: Auto) { if (!this.hay) return; this.apoya = 1; this.ladeo.rotation.z = -0.14; this.colocar(v); this.mover(); this.jinete.persona.grupo.visible = false; }

  private colocar(v: Auto) {
    this.grupo.position.set(v.x, v.y, v.z); this.grupo.rotation.set(v.cabeceo, v.giro, 0); const p = v.ruedas.map((r) => r.piso), y = (p[0] + p[1] + p[2] + p[3]) / 4;
    this.sombra.position.set(v.x, y + 0.03, v.z); this.sombra.rotation.y = v.giro; this.jinete.persona.grupo.visible = true;
  }
  /** Bielas y pedales según el ángulo; devuelve dónde quedó cada pedal. */
  private mover() {
    const s = Math.sin(this.angulo), c = Math.cos(this.angulo), caja = (CAJA[0] - PISO) * (0.34 / RADIO), medio = (CAJA[1] - MEDIO) * (0.34 / RADIO); this.platos!.rotation.x = this.angulo;
    return this.pedales.map((p) => { const { x, y, z } = p.userData as { x: number; y: number; z: number }; p.position.set(0, caja + y * c - z * s, medio + y * s + z * c); return new T.Vector3(x, p.position.y, p.position.z); });
  }
}
