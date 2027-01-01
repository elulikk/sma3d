import * as T from 'three';

/**
 * Lo que suma el nivel `maxima` (preajuste Superultra) a los materiales: brillo de superficie, desgaste y copas lejanas con hojas. No se compila aparte:
 * es una rama que depende de un solo valor compartido, así que en los otros niveles no se calcula nada y cambiar de nivel es inmediato.
 * Lo que va sobre la imagen ya dibujada (rebote de luz, rayos de sol, exposición) está en posrealismo.ts.
 */
export const REAL_U = { realA: { value: new T.Vector4(0, 1, 0, 0) } }; // x: prendido
export const usarRealismo = (si: boolean) => { REAL_U.realA.value.x = +si; };
/** Cuánto más fuerte pega el sol: más contraste entre sol y sombra. */
export const SOL_REAL = 1.22;

export const REAL_PARS = `
  uniform vec4 realA;
  // Brillo de una superficie áspera: el sol (GGX) y el cielo que le toca reflejar (ajuste de Karis)
  vec3 realSol(vec3 n, vec3 v, vec3 l, float rug, float f0){
    vec3 h = normalize(v + l); float nl = max(dot(n, l), 0.), nv = max(dot(n, v), 1e-3), nh = clamp(dot(n, h), 0., 1.), vh = clamp(dot(v, h), 0., 1.), a = rug * rug, a2 = a * a;
    float d = nh * nh * (a2 - 1.) + 1., D = a2 / (3.14159265 * d * d), V = .5 / max(mix(2. * nl * nv, nl + nv, a), 1e-3), F = f0 + (1. - f0) * pow(1. - vh, 5.);
    return vec3(min(D * V * F, 12.) * nl);
  }
  float realCielo(float nv, float rug, float f0){
    vec4 r = rug * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y; vec2 k = vec2(-1.04, 1.04) * a + r.zw; return max(f0 * k.x + k.y, 0.);
  }`;

/** Antes de la luz: manchas grandes y grano fino, que rompen los colores planos. Usa climRuido (render.ts). */
export const REAL_DESGASTE = `
  #if NUM_HEMI_LIGHTS == 0 && ! NO_LISO
  float realRug = .72;
  if (realA.x > .5) {
    vec3 p = cameraPosition + vLuzRayo; float d = length(vLuzRayo), claro = dot(diffuseColor.rgb, vec3(.3, .6, .1)); vec3 c = abs(normalize(cross(dFdx(vLuzRayo), dFdy(vLuzRayo))));
    vec2 u = c.y > .6 ? p.xz : vec2(p.x * step(c.x, c.z) + p.z * step(c.z, c.x), p.y); float pared = 1. - smoothstep(.3, .7, c.y);
    float mancha = climRuido(u * vec2(.33, .21)) * .6 + climRuido(u * vec2(1.3, .5) + 7.) * .4, cerca = 1. - smoothstep(12., 45., d);
    diffuseColor.rgb *= 1. + (mancha - .5) * .22 * (1. - smoothstep(120., 400., d));
    if (pared > 0. && cerca > 0.) diffuseColor.rgb *= 1. - .1 * pared * cerca * smoothstep(.55, .85, climRuido(vec2(u.x * 4.1, u.y * .35))); // chorreaduras viejas
    float fino = climRuido(u * 37.) - .5; 
    #ifndef USE_MAP
    diffuseColor.rgb *= 1. + fino * .12 * cerca; // lo que no tiene textura
    #endif
    // Lo oscuro (madera barnizada, chapa pintada) brilla más que el revoque; el pasto y la tierra, casi nada
    realRug = mix(.5, .8, smoothstep(.05, .4, claro)) + (mancha - .5) * .25 + fino * .08 * cerca;
    realRug = mix(max(realRug, .76), realRug, pared); // lo que se pisa está gastado: si no, a contraluz se quema
    if (climHondo < -.5) realRug = .97;
    realRug = mix(realRug, .97, smoothstep(.93, 1.02, diffuseColor.g / max(diffuseColor.r, .001)) * smoothstep(1.15, 1.35, diffuseColor.g / max(diffuseColor.b, .001))); // pasto y hojas: el brillo del cielo los pondría azules
    #ifdef SIN_BRILLO
    realRug = .97; // hojas
    #endif
    #ifdef PULIDO
    realRug = PULIDO + (mancha - .5) * .2;
    #endif
  }
  #endif`;

