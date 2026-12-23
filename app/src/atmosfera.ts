import * as T from 'three';
import { SOL } from './ambiente';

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
  vec3 cieloBase(vec3 v){
    float y = max(v.y, 0.), s = dot(v, ${SOL_GLSL}), h = exp(-y * ${f(CIELO.caida)}), m = max(s, 0.);
    vec3 c = mix(${v3(CIELO.cenit)}, ${v3(CIELO.horizonte)}, h) * (.86 + .14 * s * s);
    return c + ${v3(CIELO.halo)} * (pow(m, 6.) * .1 + pow(m, 40.) * .16) * (.55 + .45 * h);
  }`;
export function cieloBase(x: number, y: number, z: number): [number, number, number] {
  const s = x * SOL.x + y * SOL.y + z * SOL.z, h = Math.exp(-Math.max(y, 0) * CIELO.caida), m = Math.max(s, 0), b = (m ** 6 * 0.1 + m ** 40 * 0.16) * (0.55 + 0.45 * h);
  return [0, 1, 2].map((i) => (CIELO.cenit[i] + (CIELO.horizonte[i] - CIELO.cenit[i]) * h) * (0.86 + 0.14 * s * s) + CIELO.halo[i] * b) as [number, number, number];
}

const NUBES = 0.32; // parte del cielo tapada por nubes, que aclaran la sombra
const SUELO = [0.2, 0.175, 0.125]; // lo que devuelve en promedio el piso: pasto, tierra y vereda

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
