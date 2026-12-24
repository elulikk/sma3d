import * as T from 'three';

export const SOL = new T.Vector3(-0.55, 0.62, -0.56).normalize(); // tarde de verano: el sol al noroeste
export const BRUMA = new T.Color(0xa9c1cc); // la de `baja`

/**
 * El cielo de los niveles `media` y `alta`: una sola función, escrita dos veces. En GLSL la usan el cielo, la bruma y los reflejos; en TypeScript,
 * la luz ambiente. Si se toca una hay que tocar la otra (test/render.test.ts compara los números de las dos).
 */
export const CIELO = {
  horizonte: [0.41, 0.55, 0.66], cenit: [0.052, 0.17, 0.37], caida: 3.4,
  halo: [1, 0.8, 0.55], // el resplandor alrededor del sol
};
const f = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n)), v3 = (a: number[]) => `vec3(${a.map(f).join(', ')})`;
export const SOL_GLSL = v3(SOL.toArray());

/** Color del cielo despejado, sin el disco del sol ni nubes. `v` de largo 1; abajo del horizonte sigue el color del horizonte. */
export const CIELO_GLSL = `
  uniform vec4 climA; // ver clima.ts: nublado, lluvia, mojado, charcos
  // Cielo tapado: gris parejo, apenas más claro arriba
  vec3 climGris(vec3 v){ return vec3(.47, .52, .575) * (.74 + .4 * max(v.y, 0.)) * (1. - .34 * climA.y); }
  vec3 luzFondo(vec3 v){
    float y = max(v.y, 0.), s = dot(v, ${SOL_GLSL}), h = exp(-y * ${f(CIELO.caida)}), m = max(s, 0.);
    vec3 c = mix(${v3(CIELO.cenit)}, ${v3(CIELO.horizonte)}, h) * (.86 + .14 * s * s);
    c += ${v3(CIELO.halo)} * (pow(m, 6.) * .1 + pow(m, 40.) * .16) * (.55 + .45 * h);
    return climA.x > 0. ? mix(c, climGris(v), climA.x) : c;
  }`;
export function cieloBase(x: number, y: number, z: number): [number, number, number] {
  const s = x * SOL.x + y * SOL.y + z * SOL.z, h = Math.exp(-Math.max(y, 0) * CIELO.caida), m = Math.max(s, 0), b = (m ** 6 * 0.1 + m ** 40 * 0.16) * (0.55 + 0.45 * h);
  return [0, 1, 2].map((i) => (CIELO.cenit[i] + (CIELO.horizonte[i] - CIELO.cenit[i]) * h) * (0.86 + 0.14 * s * s) + CIELO.halo[i] * b) as [number, number, number];
}

const NUBES = 0.32; // parte del cielo tapada por nubes, que aclaran la sombra
const SUELO = [0.36, 0.315, 0.235]; // lo que devuelven el piso y las paredes de enfrente, con más de un rebote: sin esto la madera en sombra queda negra

/**
 * Luz que llega de cada lado, sin la directa del sol, en nueve números por color (armónicos esféricos): arriba el cielo, más claro y cálido
 * hacia el sol, y abajo el piso asoleado que rebota tibio. `sol`: color × intensidad de la luz directa.
 */
export function luzDelCielo(sol: T.Color): T.SphericalHarmonics3 {
  const sh = new T.SphericalHarmonics3(), base: number[] = [], d = new T.Vector3(), N = 4096, w = (4 * Math.PI) / N;
  const rebote = [0, 0, 0], abajo: T.Vector3[] = [], sumar = (c: number[]) => { T.SphericalHarmonics3.getBasisAt(d, base); for (let k = 0; k < 9; k++) sh.coefficients[k].add(new T.Vector3(...c).multiplyScalar(base[k] * w)); };
  for (let i = 0; i < N; i++) { // puntos parejos sobre la esfera (espiral de Fibonacci)
    const y = 1 - (2 * i + 1) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963229728653; d.set(Math.cos(a) * r, y, Math.sin(a) * r);
    if (y < 0) { abajo.push(d.clone()); continue; }
    const c = cieloBase(d.x, d.y, d.z).map((v, k) => v + ([0.8, 0.82, 0.86][k] - v) * NUBES);
    sumar(c); c.forEach((v, k) => (rebote[k] += v * y * w));
  }
  const piso = sol.toArray().map((s, k) => ((s * SOL.y + rebote[k]) * SUELO[k]) / Math.PI);
  for (const v of abajo) { d.copy(v); sumar(piso); }
  return sh;
}

/** Esa misma luz como cuenta fija para el sombreador: cuánta llega a una cara que mira hacia `n` (en ejes del mundo). */
export function luzGLSL({ coefficients: c }: T.SphericalHarmonics3) {
  const v = (k: number, por: number) => v3(c[k].toArray().map((x) => +(x * por).toFixed(5)));
  return `
  vec3 luzCielo(vec3 n){
    return max(vec3(0.), ${v(0, 0.886227)} + ${v(1, 1.023328)} * n.y + ${v(2, 1.023328)} * n.z + ${v(3, 1.023328)} * n.x + ${v(4, 0.858086)} * (n.x * n.y) + ${v(5, 0.858086)} * (n.y * n.z)
      + ${v(6, 0.743125)} * (n.z * n.z - .33333) + ${v(7, 0.858086)} * (n.x * n.z) + ${v(8, 0.429043)} * (n.x * n.x - n.y * n.y));
  }`;
}

