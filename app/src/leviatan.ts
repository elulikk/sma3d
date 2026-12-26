import * as T from 'three';
import { HORA_U } from './hora';

/*
 * La serpiente del Lácar: una Jörmungandr de 240 m que nada en lo hondo del lago. Casi siempre es solo una sombra que ondula (la dibuja el propio
 * sombreador del agua, ambiente.ts, sin texturas ni mallas), y muy de vez en cuando asoma la cabeza y los arcos del lomo y se vuelve a hundir.
 */
export const LARGO = 240, GRUESO = 1.5, COSTA = 170, HONDO = 8; // metros: la serpiente, lo que se aparta de la costa y el agua que quiere debajo
export const DURA = 10; // segundos que dura una asomada
/** Cada cuánto asoma, en segundos de juego. Si toca y no hay nadie cerca, espera a que lo haya. */
export const CADA_CUANTO: [number, number] = [12 * 60, 28 * 60];
const VE = 1400, VEL = 9, VEL_ASOMA = 17, CELDA = 60, PASO = 4;
const SEG = 36, CUERPO = 28, OLAS = 12, DURA_OLA = 9;

export const LEVIATAN_U = {
  levZ: { value: new T.Vector4() }, // x, z, radio que la encierra, 1 si hay que dibujarla
  levA: { value: Array.from({ length: SEG }, () => new T.Vector4()) }, // de x, z, a x, z
  levB: { value: Array.from({ length: SEG }, () => new T.Vector4()) }, // grosor en cada punta, fuerza
  levO: { value: Array.from({ length: OLAS }, () => new T.Vector4(0, 0, -99, 0)) }, // x, z, cuándo, tamaño
  levN: { value: 0 }, // 1 si hay olas
};

export const LEVIATAN_GLSL = `uniform vec4 levZ, levA[${SEG}], levB[${SEG}], levO[${OLAS}]; uniform float levN;
  // Cuánto oscurece en p, de 0 a 1: trozos de cono con el borde difuso, y un halo más ancho todavía
  float levSombra(vec2 p){
    if (levZ.w <= 0. || distance(p, levZ.xy) > levZ.z) return 0.;
    float c = 0.;
    for (int i = 0; i < ${SEG}; i++) {
      vec4 a = levA[i], b = levB[i]; vec2 l = a.zw - a.xy, q = p - a.xy; float k = clamp(dot(q, l) / max(dot(l, l), 1e-4), 0., 1.), r = mix(b.x, b.y, k), d = length(q - l * k) - r, e = 1.5 + r * .45;
      c = max(c, b.z * (.82 * (1. - smoothstep(-e, e, d)) + .18 * (1. - smoothstep(0., e * 4., d))));
    }
    return c * levZ.w;
  }
  // xy: cuánto inclina la superficie; z: espuma
  vec3 levOlas(vec2 p, float t, float roto){
    vec3 s = vec3(0.); if (levN <= 0.) return s;
    for (int i = 0; i < ${OLAS}; i++) {
      vec4 a = levO[i]; float edad = t - a.z; if (edad < 0. || edad > ${DURA_OLA}. || a.w <= 0.) continue;
      vec2 q = p - a.xy; float d = length(q), R = a.w + edad * 8., x = d - R; if (x > 9.) continue;
      float f = 1. - edad / ${DURA_OLA}., cresta = exp(-x * x * .12);
      s.xy += q / max(d, .1) * (cresta * sin(x * 1.1) + sin(d * 1.4 - edad * 8.) * .3 * step(d, R)) * f * f * 1.4;
      s.z = max(s.z, f * f * max(cresta * smoothstep(-.3, .5, roto), (1. - smoothstep(a.w * .5, a.w * 1.6, d)) * smoothstep(-.45, .3, roto)));
    }
    return s;
  }`;

