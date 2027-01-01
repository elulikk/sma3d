/* El cielo de la tormenta de la parca (tormenta.ts), en GLSL. Aparte y sin importar nada: lo usa atmosfera.ts al cargar. */

/** El cielo de la tormenta, sin nubes ni relámpago: lo leen la bruma y los reflejos. */
export const TOR_GLSL = `
  uniform vec3 horaTor; // ver tormenta.ts: cuánta, relámpago, reloj
  vec3 torFondo(vec3 v){ float h = exp(-max(v.y, 0.) * 5.); return mix(vec3(.006, .007, .012), vec3(.05, .052, .068), h) + vec3(.35, .4, .6) * horaTor.y * (.35 + .65 * h); }`;

/** Las nubes negras que se revuelven, solo para el cielo. Pide `TOR_GLSL` antes. */
export const TOR_CIELO_GLSL = `
  float torR(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); vec4 h = fract(sin(mod(vec4(0., 1., 57., 58.) + dot(i, vec2(1., 57.)), 6283.)) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
  float torMasa(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * torR(p); p = p * 2.13 + vec2(1.7, 9.2); a *= .5; } return s; }
  vec3 torCielo(vec3 v){
    vec2 q = v.xz / (max(v.y, 0.) + .22) * 1.6; float t = horaTor.z, tuerce = torMasa(q * .8 - t * .03);
    float n = torMasa(q + tuerce * 1.8 + vec2(t * .055, t * .02)), nube = smoothstep(.34, .72, n), borde = smoothstep(.3, .46, n) * (1. - smoothstep(.46, .66, n));
    vec3 c = mix(torFondo(v), vec3(.0025, .0028, .0045), nube * .92) + vec3(.032, .036, .055) * borde;
    c += vec3(.75, .8, 1.15) * horaTor.y * (borde * .9 + .12) * smoothstep(.2, .8, torMasa(q * .6 + floor(t * 1.3) * 7.));
    return mix(torFondo(v), c, smoothstep(0., .1, v.y));
  }`;
