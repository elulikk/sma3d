import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Auto } from './auto';
import { intocable } from './dios/dano';
import { HORA_U } from './hora';
import type { Vehiculo } from './vehiculos';

declare const __VERSION__: string;
/** z, x de cada rueda en el marco del dibujo, que mira hacia -z. */
const lugares = ({ medidas: { delante: A, detras: B, trocha: T } }: Vehiculo) => [[-A, -T], [-A, T], [B, -T], [B, T]];
interface Armado { caja: T.Group; ruedas: T.Group[]; stop: T.Mesh[] }
const sinTapar = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor } as const; // la transparencia de la imagen lleva otra cosa: ver render.ts

/** El vehículo dibujado (el modelo de su ficha: vehiculos.ts), su sombra de contacto y lo que alumbran los faros. */
export class AutoVista {
  readonly grupo = new T.Group(); readonly suelto = new T.Group(); private armados = new Map<string, Armado>(); private pedidos = new Map<string, Promise<void>>(); private cual?: Vehiculo;
  private stop = new T.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false, transparent: true, opacity: 0.85, blending: T.CustomBlending, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
  private sombra: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>; private luz: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  constructor(private suelo: (x: number, z: number) => number) {
    this.grupo.visible = this.suelto.visible = false; 
    this.sombra = new T.Mesh(new T.PlaneGeometry(2.7, 5.2, 4, 8).rotateX(-Math.PI / 2), new T.ShaderMaterial({ ...sinTapar, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14, uniforms: { fuerza: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform float fuerza; void main(){ vec2 q = max(abs(v) - vec2(.38, .6), 0.) / vec2(.62, .4); float a = 1. - smoothstep(0., 1., length(q)); gl_FragColor = vec4(0., 0., 0., a * .78 * fuerza); }' }));
    // Los faros aclaran lo que ya está dibujado, como los de la calle (faroles.ts): sin luces de verdad no hay que rehacer ningún sombreador
    this.luz = new T.Mesh(new T.PlaneGeometry(1, 1, 8, 14), new T.ShaderMaterial({ ...sinTapar, blendSrc: T.DstColorFactor, blendDst: T.OneFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12, uniforms: { horaCielo: HORA_U.horaCielo },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform vec4 horaCielo; void main(){ float x = abs(v.x * 2. - 1.), l = (1. - smoothstep(.25, 1., x)) * smoothstep(0., .1, v.y) * pow(1. - v.y, 1.4); gl_FragColor = vec4(vec3(17., 15., 11.) * l * horaCielo.z, 1.); }' }));
    this.luz.frustumCulled = false; this.sombra.renderOrder = 7; this.luz.renderOrder = 8; this.suelto.add(this.sombra, this.luz);
  }
  /** El que se está manejando ya está para dibujarse. */ get hay() { return !!this.cual && this.armados.has(this.cual.id); }
  /** Pasa a ese vehículo. El modelo se baja recién la primera vez que alguien se sube, y queda. */
  cargar(f: Vehiculo): Promise<void> {
    this.cual = f; this.elegir(); let p = this.pedidos.get(f.id); if (!p) this.pedidos.set(f.id, (p = this.bajar(f))); return p;
  }
  private elegir() { for (const [id, a] of this.armados) a.caja.visible = id === this.cual?.id; }
  private bajar(f: Vehiculo): Promise<void> {
    return new GLTFLoader().loadAsync(`./texturas/auto/${f.modelo.archivo}?v=${__VERSION__}`).then(({ scene }) => {
      const mate = new Map<string, T.Material>(), arreglar = (o: T.Object3D) => o.traverse((m) => {
        if (!(m instanceof T.Mesh)) return; const de = m.material as T.MeshStandardMaterial;
        if (!mate.has(de.name)) mate.set(de.name, de.name === 'tire' || de.name === 'trim' ? new T.MeshLambertMaterial({ color: de.color }) : new T.MeshPhongMaterial({ color: de.color, map: de.map, specular: de.name === 'window' ? 0x9fb0bb : 0x4a4a4a, shininess: de.name === 'window' ? 120 : 55 }));
        if (de.map) de.map.anisotropy = 8; m.material = mate.get(de.name)!; m.receiveShadow = true;
      });
      arreglar(scene); const carro = new T.Group(), rueda = scene.getObjectByName('rueda')!; const caja = new T.Group(), ruedas: T.Group[] = [], stop: T.Mesh[] = [], R = f.medidas.rueda; caja.rotation.order = 'YXZ'; if (f.modelo.alReves) carro.rotation.y = Math.PI;
      for (const n of ['carroceria', 'vidrios']) carro.add(scene.getObjectByName(n)!); caja.add(carro);
      for (const [z, x] of lugares(f)) { const eje = new T.Group(), g = new T.Group(), r = rueda.clone(); r.position.set(0, 0, 0); if (x < 0) r.rotation.y = Math.PI; g.add(r); eje.add(g); eje.position.set(x, R, z); eje.rotation.order = 'YXZ'; ruedas.push(eje); caja.add(eje); }
      const [x, y, z, a, b] = f.modelo.stop; for (const s of [-1, 1]) { const q = new T.Mesh(new T.BoxGeometry(a, b, 0.03), this.stop); q.position.set(s * x, y, z); stop.push(q); caja.add(q); }
      intocable(caja); this.grupo.add(caja); this.armados.set(f.id, { caja, ruedas, stop }); this.elegir();
    }).catch((e) => { this.pedidos.delete(f.id); throw e; });
  }
  ver(si: boolean) { this.grupo.visible = this.suelto.visible = si && this.hay; }
  /** `alRas`: la cámara va en el capot y la carrocería no tiene que taparla. */
  poner(a: Auto) {
    const dib = this.cual && this.armados.get(this.cual.id); if (!dib || !this.cual) return; const f = this.cual, { caja, ruedas } = dib, { delante: A, detras: B, trocha: TR, rueda: R, ancho, punta, cola } = f.medidas, LUGARES = lugares(f), reposo = (f.masa * 9.81) / 4 / f.suspension.resorte; caja.position.set(a.x, a.y, a.z); caja.rotation.set(a.cabeceo, a.giro, a.rolido);
    a.ruedas.forEach((r, i) => { const e = ruedas[i], [z, x] = LUGARES[i]; e.position.set(x, R + Math.min(0.13, Math.max(-0.12, r.aprieta - reposo)), z); e.rotation.y = i < 2 ? -a.dobla : 0; e.children[0].rotation.x = -r.gira; });
    for (const q of dib.stop) q.visible = a.frenando || a.mano; const noche = HORA_U.horaCielo.value.z;
    // La sombra queda en el piso aunque el auto salte
    const p = a.ruedas.map((r) => r.piso), y = (p[0] + p[1] + p[2] + p[3]) / 4, s = this.sombra; s.scale.set(ancho / 0.9, 1, (punta + cola) / 4.28); s.position.set(a.x, y + 0.03, a.z); s.rotation.set((p[0] + p[1] - p[2] - p[3]) / 2 / (A + B), a.giro, (p[1] + p[3] - p[0] - p[2]) / 4 / TR, 'YXZ'); s.material.uniforms.fuerza.value = Math.max(0.15, 1 - Math.max(0, a.y - y) * 0.7);
    this.luz.visible = noche > 0.01; if (!this.luz.visible) return;
    const v = this.luz.geometry.getAttribute('position') as T.BufferAttribute; for (let f = 0, k = 0; f <= 14; f++) for (let c = 0; c <= 8; c++, k++) { const l = punta - 0.16 + (1 - f / 14) * 30, [x, z] = a.punto(l, (c / 8 - 0.5) * (2.4 + l * 0.42)); v.setXYZ(k, x, this.suelo(x, z) + 0.06, z); } v.needsUpdate = true;
  }
}

export type Vista = 'atras' | 'lejos' | 'capot';
export const VISTAS: [Vista, string][] = [['atras', 'Desde atrás'], ['lejos', 'Más lejos'], ['capot', 'Desde el capot']];
const difer = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Lo que la cámara necesita saber de lo que sigue: un auto (auto.ts) o la lancha (lancha.ts). */
export interface Seguido extends Pick<Auto, 'x' | 'y' | 'z' | 'giro' | 'vx' | 'vz' | 'vel' | 'avance' | 'vira' | 'marcha' | 'cabeceo' | 'rolido' | 'punto'> { ficha: { camara: Vehiculo['camara'] }; ruedas: { superficie: string }[] }

/** Cámara de carrera: sigue con retraso hacia dónde va el auto, se aleja al acelerar, se abre con la velocidad y sacude con los golpes. */
export class CamaraAuto {
  cual: Vista = 'atras'; campo = 66; private rumbo = 0; private alto = 0; private dist = 6; private golpe = 0; private t = 0; private nueva = true; private vAntes = 0; private tira = 0;
  /** Lo que se movió el mouse: vuelve sola atrás del auto. */ mira = { giro: 0, cabeceo: 0, hace: 9 };
  mover(dx: number, dy: number) { const m = this.mira; m.giro -= dx; m.cabeceo = Math.max(-0.35, Math.min(0.9, m.cabeceo + dy)); m.hace = 0; }
  sacudir(f: number) { this.golpe = Math.min(1, this.golpe + f); }
  saltar() { this.nueva = true; this.golpe = 0; Object.assign(this.mira, { giro: 0, cabeceo: 0, hace: 9 }); }
  seguir(c: T.PerspectiveCamera, a: Seguido, dt: number, sacudon: number, libre: (x: number, z: number) => boolean, piso: (x: number, z: number) => number) {
    this.t += dt; const { mira } = this, vel = a.vel, v = a.avance, de = a.ficha.camara; mira.hace += dt; if (mira.hace > 1.4 && vel > 3) { const k = Math.exp(-dt * 3.2); mira.giro = difer(mira.giro, 0) * k; mira.cabeceo *= k; }
    // Mira entre la trompa y hacia dónde va de verdad: derrapando se ve el auto de costado
    const va = vel > 4 && v > 0 ? difer(Math.atan2(-a.vx, -a.vz), a.giro) : 0, meta = a.giro + Math.max(-0.7, Math.min(0.7, va * 0.62)) + (v < -2 && a.marcha < 0 ? 0 : 0);
    if (this.nueva) { this.rumbo = a.giro; this.alto = a.y; this.dist = de.distancia + 0.2; this.vAntes = vel; this.tira = 0; } this.rumbo += difer(meta, this.rumbo) * (1 - Math.exp(-dt * (3.6 + vel * 0.09))); this.alto += (a.y - this.alto) * (1 - Math.exp(-dt * 11));
    const acel = Math.max(-14, Math.min(9, (vel - this.vAntes) / Math.max(dt, 1e-3))); this.vAntes = vel; this.tira += (acel - this.tira) * (1 - Math.exp(-dt * 3)); this.golpe *= Math.exp(-dt * 6.5);
    const lejos = (this.cual === 'lejos' ? 2.3 : 0) + Math.max(0, 1 - c.aspect) * 4 /* con el celular parado entra menos a lo ancho */, rapido = Math.min(1, vel / 55); this.campo = 63 + 25 * rapido ** 0.8 + Math.max(0, this.tira) * 0.35; const n = this.golpe * sacudon, vibra = (Math.max(0, rapido - 0.35) * 0.012 + (a.ruedas[0].superficie !== 'asfalto' ? Math.min(0.012, vel * 0.0006) : 0)) * sacudon, { t } = this;
    if (this.cual === 'capot') {
      const [x, z] = a.punto(de.capot[0], 0), g = a.giro + mira.giro; c.position.set(x, a.y + de.capot[1] + de.capot[0] * a.cabeceo, z); c.rotation.set(a.cabeceo * 0.8 - 0.03 - mira.cabeceo * 0.7, g, a.rolido * 0.7);
    } else {
      const g = this.rumbo + mira.giro, d = (this.dist += (de.distancia + lejos + this.tira * 0.085 + rapido * 0.5 - this.dist) * (this.nueva ? 1 : 1 - Math.exp(-dt * 5))), cab = 0.2 + lejos * 0.03 + mira.cabeceo, foco = this.alto + de.mira; let l = d * Math.cos(cab);
      for (let k = 1.2; k <= l; k += 0.4) if (!libre(a.x + Math.sin(g) * k, a.z + Math.cos(g) * k)) { l = Math.max(1.4, k - 0.4); break; } // que no se meta en una casa
      const x = a.x + Math.sin(g) * l, z = a.z + Math.cos(g) * l, y = Math.max(foco + d * Math.sin(cab) - 0.05, piso(x, z) + 0.45); c.position.set(x, y, z); c.rotation.set(Math.atan2(foco + 0.12 - y, l) + 0.035, g, -a.vira * Math.min(0.018, vel * 0.0008));
    }
    c.position.x += Math.sin(t * 67) * (n * 0.09 + vibra); c.position.y += Math.sin(t * 79 + 1) * (n * 0.13 + vibra); c.rotation.z += Math.sin(t * 53) * n * 0.02; c.rotation.x += Math.sin(t * 61 + 2) * n * 0.012; this.nueva = false;
  }
}