/** El lago en cuadritos: a cuántos metros está cada uno de la costa (o del agua playa). */
export class Honduras {
  readonly d: Float32Array; readonly nx: number; readonly nz: number; readonly hondas: number[] = [];
  constructor(readonly x0: number, readonly z0: number, x1: number, z1: number, moja: (x: number, z: number) => boolean) {
    const nx = (this.nx = Math.ceil((x1 - x0) / CELDA) + 2), nz = (this.nz = Math.ceil((z1 - z0) / CELDA) + 2), d = (this.d = new Float32Array(nx * nz));
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) if (moja(x0 + i * CELDA, z0 + j * CELDA)) d[j * nx + i] = 1e9;
    // Dos pasadas (ida y vuelta) alcanzan para la distancia
    const lados = [[-1, 0, 1], [0, -1, 1], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2]];
    for (const s of [1, -1]) for (let n = 0; n < nx * nz; n++) {
      const k = s > 0 ? n : nx * nz - 1 - n; if (!d[k]) continue;
      for (const [a, b, c] of lados) d[k] = Math.min(d[k], (d[k + s * (b * nx + a)] ?? 0) + c * CELDA);
    }
    for (let k = 0; k < d.length; k++) if (d[k] > COSTA + 60) this.hondas.push(k);
  }
  x(k: number) { return this.x0 + (k % this.nx) * CELDA; }
  z(k: number) { return this.z0 + Math.floor(k / this.nx) * CELDA; }
  /** Metros hasta la costa, suavizados; 0 en tierra. */
  en(x: number, z: number): number {
    const u = (x - this.x0) / CELDA, v = (z - this.z0) / CELDA, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, { nx, nz, d } = this;
    if (i < 0 || j < 0 || i >= nx - 1 || j >= nz - 1) return 0;
    const k = j * nx + i; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + nx] * (1 - a) + d[k + nx + 1] * a) * b;
  }
  /** El cuadrito hondo más cercano a ese punto. */
  cercana(x: number, z: number): number {
    let mejor = this.hondas[0], m = Infinity;
    for (const k of this.hondas) { const q = (this.x(k) - x) ** 2 + (this.z(k) - z) ** 2; if (q < m) { m = q; mejor = k; } }
    return mejor;
  }
}

/** Grosor de medio cuerpo a `s` metros de la cabeza. */
export function grosor(s: number): number {
  const k = s / LARGO;
  return GRUESO * (s < 16 ? 4.2 - (s / 16) * 1.2 : k < 0.3 ? 3 + 3.4 * Math.sin(((s - 16) / (LARGO * 0.3 - 16)) * Math.PI / 2) : Math.max(0.35, 6.4 * (1 - ((k - 0.3) / 0.7) ** 1.4)));
}
const joroba = (t: number, desde: number, dura: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, (t - desde) / dura))) ** 0.7;
/** Altura sobre el agua del punto a `s` metros de la cabeza, a los `t` segundos de empezar la asomada: la cabeza, dos arcos del lomo y la cola. */
export function altura(s: number, t: number): number {
  const lomo = (en: number, ancho: number, alto: number, desde: number, dura: number) => alto * joroba(t, desde, dura) * Math.exp(-(((s - en) / ancho) ** 2));
  return -16 + lomo(0, 34, 43, 0, 5) + lomo(86, 19, 29, 1.6, 4.6) + lomo(153, 17, 25, 3, 4.6) + lomo(225, 15, 24, 4.6, 4.2);
}

export interface Punto { x: number; z: number }

