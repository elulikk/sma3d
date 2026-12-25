import { cotaAgua, type Lago, type Relieve } from './relieve';
import { ACELERA, PLANEO, objetivo, planear, senda, topeDe } from './velocidad';

export type Modo = 'caminar' | 'bici' | 'volar';
/** Con qué se vuela. El wingsuit no tiene motor: planea. */
export type Estilo = 'traje' | 'parca' | 'wingsuit';
export interface Entrada { adelante: number; costado: number; vertical: number; rapido: boolean; saltar: boolean }
export const OJOS = { caminar: 1.55, bici: 1.55, volar: 0 };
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
  /** Wingsuit con el paracaídas abierto. */ paracaidas = false;
  /** Wingsuit: pisó el suelo y hay que seguir a pie. */ toco = false;
  /** La velocidad máxima de este momento, en m/s. */ tope = topeDe(0);
  vel = 0;                      // m/s, para mostrar
  crucero = 60;                 // velocidad de vuelo elegida con la rueda
  inclinacion = 0;              // de la bici al doblar
  recorrido = 0;
  private subida = 0;           // escalón ya subido: el ojo no salta de golpe en el cordón
  private cauce = false;        // va por el cauce de un arroyo: si hay un puente, pasa por abajo
  private ojos = OJOS.caminar;  // más bajos al agacharse
  private sube = 1; private desde = 0; // despegue: de 0 a 1, y la altura de la que salió
  private lanza = false; private apretado = false; private casas = 0;
  private brio = 1;             // al salir a volar toma velocidad de a poco: de 0 a 1
  private vx = 0; private vy = 0; private vz = 0; private enSuelo = true;

  /** `pared`: si hay un edificio en ese punto; `hondura`: cuánto baja el piso en un arroyo. Las dos reciben si se viene por el cauce. `escalon`: cuánto se levanta el piso sobre el terreno (veredas). */
  constructor(private r: Relieve, private lagos: Lago[], private escalon: (x: number, z: number) => number = () => 0,
    private pared: (x: number, z: number, abajo: boolean) => boolean = () => false, private hondura: (x: number, z: number, terreno: number, abajo: boolean) => number = () => 0) {}

  suelo(x = this.x, z = this.z) { const t = this.r.altura(x, z); return t + this.escalonDe(x, z, t); }
  /** Cuánto se aparta el piso del terreno: sube en la vereda y baja en el cauce de un arroyo. */
  private escalonDe(x: number, z: number, t = this.r.altura(x, z)) { return this.escalon(x, z) - this.hondura(x, z, t, this.cauce); }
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
    this.modo = m; this.vx = this.vy = this.vz = this.vel = this.inclinacion = 0; this.paracaidas = this.toco = this.lanza = false; this.apretado = true;
    if (m === 'volar') {
      const piso = this.base(), h = this.y - piso; this.sube = this.brio = 1;
      if (h < DESPEGUE.alto) { this.sube = this.brio = 0; this.desde = Math.max(h, 1); this.y = piso + this.desde; }
      this.lanza = this.estilo === 'wingsuit' && h < 120; // sin altura no hay planeo: primero lo lanzan para arriba
    }
    else { this.salir(); this.subida = this.escalonDe(this.x, this.z); this.ojos = OJOS[m]; this.y = this.suelo() + this.ojos; this.enSuelo = true; }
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
    const fx = -Math.sin(this.giro), fz = -Math.cos(this.giro);
    if (this.modo === 'volar') { this.limite(dt); if (this.estilo === 'wingsuit') this.planea(e, dt); else this.volar(e, dt, fx, fz); }
    else {
      if (this.modo === 'bici') this.pedalear(e, dt, fx, fz); else this.andar(e, dt, fx, fz);
      this.apoyar(e, dt);
    }
  }

  /** Más alto, más rápido; entre casas, despacio. Mira también adelante, para llegar ya frenado. */
  private limite(dt: number) {
    const s = 1.1, c = Math.max(this.cercania(this.x, this.z), this.cercania(this.x + this.vx * s, this.z + this.vz * s));
    this.casas += (c - this.casas) * (1 - Math.exp(-dt * (c > this.casas ? 4 : 1.2))); this.tope = topeDe(this.sobreSuelo(), this.casas);
  }

  private planea(e: Entrada, dt: number) {
    const aprieta = e.vertical > 0.5, k = 1 - Math.exp(-dt * 3.2);
    if (this.lanza) { // catapulta: sube derecho y afloja al llegar
      const falta = PLANEO.alto - this.sobreSuelo(), v = Math.min(PLANEO.sube, 14 + falta * 0.55), sale = 1 - Math.exp(-dt * 1.6);
      this.vy += (v - this.vy) * sale; this.vx -= Math.sin(this.giro) * 9 * dt; this.vz -= Math.cos(this.giro) * 9 * dt; this.inclinacion *= 1 - k;
      if (falta < 4 || (aprieta && !this.apretado && falta < PLANEO.alto - 150)) this.lanza = false;
      this.y = Math.min(7000, this.y + this.vy * dt);
    } else {
      if (aprieta && !this.apretado) this.paracaidas = !this.paracaidas;
      let vel = Math.hypot(this.vx, this.vy, this.vz), angulo: number;
      if (this.paracaidas) { vel += (Math.hypot(PLANEO.tela, PLANEO.baja) * (e.rapido ? 1.5 : 1) - vel) * (1 - Math.exp(-dt * 1.8)); angulo = -Math.atan2(PLANEO.baja, PLANEO.tela); }
      else { angulo = senda(this.cabeceo, vel); vel = planear(vel, angulo, dt, e.rapido, e.adelante < 0); if (vel > this.tope) vel = Math.max(this.tope, vel - (12 + vel * 0.4) * dt); }
      this.giro -= e.costado * (this.paracaidas ? 0.9 : 0.75) * dt;
      const q = 1 - Math.exp(-dt * (this.paracaidas ? 2.5 : 3)), c = Math.cos(angulo) * vel;
      this.vx += (-Math.sin(this.giro) * c - this.vx) * q; this.vy += (Math.sin(angulo) * vel - this.vy) * q; this.vz += (-Math.cos(this.giro) * c - this.vz) * q;
      const va = Math.hypot(this.vx, this.vy, this.vz); if (va > 0.1) { this.vx *= vel / va; this.vy *= vel / va; this.vz *= vel / va; } // doblar cambia el rumbo, no la velocidad
      this.inclinacion += (-e.costado * (this.paracaidas ? 0.3 : 0.75) - this.inclinacion) * k;
      const piso = this.base() + 1.6; this.y = Math.min(7000, this.y + this.vy * dt); if (this.y <= piso) { this.y = piso; this.toco = true; }
    }
    this.apretado = aprieta; this.mover(this.vx * dt, this.vz * dt); this.y = Math.max(this.y, this.base() + 1.6);
    this.vel = Math.hypot(this.vx, this.vy, this.vz);
  }

  private volar(e: Entrada, dt: number, fx: number, fz: number) {
    const empuja = Math.hypot(e.adelante, e.costado, e.vertical) > 0.01;
    if (empuja) this.brio = Math.min(1, this.brio + dt / DESPEGUE.toma); else if (this.vel < 3) this.brio = Math.min(this.brio, 0.45); // desde quieto en el aire, también, pero menos
    const quiere = empuja ? Math.min(this.tope, this.crucero * (e.rapido ? 12 : 1)) * (0.06 + 0.94 * suave(this.brio)) : 0, c = Math.cos(this.cabeceo), k = 1 - Math.exp(-dt * 4);
    const va = Math.hypot(this.vx, this.vy, this.vz), v = empuja ? objetivo(va, quiere, e.rapido ? ACELERA.rapido : ACELERA.normal * Math.max(1, 30 / Math.max(8, va)), dt, k) : 0;
    let dx = fx * c * e.adelante - fz * e.costado, dy = Math.sin(this.cabeceo) * e.adelante + e.vertical, dz = fz * c * e.adelante + fx * e.costado;
    const l = Math.max(1, Math.hypot(dx, dy, dz));
    this.vx += ((dx / l) * v - this.vx) * k; this.vy += ((dy / l) * v - this.vy) * k; this.vz += ((dz / l) * v - this.vz) * k;
    const banca = -e.costado * 0.38 * Math.min(1, this.vel / 35);
    this.inclinacion += (banca - this.inclinacion) * (1 - Math.exp(-dt * 5));
    this.mover(this.vx * dt, this.vz * dt);
    if (this.sube < 1) this.sube = Math.min(1, this.sube + dt / DESPEGUE.dura);
    const piso = this.base() + (this.sube < 1 ? this.desde + (DESPEGUE.alto - this.desde) * suave(this.sube) : 2);
    this.y = Math.min(7000, Math.max(piso, this.y + this.vy * dt));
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

  private pedalear(e: Entrada, dt: number, fx: number, fz: number) {
    const [px, pz] = this.r.pendiente(this.x, this.z), sube = px * fx + pz * fz;
    let v = this.vel;
    const potencia = e.adelante > 0 ? (e.rapido ? 420 : 200) * e.adelante : 0, masa = 85;
    let a = Math.min(2.2, potencia / (masa * Math.max(v, 1.5)));
    a -= 9.81 * (sube / Math.hypot(1, sube)) + (v > 0.05 ? 0.06 : 0) + 0.0032 * v * v;
    if (e.adelante < 0) a -= 5;
    v = Math.min(23, Math.max(0, v + a * dt));
    if (e.adelante > 0) v = Math.max(v, 1.1); // en la subida más dura, empuja la bici
    const doblar = -e.costado * Math.min(1.5, 7 / Math.max(v, 2)) * Math.min(1, v / 1.5);
    this.giro += doblar * dt;
    this.inclinacion += (Math.atan((v * doblar) / 9.81) * 0.6 - this.inclinacion) * (1 - Math.exp(-dt * 6));
    this.vel = this.mover(fx * v * dt, fz * v * dt) / dt;
  }

  private apoyar(e: Entrada, dt: number) {
    // Se agacha un paso antes de quedar abajo de la viga
    const enBici = this.modo === 'bici', vx = enBici ? -Math.sin(this.giro) * this.vel : this.vx, vz = enBici ? -Math.cos(this.giro) * this.vel : this.vz, a = 1.2 / Math.max(this.vel, 0.8);
    const alto = Math.min(OJOS[this.modo], this.techo(this.x, this.z) - 0.15, this.techo(this.x + vx * a, this.z + vz * a) - 0.15);
    this.ojos += (Math.max(0.8, alto) - this.ojos) * (1 - Math.exp(-dt * 12));
    const e1 = this.escalonDe(this.x, this.z);
    this.subida += (e1 - this.subida) * (1 - Math.exp(-dt * 14));
    const tope = this.techo(this.x, this.z) < Infinity ? this.r.altura(this.x, this.z) - PUENTE.losa + 0.1 : Infinity, piso = Math.min(tope, this.suelo() - e1 + this.subida + this.ojos); // la cabeza nunca pasa la losa
    if (this.enSuelo && e.saltar && this.modo === 'caminar') { this.vy = 4.2; this.enSuelo = false; }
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
