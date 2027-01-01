import * as T from 'three';
import { CIELO, LUZ, SOL, SOL_FIJO, luzDelCielo } from './atmosfera';
import { direccion, horizonte, posicionSol, refraccion, type Fecha } from './sol';
import type { Relieve } from './relieve';

/**
 * La hora del día. De la posición del sol (sol.ts) salen el color del cielo, la luz directa y la ambiente, que leen todos los materiales por
 * `HORA_U`. Fija es la luz de siempre: los mismos números, y ni una cuenta por cuadro. En los sombreadores, `hora`.
 */
export type ModoHora = 'fija' | 'mano' | 'real' | 'acelerado';
const v = (x = 1, y = x, z = x) => new T.Vector3(x, y, z), de = (a: number[]) => new T.Vector3().fromArray(a);
export const SOL_COLOR = new T.Color(0xfff0d8), SOL_ALTO = 4.1; // fuerza del sol en `media` y `alta`: más contraste entre sol y sombra, como en una tarde clara
const fija = luzDelCielo(SOL_COLOR.clone().multiplyScalar(SOL_ALTO));
export const HORA_U = {
  horaSol: { value: SOL }, horaLuz: { value: LUZ }, // dónde está el sol, y de dónde viene la luz directa: de noche, de la luna
  horaCenit: { value: de(CIELO.cenit) }, horaHoriz: { value: de(CIELO.horizonte) }, horaHalo: { value: de(CIELO.halo) },
  // Contra los de la hora fija: luz directa, ambiente, y la que les llega a las nubes, que ven el sol un rato más
  horaDir: { value: v() }, horaAmb: { value: v() }, horaNube: { value: v() },
  horaSh: { value: fija.coefficients.map((c) => c.clone()) },
  horaCielo: { value: new T.Vector4(0, 0, 0, 0) }, // estrellas, cuánto giraron, luces prendidas, parte de las ventanas con luz
  horaTor: { value: new T.Vector3() }, // la tormenta de la parca (tormenta.ts)
  lejA: { value: new T.Vector4() }, // niebla por metro, sombra de las nubes, reloj, calma: lo pone render.ts
};

/** Según la altura del sol, en grados: cenit, horizonte, halo, luz directa, y cuánto se aclara la imagen (los ojos se acostumbran). */
type Clave = [grados: number, cenit: number[], horizonte: number[], halo: number[], directa: number[], claridad: number];
const CLAVES: Clave[] = [
  [-16, [0.0055, 0.0115, 0.03], [0.017, 0.028, 0.055], [0, 0, 0], [0, 0, 0], 2.1],
  [-9, [0.009, 0.02, 0.058], [0.05, 0.07, 0.125], [0.1, 0.06, 0.07], [0, 0, 0], 1.95],
  [-4, [0.02, 0.05, 0.135], [0.165, 0.18, 0.245], [0.75, 0.32, 0.17], [0, 0, 0], 1.6],
  [-0.6, [0.032, 0.088, 0.21], [0.33, 0.32, 0.345], [1.8, 0.78, 0.31], [0, 0, 0], 1.3],
  [2, [0.036, 0.108, 0.25], [0.43, 0.4, 0.39], [2.2, 1, 0.38], [0.62, 0.29, 0.115], 1.2],
  [7, [0.042, 0.135, 0.3], [0.44, 0.48, 0.5], [1.8, 1.02, 0.5], [0.98, 0.62, 0.32], 1.1],
  [15, [0.047, 0.155, 0.34], [0.43, 0.53, 0.59], [1.35, 0.95, 0.55], [1, 0.81, 0.57], 1.03],
  [26, [0.05, 0.165, 0.36], [0.415, 0.545, 0.645], [1.1, 0.85, 0.55], [0.99, 0.95, 0.87], 1],
  [37, CIELO.cenit, CIELO.horizonte, CIELO.halo, [1, 1, 1], 1],
];
/** Colores para una altura del sol en grados, sin escalones. */
export function colores(g: number) {
  let i = 0; while (i < CLAVES.length - 2 && g > CLAVES[i + 1][0]) i++;
  const a = CLAVES[i], b = CLAVES[i + 1], t = Math.min(1, Math.max(0, (g - a[0]) / (b[0] - a[0]))), entre = (k: 1 | 2 | 3 | 4) => a[k].map((x, n) => x + (b[k][n] - x) * t);
  return { cenit: entre(1), horizonte: entre(2), halo: entre(3), directa: entre(4), claridad: a[5] + (b[5] - a[5]) * t };
}
const LUNA = [0.034, 0.045, 0.066]; // siempre llena: enfrente del sol
const suave = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, G = Math.PI / 180;

