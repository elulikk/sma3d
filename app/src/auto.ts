import type { Superficie } from './calzada';
import { VEHICULOS, type Vehiculo } from './vehiculos';

/*
 * El auto: física de juego, no de simulador. Dos ejes con cubiertas que agarran hasta un límite y después patinan de a poco, cuatro resortes que siguen el
 * piso (de ahí salen solos el salto del cordón, el cabeceo al frenar y volar en una loma) y choques con giro. Sin three.js: se prueba solo.
 * Marco del auto: `largo` hacia adelante, `lado` hacia la derecha. giro 0 = norte y crece hacia el oeste, como en jugador.ts; `vira` crece hacia la derecha.
 */
export interface Mando { /** 0 a 1. */ gas: number; freno: number; /** -1 izquierda, 1 derecha. */ volante: number; mano: boolean; /** Apurando: solo cuenta en los de pedal. */ rapido?: boolean }
export interface Redondo { x: number; z: number; r: number }
/** Algo que se lleva por delante. `frena`: qué parte de la velocidad se come. */
export interface Rompible { bultos: readonly Redondo[]; frena: number }
export interface Lugar<R extends Rompible = Rompible> {
  suelo(x: number, z: number): number; superficie(x: number, z: number): Superficie; agua(x: number, z: number): number; adentro(x: number, z: number): boolean;
  /** Paredes, cercos y barandas. `deX`, `deZ`: el centro del auto. */ pared(x: number, z: number, deX: number, deZ: number): boolean;
  troncos(x: number, z: number, d: number): readonly Redondo[]; rompibles(x: number, z: number, d: number): readonly R[];
  /** 0 seco, 1 empapado. */ mojado(): number;
  /** El terreno sin cordones ni veredas: en asfalto las ruedas lo promedian, y las ondas del mapa de alturas no sacuden. */ liso?(x: number, z: number): number;
}
export type Suceso<R> = { que: 'choque' | 'cordon' | 'caida'; fuerza: number; x: number; z: number } | { que: 'rompe'; fuerza: number; x: number; z: number; cosa: R; vx: number; vz: number };

const G = 9.81, MASA_COMUN = 1250;
const AGARRE: Record<Superficie, number> = { asfalto: 1.3, vereda: 1.2, tierra: 0.92, pasto: 0.78 };
const RUEDA_LIBRE: Record<Superficie, number> = { asfalto: 0.14, vereda: 0.16, tierra: 0.3, pasto: 0.75 };
// Manejo de jueguito, casi con trampa: dobla como sobre rieles (GIRO, en g), no se va de costado (PEGADO) y clava los frenos (CLAVA, m/s² que se suman a las cubiertas)
const COSTADO = 1.2, SIGUE = 12, FRENADA = 1.18, GIRO = 2.4, PEGADO = 14, CLAVA = 17;
const PASO = 1 / 120, ONDA = 2; // ONDA: metros adelante y atrás de cada rueda que se promedian en asfalto
const lim = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), hacia = (v: number, a: number, p: number) => (v < a ? Math.min(a, v + p) : Math.max(a, v - p));
/** Fuerza de costado de una cubierta según cuánto patina, de 0 a 1: pasado el límite baja poco, y por eso el derrape se puede llevar. */
export const cubierta = (a: number, b: number) => Math.sin(1.4 * Math.atan(b * a));
/** Lo que sale de la ficha y se usa en cada paso. */
const cuentas = (f: Vehiculo) => {
  const { delante: A, detras: B, trocha: T, rueda: RUEDA, ancho: W, punta: P, cola: Q } = f.medidas, { resorte: RESORTE, amortigua: AMORTIGUA, tope: TOPE } = f.suspension, { par: PAR, corte: CORTE, ralenti: RALENTI, cambios: CAMBIOS, adelante: ADELANTE, reversa: REVERSA } = f.motor;
  const esquinas = [[A, -T], [A, T], [-B, -T], [-B, T]] as const; // adelante izquierda, adelante derecha, atrás izquierda, atrás derecha
  const borde: [number, number][] = [...[-1, -0.5, 0, 0.5, 1].flatMap((k): [number, number][] => [[P, k * W * (Math.abs(k) === 1 ? 0.86 : 1)], [-Q, k * W * (Math.abs(k) === 1 ? 0.9 : 1)]]), ...[1.55, 0.8, 0, -0.8, -1.55].flatMap((l): [number, number][] => { const e = (l * (P + Q)) / 4.28; return [[e, -W], [e, W]]; })];
  return { A, B, T, RUEDA, W, P, Q, MASA: f.masa, GIRA: f.gira, CABECEA: f.cabecea, ROLA: f.rola, ALTO: f.alto, RESORTE, AMORTIGUA, TOPE, HUNDIDO: (f.masa * G) / 4 / RESORTE, PAR, CORTE, RALENTI, CAMBIOS, ADELANTE, REVERSA, /** Cuánto pesa contra uno común. */ PESO: f.masa / MASA_COMUN, agarre: { ...AGARRE, ...f.agarre }, esquinas, borde };
};

