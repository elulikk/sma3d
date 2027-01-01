import * as T from 'three';
import { Piezas } from './piezas';
import { azarDe } from './suelos';
import { roca } from './arroyo';
import { barra, enFila, letrero, rayas, tono, type Datos } from './sueltos';
import { defensa, surtidor } from './ypf';

/*
 * Props que nacieron con un edificio y quedaron sueltos para usarlos en cualquier lado (catálogo: texturas/props.json). Mismas reglas que sueltos.ts:
 * apoyados en y = 0, el frente hacia -z, el largo en x, todo en `pintado`. Los que van contra una pared tienen la pared en z = 0 y `base` es a qué
 * altura arrancan.
 */

type P3 = [number, number, number];
/** Tabla o viga de sección a x b entre dos puntos. */
function viga(p: Piezas, de: P3, a: P3, ancho: number, alto: number, color: string) {
  const u = new T.Vector3(...de), v = new T.Vector3(...a), d = v.clone().sub(u), g = new T.BoxGeometry(ancho, alto, d.length());
  p.suma('pintado', g.applyMatrix4(new T.Matrix4().lookAt(v, u, new T.Vector3(0, 1, 0))).translate((u.x + v.x) / 2, (u.y + v.y) / 2, (u.z + v.z) / 2), color);
}
/** Una roca de caras gastadas, apoyada: medio ancho en x y en z, y alto, sobre el piso. */
function piedraSuelta(p: Piezas, semilla: number, [rx, alto, rz]: P3, [x, z]: number[], color: string) {
  const g = roca(semilla); g.computeBoundingBox(); const c = g.boundingBox!, h = c.max.y - c.min.y;
  p.suma('pintado', g.translate(-(c.min.x + c.max.x) / 2, -c.min.y, -(c.min.z + c.max.z) / 2).scale(rx / ((c.max.x - c.min.x) / 2), alto / (h * 0.9), rz / ((c.max.z - c.min.z) / 2)).translate(x, -alto * 0.11, z), color);
}
const CELESTE = '#75aadb', BLANCO = '#f4f4f4', enPared = () => [];
/** Las cuatro ruedas de un vehículo: ejes en `xs`, radio `r` y ancho total `w`. */
function ruedas(p: Piezas, xs: number[], r: number, w: number) {
  for (const x of xs) for (const s of [-1, 1]) for (const [rr, a, c] of [[r, 0.28, 0x17181a], [r * 0.55, 0.3, 0x9aa0a4]]) p.suma('pintado', new T.CylinderGeometry(rr, rr, a, 16).rotateX(Math.PI / 2).translate(x, r, s * (w / 2 - 0.12)), c);
}
/** Letras sobre un costado (z = cte), legibles desde afuera. */
function costados(p: Piezas, texto: unknown, ancho: number, alto: number, x: number, y: number, z: number, color: string) {
  const q = new Piezas(); letrero(q, String(texto), ancho * 2, alto, 0, 0, color);
  for (const [m, g] of q.juntas()) p.suma(m, g.rotateY(z > 0 ? 0 : Math.PI).translate(x, y, z), color);
}

