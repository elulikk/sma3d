import { Mapa } from './normales';

/**
 * Asfalto de cerca (texturas de herramientas/textura_asfalto.py): piedritas, parches, grietas selladas, manchas de aceite y desgaste.
 * Dónde pisan las ruedas, dónde se estaciona y dónde hay parches lo pinta vias.ts. Existe solo con el relieve prendido.
 */
export const GRANO = new Mapa('asfalto-n.jpg'), MARCAS = new Mapa('asfalto-m.jpg');
export const pedirAsfalto = (version: string) => { GRANO.pedir(version); MARCAS.pedir(version); };
export const ASFALTO_U = { tAsf: GRANO.textura, tAsfM: MARCAS.textura, cuantoA: GRANO.cuanto, cuantoM: MARCAS.cuanto };

/** GLSL, para usar también en cordones y sendas: grano (xy, inclinación; z, claridad: 1 = igual). `giro` cambia la muestra para que no se repita. */
export const GRANO_GLSL = `
  #ifdef CON_RELIEVE
  uniform sampler2D tAsf; uniform float cuantoA;
  vec3 granoDe(vec2 u, vec2 dx, vec2 dy) { vec3 t = textureGrad(tAsf, u, dx, dy).xyz; return vec3(t.xy * 2. - 1., t.z * 2.); }
  #endif`;
export const ASFALTO = `${GRANO_GLSL}
  #ifdef CON_RELIEVE
  uniform sampler2D tAsfM; uniform float cuantoM;
  // calle: lo que pinta vias.ts. g1 y g2: ruido de 7 y de 61 m
  void asfalto(inout vec3 c, inout vec3 n, vec2 p, float dist, vec3 calle, vec3 g1, vec3 g2) {
    vec2 u = p / 2., ux = dFdx(u), uy = dFdy(u), m = p / 14. + g2.xy * .03, mx = dFdx(m), my = dFdy(m); float ab = fwidth(calle.b);
    float k = smoothstep(.5, .85, calle.r) * cuantoA * (1. - smoothstep(35., 80., dist));
    if (k < .01) return;
    vec3 g = granoDe(u, ux, uy), marca = textureGrad(tAsfM, m, mx, my).rgb * cuantoM; float cerca = 1. - smoothstep(18., 45., dist);
    float hormigon = smoothstep(.55, .7, calle.g); // en el hormigón, c ya trae el color y las juntas (terreno.ts), y verde y azul no son desgaste
    float parche = smoothstep(.62 - ab, .62 + ab, calle.b) * (1. - hormigon), borde = (1. - smoothstep(.0, .14 + ab, abs(calle.b - .62))) * step(.4, calle.b) * (1. - hormigon);
    float pisan = min(1., calle.g / .42) * (1. - parche) * (1. - hormigon), estaciona = smoothstep(.12, .28, calle.b) * (1. - smoothstep(.32, .45, calle.b)) * (1. - hormigon);
    float fin = mix(1.02, .83, smoothstep(.5, .62, g2.r)), brea = smoothstep(fin, fin + .06, marca.r) * (1. - parche); // se afina hasta terminar
    fin = mix(1.05, .74, smoothstep(.57, .74, g2.b * .6 + g1.g * .4)); float fisura = smoothstep(fin, fin + .2, marca.b) * (1. - parche) * cerca;
    float aceite = marca.g * (estaciona * .85 + .12) * (1. - parche);
    float liso = max(brea, max(pisan * .45, aceite * .5));                 // lo pulido y lo tapado pierden el grano
    vec3 base = mix(vec3(.135, .135, .14), c, hormigon) * (1. + (g1.r - .5) * .16 + (g2.g - .5) * mix(.5, .2, hormigon));
    base *= 1. + pisan * .16 - estaciona * .07; base = mix(base, vec3(.075, .076, .081) * (1. + (g1.g - .5) * .2), parche);
    base *= mix(1., g.z, mix(1.25, .55, liso) * mix(1., .75, parche) * (1. - hormigon * .45));
    float tramo = smoothstep(.42, .62, g2.b); // selladas y fisuras solo por tramos, y sin negro pleno: que no se note el mosaico
    base = mix(base, vec3(.11, .108, .106), max(brea * .6, borde * .4) * tramo); base *= (1. - aceite * .5) * (1. - fisura * .2 * (.3 + .7 * tramo));
    c = mix(c, base, k);
    n = normalize(n + vec3(g.x, 0., g.y) * k * cerca * mix(.75, .15, liso));
  }
  #else
  #define asfalto(c, n, p, dist, calle, g1, g2)
  #endif`;