export class Auto<R extends Rompible = Rompible> {
  x = 0; y = 0; z = 0; giro = 0; cabeceo = 0; rolido = 0;
  vx = 0; vy = 0; vz = 0; vira = 0; private vc = 0; private vr = 0;
  /** Ángulo de las ruedas de adelante, a la derecha. */ dobla = 0;
  ruedas = [0, 1, 2, 3].map(() => ({ sube: 0, piso: 0, aprieta: 0, carga: 0, gira: 0, patina: 0, superficie: 'asfalto' as Superficie }));
  cambio = 0; vueltas = 0; private corte = 0; marcha: 1 | -1 = 1;
  /** El pedal de freno se viene pisando desde que el auto andaba, y cuánto hace que está parado así: para que frenar no ponga la marcha atrás sin querer. */ private pisado = false; private parado = 0;
  /** Para el sonido y las luces. */ gas = 0; frenando = false; mano = false;
  /** Metros de agua sobre el piso. */ agua = 0;
  sucesos: Suceso<R>[] = []; private resto = 0; private cuenta = 0; private enAire = 0; private golpeado = 0;
  private k = cuentas(VEHICULOS.rally);
  constructor(private l: Lugar<R>, public ficha: Vehiculo = VEHICULOS.rally) { this.cambiar(ficha); }
  /** Pasa a ser otro vehículo. Después hay que ponerlo en algún lado. */ cambiar(f: Vehiculo) { this.ficha = f; this.k = cuentas(f); this.vueltas = f.motor.ralenti; }

  /** Hacia adelante, en m/s; negativo marcha atrás. */ get avance() { return -Math.sin(this.giro) * this.vx - Math.cos(this.giro) * this.vz; }
  get deriva() { return Math.cos(this.giro) * this.vx - Math.sin(this.giro) * this.vz; }
  get vel() { return Math.hypot(this.vx, this.vz); }
  get volando() { return this.enAire; }
  /** De un punto del auto a uno del mundo. */
  punto(largo: number, lado: number): [number, number] { const s = Math.sin(this.giro), c = Math.cos(this.giro); return [this.x - s * largo + c * lado, this.z - c * largo - s * lado]; }

  poner(x: number, z: number, giro: number) {
    const { A, B, T, HUNDIDO, RALENTI, esquinas } = this.k;
    Object.assign(this, { x, z, giro, vx: 0, vy: 0, vz: 0, vira: 0, vc: 0, vr: 0, dobla: 0, cambio: 0, vueltas: RALENTI, marcha: 1, gas: 0, frenando: false, resto: 0, enAire: 0, agua: 0, corte: 0, pisado: false, parado: 0 });
    const h = esquinas.map(([l, d], i) => { const [a, b] = this.punto(l, d), r = this.ruedas[i]; r.superficie = this.l.superficie(a, b); r.aprieta = HUNDIDO; r.patina = 0; r.sube = 0; return (r.piso = this.l.suelo(a, b)); });
    this.y = (h[0] + h[1] + h[2] + h[3]) / 4; this.cabeceo = (h[0] + h[1] - h[2] - h[3]) / 2 / (A + B); this.rolido = (h[1] + h[3] - h[0] - h[2]) / 4 / T;
  }
  /** Si parado ahí no toca ninguna pared, tronco ni agua. */
  entra(x: number, z: number, giro: number) {
    const antes = { x: this.x, z: this.z, giro: this.giro }; Object.assign(this, { x, z, giro });
    const bien = this.l.adentro(x, z) && this.l.agua(x, z) - this.l.suelo(x, z) < 0.3 && !this.k.borde.some(([a, b]) => { const [px, pz] = this.punto(a, b); return this.l.pared(px, pz, x, z); }) && !this.l.troncos(x, z, 4).some((t) => this.toca(t));
    Object.assign(this, antes); return bien;
  }