export class Leviatan {
  readonly grupo = new T.Group();
  /** Segundos desde que empezó a asomar, o -1 si anda abajo. */ asoma = -1;
  /** Para probar: apenas haya alguien cerca, asoma, y vuelve a hacerlo cada tanto. */ seguido = false;
  /** Cuánto falta, en segundos de juego. */ falta: number;
  readonly cabeza: Punto & { giro: number };
  private rastro: Punto[] = []; private corrido = 0; private meta: Punto; private cambia = 0; private nada = 0; private nOla = 0; private ultimas: { x: number; z: number; t: number }[] = [];
  private cuerpo?: Cuerpo;
  constructor(readonly lago: Honduras, readonly cota: number, private azar: () => number = Math.random, dibuja = true) {
    const k = lago.cercana(-3300, 750); // frente al pueblo, lago adentro
    this.cabeza = { x: lago.x(k), z: lago.z(k), giro: Math.PI / 2 }; this.meta = { ...this.cabeza };
    this.falta = this.espera(); this.estirar();
    if (dibuja) { this.cuerpo = new Cuerpo(); this.grupo.add(...this.cuerpo.mallas); }
    this.grupo.visible = false;
  }
  private espera() { return CADA_CUANTO[0] + this.azar() * (CADA_CUANTO[1] - CADA_CUANTO[0]); }
  /** Deja el cuerpo derecho detrás de la cabeza. */
  private estirar() {
    const { x, z, giro } = this.cabeza; this.rastro = [];
    for (let s = 0; s <= LARGO + PASO * 2; s += PASO) this.rastro.push({ x: x - Math.sin(giro) * s, z: z - Math.cos(giro) * s });
    this.corrido = 0;
  }
  /** La lleva al agua honda más cercana a ese punto. */
  llevar(x: number, z: number) {
    const k = this.lago.cercana(x, z); this.cabeza.x = this.lago.x(k); this.cabeza.z = this.lago.z(k); this.cabeza.giro = this.azar() * Math.PI * 2; this.meta = { x: this.cabeza.x, z: this.cabeza.z }; this.cambia = 0; this.asoma = -1; this.estirar();
  }
  asomar() { if (this.asoma < 0) { this.asoma = 0; this.ultimas = []; } }
  /** El punto del cuerpo a `s` metros de la cabeza, con el serpenteo, que corre de la cabeza a la cola. */
  punto(s: number): Punto {
    const r = this.rastro, u = Math.max(0, (s - this.corrido) / PASO), i = Math.min(r.length - 2, Math.floor(u)), a = u - i;
    const p = s < this.corrido ? r[0] : r[i], q = s < this.corrido ? this.cabeza : r[i + 1], k = s < this.corrido ? 1 - s / Math.max(this.corrido, 1e-6) : a;
    const x = p.x + (q.x - p.x) * k, z = p.z + (q.z - p.z) * k, dx = r[i].x - r[i + 1].x, dz = r[i].z - r[i + 1].z, l = Math.hypot(dx, dz) || 1;
    const lado = Math.sin((s / 95) * Math.PI * 2 - this.nada * 1.5) * 13 * Math.min(1, 0.15 + s / 70);
    return { x: x - (dz / l) * lado, z: z + (dx / l) * lado };
  }
  /** Una vez por cuadro. `yo`: dónde está quien juega, y a qué altura del suelo; `t`: el reloj del agua. */
  paso(dt: number, t: number, yo: { x: number; z: number; alto: number }) {
    this.avanzar(dt);
    const lejos = Math.hypot(yo.x - this.cabeza.x, yo.z - this.cabeza.z);
    this.cambia -= dt;
    if (this.cambia <= 0 || Math.hypot(this.meta.x - this.cabeza.x, this.meta.z - this.cabeza.z) < 90) this.elegirMeta(yo, lejos);
    this.falta -= dt; if (this.seguido) this.falta = Math.min(this.falta, 25);
    if (this.asoma < 0 && this.falta <= 0 && lejos < (this.seguido ? 700 : VE) && yo.alto < 900) { this.asomar(); this.falta = this.espera(); }
    if (this.asoma >= 0) { this.asoma += dt; if (this.asoma > DURA) this.asoma = -1; }
    this.grupo.visible = this.asoma >= 0;
    this.sombra();
    if (this.asoma >= 0) { this.cuerpo?.armar(this, this.asoma); this.cruces(t); }
    const olas = LEVIATAN_U.levO.value.some((o) => t - o.z >= 0 && t - o.z < DURA_OLA && o.w > 0);
    LEVIATAN_U.levN.value = olas ? 1 : 0;
    this.cuerpo?.gotas.paso(t);
  }
  private elegirMeta(yo: Punto, lejos: number) {
    this.cambia = 40 + this.azar() * 60;
    const k = this.lago.cercana(yo.x, yo.z), cx = this.lago.x(k), cz = this.lago.z(k), hay = Math.hypot(cx - yo.x, cz - yo.z) < 2500;
    // Si quien juega anda por el lago y ella quedó muy lejos (y sin verse), se acerca de un salto
    if (hay && lejos > 2800 && this.asoma < 0) { this.llevar(cx + (this.azar() - 0.5) * 1400, cz + (this.azar() - 0.5) * 900); return; }
    const x = hay ? cx : this.cabeza.x, z = hay ? cz : this.cabeza.z, H = this.lago.hondas;
    for (let i = 0; i < 200; i++) { const q = H[Math.floor(this.azar() * H.length)]; this.meta = { x: this.lago.x(q), z: this.lago.z(q) }; const d = Math.hypot(this.meta.x - x, this.meta.z - z); if (d < 700 && d > 150) break; }
  }
  private avanzar(dt: number) {
    const c = this.cabeza, l = this.lago, asomando = this.asoma >= 0, v = asomando ? VEL_ASOMA : VEL; this.nada += dt * (asomando ? 1.6 : 1);
    let quiere = Math.atan2(this.meta.x - c.x, this.meta.z - c.z), giro = 0.12;
    // Si adelante se acaba el agua honda, dobla hacia donde hay más lago
    if (Math.min(l.en(c.x + Math.sin(c.giro) * 140, c.z + Math.cos(c.giro) * 140), l.en(c.x, c.z)) < COSTA + 40) {
      const gx = l.en(c.x + 80, c.z) - l.en(c.x - 80, c.z), gz = l.en(c.x, c.z + 80) - l.en(c.x, c.z - 80);
      if (gx || gz) { quiere = Math.atan2(gx, gz); giro = 0.3; }
    }
    const d = Math.atan2(Math.sin(quiere - c.giro), Math.cos(quiere - c.giro)); c.giro += Math.max(-giro * dt, Math.min(giro * dt, d));
    const x = c.x + Math.sin(c.giro) * v * dt, z = c.z + Math.cos(c.giro) * v * dt;
    if (l.en(x, z) < COSTA && l.en(x, z) <= l.en(c.x, c.z)) { c.giro += 0.6 * dt * (d < 0 ? -1 : 1); return; } // de ahí no pasa
    c.x = x; c.z = z; this.corrido += v * dt;
    while (this.corrido >= PASO) { const p = this.rastro[0], k = PASO / this.corrido; this.rastro.unshift({ x: p.x + (x - p.x) * k, z: p.z + (z - p.z) * k }); this.rastro.pop(); this.corrido -= PASO; }
  }
  /** Le pasa al agua por dónde va. */
  private sombra() {
    const A = LEVIATAN_U.levA.value, B = LEVIATAN_U.levB.value; let n = 0;
    const tramo = (a: Punto, b: Punto, ra: number, rb: number, f: number) => { A[n].set(a.x, a.z, b.x, b.z); B[n].set(ra, rb, f, 0); n++; };
    const p = Array.from({ length: CUERPO + 1 }, (_, i) => this.punto((i / CUERPO) * LARGO));
    // Unas partes nadan más abajo que otras, y se ven más tenues
    const fuerza = (s: number) => (0.8 + 0.2 * Math.sin((s / 130) * Math.PI * 2 - this.nada * 0.7)) * (s > LARGO * 0.8 ? 1 - ((s / LARGO - 0.8) / 0.2) * 0.45 : 1);
    for (let i = 0; i < CUERPO; i++) { const s = (i / CUERPO) * LARGO; tramo(p[i], p[i + 1], grosor(s), grosor(s + LARGO / CUERPO), fuerza(s)); }
    // La cabeza, los cuernos, las aletas de adelante y la de la cola
    const eje = (s: number) => { const a = this.punto(s), b = this.punto(s + 6), l = Math.hypot(a.x - b.x, a.z - b.z) || 1; return { a, ux: (a.x - b.x) / l, uz: (a.z - b.z) / l }; };
    const { a: h, ux, uz } = eje(0), en = (q: Punto, x: number, z: number, adelante: number, lado: number): Punto => ({ x: q.x + x * adelante - z * lado, z: q.z + z * adelante + x * lado });
    tramo(h, en(h, ux, uz, 21, 0), 7.8, 2.2, 1);
    for (const k of [-1, 1]) tramo(en(h, ux, uz, 1, 4 * k), en(h, ux, uz, -16, 15 * k), 2.6, 0.3, 0.85);
    const m = eje(48); for (const k of [-1, 1]) tramo(en(m.a, m.ux, m.uz, 0, 6 * k), en(m.a, m.ux, m.uz, -25, 28 * k), 5, 0.5, 0.75);
    const c = eje(LARGO - 6); for (const k of [-1, 1]) tramo(c.a, en(c.a, c.ux, c.uz, -21, 13 * k), 2.4, 0.4, 0.65);
    while (n < SEG) tramo(h, h, 0, 0, 0);
    const medio = p[CUERPO >> 1]; let r = 0; for (const q of [...p, h]) r = Math.max(r, Math.hypot(q.x - medio.x, q.z - medio.z));
    LEVIATAN_U.levZ.value.set(medio.x, medio.z, r + 45, 1);
  }
  /** Donde el cuerpo atraviesa la superficie salpica y deja ondas. */
  private cruces(t: number) {
    this.ultimas = this.ultimas.filter((u) => t - u.t < 0.9 && t >= u.t);
    let antes = altura(0, this.asoma);
    for (let s = 4; s <= LARGO; s += 4) {
      const y = altura(s, this.asoma), p = this.punto(s);
      if (y > 0 !== antes > 0) {
        const r = grosor(s);
        this.cuerpo?.gotas.salta(p.x, this.cota, p.z, r, t, 14);
        if (!this.ultimas.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 22)) {
          this.ultimas.push({ x: p.x, z: p.z, t }); LEVIATAN_U.levO.value[(this.nOla = (this.nOla + 1) % OLAS)].set(p.x, p.z, t, r * 1.4);
          this.cuerpo?.gotas.salta(p.x, this.cota, p.z, r, t, 90);
        }
      }
      antes = y;
    }
  }
}

