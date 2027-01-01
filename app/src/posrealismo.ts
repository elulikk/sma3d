import { CIELO_GLSL } from './atmosfera';

/** Pases de imagen del nivel `maxima` (ver realismo.ts). Los arma y los corre posproceso.ts. */
const LENTE = `
  uniform highp sampler2D tHondo; uniform vec4 lente; uniform vec2 px;
  float lejos(float h){ return lente.z * lente.w / (lente.w - h * (lente.w - lente.z)); }
  float hondo(vec2 u){ return lejos(textureLod(tHondo, u, 0.).r); }
  vec3 punto(vec2 u, float z){ return vec3((u * 2. - 1.) * lente.xy * z, -z); }`;

/**
 * Oclusión y rebote juntos, por horizontes: cada vecino que asoma tapa una parte del cielo y, en esa misma parte, devuelve la luz que tiene. Así la
 * vereda al sol entibia la pared y el pasto tiñe lo de al lado. rgb = luz que llega rebotada, a = cielo que queda.
 */
export const REBOTE = `${LENTE}
  uniform sampler2D tC; uniform float radio;
  void main(){
    float h = textureLod(tHondo, vUv, 0.).r; if (h >= 1.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
    float z = lejos(h), r = max(radio, z * .02); vec3 P = punto(vUv, z), V = normalize(-P);
    vec2 dx = vec2(px.x, 0.), dy = vec2(0., px.y);
    vec3 a = punto(vUv + dx, hondo(vUv + dx)) - P, b = P - punto(vUv - dx, hondo(vUv - dx)), c = punto(vUv + dy, hondo(vUv + dy)) - P, d = P - punto(vUv - dy, hondo(vUv - dy));
    vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d)); P += N * z * .0015;
    float largo = min(.5 * r / (z * lente.y), .3); if (largo < px.y * .5) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
    vec2 celda = mod(floor(gl_FragCoord.xy), 4.); float azar = fract((celda.x + celda.y * 4.) * .4375 + .031), azar2 = fract((celda.x * 2. + celda.y) * .3125 + .17), suma = 0.; vec3 luz = vec3(0.);
    for (int i = 0; i < CORTES; i++) {
      float f = (float(i) + azar) * 3.14159265 / float(CORTES); vec2 o = vec2(cos(f), sin(f));
      vec3 D = vec3(o, 0.), eje = normalize(cross(D, V)), T1 = D - V * dot(D, V), Np = N - eje * dot(N, eje); float lp = max(length(Np), 1e-4);
      float n = sign(dot(T1, Np)) * acos(clamp(dot(Np, V) / lp, 0., 1.)); vec2 base = vec2(cos(n - 1.5707963), cos(n + 1.5707963)), hz = base, hl = base;
      vec2 salto = o * vec2(lente.y / lente.x, 1.) * largo;
      for (int k = 0; k < PASOS; k++) {
        float s = (float(k) + azar2) / float(PASOS); s = s * s + .004; vec2 w = salto * s + sign(o) * px * .5;
        for (int l = 0; l < 2; l++) {
          vec2 u = l == 0 ? vUv - w : vUv + w; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) continue;
          vec4 t = textureLod(tC, u, 0.); vec3 q = punto(u, hondo(u)) - P; float m = length(q), co = dot(q, V) / m, vale = clamp(1.6 - m / r * 1.6, 0., 1.) * step(t.a, 1.2);
          float ao = mix(base[l], co, clamp(1.6 - m / r * 3.2, 0., 1.) * step(t.a, 1.2)), ch = mix(base[l], co, vale); // la luz viene de más lejos que la sombra
          if (ch > hl[l]) { luz += min(max(t.rgb, 0.), 3.) * (ch - hl[l]) * max(dot(N, q / m), 0.) * lp; hl[l] = ch; }
          hz[l] = max(hz[l], ao);
        }
      }
      float h0 = max(-acos(clamp(hz.x, -1., 1.)), n - 1.5707963), h1 = min(acos(clamp(hz.y, -1., 1.)), n + 1.5707963);
      suma += lp * .25 * ((-cos(2. * h0 - n) + cos(n) + 2. * h0 * sin(n)) + (-cos(2. * h1 - n) + cos(n) + 2. * h1 * sin(n)));
    }
    float va = smoothstep(.5, 2., largo / px.y);
    gl_FragColor = vec4(luz / float(CORTES) * va, mix(1., clamp(suma / float(CORTES), 0., 1.), va));
  }`;
/** Promedia el dibujo de 4 × 4 sin pasarse de un objeto a otro. `px`: el de la imagen chica. */
export const ALISAR_REBOTE = `${LENTE}
  uniform sampler2D tO; uniform float salto;
  void main(){
    float z = hondo(vUv), p = 0.; vec4 s = vec4(0.);
    for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { vec2 u = vUv + (vec2(i, j) - 1.5) * px * salto; float w = exp(-abs(hondo(u) - z) / (z * .02 + .05) * 2.) + 1e-4; s += textureLod(tO, u, 0.) * w; p += w; }
    gl_FragColor = s / p;
  }`;

/** Rayos de sol en el aire: se camina la mirada y en cada paso se pregunta al mapa de sombras si ahí da el sol. */
export const RAYOS = `${LENTE}${CIELO_GLSL}
  uniform highp sampler2DShadow tS0, tS1; uniform mat4 mS0, mS1, mundo; uniform vec3 ojo, solColor;
  float sol(vec3 p){
    vec3 a = (mS0 * vec4(p, 1.)).xyz; vec2 b = abs(a.xy - .5); if (max(b.x, b.y) < .48 && a.z < 1.) return texture(tS0, vec3(a.xy, a.z - .0001));
    a = (mS1 * vec4(p, 1.)).xyz; b = abs(a.xy - .5); return max(b.x, b.y) < .48 && a.z < 1. ? texture(tS1, vec3(a.xy, a.z - .0002)) : 1.;
  }
  void main(){
    float h = textureLod(tHondo, vUv, 0.).r, z = h >= 1. ? 1e4 : lejos(h); vec3 v = (mundo * vec4(punto(vUv, 1.), 0.)).xyz; float k = length(v), tope = min(z * k, 170.); v /= k;
    float azar = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), s = 0., antes = 0., m = max(dot(v, horaLuz), 0.);
    for (int i = 0; i < 20; i++) { float t = (float(i) + azar) / 20.; t = t * t * tope; s += sol(ojo + v * t) * (t - antes) * exp(-t * .006); antes = t; }
    float fase = .035 + .3 * pow(m, 8.) + .07 * m * m; // casi todo hacia el sol
    gl_FragColor = vec4(solColor * s * fase * .0011 * (1. - climA.x), 1.);
  }`;

/** Cuánta luz hay en la imagen, en un solo píxel que sigue al anterior de a poco: los ojos se acostumbran. */
export const MEDIR = `
  uniform sampler2D tC, tAntes; uniform float va;
  void main(){
    float s = 0., p = 0.;
    for (int j = 0; j < 8; j++) for (int i = 0; i < 12; i++) { vec2 u = (vec2(i, j) + .5) / vec2(12., 8.); float w = 1. - .6 * length(u - .5); s += log(max(dot(textureLod(tC, u, 0.).rgb, vec3(.2126, .7152, .0722)), 1e-4)) * w; p += w; }
    float a = textureLod(tAntes, vec2(.5), 0.).r, n = exp(s / p); gl_FragColor = vec4(a > 0. ? mix(a, n, va) : n, 0., 0., 1.);
  }`;