  /** Avanza `dt` segundos en pasos fijos: a pocos cuadros por segundo se maneja igual. */
  paso(m: Mando, dt: number) { this.sucesos.length = 0; this.resto = Math.min(0.1, this.resto + dt); while (this.resto >= PASO) { this.resto -= PASO; this.un(m, PASO); } }

  private un(m: Mando, h: number) {
    const { A, B, MASA, GIRA, CABECEA, ROLA, ALTO, RESORTE, AMORTIGUA, HUNDIDO, TOPE, RUEDA, PAR, CORTE, CAMBIOS, ADELANTE, REVERSA, PESO, agarre, esquinas } = this.k;
    const { l } = this, s = Math.sin(this.giro), c = Math.cos(this.giro), v = this.avance, d = this.deriva, va = Math.abs(v), parte = this.cuenta++ % 6 === 0;
    // ---- resortes
    let Fy = 0, tc = 0, tr = 0, pisa = 0; const N = [0, 0, 0, 0];
    esquinas.forEach(([la, li], i) => {
      const r = this.ruedas[i], px = this.x - s * la + c * li, pz = this.z - c * la - s * li, crudo = l.suelo(px, pz) + (l.liso && r.superficie === 'asfalto' ? (l.liso(px - s * ONDA, pz - c * ONDA) + l.liso(px + s * ONDA, pz + c * ONDA)) / 4 - l.liso(px, pz) / 2 : 0), antes = r.piso, sube = crudo - antes, salto = sube - r.sube; r.sube = sube; // cordón es un salto: una cuesta pareja, por empinada que sea, no
      if (parte) r.superficie = l.superficie(px, pz);
      if (Math.abs(salto) > 0.055 && Math.abs(sube) > 0.055 && Math.abs(sube) < 0.5 && r.carga > 0 && va + Math.abs(d) > 1 && this.golpeado <= 0) { this.sucesos.push({ que: 'cordon', fuerza: Math.min(1, (Math.abs(sube) / 0.15) * (0.25 + this.vel / 16)), x: px, z: pz }); this.golpeado = 0.07; if (sube > 0) { const k = (sube / 0.15) * Math.min(1, this.vel / 13); this.vy += 0.42 * k; this.vc += Math.sign(la) * 0.42 * k; this.vr += Math.sign(li) * 0.3 * k; } }
      const trepa = Math.max(1.6, this.vel * 0.85) * h; r.piso = lim(crudo, antes - (2 + this.vel * 0.85) * h, antes + trepa); // la goma sube al cordón rodando, no de un salto
      const aprieta = r.piso - (this.y + this.cabeceo * la + this.rolido * li) + HUNDIDO, va1 = (r.piso - antes) / h - (this.vy + this.vc * la + this.vr * li); r.aprieta = aprieta;
      let f = 0; if (aprieta > 0) f = Math.max(0, RESORTE * aprieta + lim(AMORTIGUA * va1 * (va1 < 0 ? 1.7 : 1), -8000 * PESO, 6500 * PESO) + (aprieta > TOPE ? RESORTE * (va1 > 0 ? 7 : -0.6) * (aprieta - TOPE) : 0));
      r.carga = N[i] = f; Fy += f; tc += f * la; tr += f * li; if (f > 0) pisa++;
    });
    this.golpeado -= h; const antesVy = this.vy;
    if (pisa) { if (this.enAire > 0.28) this.sucesos.push({ que: 'caida', fuerza: lim(-antesVy / 6, 0.15, 1), x: this.x, z: this.z }); this.enAire = 0; } else this.enAire += h;
    // ---- cubiertas
    const Nd = N[0] + N[1], Nt = N[2] + N[3], moja = 1 - 0.16 * l.mojado(), mu = (a: number, b: number) => (agarre[this.ruedas[a].superficie] + agarre[this.ruedas[b].superficie]) / 2 * moja, mud = mu(0, 1), mut = mu(2, 3);
    // Marcha atrás: pisando el freno ya parado, o dejándolo apretado un rato después de frenar
    if (m.freno <= 0.1) { this.pisado = false; this.parado = 0; } else if (this.marcha > 0 && va >= 0.8) this.pisado = true;
    if (va < 0.8) { if (m.freno > 0.1 && m.gas < 0.1) { if (!this.pisado || (this.parado += h) > 0.8) this.marcha = -1; } else if (m.gas > 0.1) this.marcha = 1; }
    if (this.marcha < 0 && v > 1.2) this.marcha = 1; if (this.marcha > 0 && v < -1.2 && m.gas < 0.1 && m.freno <= 0.1) this.marcha = -1;
    const atras = this.marcha < 0, pedal = atras ? m.freno : m.gas, freno = atras ? m.gas : m.freno; this.gas = pedal; this.frenando = freno > 0.05; this.mano = m.mano;
    const { pedales } = this.ficha; if (pedales) this.vueltas = 0; else this.engranar(v, pedal, m.mano, pisa > 0, h);
    let empuja = 0;
    if (pedales) { const tope = m.rapido ? pedales.rapido : pedales.tope; empuja = atras ? (v > -REVERSA ? -pedal * pedales.fuerza * 0.6 : 0) : pedal * pedales.fuerza * lim((tope - v) / (tope * 0.3), 0, 1) - Math.max(0, v - pedales.rapido) * 60; }
    else if (atras) empuja = v > -REVERSA ? -pedal * 5200 * PESO : 0;
    else if (this.corte <= 0 && this.vueltas < CORTE) { const w = this.vueltas / CORTE; empuja = (pedal * PAR * CAMBIOS[this.cambio] / RUEDA) * (0.62 + 1.25 * w - 0.95 * w * w) * 0.9; if (pedal < 0.05 && v > 1) empuja = -Math.min(900, 55 * v); }
    // El freno reparte según el peso que tiene cada eje: así usa todo el agarre sin bloquear ninguno
    const frena = freno * FRENADA * -Math.sign(v) * Math.min(1, va / 0.6), tope = (f: number, n: number, k: number) => lim(f, -n * k, n * k);
    let Ld = tope(empuja * ADELANTE, Nd, mud * 0.94) + frena * mud * Nd, Lt = tope(empuja * (1 - ADELANTE), Nt, mut * 0.94) + frena * mut * Nt;
    if (m.mano) Lt = -Math.sign(v) * 0.6 * mut * Nt * Math.min(1, va / 0.8);
    // Dirección: a más velocidad, menos ángulo, y las ruedas buscan solas hacia dónde va el auto: ayuda a contravolantear
    const resbala = va > 4 && v > 0 ? Math.atan2(d, v) : 0, maximo = Math.min(0.72, Math.atan(((A + B) * (this.ficha.dobla ?? GIRO) * G) / Math.max(1, v * v))), meta = lim(m.volante * maximo + lim((m.mano ? resbala * 0.75 : 0), -0.5, 0.5), -0.72, 0.72);
    this.dobla = hacia(this.dobla, meta, (Math.abs(m.volante) < 0.05 ? 9 : 7) * h);
    const cd = Math.cos(this.dobla), sd = Math.sin(this.dobla), piso = 2.2, ld = d + this.vira * A, lt = d - this.vira * B;
    const ad = Math.atan2(-(ld * cd - v * sd), Math.max(piso, Math.abs(v * cd + ld * sd))), at = Math.atan2(-lt, Math.max(piso, va));
    const queda = (f: number, n: number, k: number) => Math.sqrt(Math.max(freno > 0.05 ? 0.55 : 0.12, 1 - (f / Math.max(1, n * k)) ** 2));
    const Cd = mud * COSTADO * Nd * cubierta(ad, 9) * queda(Ld, Nd, mud), Ct = mut * COSTADO * Nt * cubierta(at, 11) * (m.mano ? 0.42 : queda(Lt, Nt, mut) * 0.35 + 0.65); // atrás queda más: acelerar de más no lo da vuelta solo
    let largo = Ld * cd - Cd * sd + Lt, lado = Cd * cd + Ld * sd + Ct;
    // ---- resistencias y cuesta
    let roza = 0; for (const r of this.ruedas) roza += r.carga * RUEDA_LIBRE[r.superficie] * 0.12;
    const hondo = (this.agua = parte ? Math.max(0, l.agua(this.x, this.z) - l.suelo(this.x, this.z)) : this.agua), aire = 0.52 * va + (hondo > 0.05 ? 900 * hondo : 0);
    largo -= v * aire + Math.sign(v) * Math.min(roza, va * 900); lado -= d * (hondo > 0.05 ? 900 * hondo : 0.6 * Math.abs(d));
    if (pisa) { largo -= MASA * G * Math.sin(lim(this.cabeceo, -0.6, 0.6)) * (pisa / 4); lado -= MASA * G * Math.sin(lim(this.rolido, -0.35, 0.35)) * (pisa / 4) * 0.6; }
    const vertical = Fy / MASA - G; tc += largo * ALTO * (pisa ? 1 : 0); tr += lado * ALTO * (pisa ? 0.7 : 0);
    this.vx += ((-s * largo + c * lado) / MASA) * h; this.vz += ((-c * largo - s * lado) / MASA) * h; this.vy += vertical * h;
    this.vira += (((Cd * cd + Ld * sd) * A - Ct * B) / GIRA) * h; this.vira *= Math.exp(-h * (pisa ? 0.9 : 0.15));
    if (pisa && !m.mano) this.ayudar(v, freno, mud, h);
    this.vira = lim(this.vira, -3.6, 3.6);
    this.vc += (tc / CABECEA) * h; this.vr += (tr / ROLA) * h; const quieto = Math.exp(-h * (pisa ? 1.5 : 0.8)); this.vc *= quieto; this.vr *= quieto; if (!pisa) { this.vc -= this.cabeceo * 5 * h; this.vr -= this.rolido * 5 * h; } // en el aire se endereza un poco: es un juego
    // Estacionado no se va cuesta abajo ni tiembla
    if (pisa > 2 && pedal < 0.05 && this.vel < 0.45) { this.vx = this.vz = this.vira = 0; }
    const x0 = this.x, z0 = this.z; this.x += this.vx * h; this.z += this.vz * h; this.y += this.vy * h; this.giro -= this.vira * h;
    this.cabeceo = lim(this.cabeceo + this.vc * h, -0.75, 0.75); this.rolido = lim(this.rolido + this.vr * h, -0.6, 0.6);
    const fondo = (this.ruedas[0].piso + this.ruedas[1].piso + this.ruedas[2].piso + this.ruedas[3].piso) / 4 - 0.2; if (this.y < fondo) { this.y = fondo; this.vy = Math.max(this.vy, 0); }
    // ---- lo que se ve y se oye de cada rueda
    this.ruedas.forEach((r, i) => {
      const at_ = i > 1, quieta = at_ && m.mano, trompo = !atras && at_ && pedal > 0.6 && va < 9 && empuja * (1 - ADELANTE) > Nt * mut * 0.94; r.gira += quieta ? 0 : ((v + (trompo ? 9 - va : 0)) / RUEDA) * h;
      r.patina = r.carga > 0 ? lim((Math.abs(at_ ? at : ad) - 0.13) * 3.2 * Math.min(1, this.vel / 5) + (quieta ? Math.min(0.9, va / 9) : 0) + (trompo ? 0.75 : 0) + (freno > 0.8 && va > 7 ? 0.35 : 0), 0, 1) : 0;
    });
    if (!l.adentro(this.x, this.z)) { this.x = x0; this.z = z0; this.vx *= -0.2; this.vz *= -0.2; }
    this.chocar(x0, z0);
  }