/** Las gotas y la nube de agua que levanta. */
class Gotas {
  private static N = 2600;
  readonly malla: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  private o = new Float32Array(Gotas.N * 4); private v = new Float32Array(Gotas.N * 4); private n = 0; private cambio = false;
  constructor() {
    const g = new T.BufferGeometry(); for (let i = 0; i < Gotas.N; i++) this.o[i * 4 + 3] = -99;
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(Gotas.N * 3), 3)); g.setAttribute('nace', new T.BufferAttribute(this.o, 4)); g.setAttribute('sale', new T.BufferAttribute(this.v, 4));
    this.malla = new T.Points(g, new T.ShaderMaterial({
      uniforms: { t: { value: 0 }, px: { value: 0.001 }, horaAmb: HORA_U.horaAmb, horaDir: HORA_U.horaDir }, transparent: true, depthWrite: false,
      blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // como las del traje: ver salpicadura.ts
      vertexShader: `attribute vec4 nace, sale; uniform float t, px; varying float vA, vB;
        void main() {
          float e = t - nace.w, k = e / 2.6; vec3 p = nace.xyz + sale.xyz * e * (1. - .2 * k) - vec3(0., 6.5 * e * e, 0.);
          vec4 mv = viewMatrix * vec4(p, 1.); float bruma = step(.7, sale.w), tam = mix(.25 + .7 * sale.w, 2. + 5. * k, bruma);
          vA = (k < 0. || k > 1. || p.y < nace.y - 1.) ? 0. : mix(.85, .22, bruma) * (1. - k); vB = bruma;
          gl_Position = vA > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.); gl_PointSize = clamp(tam / max(-mv.z * px, 1e-5), 1.5, 260.);
        }`,
      fragmentShader: `uniform vec3 horaAmb, horaDir; varying float vA, vB;
        void main() {
          float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
          gl_FragColor = vec4(vec3(.62, .7, .76) * horaAmb + vec3(.3, .27, .22) * horaDir, vA * mix(smoothstep(1., .45, d), (1. - d) * (1. - d), vB));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    this.malla.frustumCulled = false; this.malla.renderOrder = 1060;
    // El tamaño en la pantalla sale de la cámara con la que se dibuja
    const tam = new T.Vector2();
    this.malla.onBeforeRender = (r, _e, c) => { r.getDrawingBufferSize(tam); this.malla.material.uniforms.px.value = 2 / ((c as T.PerspectiveCamera).projectionMatrix.elements[5] * tam.y); };
  }
  salta(x: number, y: number, z: number, r: number, t: number, cuantas: number) {
    for (let i = 0; i < cuantas; i++) {
      const k = (this.n = (this.n + 1) % Gotas.N) * 4, a = Math.random() * Math.PI * 2, d = Math.random() * r * 1.4, fuera = 2 + Math.random() * 7;
      this.o.set([x + Math.cos(a) * d, y, z + Math.sin(a) * d, t - Math.random() * 0.1], k);
      this.v.set([Math.cos(a) * fuera, 4 + Math.random() * Math.random() * 17, Math.sin(a) * fuera, Math.random()], k);
    }
    this.cambio = true;
  }
  paso(t: number) {
    this.malla.material.uniforms.t.value = t;
    if (this.cambio) { this.malla.geometry.getAttribute('nace').needsUpdate = this.malla.geometry.getAttribute('sale').needsUpdate = true; this.cambio = false; }
  }
}

const ANILLOS = 130, LADOS = 12, LOMO = 0x1f3d37, FLANCO = 0x35604f, PANZA = 0xb3a56e, HUESO = 0xd8cfae, ALETA = 0x8c3b2c;

/** Lo que se ve cuando asoma: un tubo que se rearma en cada cuadro, con su cresta, y la cabeza. */
class Cuerpo {
  private tubo: T.Mesh<T.BufferGeometry>; private testa = new T.Group(); private quijada: T.Mesh; readonly gotas = new Gotas();
  readonly mallas: T.Object3D[];
  constructor() {
    const material = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide });
    const n = ANILLOS * LADOS + (ANILLOS - 1) * 3, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ind: number[] = [], c = new T.Color();
    for (let i = 0; i < ANILLOS; i++) for (let j = 0; j < LADOS; j++) {
      const a = (j / LADOS) * Math.PI * 2, arriba = Math.cos(a);
      c.set(arriba > 0.6 ? LOMO : arriba > -0.5 ? FLANCO : PANZA).multiplyScalar((i + (j >> 1)) % 2 ? 1 : 0.8).toArray(col, (i * LADOS + j) * 3); // escamas
      if (i < ANILLOS - 1) { const k = i * LADOS + j, s = i * LADOS + ((j + 1) % LADOS); ind.push(k, k + LADOS, s, s, k + LADOS, s + LADOS); }
    }
    for (let i = 0; i < ANILLOS - 1; i++) { const k = ANILLOS * LADOS + i * 3; for (let v = 0; v < 3; v++) c.set(ALETA).toArray(col, (k + v) * 3); ind.push(k, k + 1, k + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setIndex(ind);
    this.tubo = new T.Mesh(g, material); this.tubo.frustumCulled = false;
    const [arriba, abajo] = cabeza(); this.quijada = new T.Mesh(abajo, material); this.quijada.position.set(0, -0.8, 1);
    this.testa.add(new T.Mesh(arriba, material), this.quijada); this.testa.scale.setScalar(1.35);
    this.mallas = [this.tubo, this.testa, this.gotas.malla];
  }
  armar(l: Leviatan, t: number) {
    const a = this.tubo.geometry.getAttribute('position') as T.BufferAttribute, P = Array.from({ length: ANILLOS }, (_, i) => { const s = (i / (ANILLOS - 1)) * LARGO, p = l.punto(s); return new T.Vector3(p.x, l.cota + altura(s, t), p.z); });
    const eje = new T.Vector3(), lado = new T.Vector3(), alto = new T.Vector3(), Y = new T.Vector3(0, 1, 0), v = new T.Vector3();
    for (let i = 0; i < ANILLOS; i++) {
      const s = (i / (ANILLOS - 1)) * LARGO, r = grosor(s);
      eje.subVectors(P[Math.max(0, i - 1)], P[Math.min(ANILLOS - 1, i + 1)]).normalize(); lado.crossVectors(Y, eje).normalize(); alto.crossVectors(eje, lado);
      for (let j = 0; j < LADOS; j++) { const g = (j / LADOS) * Math.PI * 2; v.copy(P[i]).addScaledVector(alto, Math.cos(g) * r).addScaledVector(lado, Math.sin(g) * r); a.setXYZ(i * LADOS + j, v.x, v.y, v.z); }
      if (i < ANILLOS - 1) { // una púa de la cresta por anillo
        const k = ANILLOS * LADOS + i * 3, h = r * (i % 3 === 0 ? 0.6 : 0.38);
        v.copy(P[i]).addScaledVector(alto, r * 0.9); a.setXYZ(k, v.x, v.y, v.z);
        v.copy(P[i + 1]).addScaledVector(alto, r * 0.9); a.setXYZ(k + 1, v.x, v.y, v.z);
        v.copy(P[i]).addScaledVector(alto, r + h).addScaledVector(eje, -h); a.setXYZ(k + 2, v.x, v.y, v.z);
      }
    }
    a.needsUpdate = true;
    // La cabeza sigue al cuello: apunta para arriba al salir y se clava al volver
    const cabeceo = Math.atan2(P[0].y - P[6].y, Math.hypot(P[0].x - P[6].x, P[0].z - P[6].z)) * 0.5 + Math.cos(Math.PI * Math.min(1, t / 5)) * 0.55;
    this.testa.position.copy(P[0]);
    this.testa.rotation.set(-cabeceo, Math.atan2(P[0].x - P[4].x, P[0].z - P[4].z), Math.sin(t * 2.3) * 0.08, 'YXZ');
    this.quijada.rotation.x = 0.06 + 0.5 * joroba(t, 0.9, 2.8);
  }
}

/** Cabeza y quijada, mirando a +z. Diseño propio: hocico largo, cuernos echados atrás, ojos ámbar y aletas en las mejillas. */
function cabeza(): [T.BufferGeometry, T.BufferGeometry] {
  const pieza = () => {
    const pos: number[] = [], col: number[] = [], c = new T.Color();
    const suma = (g: T.BufferGeometry, color: number) => { const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position; c.set(color); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); } };
    const huevo = (rx: number, ry: number, rz: number, x: number, y: number, z: number, color: number) => suma(new T.IcosahedronGeometry(1, 1).scale(rx, ry, rz).translate(x, y, z), color);
    const punta = (de: number[], a: number[], r: number, color: number) => {
      const u = new T.Vector3(...de), d = new T.Vector3(...a).sub(u), g = new T.ConeGeometry(r, d.length(), 5);
      suma(g.translate(0, d.length() / 2, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate(u.x, u.y, u.z), color);
    };
    const geo = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };
    return { huevo, punta, geo };
  };
  const a = pieza(), b = pieza();
  a.huevo(5, 4, 6.5, 0, 0.6, 2, FLANCO); a.huevo(4.2, 2.4, 6, 0, 2.3, 2.5, LOMO); a.huevo(3.1, 2, 7, 0, 0.6, 9.5, FLANCO); a.huevo(2.2, 1.2, 5.5, 0, 1.7, 9.5, LOMO); a.huevo(2.4, 1.4, 2.2, 0, 0.9, 15, LOMO);
  for (const s of [1, -1]) {
    a.huevo(1.3, 1.2, 1.9, 3.3 * s, 2.3, 6, LOMO); a.huevo(0.75, 0.75, 0.9, 4 * s, 2.3, 6.6, 0xffb52e); a.huevo(0.18, 0.6, 0.25, 4.7 * s, 2.3, 7, 0x120c06); // ojos
    a.punta([2.6 * s, 3.4, 2], [7 * s, 9, -10], 1.3, HUESO); a.punta([3.8 * s, 2, 1], [9 * s, 4, -7], 0.9, HUESO); // cuernos
    a.punta([1.2 * s, 2.3, 16], [1.6 * s, 4, 15], 0.45, LOMO); // narices
    for (let i = 0; i < 3; i++) a.punta([4 * s, 0.5 - i * 1.3, -0.5], [(9.5 - i) * s, 2.5 - i * 2.6, -9], 1.1, ALETA); // aletas
    for (let i = 0; i < 6; i++) a.punta([(2.7 - i * 0.18) * s, -0.4, 6 + i * 1.8], [(2.9 - i * 0.18) * s, i ? -1.9 : -3.6, 6.2 + i * 1.8], i ? 0.34 : 0.55, 0xf2ecd8); // dientes
    for (let i = 0; i < 5; i++) b.punta([(2.3 - i * 0.18) * s, -1.2, 5.5 + i * 1.8], [(2.5 - i * 0.18) * s, 0.2, 5.6 + i * 1.8], 0.3, 0xf2ecd8);
    b.punta([1.4 * s, -2, 5], [2.6 * s, -5.5, -3], 0.6, HUESO); // barbas
  }
  for (let i = 0; i < 5; i++) a.punta([0, 4.2 - i * 0.2, 4 - i * 2.2], [0, 7.6 - i * 0.2, 1 - i * 2.6], 0.8, ALETA);
  b.huevo(3.4, 1.5, 5.5, 0, -1.6, 4, PANZA); b.huevo(2.3, 1, 6, 0, -1.8, 9, PANZA); b.huevo(2, 0.5, 6, 0, -1, 8, 0x8a2320); // la boca
  return [a.geo(), b.geo()];
}
