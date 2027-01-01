import { cotaAgua, type Lago, type Relieve } from './relieve';
import { ACELERA, objetivo, topeDe } from './velocidad';

export type Modo = 'caminar' | 'volar' | 'auto' | 'bici' | 'lancha' | 'salto' | 'escoba' | 'hipogrifo';
/** Los modos en los que lo lleva un vehículo (manejo.ts o, en el agua, lanchaVista.ts). */
export const enVehiculo = (m: Modo | string | undefined) => m === 'auto' || m === 'bici' || m === 'lancha';
/** Con qué se vuela. */
export type Estilo = 'traje' | 'parca';
export interface Entrada { adelante: number; costado: number; vertical: number; rapido: boolean; saltar: boolean }
export const OJOS = { caminar: 1.55, volar: 0, auto: 1.2, bici: 1.5, lancha: 1.2, salto: 0, escoba: 1.5, hipogrifo: 2.2 };
/** Al echar a volar desde el piso: hasta qué altura sube solo y en cuántos segundos. */
export const DESPEGUE = { alto: 3.3, dura: 0.9, /** Segundos hasta tomar toda la velocidad. */ toma: 2.8 };
export const suave = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const VADEO = 1.1; // hasta acá se puede entrar al agua
/** Abajo de un puente: cuánto ocupan la losa y la viga, y lo menos que tiene que quedar libre para pasar agachado. */
export const PUENTE = { losa: 0.65, libre: 1 };

/** Posición y física del que recorre. No sabe nada de three.js, así se puede probar solo. */
export class Jugador {
  x = 0; y = 0; z = 0;          // y = altura de los ojos
  giro = 0; cabeceo = 0;        // giro 0 = norte, crece hacia el oeste
  modo: Modo = 'volar';
  estilo: Estilo = 'traje';
  /** Cuántos edificios hay alrededor de un punto, de 0 a 1: entre casas se vuela más despacio. */ cercania: (x: number, z: number) => number = () => 0;
  /** Metros de risco sobre el terreno. */ risco: (x: number, z: number) => number = () => 0;
  /** La velocidad máxima de este momento, en m/s. */ tope = topeDe(0);
  /** Sin velocidad máxima, ni por la altura ni por los edificios. */ libre = false;
  vel = 0;                      // m/s, para mostrar
  crucero = 60;                 // velocidad de vuelo elegida con la rueda
  inclinacion = 0;              // al doblar volando
  recorrido = 0;
  private subida = 0;           // escalón ya subido: el ojo no salta de golpe en el cordón
  private cauce = false;        // va por el cauce de un arroyo: si hay un puente, pasa por abajo
  private ojos = OJOS.caminar;  // más bajos al agacharse
  private sube = 1; private desde = 0; // despegue: de 0 a 1, y la altura de la que salió
  private casas = 0;
  private brio = 1;             // al salir a volar toma velocidad de a poco: de 0 a 1
  private vx = 0; private vy = 0; private vz = 0; private enSuelo = true;

  /** `pared`: si hay un edificio en ese punto; `hondura`: cuánto baja el piso en un arroyo. Las dos reciben si se viene por el cauce. `escalon`: cuánto se levanta el piso sobre el terreno (veredas). */
  constructor(private r: Relieve, private lagos: Lago[], private escalon: (x: number, z: number) => number = () => 0,
    private pared: (x: number, z: number, abajo: boolean) => boolean = () => false, private hondura: (x: number, z: number, terreno: number, abajo: boolean) => number = () => 0) {}

  suelo(x = this.x, z = this.z) { const t = this.r.altura(x, z); return t + this.escalonDe(x, z, t); }
  /** Cuánto se aparta el piso del terreno: sube en la vereda y baja en el cauce de un arroyo. */
  private escalonDe(x: number, z: number, t = this.r.altura(x, z)) { return this.escalon(x, z) + this.risco(x, z) - this.hondura(x, z, t, this.cauce); }
  /** Metros libres sobre el lecho si ahí pasa un puente por encima del que va por el cauce; si no, Infinity. */
  private techo(x: number, z: number) {
    if (!this.cauce) return Infinity;
    const t = this.r.altura(x, z), h = this.hondura(x, z, t, true); return h > 0 && !this.hondura(x, z, t, false) ? h - PUENTE.losa : Infinity;
  }
  /** Altura sobre el suelo o el agua, lo que esté más arriba. */
  sobreSuelo() { return this.y - Math.max(this.suelo(), cotaAgua(this.lagos, this.x, this.z)); }

  private base() { return Math.max(this.suelo(), cotaAgua(this.lagos, this.x, this.z)); }

  cambiar(m: Modo) {
    if (m === 'volar') this.cauce = false;
    this.modo = m; this.vx = this.vy = this.vz = this.vel = this.inclinacion = 0;
    if (m === 'volar') {
      const piso = this.base(), h = this.y - piso; this.sube = this.brio = 1;
      if (h < DESPEGUE.alto) { this.sube = this.brio = 0; this.desde = Math.max(h, 1); this.y = piso + this.desde; }
    }
    else if (m !== 'lancha' && m !== 'salto' && m !== 'escoba' && m !== 'hipogrifo') { this.salir(); this.subida = this.escalonDe(this.x, this.z); this.ojos = OJOS[m]; this.y = this.suelo() + this.ojos; this.enSuelo = true; }
  }