export class Hora {
  modo: ModoHora = 'fija';
  /** 0 = siempre fija; 1 = los cerros tapan el sol para toda la imagen a la vez; 2 = cada lugar con su sombra (entorno.ts), y ventanas prendidas. */
  efectos = 2;
  /** La del reloj, de 0 a 24, y el mes, 1 a 12: valen para `mano` y `acelerado`. */ hora = 18; mes = 12;
  /** Minutos que dura un día en `acelerado`. */ dura = 10;
  relieve?: Relieve;
  /** Cuánto del sol llega adonde está el que mira, 0 a 1: los cerros lo tapan de a poco. */ aca = 1;
  claridad = 1; altura = 0;
  /** Cuánta niebla de mañana toca a esta hora, de 0 a 1. */ niebla = 0;
  private era = false; private cuenta = 0; private quiere = 1; private hecha = v(9); private hechaAca = 9; private salto = true; private meta = fija.coefficients.map((c) => c.clone());

  /** Si la luz no es la de siempre. */
  get viva() { return this.modo !== 'fija' && this.efectos > 0; }
  fecha(ahora = Date.now()): Fecha { const d = new Date(ahora - 3 * 3600000); return this.modo === 'real' ? { anio: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate() } : { anio: d.getUTCFullYear(), mes: this.mes, dia: 21 }; }
  /** Lo próximo se aplica de una, sin esperar: al elegir otra hora o al viajar lejos. */
  saltar() { this.salto = true; }

  /** Una vez por cuadro, con la posición del que mira. */
  paso(dt: number, x: number, y: number, z: number, ahora = Date.now()) {
    if (!this.viva) { if (this.era) this.volver(); return; }
    this.era = true;
    if (this.modo === 'real') { const d = new Date(ahora - 3 * 3600000); this.hora = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600 + d.getUTCMilliseconds() / 3.6e6; }
    else if (this.modo === 'acelerado') this.hora = (this.hora + (dt * 24) / (this.dura * 60)) % 24;
    const p = posicionSol(this.fecha(ahora), this.hora), alto = p.alto > -0.026 ? p.alto + refraccion(p.alto) : p.alto + 0.0098, g = alto / G, c = colores(g), nube = colores(g + 2.5).directa;
    this.altura = g; this.niebla = this.hora < 13 ? suave(-9, -2, g) * (1 - suave(11, 27, g)) : 0; SOL.set(...direccion(p.rumbo, alto));
    const luna = g < -0.6, fuerza = luna ? suave(3, 11, -g) : 1, directa = luna ? LUNA.map((q) => q * fuerza) : c.directa; LUZ.copy(SOL).multiplyScalar(luna ? -1 : 1);
    const u = HORA_U; u.horaCenit.value.fromArray(c.cenit); u.horaHoriz.value.fromArray(c.horizonte); u.horaHalo.value.fromArray(c.halo); u.horaDir.value.fromArray(directa); u.horaNube.value.fromArray(nube.map((q, i) => q + (luna ? directa[i] * 0.6 : 0)));
    u.horaAmb.value.fromArray([0, 1, 2].map((i) => (c.cenit[i] + c.horizonte[i]) / (CIELO.cenit[i] + CIELO.horizonte[i])));
    const tarde = this.hora > 12 ? 1 - suave(22.5, 24, this.hora) : 0; u.horaCielo.value.set(suave(-5, -13, g), (this.hora / 24) * 6.2832 + this.mes * 0.5236, suave(1.5, -4, g), 0.07 + 0.33 * tarde + 0.2 * suave(5.5, 7, this.hora) * +(this.hora < 12));
    this.claridad = c.claridad;
    if (this.relieve && (this.salto || this.cuenta % 12 === 0)) this.quiere = tapado(horizonte(this.relieve, x, z, y, Math.atan2(LUZ.x, -LUZ.z)).tan, LUZ);
    this.aca = this.salto ? this.quiere : this.aca + (this.quiere - this.aca) * Math.min(1, dt * 1.5);
    // La luz ambiente es una suma larga: se rehace cuando cambió algo que se note
    if (this.salto || (this.cuenta % 8 === 0 && (this.hecha.angleTo(SOL) > 0.005 || Math.abs(this.hechaAca - this.aca) > 0.03))) {
      this.hecha.copy(SOL); this.hechaAca = this.aca; const s = SOL_COLOR, ve = 1 + 1.1 * u.horaCielo.value.x; // de noche se ve en lo oscuro más de lo que da el cielo: que se pueda caminar
      const nubes = [0.8, 0.82, 0.86].map((q, i) => q * ve * u.horaAmb.value.getComponent(i));
      luzDelCielo(new T.Color(s.r * directa[0], s.g * directa[1], s.b * directa[2]).multiplyScalar(SOL_ALTO * this.aca), { cenit: c.cenit.map((q) => q * ve), horizonte: c.horizonte.map((q) => q * ve), halo: c.halo }, SOL, nubes, LUZ, 768).coefficients.forEach((q, i) => this.meta[i].copy(q));
    }
    const va = this.salto ? 1 : 1 - Math.exp(-dt * 5); u.horaSh.value.forEach((q, i) => q.lerp(this.meta[i], va)); // y se llega de a poco, sin escalones
    this.cuenta++; this.salto = false;
  }
  private volver() {
    this.era = false; this.salto = true; this.aca = this.claridad = 1; this.niebla = 0; const u = HORA_U; SOL.copy(SOL_FIJO); LUZ.copy(SOL_FIJO); u.horaCenit.value.fromArray(CIELO.cenit); u.horaHoriz.value.fromArray(CIELO.horizonte); u.horaHalo.value.fromArray(CIELO.halo);
    for (const q of [u.horaDir, u.horaAmb, u.horaNube]) q.value.setScalar(1); u.horaSh.value.forEach((q, i) => q.copy(fija.coefficients[i])); u.horaCielo.value.set(0, 0, 0, 0);
  }
}
/** Cuánto pasa entre el borde de abajo y el de arriba del sol, con el horizonte a esa tangente. Igual que `horaCerro` en entorno.ts. */
function tapado(tan: number, l: T.Vector3) { const t = l.y / Math.max(Math.hypot(l.x, l.z), 1e-3), a = 0.0065 * (1 + t * t); return suave(-a, a, t - tan); }
export const hora = new Hora();