/** Después de la luz: suma el brillo. \`irradiance\`, \`normal\`, \`directLight\` y \`luzSoleado\` ya están calculados. */
export const REAL_BRILLO = `
  #if defined( LAMBERT ) && NUM_HEMI_LIGHTS == 0 && ! NO_LISO
  if (realA.x > .5 && realRug < .96) {
    vec3 v = -normalize(vLuzRayo), n = normalize(transformNormalByInverseViewMatrix(normal, viewMatrix)); float nv = clamp(dot(n, v), .02, 1.); if (!(dot(n, n) > .5)) n = v; // un triángulo sin área no tiene normal: daba chispas blancas
    vec3 dn = fwidth(n); float rug = clamp(sqrt(realRug * realRug + min(dot(dn, dn) * .5, .2)), .2, 1.); // donde la normal cambia mucho en un píxel, más áspero: no titila
    vec3 e = reflect(-v, n); float libre = smoothstep(-.15, .35, e.y); // hacia abajo y al ras refleja lo de enfrente, no el cielo
    vec3 ve = mix(mix(luzFondo(vec3(e.x, max(e.y, .05), e.z)), luzCielo(e) * RECIPROCAL_PI, smoothstep(.3, .75, rug)), irradiance * RECIPROCAL_PI * .5, 1. - libre);
    float k = realCielo(nv, rug, .04); outgoingLight = outgoingLight * (1. - k * .6) + ve * k * smoothstep(.96, .9, realRug);
    #if NUM_DIR_LIGHTS > 0
    outgoingLight += directLight.color * realSol(n, v, horaLuz, rug, .04) * .7;
    #endif
  }
  #endif`;

/** Copas de lejos: bultos de hojas que tuercen la luz y deshilachan el contorno. \`vMata\`: punto del mundo. */
export const REAL_COPAS_PARS = `
  float realR3(vec3 p){ vec3 i = floor(p), f = p - i; f *= f * (3. - 2. * f); vec4 o = vec4(0., 1., 57., 58.) + dot(i, vec3(1., 57., 113.)), a = fract(sin(o) * 43758.5453), b = fract(sin(o + 113.) * 43758.5453); a = mix(a, b, f.z); return mix(mix(a.x, a.y, f.x), mix(a.z, a.w, f.x), f.y); }
  vec3 realBulto = vec3(0.);`;
export const REAL_COPAS = `
  if (realA.x > .5) {
    vec3 p = mod(vMata.xyz, 400.); float m = length(fwidth(p)), g1 = 1. - smoothstep(.9, 2.6, m), g2 = 1. - smoothstep(.35, 1.1, m); // cada tamaño se borra cuando no llega a un píxel
    float a = realR3(p * .62), b = realR3(p * 1.7 + 9.), c = g2 > 0. ? realR3(p * 4.3 + 3.) : .5;
    float hoja = (a - .5) * g1 + (b - .5) * .7 * g1 + (c - .5) * .6 * g2, filo = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)));
    if (filo + hoja * .9 > .93) discard;
    diffuseColor.rgb = vCopa * (1. + hoja * 1.25) * mix(vec3(1.), vec3(1.1, 1.05, .8), clamp(hoja, 0., 1.));
    realBulto = vec3(a - .5, b - .5, realR3(p * .8 + 31.) - .5) * 1.9 * g1 + vec3(c - .5, 0., .5 - c) * g2;
  }`;