  /** Las trampas, con las ruedas en el piso y sin freno de mano: gira justo lo que piden las ruedas, la velocidad sigue a la trompa y el freno clava. */
  private ayudar(v: number, freno: number, mu: number, h: number) {
    const { A, B } = this.k, firme = Math.min(1, mu / AGARRE.asfalto), va = Math.abs(v), puede = ((this.ficha.dobla ?? GIRO) * G * firme) / Math.max(1, va), pide = lim((v * Math.tan(this.dobla)) / (A + B), -puede, puede);
    this.vira += (pide - this.vira) * (1 - Math.exp(-h * SIGUE));
    const s = Math.sin(this.giro), c = Math.cos(this.giro); let largo = this.avance, lado = this.deriva; const antes = Math.hypot(largo, lado), queda = lado * Math.exp(-h * PEGADO * firme);
    if (Math.abs(lado) < Math.abs(largo) * 0.6) largo = Math.sign(largo) * Math.sqrt(Math.max(0, antes * antes - queda * queda)); // doblando no se pierde velocidad; de un golpe de costado, sí
    lado = queda;
    if (freno > 0.05) { const vel = Math.hypot(largo, lado), k = vel > 0 ? Math.max(0, vel - freno * (this.ficha.clava ?? CLAVA) * firme * h) / vel : 0; largo *= k; lado *= k; }
    this.vx = -s * largo + c * lado; this.vz = -c * largo - s * lado;
  }

