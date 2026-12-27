import * as T from 'three';

/**
 * Un solo viento para todo: árboles, arbustos, pasto y lago leen los mismos números, así una ráfaga cruza la plaza y mueve todo a su paso.
 * `fuerza` 1 = brisa normal; 0 = quieto; con lluvia pasa de 2. En los sombreadores, sus nombres empiezan con `vien`.
 */
export const VIENTO_U = {
  vienA: { value: new T.Vector4(1, 0, 0, 0) }, // hacia dónde va (este, sur), fuerza, y el reloj de lo que tiembla
  vienB: { value: new T.Vector4() }, // metros que llevan corridos las ráfagas (este, sur), el reloj de las ramas, y si se mueven también las sombras
};
const RUMBO = Math.atan2(0.35, 1); // del oeste: entra por el lago

/** Ráfagas: manchas de unos 80 m que viajan con el viento, de 0 a 1. La misma cuenta en `rafaga` y en GLSL. */
const ONDAS = { a: [0.061, 0.037], b: [-0.019, 0.043], c: [0.13, -0.09] };
const v2 = (a: number[]) => `vec2(${a.join(', ')})`;
export const VIENTO_GLSL = `
  uniform vec4 vienA, vienB;
  float vienRafaga(vec2 p) { vec2 q = p - vienB.xy; return clamp(.42 + .4 * sin(dot(q, ${v2(ONDAS.a)}) + 1.3 * sin(dot(q, ${v2(ONDAS.b)}))) + .18 * sin(dot(q, ${v2(ONDAS.c)})), 0., 1.); }
  // Cuánto se dobla a \`h\` metros del piso algo que se dobla \`cede\` (1 = árbol común): nada al pie, y cada vez más hacia arriba
  float vienDobla(float h, float cede) { h = max(h, 0.); return cede * .032 * h * h / (h + 6.); }
  // Hacia dónde se va ese algo ahora: se inclina con la ráfaga y se hamaca
  vec2 vienVa(vec2 pie, float azar) {
    float r = vienRafaga(pie), s = vienB.z + azar; vec2 d = vienA.xy;
    return vienA.z * (d * (r * 1.1 + (.16 + .34 * r) * sin(s * 1.6)) + vec2(-d.y, d.x) * (.1 + .22 * r) * sin(s * 1.13 + 1.7));
  }`;

/** Cómo es cada especie: cuánto cede el árbol entero, cuánto cabecean las ramas y cuánto tiemblan las hojas. */
export const ESPECIES: Record<string, [cede: number, rama: number, hoja: number]> = {
  lenga: [1, 1, 1], coihue: [0.7, 1, 0.8], nire: [1.1, 1, 1], pino: [0.8, 0.8, 0.4], ornamental: [1, 1, 1], alamo: [1.6, 0.5, 2.6], conifera: [0.6, 0.6, 0.35], araucaria: [0.18, 0.22, 0.12], maiten: [0.7, 1.2, 0.9], abedul: [1.4, 0.9, 2.4],
};
export const especie = (n: string) => new T.Vector3(...(ESPECIES[n] ?? [1, 1, 1]));

/** Para el sombreador de un árbol, con `mvPosition` ya en metros del mundo. Tronco y copa hacen la misma cuenta, así que no se separan. Pide `uniform vec3 vienSer` (ver `especie`). */
export const VIENTO_ARBOL = `
  if (vienA.z > 0.) {
    vec3 vienP = mvPosition.xyz - pieArbol; float vienAzar = fract(pieArbol.x * .137 + pieArbol.z * .219) * 6.2832, vienL = length(vienP.xz);
    vec2 vienV = vienVa(pieArbol.xz, vienAzar) * vienDobla(vienP.y, vienSer.x); mvPosition.xz += vienV; mvPosition.y -= dot(vienV, vienV) / max(2. * vienP.y, 1.);
    float vienR = vienRafaga(mvPosition.xz), vienF = vienA.z * (.3 + .9 * vienR);
    // Cada rama a su tiempo: depende de para qué lado sale y a qué altura
    vec2 vienQ = vienP.xz / max(vienL, .01); float vienS = vienB.z * 2.3 + vienAzar + vienP.y * .55 + 2.4 * vienQ.x + 1.7 * vienQ.y * vienQ.x, vienK = vienSer.y * vienF * min(vienL, 6.) * .026;
    mvPosition.y += vienK * sin(vienS); mvPosition.xz += vienK * .6 * vec2(sin(vienS * .83 + 1.), cos(vienS * .71));
    #if defined(HOJAS) && NIVEL == 0
    vec3 vienW = mvPosition.xyz; float vienT = vienA.w;
    mvPosition.xyz += vienSer.z * vienF * .03 * vec3(sin(vienT * 5.1 + vienW.x * 3.1 + vienW.y * 2.3), sin(vienT * 6.7 + vienW.z * 3.7 + vienW.x) * .8, cos(vienT * 5.9 + vienW.z * 2.9 + vienW.y * 2.7));
    #endif
  }`;

export class Viento {
  /** Lo que pide el ajuste: 0 = apagado, 1 = lo normal. */
  ajuste = 1;
  /** Lo que suma el clima: 1 = buen tiempo. */
  clima = 1;
  private t = 0;
  get fuerza() { return VIENTO_U.vienA.value.z; }
  /** Metros por segundo a los que corre, hacia el este y hacia el sur. */
  get velocidad(): [number, number] { const { x, y, z } = VIENTO_U.vienA.value, v = z > 0 ? 3 + 3.5 * z : 0; return [x * v, y * v]; }

  /** Una vez por cuadro. Todo se acumula: cambiar la fuerza no hace saltar nada. */
  paso(dt: number) {
    const a = VIENTO_U.vienA.value, b = VIENTO_U.vienB.value; this.t += dt;
    const r = RUMBO + 0.35 * Math.sin(this.t * 0.013) + 0.2 * Math.sin(this.t * 0.031 + 2), quiere = this.ajuste * this.clima * (0.95 + 0.2 * Math.sin(this.t * 0.047));
    a.x = Math.cos(r); a.y = Math.sin(r);
    a.z = this.ajuste > 0 ? a.z + (quiere - a.z) * Math.min(1, dt * 0.6) : 0;
    const [vx, vz] = this.velocidad; b.x += vx * dt; b.y += vz * dt; b.z += dt * (0.75 + 0.35 * a.z); a.w += dt * (0.8 + 0.35 * a.z);
  }
}
/** El de la app. */
export const viento = new Viento();

/** De 0 a 1, igual que en el sombreador. */
export function rafaga(x: number, z: number) {
  const b = VIENTO_U.vienB.value, u = x - b.x, v = z - b.y, p = ([a, c]: number[]) => u * a + v * c;
  return Math.min(1, Math.max(0, 0.42 + 0.4 * Math.sin(p(ONDAS.a) + 1.3 * Math.sin(p(ONDAS.b))) + 0.18 * Math.sin(p(ONDAS.c))));
}