/** Estrellas, vía láctea y luna. `v`: hacia dónde se mira. Giran alrededor del polo sur celeste, que acá está a 40° sobre el horizonte. */
export const ASTROS_GLSL = `
  vec3 horaAstros(vec3 v){
    vec3 c = vec3(0.);
    if (horaCielo.x > 0. && v.y > 0.) {
      vec3 k = vec3(0., .6448, .7643); float s = sin(horaCielo.y), o = cos(horaCielo.y); vec3 q = v * o + cross(k, v) * s + k * dot(k, v) * (1. - o), a = abs(q);
      vec2 u; float cara; if (a.x > a.y && a.x > a.z) { u = q.yz / a.x; cara = 1. + step(0., q.x); } else if (a.y > a.z) { u = q.xz / a.y; cara = 3. + step(0., q.y); } else { u = q.xy / a.z; cara = 5. + step(0., q.z); }
      float px = max(length(fwidth(v)) * 85., 1e-4); vec2 g = u * 85., i = floor(g); vec3 h = fract(sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(419.2, 371.9))) + cara * 17.3) * 43758.5453);
      float via = exp(-pow(dot(q, vec3(.52, .33, .788)) * 4.2, 2.)), r = fract(h.x * 91.7 + h.y * 13.1);
      if (h.x > .8 - via * .25) c += mix(vec3(1., .86, .7), vec3(.75, .86, 1.), r) * smoothstep(1.3 * px, .2 * px, length(g - i - .25 - h.yz * .5)) * (.05 + .9 * pow(h.z * r, 5.) * 3.);
      c += vec3(.0075, .0085, .012) * via * (.6 + .4 * sin(q.x * 9. + 3. * sin(q.y * 13.)));
      c *= horaCielo.x * smoothstep(0., .22, v.y);
    }
    float m = dot(v, -horaSol);
    if (m > .99 && horaSol.y < .02) { // luna llena, un poco más grande que la de verdad
      vec3 e = v + horaSol * m; float manchas = .8 + .2 * sin(e.x * 700. + 1.) * sin(e.y * 560. + e.z * 610.);
      c += (vec3(1., .95, .84) * 1.5 * manchas * smoothstep(.99994, .99996, m) + vec3(.09, .1, .13) * pow(max(m, 0.), 2600.)) * smoothstep(.02, -.1, horaSol.y);
    }
    return c;
  }`;