  private engranar(v: number, gas: number, mano: boolean, pisa: boolean, h: number) {
    const { RUEDA, CAMBIOS, CORTE, RALENTI } = this.k, w = CORTE / 7200; this.corte -= h; const de = (k: number) => (Math.abs(v) / RUEDA) * CAMBIOS[k] * 9.549;
    let quiere = Math.max(RALENTI + gas * (this.cambio ? 0 : 2200 * w), de(this.marcha < 0 ? 0 : this.cambio)); if (!pisa || mano) quiere = Math.max(quiere, RALENTI + gas * 5600 * w);
    this.vueltas += (Math.min(CORTE, quiere) - this.vueltas) * (1 - Math.exp(-h * 16));
    if (this.marcha < 0) { this.cambio = 0; return; } if (this.corte > 0 || !pisa) return;
    if (this.cambio < CAMBIOS.length - 1 && de(this.cambio) > (gas > 0.7 ? 6700 : 3600 + 2600 * gas) * w) { this.cambio++; this.corte = 0.13; }
    else if (this.cambio > 0 && de(this.cambio) < (gas > 0.7 ? 3300 : 1700) * w && de(this.cambio - 1) < 6200 * w) { this.cambio--; this.corte = 0.06; }
  }

  /** Si un círculo toca la caja del auto: por dónde y cuánto entra. */
  private toca(t: Redondo): { px: number; pz: number; nx: number; nz: number; entra: number } | null {
    const { P, Q, W } = this.k;
    const dx = t.x - this.x, dz = t.z - this.z; if (dx * dx + dz * dz > (P + 0.6 + t.r) ** 2) return null;
    const s = Math.sin(this.giro), c = Math.cos(this.giro), la = -s * dx - c * dz, li = c * dx - s * dz, a = lim(la, -Q, P), b = lim(li, -W, W); let ua = la - a, ub = li - b, d = Math.hypot(ua, ub), entra = t.r - d; if (entra <= 0) return null;
    if (d < 1e-4) { const f = [P - la, la + Q, W - li, li + W], k = f.indexOf(Math.min(...f)); ua = [1, -1, 0, 0][k]; ub = [0, 0, 1, -1][k]; d = 1; entra = t.r + f[k]; } // el centro quedó adentro
    ua /= d; ub /= d; const [px, pz] = this.punto(a, b); return { px, pz, nx: -(-s * ua + c * ub), nz: -(-c * ua - s * ub), entra }; // n: hacia el auto
  }