/**
 * Bruma con profundidad y altura, igual para todos los materiales: más espesa en el valle que en las cumbres, se come primero el azul de lo
 * que está lejos y le suma el color que tiene el cielo en esa dirección (tibio hacia el sol, celeste a sus espaldas).
 */
export const AIRE_GLSL = `${CIELO_GLSL}
  // \`ojo\`: altura del que mira; \`rayo\`: de ahí al punto, en metros. Devuelve cuánto pasa de cada color.
  vec3 luzPasaAire(float ojo, vec3 rayo){
    float d = length(rayo), k = rayo.y / 1100., capa = exp(-max(ojo - 640., -200.) / 1100.) * (abs(k) < .001 ? 1. : (1. - exp(-k)) / k);
    float lejos = d / 27000.; // cerca del borde del mapa se cierra
    float gris = 0.;
    if (climA.x > 0.) gris = d * (climA.x * climA.x * 5e-5 + climA.y * 4.2e-4) + min(d, 1600.) * .0035 * smoothstep(230., 620., ojo + rayo.y - 640.) * smoothstep(.55, 1., climA.x) * (.3 + .7 * climA.y); // y las nubes bajas se comen los cerros
    return exp(-(d * capa * vec3(1.15, 1.6, 2.5) * 1e-5 + lejos * lejos * lejos + gris));
  }
  vec3 luzAire(vec3 c, float ojo, vec3 rayo){
    vec3 v = normalize(rayo); v.y = clamp(v.y, .015, mix(.12, .6, climA.x));
    return mix(luzFondo(normalize(v)) * .96, c, luzPasaAire(ojo, rayo));
  }`;

/** Nubes de buen tiempo: una capa de 90 m de espesor recorrida en \`N\` pasos, con la base pareja, la cresta despareja y el lado del sol más claro. */
export const NUBES_GLSL = `
  float luzMasa(vec2 p, float h, float m){ // \`m\`: metros que abarca un píxel a esa distancia
    float n = textureLod(tRui, p / 14000., log2(m / 55.)).r * .64 + textureLod(tRui, p.yx / 4300. + .31, log2(m / 17.)).g * .25 + textureLod(tRui, p / 1300. + .7, log2(m / 5.)).b * .11;
    return clamp((n - .56 + climA.x * .2 - h * h * .09) * 8., 0., 1.);
  }
  vec4 luzNubes(vec3 v, int N, float t, float azar){
    float y = max(v.y, 0.) + .045; vec4 r = vec4(0.); vec2 corre = vec2(t * 7., t * 4.), alSol = ${SOL_GLSL}.xz / ${SOL_GLSL}.y;
    float s = max(dot(v, ${SOL_GLSL}), 0.), m = 2.2 / (y * y);
    for (int i = 0; i < N; i++) {
      float h = (float(i) + azar) / float(N); vec2 p = v.xz / y * (1500. + h * 90.) + corre;
      float d = luzMasa(p, h, m); if (d <= 0.) continue;
      float a = 1. - exp(-d * 9. / float(N)), sombra = luzMasa(p + alSol * 130., min(1., h + .3), m) + luzMasa(p + alSol * 330., min(1., h + .75), m) * .6;
      vec3 c = mix(vec3(.4, .48, .6), vec3(1.5, 1.42, 1.3), exp(-sombra * 1.7) * (.55 + .45 * h)) + vec3(1., .85, .65) * pow(s, 24.) * (1. - d) * 1.2;
      r += vec4(c * a, a) * (1. - r.a);
    }
    float lejos = 1. - exp(-length(v.xz / y) * .075); r.rgb = mix(r.rgb, luzFondo(v) * r.a, lejos); // a lo lejos se funden con el horizonte
    // Hilachas altas
    vec2 q = v.xz / (y + .05); float alta = textureLod(tRui, vec2(q.x * .9 + q.y * .3, q.y * .16 - q.x * .05) * .32 + t * 2e-5, 0.).g * .6 + textureLod(tRui, q.yx * vec2(.13, .5) + .2, 0.).r * .4;
    float w = smoothstep(.5, .85, alta) * .4 * (1. - r.a) * smoothstep(.03, .3, v.y);
    return (r + vec4(vec3(.95, .98, 1.02) * w, w)) * smoothstep(.0, .06, v.y);
  }
  // La capa baja y despareja de los días grises
  vec3 climCapa(vec3 v, float t){
    vec2 q = v.xz / (max(v.y, 0.) + .16); float n = textureLod(tRui, q * .045 + t * vec2(.0011, .0006), 0.).r * .6 + textureLod(tRui, q.yx * .13 + t * vec2(.0017, .001), 0.).g * .4;
    return climGris(v) * (1. + (n - .5) * .75 * smoothstep(.02, .3, v.y));
  }`;