/** Para cada vértice del cordón (ternas este, norte, altura): metros a lo largo, metros hasta el canto, y hacia dónde mira la otra cara, para redondearlo. */
export function cantos(v: number[]): Float32Array {
  const n = v.length / 9, s = new Float32Array((v.length / 3) * 4), lados: { x: number; y: number; dx: number; dy: number; l: number; z: number }[] = [], tapas: number[] = [];
  const grilla = new Map<string, number[]>(), casilla = (x: number, y: number) => `${Math.floor(x / 2)},${Math.floor(y / 2)}`;
  for (let t = 0; t < n; t++) {
    const o = t * 9, abajo = (v[o + 3] - v[o]) * (v[o + 7] - v[o + 1]) - (v[o + 6] - v[o]) * (v[o + 4] - v[o + 1]); // área vista desde arriba
    let l = 0, a = 0, b = 0; for (const [i, j] of [[0, 3], [3, 6], [6, 0]]) { const w = Math.hypot(v[o + j] - v[o + i], v[o + j + 1] - v[o + i + 1]); if (w > l) { l = w; a = i; b = j; } }
    if (Math.abs(abajo) > l * 1e-3 || l < 1e-3) { tapas.push(t); continue; }
    let dx = (v[o + b] - v[o + a]) / l, dy = (v[o + b + 1] - v[o + a + 1]) / l; if (dx < 0 || (dx === 0 && dy < 0)) { dx = -dx; dy = -dy; }
    const z = Math.max(v[o + 2], v[o + 5], v[o + 8]), k = lados.push({ x: v[o + a], y: v[o + a + 1], dx: v[o + b] - v[o + a], dy: v[o + b + 1] - v[o + a + 1], l, z }) - 1;
    for (const i of [0, 3, 6]) { const q = (o + i) / 3 * 4; s[q] = v[o + i] * dx + v[o + i + 1] * dy; s[q + 1] = z - v[o + i + 2]; s[q + 3] = 0; }
    for (let e = 0; e <= Math.ceil(l); e++) { const c = casilla(v[o + a] + (lados[k].dx * e) / Math.ceil(l), v[o + a + 1] + (lados[k].dy * e) / Math.ceil(l)), g = grilla.get(c); g ? g.at(-1) !== k && g.push(k) : grilla.set(c, [k]); }
  }
  for (const t of tapas) { // la cara de arriba toma el lado más cercano a su centro
    const o = t * 9, x = (v[o] + v[o + 3] + v[o + 6]) / 3, y = (v[o + 1] + v[o + 4] + v[o + 7]) / 3; let mejor = 9, m = lados[0];
    for (const i of [-2, 0, 2]) for (const j of [-2, 0, 2]) for (const k of grilla.get(casilla(x + i, y + j)) ?? []) {
      const q = lados[k], u = Math.max(0, Math.min(1, ((x - q.x) * q.dx + (y - q.y) * q.dy) / (q.l * q.l))), d = Math.hypot(q.x + q.dx * u - x, q.y + q.dy * u - y);
      if (d < mejor) { mejor = d; m = q; }
    }
    if (mejor > 2) { for (const i of [0, 1, 2]) s[(t * 3 + i) * 4 + 1] = 1; continue; } // lejos de la calle: sin canto
    let dx = m.dx / m.l, dy = m.dy / m.l; if (dx < 0 || (dx === 0 && dy < 0)) { dx = -dx; dy = -dy; }
    const lado = Math.sign((x - m.x) * -dy + (y - m.y) * dx) || 1;
    for (const i of [0, 3, 6]) { const q = (o + i) / 3 * 4; s[q] = v[o + i] * dx + v[o + i + 1] * dy; s[q + 1] = Math.max(0, ((v[o + i] - m.x) * -dy + (v[o + i + 1] - m.y) * dx) * lado); s[q + 2] = dy * lado; s[q + 3] = dx * lado; }
  }
  return s;
}

/** GLSL del cordón de hormigón: piezas de un metro con junta, canto redondeado y saltado, y goma de las ruedas contra la calle. `c`: el color liso. */
export const CORDON = `${GRANO_GLSL}
  #ifdef CON_RELIEVE
  varying vec4 vCanto; vec3 desvioN;
  void cordon(inout vec3 c, vec3 p, float dist, vec3 g) {
    desvioN = vec3(0.); float k = cuantoA * (1. - smoothstep(25., 60., dist)); bool frente = dot(vCanto.zw, vCanto.zw) < .1;
    vec2 u = vec2(vCanto.x, vCanto.y + (frente ? .5 : 0.)) / 1.3, dx = dFdx(u), dy = dFdy(u); float s = vCanto.x + .5, as = fwidth(vCanto.x);
    if (k < .01) return;
    vec3 t = granoDe(u, dx, dy); float pieza = fract(sin(floor(s) * 12.9898) * 43758.5453), j = abs(fract(s) - .5), d = vCanto.y;
    float junta = smoothstep(.494 - as, .497, j) * (1. - smoothstep(.02, .3, as)), roto = smoothstep(.004, .03, d + (g.r - .5) * .05 + (t.z - 1.) * .02 + (.5 - pieza) * .012 - smoothstep(.44, .5, j) * .014);
    float goma = frente ? smoothstep(.02, .1, d) * smoothstep(.45, .7, g.g) : 0.;
    vec3 b = c * (.94 + pieza * .09) * mix(1., t.z, .45);
    b = mix(b * vec3(.8, .79, .77), b, roto); b *= (1. - junta * .35) * (1. - goma * .3) * (frente ? 1. - smoothstep(.09, .17, d) * .35 : 1.); // y mugre abajo
    c = mix(c, b, k);
    desvioN = k * ((frente ? vec3(0., 1., 0.) : vec3(vCanto.z, 0., vCanto.w)) * (1. - smoothstep(0., .03, d)) * .8 + vec3(t.x, 0., t.y) * .3);
  }
  #endif`;