  /** Golpe en un punto contra algo que no se mueve: rebota apenas, raspa y hace girar. Devuelve a cuántos m/s pegó. */
  private golpe(px: number, pz: number, nx: number, nz: number): number {
    const { MASA, GIRA } = this.k;
    const rx = px - this.x, rz = pz - this.z, ux = this.vx - this.vira * rz, uz = this.vz + this.vira * rx, vn = ux * nx + uz * nz; if (vn >= 0) return 0;
    const brazo = rx * nz - rz * nx, j = (-(1 + (vn < -3 ? 0.22 : 0)) * vn) / (1 / MASA + (brazo * brazo) / GIRA), tx = -nz, tz = nx, vt = ux * tx + uz * tz, bt = rx * tz - rz * tx, jt = lim(-vt / (1 / MASA + (bt * bt) / GIRA), -0.22 * j, 0.22 * j);
    const Jx = nx * j + tx * jt, Jz = nz * j + tz * jt; this.vx += Jx / MASA; this.vz += Jz / MASA; this.vira = lim(this.vira + (rx * Jz - rz * Jx) / GIRA, -3.6, 3.6); return -vn;
  }
  private avisar(fuerza: number, x: number, z: number) { if (fuerza > 1.2) { this.sucesos.push({ que: 'choque', fuerza: Math.min(1, fuerza / 16), x, z }); this.vc -= Math.min(1.6, fuerza * 0.09) * Math.sign(this.avance || 1); } }