  /** Mueve a un punto; devuelve false si queda fuera del mapa. */
  ir(x: number, z: number): boolean {
    if (!this.r.adentro(x, z, 30)) return false;
    this.x = x; this.z = z; this.cauce = false;
    if (this.modo === 'volar') this.y = Math.max(this.suelo(), cotaAgua(this.lagos, x, z)) + 250;
    this.cambiar(this.modo);
    return true;
  }

  /** Sigue con esta velocidad, por ejemplo al cambiar de traje en el aire. */
  empujar(x: number, y: number, z: number) { this.vx = x; this.vy = y; this.vz = z; this.vel = Math.hypot(x, y, z); if (this.vel > 5) this.brio = 1; }
  /** Si pisa firme, y a qué altura lleva los ojos sobre los pies (menos al agacharse). */
  get apoyado() { return this.enSuelo; }
  get estatura() { return this.ojos; }
  /** Metros por segundo hacia cada lado. */
  get velocidad() { return { x: this.vx, y: this.vy, z: this.vz }; }
  /** Lugar libre más cercano a un punto (o abajo): ni agua honda, ni techo, ni tronco. */
  dondeCaer(cx = this.x, cz = this.z) { const { x, z } = this; if (this.r.adentro(cx, cz, 30)) { this.x = cx; this.z = cz; } this.salir(); const d = { x: this.x, y: this.suelo(), z: this.z }; this.x = x; this.z = z; return d; }

  /** Como `dondeCaer`, pero si puede elige a menos de 18 m un lugar abierto: sin paredes alrededor ni atrás, donde va la cámara. */
  claro(cx: number, cz: number) {
    const abierto = (x: number, z: number) => {
      if (!this.r.adentro(x, z, 30) || this.trabado(x, z)) return false;
      for (let k = 0; k < 8; k++) for (const d of [1.5, 3]) if (this.trabado(x + d * Math.cos(k * 0.785), z + d * Math.sin(k * 0.785))) return false;
      return !this.trabado(x + Math.sin(this.giro) * 4.5, z + Math.cos(this.giro) * 4.5);
    };
    for (let d = 0; d <= 18; d += 3) for (let k = 0; k < (d ? 12 : 1); k++) { const x = cx + d * Math.cos(k * 0.5236), z = cz + d * Math.sin(k * 0.5236); if (abierto(x, z)) return { x, y: this.suelo(x, z), z }; }
    return this.dondeCaer(cx, cz);
  }

  private hondo(x: number, z: number) { return cotaAgua(this.lagos, x, z) - this.suelo(x, z) > VADEO; }

  private trabado(x: number, z: number) { return this.hondo(x, z) || this.pared(x, z, this.cauce) || this.techo(x, z) < PUENTE.libre; }

  /** Si se aterriza en medio del lago o adentro de un edificio, busca el lugar libre más cercano. */
  private salir() {
    if (!this.trabado(this.x, this.z)) return;
    for (let d = 1; d < 12000; d += d < 60 ? 1 : 20)
      for (let k = 0; k < 32; k++) {
        const x = this.x + d * Math.cos((k * Math.PI) / 16), z = this.z + d * Math.sin((k * Math.PI) / 16);
        if (this.r.adentro(x, z, 30) && !this.trabado(x, z)) { this.x = x; this.z = z; return; }
      }
  }

  paso(e: Entrada, dt: number) {
    if (enVehiculo(this.modo) || this.modo === 'salto' || this.modo === 'escoba' || this.modo === 'hipogrifo') return; // lo lleva el vehículo (manejo.ts), el salto (salto.ts) la escoba (escoba.ts) o el hipogrifo (hipogrifo.ts)
    const fx = -Math.sin(this.giro), fz = -Math.cos(this.giro);
    if (this.modo === 'volar') { this.limite(dt); this.volar(e, dt, fx, fz); }
    else { this.andar(e, dt, fx, fz); this.apoyar(e, dt); }
  }

  /** Más alto, más rápido; entre casas, despacio. Mira también adelante, para llegar ya frenado. */
  private limite(dt: number) {
    if (this.libre) { this.tope = Infinity; this.casas = 0; return; }
    const s = 1.1, c = Math.max(this.cercania(this.x, this.z), this.cercania(this.x + this.vx * s, this.z + this.vz * s));
    this.casas += (c - this.casas) * (1 - Math.exp(-dt * (c > this.casas ? 4 : 1.2))); this.tope = topeDe(this.sobreSuelo(), this.casas);
  }

