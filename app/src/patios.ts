/*
 * En el casco céntrico los fondos de las manzanas no son pasto: son patios, entradas de auto y playones. Acá se dice dónde vale eso y cómo se pinta.
 * Todo en el rumbo de las cuadras: `s` corre a lo largo de Av. San Martín hacia el este y `t` la cruza hacia el norte, en metros; los bordes caen en el medio de una calle.
 */
const RUMBO = (22.75 * Math.PI) / 180, C = Math.cos(RUMBO), S = Math.sin(RUMBO);
type Caja = [s0: number, s1: number, t0: number, t1: number];
/** Del lago a la RN 40, dos cuadras y media a cada lado de la avenida. */
export const CASCO: Caja = [-381.5, 950, -273.5, 339.5];
/** Lo que adentro del casco sí es verde: plaza del Centenario, campo de deportes, jardín de Parques Nacionales y jardines con nombre en OpenStreetMap. */
export const VERDES: Caja[] = [[-382, -261, -28.5, 86.5], [-500, -137, 81.5, 330], [-16, 58, -22, 88], [152, 214, 42, 90], [404, 437, -19, 0], [228, 263, -199, -167]];
export function esPatio(este: number, norte: number): boolean {
  const s = este * C + norte * S, t = norte * C - este * S, en = ([a, b, c, d]: Caja) => s > a && s < b && t > c && t < d;
  return en(CASCO) && !VERDES.some(en);
}
const caja = (q: Caja) => `enCaja(st, vec4(${q.map((v) => v.toFixed(1)).join(', ')}))`;
/** `patios(color, este-norte, cerca)`: el piso duro, por lotes de unos 11 x 30 m con distinto material. `cerca` va de 1 al lado a 0 lejos, donde el dibujo fino titilaría. */
export const PATIOS_GLSL = `
  float azarP(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float enCaja(vec2 p, vec4 q){ return step(q.x, p.x) * step(p.x, q.y) * step(q.z, p.y) * step(p.y, q.w); }
  float junta(float v, float cada, float ancho){ float d = abs(fract(v / cada + .5) - .5) * cada, w = fwidth(v); return (1. - smoothstep(ancho, ancho + w * 1.5, d)) * (1. - smoothstep(cada * .15, cada * .5, w)); }
  vec3 patios(vec3 verde, vec2 en, float cerca, float grano, float mancha){
    vec2 st = vec2(en.x * ${C.toFixed(6)} + en.y * ${S.toFixed(6)}, en.y * ${C.toFixed(6)} - en.x * ${S.toFixed(6)});
    if (${caja(CASCO)} < .5 || ${VERDES.map(caja).join(' + ')} > .5) return verde;
    float col = floor(st.x / 11.), corre = azarP(vec2(col, 3.)) * 30., fila = floor((st.y + corre) / 30.), k = azarP(vec2(col, fila)), tono = .86 + .28 * azarP(vec2(fila, col + 7.));
    vec2 l = vec2(st.x, st.y + corre); vec3 c;
    if (k < .36) { c = vec3(.255, .247, .228); c *= 1. - .32 * max(junta(l.x, 2.75, .02), junta(l.y, 3., .02)); }          // hormigón en paños
    else if (k < .58) c = mix(vec3(.17, .16, .14), vec3(.27, .255, .225), mix(.5, grano, cerca));                             // ripio
    else if (k < .82) { float f = floor(l.y / .2); c = mix(vec3(.21, .165, .145), vec3(.2, .19, .18), step(.7, k)) * (1. + .22 * cerca * (azarP(vec2(floor(l.x / .2 + mod(f, 2.) * .5), f)) - .5)); c *= 1. - .35 * max(junta(l.x + mod(f, 2.) * .1, .2, .008), junta(l.y, .2, .008)); } // bloques
    else c = vec3(.12, .12, .122) * (.9 + .25 * grano);                                                                       // carpeta oscura
    c *= tono * (.8 + .4 * mancha) * (.94 + .12 * mix(.5, grano, cerca));
    float borde = max(junta(l.x, 11., .07), junta(l.y, 30., .07));                                                            // cordoncito entre lotes
    return mix(c, vec3(.3, .29, .27), borde * .7);
  }`;