  private chocar(x0: number, z0: number) {
    const { l } = this, { MASA, GIRA } = this.k;
    for (const cosa of l.rompibles(this.x, this.z, 6)) {
      let t: ReturnType<Auto['toca']> = null; for (const b of cosa.bultos) if ((t = this.toca(b))) break; if (!t) continue;
      const u = -(this.vx * t.nx + this.vz * t.nz), va = this.vel; if (cosa.frena > 0.045 && (va < 2.6 || this.ficha.liviano)) { this.x += t.nx * t.entra; this.z += t.nz * t.entra; this.golpe(t.px, t.pz, t.nx, t.nz); continue; } // apoyarse despacio en un poste no lo tira
      if (u < 0.15 && va < 1) continue;
      const k = 1 - cosa.frena, rx = t.px - this.x, rz = t.pz - this.z; this.sucesos.push({ que: 'rompe', fuerza: Math.min(1, 0.25 + va / 30), x: t.px, z: t.pz, cosa, vx: this.vx, vz: this.vz });
      this.vira += lim(((rx * t.nz - rz * t.nx) * cosa.frena * Math.max(0, u) * MASA) / GIRA, -0.45, 0.45); this.vx *= k; this.vz *= k; if (cosa.frena > 0.045) { this.vc += 0.5 * cosa.frena * Math.min(10, va); this.vy += 0.03 * Math.min(12, va); }
    }
    for (const t0 of l.troncos(this.x, this.z, 6)) { const t = this.toca(t0); if (!t) continue; this.x += t.nx * t.entra; this.z += t.nz * t.entra; this.avisar(this.golpe(t.px, t.pz, t.nx, t.nz), t.px, t.pz); }
    // Un escalón del terreno que no se sube: muro, barranca o costado de un cauce
    const muro = (px: number, pz: number) => { const dx = this.x - px, dz = this.z - pz, q = 0.3 / (Math.hypot(dx, dz) || 1); return l.suelo(px, pz) - l.suelo(px + dx * q, pz + dz * q) > 0.42; };
    const pega = () => { let n = 0, x = 0, z = 0; this.k.borde.forEach(([a, b], i) => { const [px, pz] = this.punto(a, b); if (l.pared(px, pz, this.x, this.z) || (i < 10 && i % 4 < 2 && muro(px, pz))) { n++; x += px; z += pz; } }); return n ? { x: x / n, z: z / n, n } : null; };
    let t = pega(); if (!t) return;
    const primero = t; let nx = 0, nz = 0; for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, ex = Math.cos(a), ez = Math.sin(a), qx = t.x + ex * 0.5, qz = t.z + ez * 0.5; if (!l.pared(qx, qz, this.x, this.z) && !muro(qx, qz)) { nx += ex; nz += ez; } }
    let n = Math.hypot(nx, nz); if (n < 0.8 || nx * (this.x - t.x) + nz * (this.z - t.z) < 0) { nx = this.x - t.x; nz = this.z - t.z; n = Math.hypot(nx, nz) || 1; } nx /= n; nz /= n;
    const fuerza = this.golpe(primero.x, primero.z, nx, nz); for (let k = 0; t && k < 10; k++) { this.x += nx * 0.04; this.z += nz * 0.04; t = pega(); }
    if (t) { this.x = x0; this.z = z0; if (this.golpeado < -0.5) { this.vx *= 0.5; this.vz *= 0.5; } } this.avisar(fuerza, primero.x, primero.z);
  }
}