  private volar(e: Entrada, dt: number, fx: number, fz: number) {
    const empuja = Math.hypot(e.adelante, e.costado, e.vertical) > 0.01;
    if (empuja) this.brio = Math.min(1, this.brio + dt / DESPEGUE.toma); else if (this.vel < 3) this.brio = Math.min(this.brio, 0.45); // desde quieto en el aire, también, pero menos
    const quiere = empuja ? Math.min(this.tope, e.rapido && this.libre ? Infinity : this.crucero * (e.rapido ? 12 : 1)) * (0.06 + 0.94 * suave(this.brio)) : 0, c = Math.cos(this.cabeceo), k = 1 - Math.exp(-dt * 4);
    const va = Math.hypot(this.vx, this.vy, this.vz), v = empuja ? objetivo(va, quiere, e.rapido ? ACELERA.rapido : ACELERA.normal * Math.max(1, 30 / Math.max(8, va)), dt, k) : 0;
    let dx = fx * c * e.adelante - fz * e.costado, dy = Math.sin(this.cabeceo) * e.adelante + e.vertical, dz = fz * c * e.adelante + fx * e.costado;
    const l = Math.max(1, Math.hypot(dx, dy, dz));
    this.vx += ((dx / l) * v - this.vx) * k; this.vy += ((dy / l) * v - this.vy) * k; this.vz += ((dz / l) * v - this.vz) * k;
    const banca = -e.costado * 0.38 * Math.min(1, this.vel / 35);
    this.inclinacion += (banca - this.inclinacion) * (1 - Math.exp(-dt * 5));
    this.mover(this.vx * dt, this.vz * dt);
    if (this.sube < 1) this.sube = Math.min(1, this.sube + dt / DESPEGUE.dura);
    const piso = this.base() + (this.sube < 1 ? this.desde + (DESPEGUE.alto - this.desde) * suave(this.sube) : 2);
    const y = this.y + this.vy * dt, duro = piso - this.risco(this.x, this.z); // contra un risco no salta de golpe a la cima: lo sube rápido
    this.y = Math.min(7000, Math.max(duro, y >= piso ? y : y + (piso - y) * (1 - Math.exp(-dt * 10))));
    this.vel = Math.hypot(this.vx, this.vy, this.vz);
  }

  private andar(e: Entrada, dt: number, fx: number, fz: number) {
    const l = Math.max(1, Math.hypot(e.adelante, e.costado)), k = 1 - Math.exp(-dt * (this.enSuelo ? 10 : 1.5));
    const dx = (fx * e.adelante - fz * e.costado) / l, dz = (fz * e.adelante + fx * e.costado) / l;
    const [px, pz] = this.r.pendiente(this.x, this.z), sube = px * dx + pz * dz;
    const v = (e.rapido ? 6 : 2) * Math.min(1.15, Math.max(0.12, 1 - sube * 1.1)); // cuesta arriba se va más lento
    this.vx += (dx * v - this.vx) * k; this.vz += (dz * v - this.vz) * k;
    this.vel = this.mover(this.vx * dt, this.vz * dt) / dt;
  }

  private apoyar(e: Entrada, dt: number) {
    // Se agacha un paso antes de quedar abajo de la viga
    const { vx, vz } = this, a = 1.2 / Math.max(this.vel, 0.8);
    const alto = Math.min(OJOS[this.modo], this.techo(this.x, this.z) - 0.15, this.techo(this.x + vx * a, this.z + vz * a) - 0.15);
    this.ojos += (Math.max(0.8, alto) - this.ojos) * (1 - Math.exp(-dt * 12));
    const e1 = this.escalonDe(this.x, this.z);
    this.subida += (e1 - this.subida) * (1 - Math.exp(-dt * 14));
    const tope = this.techo(this.x, this.z) < Infinity ? this.r.altura(this.x, this.z) - PUENTE.losa + 0.1 : Infinity, piso = Math.min(tope, this.suelo() - e1 + this.subida + this.ojos); // la cabeza nunca pasa la losa
    if (this.enSuelo && e.saltar) { this.vy = 4.2; this.enSuelo = false; }
    if (this.enSuelo) { this.y = piso; this.vy = 0; return; }
    this.vy -= 9.81 * dt; this.y = Math.min(tope, this.y + this.vy * dt);
    if (this.y <= piso) { this.y = piso; this.vy = 0; this.enSuelo = true; }
  }

  /** Avanza lo que se pueda (borde del mapa, agua honda, paredes) y devuelve la distancia. */
  private mover(dx: number, dz: number): number {
    const libre = (x: number, z: number) => this.r.adentro(x, z, 5) && (this.modo === 'volar' || !this.trabado(x, z));
    let nx = this.x + dx, nz = this.z + dz;
    if (!libre(nx, nz)) {
      if (libre(nx, this.z)) nz = this.z;
      else if (libre(this.x, nz)) nx = this.x;
      else { nx = this.x; nz = this.z; }
    }
    const d = Math.hypot(nx - this.x, nz - this.z);
    this.x = nx; this.z = nz; this.recorrido += d;
    if (this.modo !== 'volar') this.cauce = this.hondura(nx, nz, this.r.altura(nx, nz), this.cauce) > 0.3;
    return d;
  }
}