/** Un perfil de costado (x, y) hecho volumen de `ancho` en z, con los cantos redondeados. */
const perfil = (s: T.Shape, ancho: number, bisel: number) => new T.ExtrudeGeometry(s, { depth: ancho - 2 * bisel, bevelSize: bisel, bevelThickness: bisel, bevelOffset: 0, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, bisel - ancho / 2);
/** Una chapa de puntas redondeadas, de frente a +z y después girada `giro` en y, con el centro en (x, y, z). */
function placa(p: Piezas, ancho: number, alto: number, r: number, x: number, y: number, z: number, giro: number, color: string) {
  const a = ancho / 2, h = alto / 2, s = new T.Shape().moveTo(-a + r, -h).lineTo(a - r, -h).quadraticCurveTo(a, -h, a, -h + r).lineTo(a, h - r).quadraticCurveTo(a, h, a - r, h).lineTo(-a + r, h).quadraticCurveTo(-a, h, -a, h - r).lineTo(-a, -h + r).quadraticCurveTo(-a, -h, -a + r, -h);
  p.suma('pintado', new T.ShapeGeometry(s, 2).rotateY(giro).translate(x, y, z), color);
}
/** Escudo propio, redondo: un aro, dos cerros y la palabra TAXI. `lado`: 1 mira a +z, -1 a -z. */
function emblema(p: Piezas, x: number, y: number, z: number, lado: number, r: number, color: string, fondo: string, palabra = 'TAXI') {
  const pon = (g: T.BufferGeometry, c: string) => p.suma('pintado', g.rotateY(lado > 0 ? 0 : Math.PI).translate(x, y, z), c);
  pon(new T.CircleGeometry(r, 14), color); pon(new T.CircleGeometry(r * 0.85, 14).translate(0, 0, 0.002), fondo);
  pon(new T.ShapeGeometry(new T.Shape([[-0.66, -0.08], [-0.26, 0.5], [-0.05, 0.22], [0.2, 0.62], [0.66, -0.08]].map(([a, b]) => new T.Vector2(a * r, b * r)))).translate(0, 0, 0.004), color);
  const l = new Piezas(); letrero(l, palabra, r * 1.15, r * 0.4, 0, -0.001, color);
  for (const [, g] of l.juntas()) pon(g.rotateY(Math.PI).translate(0, -r * 0.38, 0.005), color);
}

export const ADORNOS: Record<string, { modelo: (d?: Datos) => Piezas; radio: number; bultos?: (d: Datos) => number[][] }> = {
  /** Parada de taxis de madera: casilla con techo de tejuela a cuatro aguas, gablete, puerta y ventanas. */
  'parada-taxi': { radio: 2, bultos: ({ ancho = 3.6, hondo = 3 }: Datos) => [-1, 0, 1].map((s) => [(s * (ancho - hondo)) / 1.2, 0, hondo / 2]), modelo: ({ color = '#7a4128', fondo = '#4a3428', texto = 'ECO-TAXI', ancho = 3.6, hondo = 3 }: Datos = {}) => {
    const p = new Piezas(), m = ancho / 2, h = hondo / 2, alto = 2.55, z = -h - 0.015;
    p.caja('pintado', ancho, alto + 0.2, hondo, 0, -0.2, 0, color);
    for (let y = 0.22; y < alto; y += 0.2) p.caja('pintado', ancho + 0.02, 0.018, hondo + 0.02, 0, y, 0, tono(color, 0.62));
    for (const x of [-m, m]) for (const k of [-h, h]) p.caja('pintado', 0.16, alto, 0.16, x, 0, k, tono(color, 0.8));
    // la puerta, a la derecha del que mira (-x), y la ventana de atención
    p.caja('pintado', 1.02, 2.2, 0.05, -m * 0.5, 0, z, '#8a5a2c'); p.caja('pintado', 0.88, 2.1, 0.05, -m * 0.5, 0.02, z - 0.02, '#c4853f');
    for (const x of [-0.2, 0.2]) p.caja('pintado', 0.3, 0.42, 0.02, -m * 0.5 + x, 1.5, z - 0.05, '#2c3a42');
    p.caja('pintado', 0.05, 0.14, 0.05, -m * 0.5 - 0.34, 1.02, z - 0.07, '#d8d2c4');
    p.caja('pintado', 1.3, 0.98, 0.05, m * 0.42, 1.02, z, '#c4853f'); p.caja('pintado', 1.14, 0.82, 0.05, m * 0.42, 1.1, z - 0.02, '#31434d');
    p.caja('pintado', 0.05, 0.82, 0.02, m * 0.42, 1.1, z - 0.05, '#c4853f'); p.caja('pintado', 1.4, 0.07, 0.24, m * 0.42, 0.96, z - 0.08, '#8a5a2c');
    for (const s of [-1, 1]) { p.caja('pintado', 0.05, 0.9, 1.3, s * m, 1.05, 0, '#c4853f'); p.caja('pintado', 0.06, 0.76, 1.16, s * (m + 0.01), 1.12, 0, '#31434d'); }
    // el alero y el techo a cuatro aguas, por hiladas
    const vuela = 1.05, sube = 1.25, n = 7;
    p.caja('pintado', ancho + 2 * vuela, 0.12, hondo + 2 * vuela, 0, alto, 0, tono(color, 0.75));
    for (let i = 0; i < n; i++) {
      const k = 1 - i / n;
      p.caja('pintado', (ancho + 2 * vuela) * k + 0.25 * (1 - k), sube / n + 0.015, (hondo + 2 * vuela) * k, 0, alto + 0.12 + (i * sube) / n, 0, tono(fondo, i % 2 ? 1.14 : 0.95));
    }
    // el gablete chico de arriba, mirando al frente
    const pico = alto + 0.12 + sube;
    for (const s of [-1, 1]) viga(p, [s * 0.85, pico - 0.42, -0.95], [0, pico + 0.12, -0.95], 0.1, 0.12, '#3a2619');
    viga(p, [-0.85, pico - 0.4, -0.95], [0.85, pico - 0.4, -0.95], 0.1, 0.1, '#3a2619');
    for (const s of [-1, 1]) p.suma('pintado', new T.BoxGeometry(1.1, 0.07, 1.1).rotateZ(-s * 0.56).translate(s * 0.45, pico - 0.13, -0.42), fondo);
    // el cartel, colgado del borde del alero
    const q = -h - vuela - 0.05;
    p.caja('pintado', 2.5, 0.46, 0.08, 0, alto - 0.22, q, '#2b1b10'); p.caja('pintado', 2.38, 0.36, 0.02, 0, alto - 0.17, q - 0.045, '#6b4423');
    letrero(p, String(texto), 1.9, 0.24, alto + 0.01, q - 0.065, '#f2dfae');
    return p;
  } },

  /** Ómnibus de dos pisos del paseo por la ciudad: rojo, de cantos redondeados, con franja crema. El largo en x. */
  'bus-turistico': { radio: 3, bultos: ({ largo = 8.6 }: Datos) => enFila(largo, 1.3), modelo: ({ color = '#b3141c', banda = '#e6c86a', texto = 'CITY TOUR', largo = 8.6 }: Datos = {}) => {
    const p = new Piezas(), m = largo / 2, w = 2.5, b = 0.09, vidrio = '#1d2a33', ejes = [-m + 1.5, m - 1.6];
    // la carrocería, de perfil: las esquinas de arriba bien redondas y los dos pasarruedas
    const x = m - b, s = new T.Shape().moveTo(-x + 0.12, 0.5);
    for (const e of ejes) s.lineTo(e - 0.64, 0.5).absarc(e, 0.5, 0.64, Math.PI, 0, true);
    s.lineTo(x - 0.12, 0.5).quadraticCurveTo(x, 0.5, x, 0.65).lineTo(x, 3.85).quadraticCurveTo(x, 4.3, x - 0.55, 4.3).lineTo(-x + 0.55, 4.3).quadraticCurveTo(-x, 4.3, -x, 3.85).lineTo(-x, 0.65).quadraticCurveTo(-x, 0.5, -x + 0.12, 0.5);
    p.suma('pintado', perfil(s, w, b), color);
    for (const y of [2.42, 2.66]) p.caja('pintado', largo + 0.015, 0.045, w + 0.015, 0, y, 0, banda);
    // las ventanas, con las puntas redondeadas
    const n = 7, paso = (largo - 0.7) / n;
    for (const lado of [-1, 1]) {
      for (let i = 0; i < n; i++) for (const [y, a] of [[1.85, 0.82], [3.42, 0.8]]) placa(p, paso - 0.14, a, 0.14, -m + 0.35 + (i + 0.5) * paso, y, lado * (w / 2 + 0.006), lado < 0 ? Math.PI : 0, vidrio);
      emblema(p, 0, 1.05, lado * (w / 2 + 0.012), lado, 0.36, '#f4f1e6', color, 'TOUR');
    }
    for (const s2 of [-1, 1]) { // las dos puntas: parabrisas, ventanas de arriba, el letrero y las luces
      const xx = s2 * (m + 0.006), giro = (s2 * Math.PI) / 2;
      for (const k of [-0.55, 0.55]) { placa(p, 0.98, 0.95, 0.16, xx, 1.82, k, giro, vidrio); placa(p, 0.98, 0.82, 0.2, xx, 3.42, k, giro, vidrio); placa(p, 0.2, 0.2, 0.1, xx, 0.86, k * 1.65, giro, '#f0e6c0'); }
      placa(p, 1.6, 0.36, 0.08, s2 * (m + 0.01), 2.79, 0, giro, '#141416');
      const q = new Piezas(); letrero(q, String(texto), 1.35, 0.2, 0, -0.001, '#f4f1e6');
      for (const [mat, g] of q.juntas()) p.suma(mat, g.rotateY(-giro).translate(s2 * (m + 0.02), 2.79, 0), '#f4f1e6');
    }
    costados(p, texto, 2.6, 0.26, 0.4, 2.54, -w / 2 - 0.016, '#f4f1e6'); costados(p, texto, 2.6, 0.26, 0.4, 2.54, w / 2 + 0.016, '#f4f1e6');
    ruedas(p, ejes, 0.52, w + 0.04);
    return p;
  } },

  /** Taxi estacionado, redondeado, con su cartel en el techo y el escudo en las puertas. `con: 'suv'`, la carrocería alta; `texto`, el número de coche. El frente hacia +x. */
  taxi: { radio: 0.9, bultos: () => enFila(4.3, 0.9), modelo: ({ color = '#eef0ee', texto = '024', con = 'sedan' }: Datos = {}) => {
    const p = new Piezas(), suv = con === 'suv', w = 1.76, b = 0.1, R = 0.33, ejes = [-1.33, 1.34], base = suv ? 0.38 : 0.3, cinto = suv ? 1.06 : 0.92, techo = suv ? 1.66 : 1.46, vidrio = '#22323c', oscuro = '#1b1d1f';
    const s = new T.Shape().moveTo(-2.0, base);
    for (const e of ejes) s.lineTo(e - 0.45, base).absarc(e, base, 0.45, Math.PI, 0, true);
    s.lineTo(1.98, base).quadraticCurveTo(2.1, base, 2.1, base + 0.2).lineTo(2.08, cinto - 0.3).quadraticCurveTo(2.04, cinto - 0.14, 1.75, cinto - 0.1).quadraticCurveTo(1.3, cinto, 0.85, cinto)
      .lineTo(suv ? -1.95 : -1.5, cinto).quadraticCurveTo(-2.08, cinto, -2.09, cinto - 0.25).lineTo(-2.1, base + 0.18).quadraticCurveTo(-2.1, base, -2.0, base);
    p.suma('pintado', perfil(s, w, b), color);
    // la cabina: vidrio con la forma del parabrisas y la luneta, y el techo pintado encima
    const atras = suv ? -1.96 : -1.55, c = new T.Shape().moveTo(0.95, cinto).quadraticCurveTo(0.42, techo - 0.08, 0.1, techo - 0.02).lineTo(suv ? -1.7 : -0.85, techo - 0.02).quadraticCurveTo(suv ? -1.92 : -1.12, techo - 0.06, atras, cinto).lineTo(0.95, cinto);
    p.suma('pintado', perfil(c, w - 0.2, 0.06), vidrio);
    const t = new T.Shape().moveTo(0.32, techo - 0.09).quadraticCurveTo(0.1, techo + 0.04, -0.35, techo + 0.04).lineTo(suv ? -1.5 : -0.7, techo + 0.04).quadraticCurveTo(suv ? -1.8 : -1.02, techo + 0.02, suv ? -1.86 : -1.12, techo - 0.09).lineTo(0.32, techo - 0.09);
    p.suma('pintado', perfil(t, w - 0.26, 0.07), color);
    for (const x of suv ? [-0.35, -1.25] : [-0.3]) p.caja('pintado', 0.09, techo - cinto - 0.06, w - 0.17, x, cinto, 0, color);
    if (suv) for (const k of [-1, 1]) p.caja('pintado', 1.7, 0.05, 0.06, -0.75, techo + 0.14, k * 0.6, oscuro);
    // guardabarros, ruedas, paragolpes, espejos, manijas y luces
    ruedas(p, ejes, R, w + 0.02);
    for (const k of [-1, 1]) {
      for (const e of ejes) p.suma('pintado', new T.TorusGeometry(0.43, 0.04, 4, 10, Math.PI).translate(e, base, k * (w / 2 - 0.02)), suv ? '#2c2f31' : color);
      p.caja('pintado', 0.2, 0.13, 0.22, 0.82, cinto + 0.02, k * (w / 2 + 0.08), oscuro);
      for (const x of [0.02, -0.82]) p.caja('pintado', 0.17, 0.045, 0.03, x, cinto - 0.2, k * (w / 2 + 0.005), oscuro);
      for (const x of [0.72, -0.34, -1.02]) p.caja('pintado', 0.014, cinto - base - 0.1, 0.012, x, base + 0.05, k * (w / 2 + 0.002), tono(color, 0.55));
      placa(p, 0.36, 0.13, 0.05, 2.105, cinto - 0.3, k * 0.56, Math.PI / 2, '#f4f1dc'); placa(p, 0.3, 0.19, 0.05, -2.105, cinto - 0.14, k * 0.62, -Math.PI / 2, '#a8231f');
      // el escudo y el número, en las puertas
      emblema(p, 0.3, base + (cinto - base) * 0.45, k * (w / 2 + 0.012), k, 0.21, '#2f7a46', '#eef0ee');
      costados(p, texto, 0.46, 0.17, -0.55, base + (cinto - base) * 0.48, k * (w / 2 + 0.014), '#2f7a46');
    }
    placa(p, 0.7, 0.2, 0.06, 2.108, base + 0.26, 0, Math.PI / 2, oscuro);
    for (const k of [-1, 1]) placa(p, 0.42, 0.13, 0.02, k * 2.112, base + 0.1, 0, (k * Math.PI) / 2, '#e9e9e4');
    // el cartel del techo
    p.caja('pintado', 0.24, 0.17, 0.52, -0.35, techo + 0.1, 0, '#f2a516');
    for (const k of [-1, 1]) { const q = new Piezas(); letrero(q, 'TAXI', 0.42, 0.09, 0, -0.001, oscuro); for (const [mat, g] of q.juntas()) p.suma(mat, g.rotateY((-k * Math.PI) / 2).translate(-0.35 + k * 0.122, techo + 0.185, 0), oscuro); }
    return p;
  } },

  /** Gabinete gris de la luz o del teléfono, en la vereda. */
  'caja-electrica': { radio: 0.5, modelo: ({ color = '#6f777c', ancho = 1.1, alto = 1.7 }: Datos = {}) => {
    const p = new Piezas(); p.caja('pintado', ancho + 0.1, 0.12, 0.6, 0, 0, 0, '#8b877d'); p.caja('pintado', ancho, alto, 0.5, 0, 0.1, 0, color); p.caja('pintado', ancho + 0.08, 0.06, 0.58, 0, alto + 0.1, 0, tono(color, 1.15));
    p.caja('pintado', 0.02, alto - 0.2, 0.01, 0, 0.2, -0.255, tono(color, 0.55)); for (const s of [-1, 1]) p.caja('pintado', 0.04, 0.14, 0.02, s * 0.08, alto * 0.6, -0.26, '#2a2d30');
    return p;
  } },

  /** Cono de tránsito naranja. */
  cono: { radio: 0.18, modelo: ({ color = '#e8641c' }: Datos = {}) => {
    const p = new Piezas(); p.caja('pintado', 0.36, 0.05, 0.36, 0, 0, 0, '#2a2a2c');
    p.suma('pintado', new T.CylinderGeometry(0.035, 0.14, 0.66, 10).translate(0, 0.38, 0), color); p.suma('pintado', new T.CylinderGeometry(0.075, 0.1, 0.14, 10).translate(0, 0.4, 0), '#f2f2ee');
    return p;
  } },

  /** Peñasco: una piedra grande con dos chicas al lado. Los de la montaña son otros, escaneados (riscos.ts). */
  penasco: { radio: 1.1, modelo: ({ color = '#8a8378', ancho = 2.4, alto = 1.5 }: Datos = {}) => {
    const p = new Piezas(); piedraSuelta(p, 3, [ancho * 0.4, alto, ancho * 0.36], [-ancho * 0.08, 0], color);
    piedraSuelta(p, 1, [ancho * 0.17, alto * 0.45, ancho * 0.19], [ancho * 0.36, -ancho * 0.12], tono(color, 0.9)); piedraSuelta(p, 2, [ancho * 0.13, alto * 0.3, ancho * 0.14], [ancho * 0.24, ancho * 0.24], tono(color, 1.08));
    return p;
  }, bultos: ({ ancho = 2.4 }: Datos) => [[-ancho * 0.08, 0, ancho * 0.34]] },
  /** Tramo de paredón de roca, para una ladera o un corte: bloques parados, el frente hacia -z. */
  paredon: { radio: 1.5, modelo: ({ color = '#7f786d', largo = 8, alto = 4 }: Datos = {}) => {
    const p = new Piezas(), n = Math.max(2, Math.min(7, Math.round(largo / 2))), paso = largo / n;
    for (let i = 0; i < n; i++) piedraSuelta(p, i % 5, [paso * 0.72, alto * (0.7 + 0.3 * azarDe(i, 4)), paso * (0.45 + 0.2 * azarDe(i, 8))], [-largo / 2 + paso * (i + 0.5), paso * 0.25 * (azarDe(i, 6) - 0.5)], tono(color, 0.88 + 0.24 * azarDe(i, 2)));
    return p;
  }, bultos: ({ largo = 8 }: Datos) => Array.from({ length: Math.ceil(largo / 2) }, (_, i) => [-largo / 2 + (largo / Math.ceil(largo / 2)) * (i + 0.5), 0, 0.9]) },

  /** Cordilina (la "palmera" de las veredas): tronco fino y un penacho de hojas en punta. */
  cordilina: { radio: 0.3, modelo: ({ color = '#6f8a3e', alto = 3.2 }: Datos = {}) => {
    const p = new Piezas(); p.suma('pintado', new T.CylinderGeometry(0.07, 0.12, alto - 0.5, 7).translate(0, (alto - 0.5) / 2, 0), '#6d5a44');
    for (let i = 0; i < 90; i++) {
      const largo = 0.65 + 0.4 * azarDe(i, 2), cae = 0.25 + 2.1 * azarDe(i, 5), hoja = new T.ConeGeometry(0.065, largo, 4).scale(1, 1, 0.35).translate(0, largo / 2, 0).rotateZ(cae).rotateY(i * 2.4);
      p.suma('pintado', hoja.translate(0, alto - 0.5 + 0.15 * azarDe(i, 7), 0), tono(color, 0.8 + 0.45 * azarDe(i, 9)));
    }
    return p;
  } },
  /** Sombrilla sola, con su pie. De cerca la reemplaza la de patio.ts. */
  sombrilla: { radio: 0.3, modelo: ({ banda = '#234a80' }: Datos = {}) => {
    const p = new Piezas(); p.suma('pintado', barra(0.023, 0, 2.8, 5), '#b98a52'); p.suma('pintado', new T.CylinderGeometry(0.27, 0.27, 0.07, 10).translate(0, 0.03, 0), '#3a3d40');
    const lona = (g: () => T.BufferGeometry, y: number, k: number) => { p.suma('pintado', g().rotateY(-Math.PI / 2).translate(0, y, 0), tono(banda, k)); p.suma('pintado', g().scale(-0.995, 1, 0.995).rotateY(-Math.PI / 2).translate(0, y - 0.01, 0), tono(banda, k * 0.7)); };
    lona(() => new T.ConeGeometry(1.42, 0.54, 8, 1, true), 2.47, 1); lona(() => new T.CylinderGeometry(1.42, 1.42, 0.15, 8, 1, true), 2.125, 0.88);
    return p;
  } },

  /** Silla plegable de bar. El respaldo queda atrás. De cerca la reemplaza la de patio.ts. */
  'silla-bar': { radio: 0.25, modelo: ({ color = '#a56a38' }: Datos = {}) => {
    const p = new Piezas(), hierro = '#3b3d3f';
    p.caja('pintado', 0.4, 0.02, 0.32, 0, 0.43, -0.05, color); p.caja('pintado', 0.4, 0.3, 0.02, 0, 0.54, 0.2, color);
    for (const x of [-0.2, 0.2]) { p.suma('pintado', new T.BoxGeometry(0.02, 0.92, 0.024).rotateX(0.45).translate(x, 0.43, 0.04), hierro); p.suma('pintado', new T.BoxGeometry(0.02, 0.6, 0.024).rotateX(-0.75).translate(x, 0.21, 0.02), hierro); }
    return p;
  } },

  /** Bandera en un palito inclinado que sale de la pared: `con: 'argentina'`, o lisa de `color`. */
  'bandera-pared': { radio: 0, bultos: enPared, modelo: ({ con = 'argentina', color = '#b3261c', base = 3, largo = 1.15 }: Datos = {}) => {
    const p = new Piezas(), k = 0.45, alto = largo * 0.15, en = (h: number): P3 => [0, base + h, -h * k - 0.03];
    viga(p, en(0), en(largo), 0.025, 0.025, '#d8dadc');
    for (let q = 0; q < 3; q++) { const c = con === 'argentina' ? [CELESTE, BLANCO, CELESTE][q] : color, a = en(largo * 0.5 + (q + 0.5) * alto); viga(p, [0.015, a[1], a[2]], [largo * 0.66, a[1] - 0.05, a[2]], alto, 0.012, c); }
    return p;
  } },

  /** Bandera vertical colgada contra la pared, en tres franjas a lo alto. */
  'bandera-colgante': { radio: 0, bultos: enPared, modelo: ({ con = 'argentina', color = '#b3261c', base = 2.6, ancho = 0.6, alto = 1.5 }: Datos = {}) => {
    const p = new Piezas();
    for (let q = 0; q < 3; q++) p.caja('pintado', ancho / 3, alto, 0.012, ((q - 1) * ancho) / 3, base, -0.06, con === 'argentina' ? [CELESTE, BLANCO, CELESTE][q] : color);
    p.caja('pintado', ancho + 0.08, 0.03, 0.03, 0, base + alto, -0.06, '#8a8d8f');
    return p;
  } },

  /** Cartel contra la pared. Sin texto es un tablero liso. */
  'cartel-pared': { radio: 0, bultos: enPared, modelo: ({ texto, fondo = '#e9dfc8', letra = '#3a2a1e', marco = '#6b4a30', ancho = 2.4, alto = 0.6, base = 2.5, hondo = 0.08 }: Datos = {}) => {
    const p = new Piezas(); p.caja('pintado', ancho, alto, hondo, 0, base, -hondo / 2 - 0.01, marco); p.caja('pintado', ancho - 0.1, alto - 0.1, 0.012, 0, base + 0.05, -hondo - 0.014, fondo);
    if (texto) letrero(p, texto, (ancho - 0.1) * 0.88, (alto - 0.1) * 0.72, base + alto / 2, -hondo - 0.026, letra);
    return p;
  } },

  /** Toldo de tela: baja `alto` desde `base` y sale `hondo`. `banda`: el segundo color, si es a rayas. */
  toldo: { radio: 0, bultos: enPared, modelo: ({ color = '#22332c', banda, ancho = 3, base = 2.6, alto = 0.6, hondo = 1.2 }: Datos = {}) => {
    const p = new Piezas(), n = banda ? Math.max(3, Math.round(ancho / 0.3)) : 1, a = ancho / n;
    for (let i = 0; i < n; i++) {
      const x = -ancho / 2 + (i + 0.5) * a, c = banda && i % 2 ? banda : color;
      viga(p, [x, base + alto, -0.02], [x, base, -hondo], a, 0.02, c); p.caja('pintado', a, 0.2, 0.02, x, base - 0.2, -hondo, tono(c, 0.92));
    }
    for (const s of [-1, 1]) {
      const f = new T.Shape([new T.Vector2(0.02, base), new T.Vector2(hondo, base), new T.Vector2(0.02, base + alto)]);
      p.suma('pintado', new T.ExtrudeGeometry(f, { depth: 0.012, bevelEnabled: false }).rotateY(Math.PI / 2).translate(s * (ancho / 2) - 0.006, 0, 0), tono(color, 0.85));
    }
    return p;
  } },

  /** Pérgola a dos aguas de listones, sobre un paso: `alto` es el de las vigas de abajo. */
  pergola: { radio: 0.15, bultos: ({ ancho = 5, hondo = 3 }) => [-1, 1].flatMap((s) => [-1, 1].map((t) => [(s * ancho) / 2, (t * hondo) / 2, 0.16])), modelo: ({ color = '#9a6038', ancho = 5, alto = 3, hondo = 3, base = 0.45 }: Datos = {}) => {
    const p = new Piezas(), m = ancho / 2, sube = ancho * base, g = 0.2, claro = tono(color, 1.14); // `base`: cuánto sube la punta por metro de ancho
    for (const z of [-hondo / 2, hondo / 2]) {
      for (const s of [-1, 1]) { p.caja('pintado', g, alto + 0.1, g, s * m, -0.1, z, color); viga(p, [s * m, alto, z], [0, alto + sube, z], g, g, color); }
      viga(p, [-m, alto, z], [m, alto, z], g, g, color); viga(p, [0, alto, z], [0.001, alto + sube, z], g * 0.8, g * 0.8, color);
    }
    const n = Math.max(4, Math.round(Math.hypot(m, sube) / 0.42));
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; p.caja('pintado', 0.13, 0.1, hondo + 0.8, s * m * (1 - t), alto + sube * t + g * 0.6, 0, claro); }
    return p;
  } },

  /** Pórtico de entrada: dos postes, techito a dos aguas con cercha. La pared queda en z = 0. */
  portico: { radio: 0.15, bultos: ({ ancho = 3, hondo = 1.8 }) => [-1, 1].map((s) => [(s * ancho) / 2, -hondo + 0.13, 0.17]), modelo: ({ color = '#a9743a', fondo = '#3f4349', ancho = 3, alto = 2.7, hondo = 1.8 }: Datos = {}) => {
    const p = new Piezas(), m = ancho / 2, sube = ancho * 0.5, z = -hondo + 0.13;
    for (const s of [-1, 1]) {
      p.caja('pintado', 0.24, alto + 0.1, 0.24, s * m, -0.1, z, color); p.caja('pintado', 0.18, 0.2, hondo - 0.02, s * m, alto - 0.2, -hondo / 2, color);
      viga(p, [s * m, alto, z], [0, alto + sube, z], 0.14, 0.2, color); viga(p, [s * m * 0.5, alto, z], [0, alto + sube * 0.5, z], 0.1, 0.12, tono(color, 0.9));
      const largo = Math.hypot(m + 0.35, sube + 0.35), inc = Math.atan2(sube, m);
      p.suma('pintado', new T.BoxGeometry(largo, 0.07, hondo + 0.2).rotateZ(-s * inc).translate((s * (m + 0.3)) / 2, alto + sube / 2 + 0.08, -hondo / 2 - 0.11), fondo);
    }
    p.caja('pintado', ancho, 0.2, 0.16, 0, alto - 0.2, z, color); p.caja('pintado', 0.12, sube, 0.12, 0, alto, z, color);
    return p;
  } },

  /** Ligustro recortado, en un solo cerco verde. */
  ligustro: { radio: 0.3, bultos: ({ largo = 2.4, ancho = 0.6 }) => enFila(largo, ancho / 2), modelo: ({ color = '#3a5324', largo = 2.4, ancho = 0.6, alto = 0.8 }: Datos = {}) => {
    const p = new Piezas(), n = Math.max(2, Math.round(largo / 0.4)), a = largo / n;
    for (let i = 0; i < n; i++) {
      const x = -largo / 2 + (i + 0.5) * a, t = 0.05 * azarDe(i, 7), k = 0.88 + 0.24 * azarDe(i, 3);
      p.caja('pintado', a, alto - 0.03 + t, ancho - 0.04 + t, x, -0.05, 0, tono(color, k)); p.caja('pintado', a, 0.06, ancho * 0.8, x, alto - 0.07 + t, 0, tono(color, k * 1.2));
    }
    return p;
  } },

  /** Bolardo de vereda, con la cabeza redonda. */
  bolardo: { radio: 0.12, modelo: ({ color = '#2f5a44', alto = 0.85 }: Datos = {}) => {
    const p = new Piezas(); p.suma('pintado', barra(0.075, -0.1, alto - 0.08, 10), color); p.suma('pintado', new T.SphereGeometry(0.085, 10, 7).translate(0, alto - 0.085, 0), color);
    for (const y of [0.02, alto - 0.24]) p.suma('pintado', barra(0.095, y, y + 0.05, 10), tono(color, 1.2));
    return p;
  } },

  /** Poste de galería con dos ménsulas caladas arriba. `fondo`: el color de las ménsulas. */
  'poste-galeria': { radio: 0.12, modelo: ({ color = '#a03c30', fondo = '#f0ece2', alto = 2.7 }: Datos = {}) => {
    const p = new Piezas(), r = 0.5; p.caja('pintado', 0.14, alto + 0.1, 0.14, 0, -0.1, 0, color); p.caja('pintado', 0.2, 0.22, 0.2, 0, -0.02, 0, tono(color, 0.8));
    for (const s of [-1, 1]) {
      const aro = (x: number, y: number, radio: number, desde: number, arco: number) => { const g = new T.TorusGeometry(radio, 0.018, 4, 10, arco).rotateZ(desde); if (s < 0) g.rotateY(Math.PI); p.suma('pintado', g.translate(s * x, y, 0), fondo); };
      aro(0.07 + r, alto - r - 0.05, r, Math.PI / 2, Math.PI / 2); aro(0.2, alto - 0.19, 0.09, 0, Math.PI * 2); aro(0.38, alto - 0.12, 0.045, 0, Math.PI * 2); aro(0.13, alto - 0.38, 0.045, 0, Math.PI * 2);
      p.caja('pintado', r, 0.05, 0.05, s * (0.07 + r / 2), alto - 0.05, 0, fondo);
    }
    return p;
  } },

  /** Farol antiguo en un brazo de hierro contra la pared. */
  'farol-pared': { radio: 0, bultos: enPared, modelo: ({ color = '#26292b', base = 2.1 }: Datos = {}) => {
    const p = new Piezas(), z = -0.3; p.caja('pintado', 0.1, 0.34, 0.03, 0, base + 0.2, -0.02, color); viga(p, [0, base + 0.5, -0.03], [0, base + 0.5, z], 0.03, 0.03, color); viga(p, [0, base + 0.28, -0.03], [0, base + 0.49, z * 0.8], 0.02, 0.02, color);
    p.suma('pintado', new T.CylinderGeometry(0.11, 0.07, 0.27, 6).translate(0, base + 0.16, z), '#f3dfa6'); p.suma('pintado', new T.CylinderGeometry(0.03, 0.15, 0.12, 6).translate(0, base + 0.355, z), color); p.suma('pintado', new T.CylinderGeometry(0.08, 0.05, 0.04, 6).translate(0, base + 0.02, z), color);
    p.caja('pintado', 0.02, 0.1, 0.02, 0, base + 0.4, z, color); p.luz(0, base + 0.16, z, 5);
    return p;
  } },

  /** Maceta negra que se ensancha, con un arbusto recortado en punta. */
  'maceta-arbusto': { radio: 0.3, modelo: ({ color = '#1f2123', alto = 1.2 }: Datos = {}) => {
    const p = new Piezas(), k = alto / 1.2; p.suma('pintado', new T.CylinderGeometry(0.29 * k, 0.21 * k, 0.5 * k, 16).translate(0, 0.25 * k, 0), color); p.suma('pintado', new T.CylinderGeometry(0.31 * k, 0.31 * k, 0.05 * k, 16).translate(0, 0.5 * k, 0), tono(color, 1.25));
    for (let i = 0; i < 70; i++) { const t = i / 70, a = i * 2.4, r = 0.27 * (1 - t) * k, q = (0.11 - 0.05 * t) * k; p.suma('pintado', new T.IcosahedronGeometry(q, 0).translate(Math.cos(a) * r * (0.6 + 0.4 * azarDe(i, 3)), (0.57 + 0.58 * t) * k, Math.sin(a) * r * (0.6 + 0.4 * azarDe(i, 8))), tono('#4a6e30', 0.75 + 0.55 * azarDe(i, 5))); }
    return p;
  } },

  /** Macetón cuadrado de hormigón con pasto seco alto. */
  'maceta-pastos': { radio: 0.4, modelo: ({ color = '#bdb9b0', alto = 1.4 }: Datos = {}) => {
    const p = new Piezas(), k = alto / 1.4; p.caja('pintado', 0.62 * k, 0.52 * k, 0.62 * k, 0, 0, 0, color); p.caja('pintado', 0.66 * k, 0.05 * k, 0.66 * k, 0, 0.5 * k, 0, tono(color, 1.1));
    for (let i = 0; i < 110; i++) {
      const a = i * 2.4, r = 0.24 * Math.sqrt(azarDe(i, 3)) * k, abre = (0.12 + 0.3 * azarDe(i, 5)) * k, h = (0.5 + 0.38 * azarDe(i, 7)) * k;
      viga(p, [Math.cos(a) * r, 0.52 * k, Math.sin(a) * r], [Math.cos(a) * (r + abre), 0.52 * k + h, Math.sin(a) * (r + abre)], 0.012, 0.012, i % 3 ? '#c2a06a' : '#9a7a48');
    }
    return p;
  } },

  /** Jardinera angosta para colgar de una baranda o debajo de una ventana. */
  'jardinera-pared': { radio: 0, bultos: enPared, modelo: ({ color = '#4f8a4a', fondo = '#c8463a', con = 'flores', largo = 1, base = 1 }: Datos = {}) => {
    const p = new Piezas(), n = Math.max(3, Math.round(largo / 0.2)); p.caja('pintado', largo, 0.2, 0.2, 0, base, -0.12, color); p.caja('pintado', largo + 0.04, 0.04, 0.22, 0, base + 0.18, -0.12, tono(color, 0.8));
    for (let i = 0; i < n; i++) {
      const x = -largo / 2 + ((i + 0.5) * largo) / n, r = 0.1 + 0.03 * azarDe(i, 5); p.suma('pintado', new T.IcosahedronGeometry(r, 0).translate(x, base + 0.26, -0.13), tono('#4a7034', 0.85 + 0.3 * azarDe(i, 9)));
      if (con === 'flores') p.suma('pintado', new T.IcosahedronGeometry(0.045, 0).translate(x + 0.03, base + 0.36, -0.17), fondo);
    }
    return p;
  } },

  /** Muñeca rusa de madera pintada. */
  'muneca-rusa': { radio: 0.3, modelo: ({ color = '#c4302a', fondo = '#f2c14e', alto = 1.1, base = 0 }: Datos = {}) => {
    const p = new Piezas(), k = alto, bola = (r: number, y: number, z: number, c: string, sx = 1, sy = 1, sz = 1) => p.suma('pintado', new T.SphereGeometry(r * k, 12, 9).scale(sx, sy, sz).translate(0, base + y * k, z * k), c);
    p.suma('pintado', new T.LatheGeometry([[0.001, 0], [0.2, 0], [0.27, 0.12], [0.29, 0.3], [0.25, 0.5], [0.17, 0.6]].map(([x, y]) => new T.Vector2(x * k, y * k)), 14).translate(0, base, 0), color);
    bola(0.21, 0.79, 0, color); bola(0.155, 0.79, -0.075, '#f3d7bd', 1, 1, 1); bola(0.17, 0.86, -0.045, '#4a2d1c', 0.95, 0.75, 1);
    bola(0.21, 0.31, -0.105, '#f4efe2', 0.85, 1.05, 1); for (const [x, y] of [[-0.08, 0.36], [0.08, 0.36], [0, 0.22]]) p.suma('pintado', new T.IcosahedronGeometry(0.05 * k, 0).translate(x * k, base + y * k, -0.3 * k), fondo);
    for (const s of [-1, 1]) { p.suma('pintado', new T.SphereGeometry(0.016 * k, 6, 5).translate(s * 0.055 * k, base + 0.8 * k, -0.225 * k), '#2a2422'); p.suma('pintado', new T.SphereGeometry(0.022 * k, 6, 5).translate(s * 0.09 * k, base + 0.75 * k, -0.2 * k), '#e58a7a'); }
    return p;
  } },

  /** Conejo parado, de los que se ponen en la puerta de una chocolatería. */
  conejo: { radio: 0.35, modelo: ({ color = '#6b4028', fondo = '#e9d9b8', alto = 1.3 }: Datos = {}) => {
    const p = new Piezas(), k = alto / 1.3, bola = (r: number, x: number, y: number, z: number, c: string, sx = 1, sy = 1, sz = 1) => p.suma('pintado', new T.SphereGeometry(r * k, 9, 7).scale(sx, sy, sz).translate(x * k, y * k, z * k), c);
    p.suma('pintado', barra(0.3 * k, -0.05, 0.06, 14), '#4a3a30'); bola(0.27, 0, 0.36, 0, color, 1, 1.2, 0.9); bola(0.2, 0, 0.36, -0.09, fondo, 0.9, 1.15, 0.9); bola(0.18, 0, 0.8, -0.02, color); bola(0.08, 0, 0.75, -0.16, fondo, 1.3, 0.9, 0.8); bola(0.025, 0, 0.79, -0.225, '#2a1c14');
    for (const s of [-1, 1]) {
      bola(0.065, s * 0.09, 1.1, 0.01, color, 0.9, 3.1, 0.6); bola(0.04, s * 0.09, 1.1, -0.025, fondo, 0.9, 3.6, 0.5); bola(0.11, s * 0.15, 0.1, -0.12, color, 0.9, 0.6, 1.5); bola(0.07, s * 0.23, 0.47, -0.12, color, 0.8, 1.6, 0.9); bola(0.022, s * 0.075, 0.86, -0.165, '#1d1512');
    }
    return p;
  } },

  /** Cruz de farmacia en un brazo: se ve de los dos lados caminando por la vereda. */
  'cruz-pared': { radio: 0, bultos: enPared, modelo: ({ color = '#2f9a57', fondo = '#e8efe9', ancho = 0.8, base = 3 }: Datos = {}) => {
    const p = new Piezas(), a = ancho / 3, z = -ancho / 2 - 0.2; p.caja('pintado', 0.04, 0.04, 0.24, 0, base + ancho / 2 - 0.02, -0.12, '#3a3d40');
    p.caja('pintado', 0.1, ancho, a, 0, base, z, fondo); p.caja('pintado', 0.1, a, ancho, 0, base + a, z, fondo);
    p.caja('pintado', 0.13, ancho - 0.08, a - 0.08, 0, base + 0.04, z, color); p.caja('pintado', 0.128, a - 0.08, ancho - 0.08, 0, base + a + 0.04, z, color);
    return p;
  } },

  /** Astas de ciervo sobre una tabla, contra la pared. */
  astas: { radio: 0, bultos: enPared, modelo: ({ color = '#d9cbb0', fondo = '#6b4a30', base = 2.5 }: Datos = {}) => {
    const p = new Piezas(); p.suma('pintado', new T.CylinderGeometry(0.13, 0.13, 0.03, 8).rotateX(Math.PI / 2).translate(0, base + 0.13, -0.025), fondo);
    for (const s of [-1, 1]) {
      const c: P3[] = [[0.03, 0.16, -0.05], [0.2, 0.26, -0.16], [0.36, 0.48, -0.18], [0.38, 0.76, -0.12]], en = ([x, y, z]: P3): P3 => [s * x, base + y, z];
      c.slice(1).forEach((q, i) => viga(p, en(c[i]), en(q), 0.045 - i * 0.008, 0.045 - i * 0.008, color));
      for (const [de, a] of [[c[1], [0.17, 0.46, -0.24]], [c[2], [0.24, 0.7, -0.24]], [c[2], [0.5, 0.64, -0.22]]] as [P3, P3][]) viga(p, en(de), en(a), 0.026, 0.026, tono(color, 1.08));
    }
    return p;
  } },

  /** Busto sobre un pedestal de piedra. No es el retrato de nadie. */
  busto: { radio: 0.42, modelo: ({ color = '#f0eee6', fondo = '#9a978c', alto = 1.1 }: Datos = {}) => {
    const p = new Piezas(); p.caja('pintado', 0.76, 0.16, 0.76, 0, -0.06, 0, tono(fondo, 0.9)); p.caja('pintado', 0.58, alto - 0.18, 0.58, 0, 0.1, 0, fondo); p.caja('pintado', 0.68, 0.08, 0.68, 0, alto - 0.08, 0, tono(fondo, 1.08));
    p.suma('pintado', new T.CylinderGeometry(0.13, 0.17, 0.1, 10).translate(0, alto + 0.05, 0), color);
    p.suma('pintado', new T.SphereGeometry(0.24, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 0.6).translate(0, alto + 0.1, 0), color); p.suma('pintado', new T.CylinderGeometry(0.065, 0.085, 0.16, 10).translate(0, alto + 0.35, 0), color);
    p.suma('pintado', new T.SphereGeometry(0.13, 12, 9).scale(0.88, 1.16, 1).translate(0, alto + 0.53, -0.01), color); p.suma('pintado', new T.ConeGeometry(0.025, 0.07, 5).rotateX(-0.35).translate(0, alto + 0.52, -0.145), color);
    return p;
  } },

  /** Antena de radio: mástil reticulado de tres patas con su varilla roja arriba. */
  antena: { radio: 0.2, modelo: ({ color = '#9a9da0', alto = 5.2 }: Datos = {}) => {
    const p = new Piezas(), pata = (k: number, h: number): P3[] => [[-0.16 * k, h, -0.1 * k], [0.16 * k, h, -0.1 * k], [0, h, 0.18 * k]];
    pata(1, 0).forEach((q, i) => viga(p, q, pata(0.4, alto)[i], 0.045, 0.045, color));
    for (let h = 0.45, i = 0; h < alto; h += 0.45, i++) { const k = 1 - (h / alto) * 0.6, a = pata(k, h), b = pata(k, h - 0.45); viga(p, b[i % 2], a[(i + 1) % 2], 0.025, 0.025, color); viga(p, a[0], a[2], 0.025, 0.025, color); viga(p, a[1], a[2], 0.025, 0.025, color); }
    viga(p, [0, alto, 0], [0.001, alto + 1.1, 0], 0.03, 0.03, '#c7433a');
    return p;
  } },

  /** Cartel tallado de jardín, entre dos postes y con remate en punta. */
  'cartel-tallado': { radio: 0.1, bultos: ({ ancho = 2.8 }) => enFila(ancho + 0.3, 0.1), modelo: ({ texto, color = '#a5622f', letra = '#f3dfb0', ancho = 2.8, alto = 0.8, base = 0.7 }: Datos = {}) => {
    const p = new Piezas(), techo = base + alto, sube = ancho * 0.24;
    for (const s of [-1, 1]) p.caja('pintado', 0.16, techo + 0.35, 0.16, s * (ancho / 2 - 0.05), -0.2, 0, tono(color, 0.8));
    p.caja('pintado', ancho + 0.2, alto, 0.11, 0, base, 0, color); for (const y of [base, techo - 0.06]) p.caja('pintado', ancho + 0.24, 0.06, 0.15, 0, y, 0, tono(color, 0.65));
    p.suma('pintado', new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-ancho * 0.4, 0), new T.Vector2(ancho * 0.4, 0), new T.Vector2(0, sube)]), { depth: 0.11, bevelEnabled: false }).translate(0, techo, -0.055), tono(color, 0.92));
    for (const s of [-1, 1]) { p.suma('pintado', new T.BoxGeometry(sube * 0.34, sube * 0.34, 0.02).rotateZ(Math.PI / 4).translate(0, techo + sube * 0.4, s * 0.062), letra); if (texto) letrero(p, texto, ancho * 0.86, alto * 0.74, base + alto / 2, s * 0.062, letra); else rayas(p, 3, ancho * 0.7, base + alto * 0.72, alto * 0.22, s * 0.062, letra); }
    return p;
  } },

  /** Farol de jardín: poste fino de hierro y farolito de cuatro caras. */
  'farol-jardin': { radio: 0.1, modelo: ({ color = '#1f2224', alto = 2.2 }: Datos = {}) => {
    const p = new Piezas(); p.suma('pintado', new T.CylinderGeometry(0.035, 0.055, alto, 8).translate(0, alto / 2, 0), color); p.suma('pintado', new T.CylinderGeometry(0.11, 0.12, 0.12, 8).translate(0, 0.06, 0), color);
    p.suma('pintado', new T.CylinderGeometry(0.17, 0.12, 0.3, 4).rotateY(Math.PI / 4).translate(0, alto + 0.16, 0), '#efe4bd'); p.suma('pintado', new T.ConeGeometry(0.24, 0.17, 4).rotateY(Math.PI / 4).translate(0, alto + 0.395, 0), color);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, x = Math.cos(a), z = Math.sin(a); viga(p, [x * 0.085, alto, z * 0.085], [x * 0.125, alto + 0.32, z * 0.125], 0.022, 0.022, color); }
    p.luz(0, alto + 0.16, 0, 5.5);
    return p;
  } },

  /** Mástil con la bandera argentina al viento. */
  mastil: { radio: 0.12, modelo: ({ color = '#5b6670', alto = 9 }: Datos = {}) => {
    const p = new Piezas(); p.suma('pintado', new T.CylinderGeometry(0.045, 0.08, alto, 8).translate(0, alto / 2, 0), color); p.suma('pintado', new T.SphereGeometry(0.09, 8, 6).translate(0, alto + 0.05, 0), '#d9b23a');
    for (let q = 0; q < 3; q++) for (let i = 0; i < 6; i++) { const h = alto - 0.2 - q * 0.33 - i * i * 0.022; p.caja('pintado', 0.27, 0.33, 0.012, 0.18 + i * 0.265, h - 0.33, Math.sin(i * 1.3) * 0.07, [CELESTE, BLANCO, CELESTE][q]); }
    return p;
  } },

  /** Ermita de jardín: pie de ladrillo y la casita de madera a dos aguas. */
  ermita: { radio: 0.35, modelo: ({ color = '#5a3a22', fondo = '#8f5540' }: Datos = {}) => {
    const p = new Piezas(); p.caja('pintado', 0.55, 0.75, 0.5, 0, 0, 0, fondo); for (const y of [0.18, 0.37, 0.56]) p.caja('pintado', 0.57, 0.02, 0.52, 0, y, 0, '#c8bcae');
    p.caja('pintado', 0.7, 0.07, 0.6, 0, 0.75, 0, color); for (const x of [-0.26, 0.26]) for (const z of [-0.2, 0.2]) p.caja('pintado', 0.06, 0.55, 0.06, x, 0.82, z, color);
    p.caja('pintado', 0.52, 0.55, 0.05, 0, 0.82, 0.2, tono(color, 0.8)); p.caja('pintado', 0.14, 0.34, 0.1, 0, 0.82, 0.05, '#e6e0d2');
    for (const s of [-1, 1]) p.suma('pintado', new T.BoxGeometry(0.52, 0.06, 0.72).rotateZ(-s * 0.55).translate(s * 0.21, 1.47, 0), '#2b2320');
    return p;
  } },

  /** Abeto: tronco y pisos de ramas que se afinan hasta la punta. */
  abeto: { radio: 0.35, modelo: ({ color = '#2e4a30', alto = 8 }: Datos = {}) => {
    const p = new Piezas(); p.suma('pintado', new T.CylinderGeometry(0.07, alto * 0.026, alto * 0.75, 9).translate(0, alto * 0.375, 0), '#6a5443');
    const n = 11; for (let i = 0; i < n; i++) {
      const k = i / (n - 1), y = alto * (0.3 + 0.62 * k), r = alto * 0.22 * (1 - 0.82 * k);
      for (let j = 0; j < 9; j++) { const a = j * 0.698 + i * 0.41, largo = r * (0.75 + 0.45 * azarDe(i, j + 3)); p.suma('pintado', new T.ConeGeometry(largo * 0.3, largo, 5).scale(1, 1, 0.45).rotateX(Math.PI / 2 + 0.35).translate(0, -largo * 0.16, largo * 0.48).rotateY(a).translate(0, y, 0), tono(color, 0.8 + 0.45 * azarDe(i * 9, j))); }
    }
    p.suma('pintado', new T.ConeGeometry(alto * 0.045, alto * 0.14, 7).translate(0, alto * 0.95, 0), color);
    return p;
  } },

  /** Ermita en triángulo: dos vigas claras en A, fondo oscuro, la imagen y un banco adelante. */
  'ermita-a': { radio: 0.7, modelo: ({ color = '#eceae2', fondo = '#4a3a2e' }: Datos = {}) => {
    const p = new Piezas(); for (const s of [-1, 1]) viga(p, [s * 0.8, 0, 0], [s * 0.02, 2.45, 0], 0.17, 0.22, color);
    for (let i = 0; i < 6; i++) p.caja('pintado', 1.2 - i * 0.2, 0.32, 0.06, 0, 0.1 + i * 0.32, 0.08, fondo);
    p.caja('pintado', 0.2, 0.55, 0.12, 0, 0.75, -0.02, '#d9d3c4'); p.suma('pintado', new T.SphereGeometry(0.09, 7, 5).translate(0, 1.38, -0.02), '#d9d3c4');
    p.caja('pintado', 1.3, 0.08, 0.34, 0, 0.42, -0.45, '#6b4a30'); for (const x of [-0.55, 0.55]) p.caja('pintado', 0.09, 0.42, 0.3, x, 0, -0.45, '#4a3424');
    return p;
  } },

  /** Araucaria: tronco derecho y pisos de ramas gruesas que se levantan en la punta. */
  araucaria: { radio: 0.35, modelo: ({ color = '#2c4630', alto = 9 }: Datos = {}) => {
    const p = new Piezas(); p.suma('pintado', new T.CylinderGeometry(0.06, alto * 0.025, alto * 0.95, 8).translate(0, alto * 0.475, 0), '#5d4a3a');
    const n = 10; for (let i = 0; i < n; i++) {
      const k = i / (n - 1), y = alto * (0.2 + 0.73 * k), r = alto * 0.24 * (1 - 0.75 * k);
      for (let j = 0; j < 7; j++) {
        const a = j * 0.898 + i * 0.52, l = r * (0.85 + 0.3 * azarDe(i, j + 7)), c = tono(color, 0.8 + 0.4 * azarDe(i * 5, j));
        const rama = (z0: number, y0: number, largo: number, cae: number, grueso: number) => p.suma('pintado', new T.CylinderGeometry(grueso * 0.6, grueso, largo, 4, 1, true).translate(0, largo / 2, 0).rotateX(cae).translate(0, y + y0, z0).rotateY(a), c);
        rama(0, 0, l * 0.75, 1.75, alto * 0.015); rama(l * 0.73, -l * 0.13, l * 0.4, 0.75, alto * 0.014);
      }
    }
    p.suma('pintado', new T.SphereGeometry(alto * 0.04, 7, 5).translate(0, alto * 0.96, 0), color);
    return p;
  } },

  /** Ciprés: una llama angosta y tupida desde casi el suelo. */
  cipres: { radio: 0.35, modelo: ({ color = '#2b4128', alto = 11 }: Datos = {}) => {
    const p = new Piezas(); p.suma('pintado', new T.CylinderGeometry(0.1, 0.17, alto * 0.2, 7).translate(0, alto * 0.1, 0), '#5d4a3a');
    const n = 46; for (let i = 0; i < n; i++) {
      const k = i / (n - 1), ancho = alto * 0.085 * Math.sin(Math.PI * (0.18 + 0.82 * k)) + 0.12, a = i * 2.4;
      p.suma('pintado', new T.IcosahedronGeometry(ancho * 0.75, 0).scale(1, 1.9, 1).translate(Math.cos(a) * ancho * 0.45, alto * (0.14 + 0.78 * k), Math.sin(a) * ancho * 0.45), tono(color, 0.75 + 0.5 * azarDe(i, 11)));
    }
    return p;
  } },

  /** Surtidor de nafta de dos caras. */
  surtidor: { radio: 0.45, modelo: ({ color = '#1c4fa3', fondo = '#f1f0ea' }: Datos = {}) => { const p = new Piezas(); surtidor(p, p, 0, 0, 0, color, fondo); return p; } },

  /** Defensa de caño en U invertida. */
  'defensa-cano': { radio: 0.1, bultos: ({ ancho = 1.1 }) => enFila(ancho, 0.1), modelo: ({ color = '#e0b423', ancho = 1.1, alto = 0.95 }: Datos = {}) => { const p = new Piezas(); defensa(p, 0, 0, 0, ancho, alto, color); return p; } },

  /** Cartel redondo de cara a la calle (-z). `con`: sobre un poste, entre dos o apoyado en la pared. */
  'cartel-redondo': { radio: 0.08, bultos: ({ con = 'poste', ancho = 0.9 }) => (con === 'pared' ? [] : con === 'postes' ? enFila(ancho + 0.2, 0.08) : [[0, 0, 0.08]]), modelo: ({ texto, con = 'poste', fondo = '#f4f2ec', letra = '#3d4750', color = '#8a8d8f', ancho = 0.9, base = 2.2 }: Datos = {}) => {
    const p = new Piezas(), r = ancho / 2, y = base + r, disco = (radio: number, hondo: number, c: string) => p.suma('pintado', new T.CylinderGeometry(radio, radio, hondo, 28).rotateX(Math.PI / 2).translate(0, y, 0), c);
    disco(r, 0.07, color); disco(r * 0.92, 0.09, fondo);
    if (con === 'poste') p.caja('pintado', 0.08, base + 0.1, 0.05, 0, 0, 0, color);
    if (con === 'postes') { for (const s of [-1, 1]) p.caja('pintado', 0.12, base + ancho + 0.15, 0.12, s * (r + 0.1), 0, 0, color); p.caja('pintado', ancho + 0.3, 0.1, 0.06, 0, y - 0.05, 0, color); }
    if (texto) { letrero(p, texto, ancho * 0.74, ancho * 0.26, y, -0.05, letra); if (con !== 'pared') { const atras = new Piezas(); letrero(atras, texto, ancho * 0.74, ancho * 0.26, y, -0.05, letra); for (const [m, g] of atras.juntas()) p.suma(m, g.rotateY(Math.PI), letra); } }
    else for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.caja('pintado', ancho * (i === 1 ? 0.62 : 0.44), ancho * 0.06, 0.006, 0, y + (1 - i) * ancho * 0.19 - ancho * 0.03, s * 0.047, letra);
    return p;
  } },

  /** Refugio de parada: cuatro postes, techo a un agua, fondo de tablas y banco. Abierto hacia -z. */
  refugio: { radio: 0.4, bultos: ({ ancho = 3, hondo = 1.4 }) => [...enFila(ancho, 0.12).map(([x, , r]) => [x, hondo / 2 - 0.1, r]), ...[-1, 1].map((s) => [(s * ancho) / 2 - s * 0.08, -hondo / 2 + 0.08, 0.1])], modelo: ({ color = '#7a5334', fondo = '#3f4a48', ancho = 3, hondo = 1.4, alto = 2.3 }: Datos = {}) => {
    const p = new Piezas(), x = ancho / 2 - 0.08, z = hondo / 2 - 0.08;
    for (const s of [-1, 1]) { p.caja('pintado', 0.12, alto + 0.12, 0.12, s * x, 0, -z, tono(color, 0.8)); p.caja('pintado', 0.12, alto - 0.08, 0.12, s * x, 0, z, tono(color, 0.8)); p.caja('pintado', 0.04, 0.9, hondo - 0.2, s * x, 0.5, 0, color); }
    for (let i = 0; i < 7; i++) p.caja('pintado', ancho - 0.2, 0.2, 0.04, 0, 0.3 + i * 0.24, z, tono(color, i % 2 ? 1.05 : 0.95));
    p.suma('pintado', new T.BoxGeometry(ancho + 0.5, 0.08, hondo + 0.6).rotateX(0.13).translate(0, alto + 0.12, 0), fondo);
    p.caja('pintado', ancho - 0.5, 0.06, 0.4, 0, 0.44, z - 0.28, tono(color, 1.15)); for (const s of [-1, 1]) p.caja('pintado', 0.08, 0.44, 0.36, s * (x - 0.5), 0, z - 0.28, tono(color, 0.8));
    return p;
  } },

  /** Poste de hormigón con la caja del medidor y su caño. `calado`: de los que tienen huecos a lo largo. */
  'poste-caja': { radio: 0.2, modelo: ({ color = '#b9b4a8', fondo = '#8b9196', alto = 7.5, calado = 0 }: Datos = {}) => {
    const p = new Piezas();
    if (calado) {
      for (const s of [-1, 1]) p.caja('pintado', 0.07, alto, 0.2, s * 0.125, 0, 0, color);
      const n = Math.max(2, Math.round(alto / 0.75)); for (let i = 0; i <= n; i++) p.caja('pintado', 0.19, 0.16, 0.16, 0, (i * (alto - 0.16)) / n, 0, tono(color, 0.94));
    } else p.caja('pintado', 0.26, alto, 0.24, 0, 0, 0, color);
    p.caja('pintado', 0.36, 0.55, 0.2, 0, 1.35, -0.2, fondo); p.caja('pintado', 0.28, 0.4, 0.02, 0, 1.42, -0.31, tono(fondo, 1.15));
    p.caja('pintado', 0.05, alto - 2.2, 0.05, 0.05, 1.9, -0.145, tono(fondo, 0.8));
    p.caja('pintado', 1.3, 0.1, 0.1, 0, alto - 0.5, 0, tono(color, 0.8));
    return p;
  } },

  /** Reja baja alrededor de un árbol o un cantero. */
  'reja-cantero': { radio: 0.3, bultos: ({ largo = 1.3, ancho = 1.3 }) => [-1, 1].flatMap((s) => [[0, (s * ancho) / 2, 0.08], [(s * largo) / 2, 0, 0.08], [(s * largo) / 2, (s * ancho) / 2, 0.08], [(s * largo) / 2, (-s * ancho) / 2, 0.08]]), modelo: ({ color = '#2b2d2f', largo = 1.3, ancho = 1.3, alto = 0.5 }: Datos = {}) => {
    const p = new Piezas();
    const lado = (L: number, giro: number, lejos: number) => {
      const pon = (w: number, h: number, x: number, y: number) => p.suma('pintado', new T.BoxGeometry(w, h, 0.02).translate(x, y + h / 2, lejos).rotateY(giro), color);
      pon(L, 0.025, 0, alto - 0.06); pon(L, 0.025, 0, 0.08); const n = Math.max(3, Math.round(L / 0.16)); for (let i = 0; i <= n; i++) pon(0.02, i % n ? alto - 0.02 : alto + 0.06, (i / n - 0.5) * L, 0);
    };
    for (const g of [0, Math.PI]) { lado(largo, g, ancho / 2); lado(ancho, g + Math.PI / 2, largo / 2); }
    return p;
  } },

  /** Vallita baja de hierro que rodea los céspedes de la costanera. */
  'vallita-hierro': { radio: 0.1, bultos: ({ largo = 3 }) => enFila(largo, 0.06), modelo: ({ color = '#26282a', largo = 3, alto = 0.38 }: Datos = {}) => {
    const p = new Piezas(), n = Math.max(1, Math.round(largo / 1.5));
    for (const h of [alto - 0.04, alto * 0.45]) p.caja('pintado', largo, 0.035, 0.035, 0, h, 0, color);
    for (let i = 0; i <= n; i++) p.caja('pintado', 0.05, alto, 0.05, (i / n - 0.5) * largo, 0, 0, color);
    return p;
  } },

  /** Poste rústico de madera con dos reflectores, los de la costanera. */
  'poste-reflector': { radio: 0.15, modelo: ({ color = '#8a5a34', alto = 5.6 }: Datos = {}) => {
    const p = new Piezas();
    p.caja('pintado', 0.22, alto, 0.22, 0, 0, 0, color); p.caja('pintado', 0.04, alto - 1.2, 0.02, 0.05, 0.4, -0.115, tono(color, 0.6));
    for (const [s, h] of [[-1, alto - 0.95], [1, alto - 0.7]]) { p.caja('pintado', 0.5, 0.05, 0.05, s * 0.3, h + 0.08, 0, '#303336'); p.caja('pintado', 0.34, 0.16, 0.24, s * 0.56, h, -0.02, '#3a3d40'); p.caja('pintado', 0.3, 0.02, 0.2, s * 0.56, h - 0.02, -0.02, '#e8e6d8'); }
    p.caja('pintado', 0.14, 0.3, 0.06, 0, 1.3, -0.14, '#202224'); p.luz(0, alto - 0.85, -0.1, 11);
    return p;
  } },

  /** Cerco vivo de matas mezcladas, verdes con alguna roja o amarilla. */
  'seto-variado': { radio: 0.5, bultos: ({ largo = 4, ancho = 1 }) => enFila(largo, ancho / 2), modelo: ({ color = '#4a6430', fondo = '#643a2c', largo = 4, ancho = 1, alto = 1.9 }: Datos = {}) => {
    const p = new Piezas(), n = Math.max(2, Math.round(largo / 0.7));
    for (let i = 0; i < n; i++) {
      let k = 0; const azar = () => azarDe(i * 7 + k++, Math.round(largo * 10 + alto * 100)), h = alto * (0.78 + 0.22 * azar()), q = azar(), c = i % 7 === 3 ? fondo : q < 0.12 ? '#6f6c34' : tono(color, 0.8 + 0.4 * azar());
      for (const [y, r] of [[h * 0.3, 0.56], [h * 0.72, 0.46]]) p.suma('pintado', new T.IcosahedronGeometry(1, 1).scale((largo / n) * (r + 0.24), h * 0.34, ancho * r).rotateY(azar() * 0.6 - 0.3).translate(((i + 0.5) / n - 0.5) * largo, y, (azar() - 0.5) * 0.12), c);
    }
    return p;
  } },

  /** Cartel que sale de la pared, para leerlo caminando por la vereda: `redondo`, o una banderola con las letras una abajo de la otra. */
  'cartel-colgante': { radio: 0, bultos: enPared, modelo: ({ texto, con = 'banderola', fondo = '#8a5c38', letra = '#f4ead2', color = '#2b2d2f', ancho = 0.6, alto = 1, base = 2.8 }: Datos = {}) => {
    const p = new Piezas(), z = -0.12 - ancho / 2, alta = con === 'redondo' ? ancho : alto;
    p.caja('pintado', 0.03, 0.03, ancho + 0.14, 0, base + alta + 0.02, -(ancho + 0.14) / 2, color);
    if (con === 'redondo') p.suma('pintado', new T.CylinderGeometry(ancho / 2, ancho / 2, 0.06, 18).rotateZ(Math.PI / 2).translate(0, base + ancho / 2, z), fondo); else p.caja('pintado', 0.05, alto, ancho, 0, base, z, fondo);
    const letras = con === 'redondo' ? [texto ?? ''] : [...(texto ?? '')], paso = (alta - 0.1) / Math.max(1, letras.length);
    for (const giro of [Math.PI / 2, -Math.PI / 2]) letras.forEach((l, i) => {
      if (!l.trim()) return;
      const cara = new Piezas(); letrero(cara, l, con === 'redondo' ? ancho * 0.72 : ancho * 0.6, con === 'redondo' ? ancho * 0.3 : paso * 0.8, 0, -0.036, letra);
      for (const [m, g] of cara.juntas()) p.suma(m, g.rotateY(giro).translate(0, con === 'redondo' ? base + ancho / 2 : base + alta - 0.05 - (i + 0.5) * paso, z), letra);
    });
    return p;
  } },

  /** Ciervo de bronce sobre un zócalo de piedra, mirando hacia +x con la cabeza en alto. `fondo`: el zócalo. */
  ciervo: { radio: 0.5, bultos: () => enFila(2, 0.45), modelo: ({ color = '#6b5a3c', fondo = '#8f8c84', alto = 0.7 }: Datos = {}) => {
    const p = new Piezas(), y = alto, pon = (g: T.BufferGeometry, c: T.ColorRepresentation = color) => p.suma('pintado', g, c);
    const hueso = (a: P3, b: P3, r0: number, r1: number, caras = 7) => {
      const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), largo = d.length(), g = new T.CylinderGeometry(r1, r0, largo, caras).translate(0, largo / 2, 0);
      pon(g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate(...a));
    };
    p.caja('pintado', 2.3, alto + 0.1, 0.95, 0, -0.1, 0, fondo); p.caja('pintado', 2.1, 0.06, 0.8, 0, alto - 0.02, 0, tono(fondo, 1.12));
    pon(new T.SphereGeometry(0.3, 12, 9).scale(2.1, 0.95, 0.82).translate(-0.05, y + 1.08, 0)); pon(new T.SphereGeometry(0.27, 10, 8).scale(1.1, 1.2, 0.85).translate(0.42, y + 1.14, 0));
    for (const s of [-1, 1]) {
      hueso([0.47, y + 1, s * 0.13], [0.52, y + 0.5, s * 0.14], 0.085, 0.045); hueso([0.52, y + 0.5, s * 0.14], [0.48, y, s * 0.14], 0.045, 0.035);
      hueso([-0.5, y + 1.05, s * 0.13], [-0.62, y + 0.52, s * 0.15], 0.13, 0.05); hueso([-0.62, y + 0.52, s * 0.15], [-0.52, y, s * 0.15], 0.048, 0.035);
      const vara: P3[] = [[0.86, y + 1.93, s * 0.06], [0.7, y + 2.2, s * 0.25], [0.68, y + 2.52, s * 0.36], [0.84, y + 2.82, s * 0.33]];
      for (let i = 0; i < 3; i++) hueso(vara[i], vara[i + 1], 0.034 - i * 0.007, 0.027 - i * 0.007, 6);
      hueso(vara[0], [1.12, y + 2.12, s * 0.12], 0.024, 0.006, 5); hueso(vara[1], [0.98, y + 2.42, s * 0.3], 0.022, 0.006, 5); hueso(vara[2], [0.52, y + 2.76, s * 0.46], 0.02, 0.006, 5);
      pon(new T.ConeGeometry(0.045, 0.2, 5).rotateX(s * 1.1).translate(0.8, y + 1.88, s * 0.16));
    }
    hueso([0.5, y + 1.22, 0], [0.82, y + 1.78, 0], 0.2, 0.11, 9); pon(new T.SphereGeometry(0.12, 10, 8).scale(1.15, 1, 0.8).translate(0.87, y + 1.84, 0)); hueso([0.88, y + 1.83, 0], [1.16, y + 1.74, 0], 0.095, 0.055, 8);
    hueso([-0.66, y + 1.2, 0], [-0.78, y + 1.02, 0], 0.05, 0.02, 5); return p;
  } },

  /** Auto estacionado, con la trompa hacia +x. */
  auto: { radio: 0.85, bultos: () => enFila(4.2, 0.9), modelo: ({ color = '#e8e8e6' }: Datos = {}) => {
    const p = new Piezas(), pon = (c: T.ColorRepresentation, w: number, h: number, d: number, x: number, y: number) => p.caja('pintado', w, h, d, x, y, 0, c);
    for (const x of [-1.3, 1.32]) for (const s of [-1, 1]) for (const [r, a, c] of [[0.32, 0.22, '#17181a'], [0.18, 0.24, '#9aa0a4']] as const) p.suma('pintado', new T.CylinderGeometry(r, r, a, 12).rotateX(Math.PI / 2).translate(x, 0.32, s * 0.76), c);
    pon(color, 4.2, 0.55, 1.74, 0, 0.34); pon('#2b3d47', 2.3, 0.5, 1.64, -0.4, 0.89); pon(color, 1.85, 0.09, 1.66, -0.5, 1.39);
    for (const x of [-1.5, -0.45, 0.62]) pon(color, 0.1, 0.5, 1.68, x, 0.89);
    for (const s of [-1, 1]) { p.caja('pintado', 0.05, 0.14, 0.34, -2.11, 0.66, s * 0.62, '#a8231f'); p.caja('pintado', 0.05, 0.13, 0.38, 2.11, 0.64, s * 0.6, '#f4f1dc'); }
    return p;
  } },

  /** Moto estacionada, con el frente hacia +x. */
  moto: { radio: 0.3, bultos: () => enFila(2, 0.35), modelo: ({ color = '#1c1e21' }: Datos = {}) => {
    const p = new Piezas();
    for (const x of [-0.68, 0.68]) p.suma('pintado', new T.TorusGeometry(0.25, 0.07, 6, 14).translate(x, 0.32, 0), '#17181a');
    p.caja('pintado', 0.8, 0.26, 0.22, -0.05, 0.36, 0, '#3a3d40'); p.caja('pintado', 0.5, 0.22, 0.28, 0.15, 0.62, 0, color); p.caja('pintado', 0.6, 0.1, 0.24, -0.38, 0.68, 0, '#17181a');
    viga(p, [0.68, 0.32, 0], [0.42, 0.98, 0], 0.07, 0.07, '#9aa0a4'); p.caja('pintado', 0.06, 0.05, 0.6, 0.4, 0.96, 0, '#2b2e31'); p.caja('pintado', 0.14, 0.16, 0.18, 0.56, 0.74, 0, color);
    return p;
  } },

  /** Carrito de supermercado: canasto de alambre sobre cuatro rueditas. */
  carrito: { radio: 0.35, modelo: ({ color = '#aeb4b8' }: Datos = {}) => {
    const p = new Piezas();
    for (const x of [-0.32, 0.32]) for (const z of [-0.22, 0.22]) { p.caja('pintado', 0.09, 0.09, 0.05, x, 0, z, '#222426'); viga(p, [x, 0.08, z], [x * 1.1, 0.55, z], 0.025, 0.025, color); }
    for (const h of [0.55, 0.72, 0.95]) { for (const z of [-0.25, 0.25]) p.caja('pintado', 0.82, 0.02, 0.02, 0, h, z, color); for (const x of [-0.41, 0.41]) p.caja('pintado', 0.02, 0.02, 0.5, x, h, 0, color); }
    for (let x = -0.41; x < 0.42; x += 0.137) for (const z of [-0.25, 0.25]) p.caja('pintado', 0.012, 0.4, 0.012, x, 0.55, z, color);
    p.caja('pintado', 0.04, 0.035, 0.56, -0.5, 1.02, 0, '#2f6b3f'); for (const z of [-0.25, 0.25]) viga(p, [-0.41, 0.95, z], [-0.5, 1.03, z], 0.02, 0.02, color);
    return p;
  } },

  /** Bolardo de madera, cuadrado y con la cabeza biselada: los de la costanera. */
  'bolardo-madera': { radio: 0.14, modelo: ({ color = '#6e4526', alto = 0.9 }: Datos = {}) => {
    const p = new Piezas(); p.caja('pintado', 0.18, alto + 0.04, 0.18, 0, -0.1, 0, color); p.caja('pintado', 0.2, 0.06, 0.2, 0, alto - 0.14, 0, tono(color, 0.55)); p.caja('pintado', 0.14, 0.05, 0.14, 0, alto - 0.06, 0, tono(color, 1.25));
    return p;
  } },

  /** Farol alto de poste de madera, con un plato chato arriba y dos brazos cortos. */
  'farol-madera': { radio: 0.16, modelo: ({ color = '#8a4e2a', alto = 4.6 }: Datos = {}) => {
    const p = new Piezas(); p.caja('pintado', 0.22, alto + 0.1, 0.22, 0, -0.1, 0, color); p.caja('pintado', 0.3, 0.14, 0.3, 0, 0, 0, tono(color, 0.7));
    for (const s of [-1, 1]) { p.caja('pintado', 0.36, 0.07, 0.07, s * 0.24, alto - 0.55, 0, '#3b3d3c'); p.caja('pintado', 0.2, 0.13, 0.16, s * 0.42, alto - 0.66, 0, '#dcd9cc'); }
    p.suma('pintado', new T.CylinderGeometry(0.55, 0.18, 0.18, 10).translate(0, alto + 0.09, 0), '#57594f'); p.suma('pintado', new T.CylinderGeometry(0.6, 0.6, 0.04, 10).translate(0, alto + 0.2, 0), '#7d7f73'); p.luz(0, alto - 0.68, 0, 9);
    return p;
  } },

  /** Portón de troncos con travesaño, tabla colgada y dos hojas de estacas. `ancho`: entre los postes. */
  'porton-troncos': { radio: 0.3, bultos: ({ ancho = 4.4 }) => [-1, 1].map((s) => [(s * ancho) / 2, 0, 0.3]).concat([-0.6, -0.2, 0.2, 0.6].map((k) => [k * ancho * 0.6, 0, 0.3])), modelo: ({ color = '#8d7a62', fondo = '#7a3f28', ancho = 4.4, alto = 3.7 }: Datos = {}) => {
    const p = new Piezas(), x = ancho / 2;
    for (const s of [-1, 1]) { p.suma('pintado', new T.CylinderGeometry(0.21, 0.27, alto + 0.2, 9).translate(s * x, (alto - 0.2) / 2, 0), color); p.suma('pintado', new T.CylinderGeometry(0.008, 0.008, x * 1.05, 4).rotateZ(s * 0.95).translate(s * x * 0.55, 1.95, 0), '#3f4142'); }
    p.suma('pintado', new T.CylinderGeometry(0.16, 0.19, ancho + 1.1, 9).rotateZ(Math.PI / 2).translate(0, alto + 0.05, 0), tono(color, 1.1));
    for (const s of [-1, 1]) p.caja('pintado', 0.025, 0.3, 0.025, s * ancho * 0.22, alto - 0.42, 0, '#3f4142');
    p.caja('pintado', ancho * 0.58, 0.42, 0.07, 0, alto - 0.82, 0, fondo); for (const h of [-0.82, -0.44]) p.caja('pintado', ancho * 0.6, 0.04, 0.09, 0, alto + h, 0, tono(fondo, 0.7));
    for (let u = -x + 0.36; u < x - 0.3; u += 0.17) { if (Math.abs(u) < 0.08) continue; p.caja('pintado', 0.08, 1.32, 0.04, u, 0.08, 0, fondo); }
    for (const s of [-1, 1]) for (const h of [0.3, 1.14]) p.caja('pintado', x - 0.4, 0.1, 0.07, s * (x / 2 + 0.02), h, 0.05, tono(fondo, 0.8));
    p.caja('pintado', 0.6, 0.2, 0.02, x * 0.45, 1.05, -0.05, '#e8e6de');
    return p;
  } },

  /** Cerco de estacas de madera con sus postes. */
  'cerco-estacas': { radio: 0.1, bultos: ({ largo = 3 }) => enFila(largo, 0.1), modelo: ({ color = '#7a3f28', largo = 3, alto = 1.35 }: Datos = {}) => {
    const p = new Piezas(), n = Math.max(1, Math.round(largo / 0.17));
    for (let i = 0; i <= n; i++) p.caja('pintado', 0.08, alto, 0.035, -largo / 2 + (i * largo) / n, 0.05, 0, tono(color, 0.9 + 0.2 * azarDe(i, 3)));
    for (const s of [-1, 1]) p.caja('pintado', 0.12, alto + 0.25, 0.12, (s * largo) / 2, -0.1, 0.06, tono(color, 0.7));
    for (const h of [0.3, alto - 0.2]) p.caja('pintado', largo, 0.09, 0.06, 0, h, 0.05, tono(color, 0.75));
    return p;
  } },

  /** Tapia baja de piedra clara irregular, con tapa y placas oscuras. */
  'tapia-piedra': { radio: 0.3, bultos: ({ largo = 3.2 }) => enFila(largo, 0.3), modelo: ({ color = '#c9c2b2', largo = 3.2, alto = 1.55 }: Datos = {}) => {
    const p = new Piezas(); p.caja('pintado', largo, alto + 0.1, 0.45, 0, -0.1, 0, tono(color, 0.78));
    const filas = 6, h = alto / filas; for (let j = 0, k = 0; j < filas; j++) for (let u = -largo / 2 + 0.01; u < largo / 2 - 0.08; k++) { const w = Math.min(0.22 + 0.34 * azarDe(k, 7), largo / 2 - 0.01 - u); p.caja('pintado', w - 0.035, h - 0.035, 0.5, u + w / 2, j * h + 0.02, 0, tono(color, 0.86 + 0.28 * azarDe(k, 11))); u += w; }
    p.caja('pintado', largo + 0.14, 0.1, 0.6, 0, alto, 0, '#77825f');
    for (const [u, y, w, q] of [[0.08, 0.6, 0.42, 0.36], [-0.3, 0.6, 0.5, 0.28], [-0.42, 0.98, 0.22, 0.3]]) p.caja('pintado', w, q, 0.04, u * largo, y, -0.26, '#2c2b28');
    return p;
  } },

  /** Casilla de tablas con techo de chapa a dos aguas (puesto o garita). */
  'casilla-madera': { radio: 0.4, bultos: ({ ancho = 2.6, hondo = 2.2 }) => [-1, 1].flatMap((s) => [-1, 1].map((t) => [(s * (ancho - 0.8)) / 2, (t * (hondo - 0.8)) / 2, 0.5])), modelo: ({ color = '#6b4630', fondo = '#6c6a63', ancho = 2.6, hondo = 2.2 }: Datos = {}) => {
    const p = new Piezas(), alto = 2.15, sube = 0.55; p.caja('pintado', ancho, alto + 0.1, hondo, 0, -0.1, 0, color);
    for (let u = -ancho / 2 + 0.16; u < ancho / 2; u += 0.22) p.caja('pintado', 0.03, alto, hondo + 0.02, u, 0, 0, tono(color, 0.75));
    for (const s of [-1, 1]) {
      const media = hondo / 2 + 0.3, falda = Math.hypot(media, (media * sube) / (hondo / 2)), ang = Math.atan(sube / (hondo / 2));
      p.suma('pintado', new T.BoxGeometry(ancho + 0.4, 0.06, falda).rotateX(s * ang).translate(0, alto + sube - (media * sube) / hondo + 0.05, (s * media) / 2), fondo);
      for (let u = -ancho / 2; u <= ancho / 2; u += 0.3) p.suma('pintado', new T.BoxGeometry(0.06, 0.04, falda).rotateX(s * ang).translate(u, alto + sube - (media * sube) / hondo + 0.09, (s * media) / 2), tono(fondo, 0.8));
    }
    p.suma('pintado', new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-hondo / 2, 0), new T.Vector2(hondo / 2, 0), new T.Vector2(0, sube)]), { depth: ancho - 0.02, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-ancho / 2 + 0.01, alto, 0), tono(color, 0.9));
    p.caja('pintado', ancho * 0.55, 0.8, 0.04, -ancho * 0.1, 1.0, -hondo / 2 - 0.01, '#241a12'); p.caja('pintado', ancho * 0.65, 0.07, 0.24, -ancho * 0.1, 0.95, -hondo / 2 - 0.1, tono(color, 1.2));
    return p;
  } },

  /** Banco de tablas anaranjadas, el de la costanera. Frente hacia -z. */
  'banco-costanera': { radio: 0.8, modelo: () => {
    const p = new Piezas(); for (const s of [-1, 1]) { p.caja('pintado', 0.08, 0.5, 0.46, s * 0.75, -0.08, 0, 0x4a3524); p.caja('pintado', 0.08, 0.5, 0.08, s * 0.75, 0.4, 0.2, 0x4a3524); }
    for (const z of [-0.15, 0, 0.15]) p.caja('pintado', 1.85, 0.05, 0.13, 0, 0.42, z, 0xb8692e); for (const y of [0.58, 0.75]) p.caja('pintado', 1.85, 0.13, 0.05, 0, y, 0.22, 0xb8692e); return p;
  } },
  /** Contenedor de residuos grande, con tapa y cuatro ruedas. */
  contenedor: { radio: 0.35, bultos: () => enFila(1.2, 0.45), modelo: ({ color = '#2f6b3c' }: Datos = {}) => {
    const p = new Piezas(); p.caja('pintado', 1.3, 0.85, 0.85, 0, 0.24, 0, color); p.caja('pintado', 1.38, 0.08, 0.93, 0, 1.08, 0, tono(color, 0.8));
    p.suma('pintado', new T.CylinderGeometry(0.47, 0.47, 1.34, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.4, 1).translate(0, 1.15, 0), tono(color, 1.1));
    for (const s of [-1, 1]) for (const t of [-1, 1]) p.suma('pintado', new T.CylinderGeometry(0.12, 0.12, 0.08, 9).rotateZ(Math.PI / 2).translate(s * 0.55, 0.12, t * 0.33), '#1d1d1d');
    for (const s of [-1, 1]) p.caja('pintado', 0.06, 0.7, 0.04, s * 0.4, 0.3, -0.44, tono(color, 0.75));
    return p;
  } },

  /** Estación solar: dos columnas, termotanque y paneles inclinados arriba, banco y cartel. */
  'estacion-solar': { radio: 0.2, bultos: () => [[-0.9, 0, 0.25], [0, 0, 0.3], [0.9, 0, 0.25]], modelo: ({ color = '#2c3033', fondo = '#a5622f' }: Datos = {}) => {
    const p = new Piezas();
    for (const s of [-1, 1]) { p.caja('pintado', 0.34, 2.45, 0.2, s * 0.9, -0.1, 0, color); p.caja('pintado', 0.22, 1.7, 0.22, s * 0.9, 0.45, 0, fondo); }
    p.caja('pintado', 1.6, 0.07, 0.42, 0, 0.45, 0, fondo); p.caja('pintado', 1.6, 0.4, 0.06, 0, 0.75, 0.18, fondo); p.caja('pintado', 2.4, 0.1, 0.5, 0, 2.35, 0, '#9aa0a3');
    for (const [s, c] of [[-1, '#c9cdd0'], [1, '#27364f']] as const) { p.suma('pintado', new T.BoxGeometry(1.15, 0.06, 1.35).rotateX(-0.6).translate(s * 0.66, 2.9, -0.1), c); p.caja('pintado', 0.06, 0.75, 0.06, s * 1.1, 2.4, 0.3, '#9aa0a3'); for (const u of [-0.29, 0, 0.29]) p.suma('pintado', new T.BoxGeometry(0.015, 0.07, 1.35).rotateX(-0.6).translate(s * 0.66 + u, 2.904, -0.103), '#e6e8ea'); }
    p.suma('pintado', new T.CylinderGeometry(0.21, 0.21, 1.3, 12).rotateZ(Math.PI / 2).translate(-0.66, 3.4, 0.35), '#d8dcdd');
    p.caja('pintado', 1.9, 0.34, 0.05, 0.85, 2.08, -0.3, '#eef0ec'); letrero(p, 'ESTACION SOLAR', 1.65, 0.2, 2.25, -0.33, '#1d4f43');
    return p;
  } },

  /** Camioneta doble cabina estacionada, con la trompa hacia +x. `texto`: letras comunes en las puertas. */
  camioneta: { radio: 0.9, bultos: () => enFila(5, 0.95), modelo: ({ color = '#eceeed', texto }: Datos = {}) => {
    const p = new Piezas(), pon = (c: T.ColorRepresentation, w: number, h: number, d: number, x: number, y: number) => p.caja('pintado', w, h, d, x, y, 0, c);
    ruedas(p, [-1.65, 1.6], 0.38, 1.86);
    pon(color, 5.1, 0.55, 1.86, 0, 0.45); pon(color, 2.1, 0.75, 1.82, 0.15, 1); pon(0x2b3d47, 1.9, 0.48, 1.85, 0.15, 1.18); pon(color, 0.08, 0.48, 1.86, 0.1, 1.18);
    pon(color, 1.25, 0.15, 1.84, 1.9, 1); pon(tono(color, 0.9), 1.65, 0.35, 1.86, -1.7, 1); pon(0x33373c, 1.45, 0.03, 1.66, -1.7, 1.35);
    pon(0x2d3033, 0.14, 0.25, 1.9, 2.58, 0.45); pon(0x2d3033, 0.14, 0.2, 1.9, -2.58, 0.45);
    for (const s of [-1, 1]) { p.caja('pintado', 0.06, 0.16, 0.3, -2.56, 0.8, s * 0.72, 0xa8231f); p.caja('pintado', 0.06, 0.16, 0.34, 2.56, 0.78, s * 0.66, 0xf4f1dc); if (texto) costados(p, texto, 0.34, 0.2, 0.5, 0.78, s * 0.945, '#1b62ad'); }
    return p;
  } },

  /** Camión blindado de caudales: caja alta y cabina corta, con la trompa hacia +x. */
  'camion-blindado': { radio: 1.2, bultos: () => enFila(5.6, 1.15), modelo: ({ color = '#eceeed', texto }: Datos = {}) => {
    const p = new Piezas(), pon = (c: T.ColorRepresentation, w: number, h: number, d: number, x: number, y: number, z = 0) => p.caja('pintado', w, h, d, x, y, z, c);
    ruedas(p, [-1.6, 1.85], 0.46, 2.2);
    pon(0x2d3033, 5.5, 0.25, 1.8, 0, 0.5); pon(color, 3.9, 2.05, 2.3, -0.85, 0.72); pon(color, 1.55, 1.55, 2.2, 1.95, 0.72); pon(0x2b3d47, 0.05, 0.55, 1.9, 2.72, 1.6); pon(tono(color, 0.92), 3.5, 0.14, 2, -0.85, 2.77);
    for (const s of [-1, 1]) { pon(0x2b3d47, 0.7, 0.5, 0.03, 1.95, 1.65, s * 1.11); pon(0x2b3d47, 0.45, 0.3, 0.03, -0.1, 2.05, s * 1.16); pon(tono(color, 0.8), 0.04, 1.7, 0.04, -1.35, 0.85, s * 1.16); if (texto) costados(p, texto, 0.55, 0.36, -1.9, 1.75, s * 1.17, '#1b62ad'); }
    pon(tono(color, 0.8), 0.03, 1.8, 0.05, -2.82, 0.85); pon(0x2b3d47, 0.03, 0.28, 0.4, -2.82, 1.95, 0.55); for (const s of [-1, 1]) pon(0xa8231f, 0.05, 0.18, 0.28, -2.81, 0.8, s * 0.92);
    if (texto) { const q = new Piezas(); letrero(q, texto, 1.1, 0.42, 0, 0, '#1b62ad'); for (const [m, g] of q.juntas()) p.suma(m, g.rotateY(-Math.PI / 2).translate(-2.84, 2.45, 0), '#1b62ad'); }
    return p;
  } },

  /** Bicicleta de montaña parada, con la rueda de adelante hacia -x. */
  bicicleta: { radio: 0.25, bultos: () => enFila(1.7, 0.2), modelo: ({ color = '#eceeed', fondo = '#e2a21f' }: Datos = {}) => {
    const p = new Piezas(), R = 0.33, atras: P3 = [0.54, R, 0], adel: P3 = [-0.56, R, 0], caja: P3 = [0.1, 0.3, 0], asiento: P3 = [0.26, 0.82, 0], tubo: P3 = [-0.34, 0.8, 0];
    for (const [x] of [atras, adel]) {
      p.suma('pintado', new T.TorusGeometry(R, 0.028, 6, 24).translate(x, R, 0), 0x17181a); p.suma('pintado', new T.TorusGeometry(R - 0.045, 0.01, 4, 24).translate(x, R, 0), 0x9aa0a4);
      for (let i = 0; i < 6; i++) p.suma('pintado', new T.BoxGeometry(0.006, 2 * (R - 0.05), 0.006).rotateZ((i * Math.PI) / 6).translate(x, R, 0), 0xb9bdc0);
    }
    for (const [a, b] of [[caja, asiento], [caja, tubo], [asiento, tubo]]) viga(p, a, b, 0.04, 0.045, color);
    viga(p, caja, atras, 0.03, 0.03, color); viga(p, asiento, atras, 0.03, 0.03, color); viga(p, tubo, adel, 0.035, 0.04, fondo); viga(p, tubo, [-0.3, 0.98, 0], 0.03, 0.03, '#26282a');
    viga(p, [-0.3, 0.98, -0.3], [-0.3, 0.98, 0.3], 0.025, 0.025, '#26282a'); viga(p, asiento, [0.3, 0.93, 0], 0.025, 0.025, '#9aa0a4'); p.caja('pintado', 0.26, 0.05, 0.12, 0.3, 0.92, 0, 0x1d1e20);
    p.suma('pintado', new T.TorusGeometry(0.09, 0.012, 4, 16).translate(caja[0], caja[1], 0.04), 0x2b2d2f);
    return p;
  } },
};
