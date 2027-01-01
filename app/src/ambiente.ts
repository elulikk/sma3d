import * as T from 'three';
import type { Lago, Relieve } from './relieve';
import { CELDA, type Grilla } from './cordillera';
import { TOR_CIELO_GLSL } from './tormentaCielo';
import { SALPICA_GLSL, SALPICA_U } from './salpicadura';
import { CLIMA_U } from './clima';
import { VIENTO_GLSL, VIENTO_U } from './viento';
import { LEVIATAN_GLSL, LEVIATAN_U } from './leviatan';
import { BRUMA, CIELO_FIJO, CIELO_GLSL, LUZ, NIEBLA_GLSL, NUBES_GLSL, SOL } from './atmosfera';
import { ENTORNO_U, texturaAlturas } from './entorno';
import { ASTROS_GLSL, HORA_U } from './hora';
import { ALCANCE, texturaFondo } from './fondo';

export { BRUMA, LUZ, SOL };

/** Anillos de las gotas al caer en el agua: cuánto inclinan la superficie en `p` (metros). */
export const GOTAS_GLSL = `
  #ifndef CLIM_GOTAS
  #define CLIM_GOTAS
  uniform vec4 climB;
  vec2 climAnillo(vec2 p, float t){
    vec2 c = floor(p), f = p - c - .5; vec3 h = fract(vec3(c.xyx) * vec3(.1031, .103, .0973)); h += dot(h, h.yzx + 33.33); h = fract((h.xxy + h.yzz) * h.zyx);
    float v = fract(t * 1.3 + h.z); f -= (h.xy - .5) * .5; float d = length(f), o = (d - v * .42) * 26.;
    return f / max(d, .02) * sin(o) * exp(-o * o * .09) * (1. - v) * smoothstep(.5, .3, d);
  }
  vec2 climGotas(vec2 p, float t){ return climAnillo(p * 2.6, t) + climAnillo(p.yx * 3.7 + 7.3, t * 1.17 + .4).yx * .7; }
  #endif
  `;

/** Prende o apaga un #define: lo apagado queda afuera del sombreador y no cuesta nada. */
export function definir(m: T.Material, nombre: string, si: boolean) {
  const d = (m.defines ??= {}) as Record<string, string>; if (nombre in d === si) return;
  if (si) d[nombre] = ''; else delete d[nombre];
  m.needsUpdate = true;
}

/** CIELO: el de atmosfera.ts, para `media` y `alta`; si no, el liviano. NUBES: con nubes (los dos los pone render.ts). Va último, así se calcula solo donde se ve. */
export function crearCielo(ruido: T.Texture) {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { sol: { value: SOL }, bruma: { value: BRUMA }, t: { value: 0 }, tRui: { value: ruido }, pasos: { value: 6 }, ...CLIMA_U, ...HORA_U },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sol, bruma; uniform float t;
      #ifdef CIELO
      uniform sampler2D tRui; uniform int pasos; ${CIELO_GLSL}${NIEBLA_GLSL}${NUBES_GLSL}${ASTROS_GLSL}${TOR_CIELO_GLSL}
      void main(){
        vec3 v = normalize(d), c = luzFondo(v) + horaAstros(v) * (1. - climA.x); vec4 n = vec4(0.);
        #ifdef NUBES
        if (climA.x < .98) n = luzNubes(v, pasos * 2, t, fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))));
        #endif
        gl_FragColor = vec4((c + vec3(60., 54., 44.) * horaNube * step(-.03, horaSol.y) * smoothstep(.99985, .99995, dot(v, sol)) * max(0., 1. - climA.x * 1.6)) * (1. - n.a) + n.rgb, 1.);
        #ifdef NUBES
        if (climA.x > 0.) gl_FragColor.rgb = mix(gl_FragColor.rgb, climCapa(v, t), smoothstep(.1, .95, climA.x));
        #endif
        if (horaTor.x > 0.) gl_FragColor.rgb = mix(gl_FragColor.rgb, torCielo(v), horaTor.x);
        gl_FragColor.rgb = lejVelo(gl_FragColor.rgb, cameraPosition.y, v * 5000.); // desde adentro de la niebla, el horizonte también
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
      #else
      ${CIELO_GLSL}${ASTROS_GLSL}${TOR_CIELO_GLSL}
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 v = normalize(d); float y = max(v.y, 0.);
        float alto = 1. - exp(-y * 4.2); vec3 c = mix(bruma, vec3(.10, .27, .56), alto) * mix(horaHoriz / ${CIELO_FIJO.horizonte}, horaCenit / ${CIELO_FIJO.cenit}, alto) + horaAstros(v);
        float s = max(dot(v, sol), 0.);
        c += vec3(1., .85, .6) * horaHalo / ${CIELO_FIJO.halo} * (pow(s, 9.) * .13 + pow(s, 220.) * .4) + vec3(8.) * horaNube * step(-.03, horaSol.y) * smoothstep(.99985, .99995, s);
        #ifdef NUBES
        vec2 q = v.xz / (y + .12) * 1.7 + t * .004; float f = 0., a = .5;
        for (int i = 0; i < 5; i++) { f += a * n(q); q = q * 2.07 + 3.1; a *= .5; }
        c = mix(c, vec3(.93, .95, .97) * mix(horaAmb, horaNube, .5), smoothstep(.53, .82, f) * smoothstep(.02, .25, y) * .75);
        #endif
        gl_FragColor = vec4(mix(c, vec3(.5, .56, .62) * (.85 + .2 * y) * (1. - .3 * climA.y) * horaAmb, climA.x), 1.);
        if (horaTor.x > 0.) gl_FragColor.rgb = mix(gl_FragColor.rgb, torCielo(v), horaTor.x);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
      #endif`,
  });
  const malla = new T.Mesh(new T.SphereGeometry(1, 32, 24), m);
  malla.frustumCulled = false; malla.renderOrder = 1000;
  return malla;
}

/** Cuánto tapa cada metro de agua, y cuánto se ve el agua justo en el borde. */
const CLARA = '.17', ORILLA = '.04';
const sinCordillera = new T.DataTexture(new Uint16Array(1), 1, 1, T.RedFormat, T.HalfFloatType); sinCordillera.needsUpdate = true;
/** Le pasa al agua la grilla de la cordillera (cordillera.ts) cuando llega, para que el lago también la refleje; sin argumento, la saca. */
export function reflejarCordillera(agua: T.ShaderMaterial, g?: Grilla) {
  const u = agua.uniforms; if (!g) return void u.zonaC.value.set(0, 0, 0, 0);
  if (u.tCor.value === sinCordillera) { const t = new T.DataTexture(Uint16Array.from(g.h, (v) => T.DataUtils.toHalfFloat(v - 640)), g.n, g.n, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; u.tCor.value = t; }
  u.zonaC.value.set(g.x0, g.z0, (g.n - 1) * CELDA, g.n);
}

/** Alturas y color del terreno, para que el lago refleje los cerros. */
export function crearAgua(lagos: Lago[], ruido: T.Texture, relieve: Relieve, satelite: T.Texture) {
  const m = new T.ShaderMaterial({
    fog: true, transparent: true,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { sol: { value: SOL }, bruma: { value: BRUMA }, t: { value: 0 }, r: { value: null } }]),
    vertexShader: `varying vec3 w;
      #include <fog_pars_vertex>
      void main(){ w = position; vec4 mvPosition = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 w; uniform vec3 sol, bruma; uniform float t; uniform sampler2D r; uniform float espejado; ${VIENTO_GLSL}
      ${SALPICA_GLSL}
      ${LEVIATAN_GLSL}
      uniform sampler2D tAlt; uniform vec4 zona;
      uniform sampler2D tFon; uniform vec4 zonaF;
      #ifdef REFLEJO
      uniform sampler2D tSat, tRui; uniform int pasos;
      uniform sampler2D tCor; uniform vec4 zonaC; // la cordillera: alturas desde 640 m; x, z, lado (0 si no está) y puntos por lado
      #endif
      #include <common>
      #include <fog_pars_fragment>
      ${GOTAS_GLSL}
      bool afuera(vec2 p){ return min(p.x - zona.x, p.y - zona.y) < 0. || max(p.x - zona.x, p.y - zona.y) > zona.z; } // más allá del mapa
      float cota(vec2 p){
        #ifdef REFLEJO
        if (zonaC.z > 0. && afuera(p)) return textureLod(tCor, ((p - zonaC.xy) / zonaC.z * (zonaC.w - 1.) + .5) / zonaC.w, 0.).r + 640.;
        #endif
        return textureLod(tAlt, ((p - zona.xy) / zona.z * (zona.w - 1.) + .5) / zona.w, 0.).r + 640.; }
      #ifdef REFLEJO
      ${NUBES_GLSL}
      // Lo que se ve en el espejo: se avanza por el rayo a pasos cada vez más largos hasta dar contra un cerro; si no hay, el cielo
      vec3 espejo(vec3 e){
        float s = 25., antes = 0.; bool toca = false;
        for (int i = 0; i < pasos * 4; i++) {
          vec3 q = w + e * s; float h = cota(q.xz); h += 9. * smoothstep(1.5, 8., h - w.y); // más el bosque de la orilla
          if (h > q.y + 1.2) { toca = true; break; }
          antes = s; s *= 1.27; if (s > 14000.) break;
        }
        vec3 c; bool gruesa = false;
        // Más allá de lo que alcanza el mapa: el mismo rayo contra la grilla gruesa de la cordillera, hasta 60 km
        if (!toca && zonaC.z > 0. && e.y < .24) {
          float m = max(antes, 600.);
          for (int i = 0; i < 22; i++) {
            vec3 q = w + e * m; vec2 u = (q.xz - zonaC.xy) / zonaC.z; if (min(u.x, u.y) < 0. || max(u.x, u.y) > 1.) break;
            vec2 uv = (u * (zonaC.w - 1.) + .5) / zonaC.w; float h = textureLod(tCor, uv, 0.).r + 640. - m * m * 6.8e-8;
            if (h > q.y + 6.) {
              float px = 1. / zonaC.w; vec3 n = normalize(vec3(textureLod(tCor, uv - vec2(px, 0.), 0.).r - textureLod(tCor, uv + vec2(px, 0.), 0.).r, 1200., textureLod(tCor, uv - vec2(0., px), 0.).r - textureLod(tCor, uv + vec2(0., px), 0.).r));
              float alto = h + m * m * 6.8e-8;
              c = mix(mix(vec3(.05, .072, .038), vec3(.15, .135, .115), smoothstep(1500., 1850., alto)), vec3(.75, .8, .86), smoothstep(1900., 2400., alto + 180. * n.y - 180.));
              c = luzAire(c * (vec3(1.3, 1.13, .9) * horaDir * max(dot(n, sol), 0.) * (1. - climA.x) + mix(vec3(.27, .34, .43), vec3(.5, .54, .58), climA.x) * horaAmb), w.y, e * m);
              gruesa = true; break;
            }
            m *= 1.17;
          }
        }
        if (toca) {
          for (int i = 0; i < 4; i++) { float m = (s + antes) * .5; vec3 q = w + e * m; float h = cota(q.xz); h += 9. * smoothstep(1.5, 8., h - w.y); if (h > q.y + 1.2) s = m; else antes = m; }
          vec2 p = (w + e * s).xz; vec3 n = normalize(vec3(cota(p - vec2(25., 0.)) - cota(p + vec2(25., 0.)), 50., cota(p - vec2(0., 25.)) - cota(p + vec2(0., 25.))));
          c = textureLod(tSat, (p - zona.xy) / zona.z, 1.).rgb; c = c * 1.5 / (1. + c * 1.5) + .01; c = mix(vec3(dot(c, vec3(.3, .5, .2))), c, .68);
          if (afuera(p)) c = vec3(.055, .078, .045);
          c = luzAire(c * (vec3(1.3, 1.13, .9) * horaDir * (afuera(p) ? 1. : horaCerro(p)) * max(dot(n, sol), 0.) * (1. - climA.x) + mix(vec3(.27, .34, .43), vec3(.5, .54, .58), climA.x) * horaAmb), w.y, e * s);
        } else if (!gruesa) {
          c = luzFondo(e);
          #ifdef NUBES
          if (climA.x < .98) { vec4 n = luzNubes(e, 2, t, .5); c = mix(c * (1. - n.a) + n.rgb, c, climA.x); }
          #endif
        }
        return c;
      }
      #endif
      float ruidito(vec2 p){ return texture2D(r, p).r; }
      // x: metros a la costa; y: cuánto cae a pique (el Abanico); z: algas
      vec3 lecho(vec2 p){ vec3 q = texture2D(tFon, (p - zonaF.xy) * zonaF.zw).rgb; return vec3(q.r * q.r * ${ALCANCE}., q.gb); }
      // La hondura estimada: en la costa del pueblo baja de a poco y después se hunde; en el Abanico la piedra sigue derecho para abajo
      float honduraEn(vec3 l){ return mix(l.x * .06 + max(0., l.x - 45.) * .4, l.x * .9, l.y); }
      void main(){
        vec3 v = normalize(cameraPosition - w); float d = distance(cameraPosition, w);
        #ifdef SIMPLE
        vec2 o = vec2(0.);
        #else
        vec2 o = (texture2D(r, w.xz / 9. + vec2(t * .05, t * .03)).rg - .5) + (texture2D(r, w.zx / 31. - vec2(t * .02, t * .025)).gb - .5)
               + (texture2D(r, w.xz / 210. + t * .004).br - .5) * .8;
        float riza = .72 + .28 * vienA.z + (vienRafaga(w.xz * .35) - .42) * .5 * min(vienA.z, 1.5); o *= riza; // con más viento, más ondas; y las ráfagas se ven pasar
        float manchon = smoothstep(.38, .66, ruidito(w.xz / 830. - vec2(t * .0021, t * .0008)) * .65 + ruidito(w.zx / 290. + t * .0017) * .35); o *= .45 + manchon * 1.05; // paños de calma y de rizado, que dan la distancia
        o *= (1. - .45 * smoothstep(500., 4000., d)) * (1. - .6 * lejA.w); // a lo lejos, y en la calma de la mañana, se lee lo reflejado
        if (climA.y > 0. && d < 40.) o += climGotas(w.xz, climB.x) * climA.y * 1.6 * (1. - smoothstep(12., 40., d));
        #endif
        vec3 surca = surco(w.xz, moja.x > 0. ? (texture2D(r, w.xz / 2.9 + t * .02).rg - .5) * .8 + (texture2D(r, w.zx / .83 - t * .03).gb - .5) * .9 : vec2(0.)); o += surca.xy;
        vec3 ola = levOlas(w.xz, t, o.x + o.y); o += ola.xy;
        vec3 n = normalize(vec3(o.x, 5. + d * .004, o.y)), espuma = vec3(.62, .7, .76) * horaAmb * .8 + vec3(.3, .27, .22) * horaDir * horaCerro(w.xz);
        float f = .02 + .98 * pow(1. - max(dot(n, v), 0.), 5.);
        vec3 e = reflect(-v, n);
        // El color del agua sale de la hondura: verde claro en la orilla, verde azulado, y azul casi negro en lo hondo
        bool lejano = afuera(w.xz); vec3 l = lejano ? vec3(900., 0., 0.) : lecho(w.xz); float piso = lejano ? 40. : max(0., w.y - cota(w.xz)), hondo = max(piso, honduraEn(l));
        float camino = max(v.y, .25);
        vec3 cuerpo = mix(vec3(.052, .15, .105), vec3(.01, .07, .08), smoothstep(.8, 6., hondo));
        cuerpo = mix(cuerpo, vec3(.004, .028, .055), smoothstep(5., 40., hondo));
        float tapa = 1. - exp(-hondo * ${CLARA} / camino); // cuánto tapa el agua lo de abajo
        // La pared del Abanico: se la mira donde la ve el ojo, un poco corrida, con sus vetas y repisas, y el agua la va apagando
        if (l.y > .01 && l.x < 40.) {
          float h = honduraEn(l), cerca = 1. - smoothstep(150., 350., d); // las vetas y repisas, solo de cerca: de lejos, su color
          vec3 piedra = vec3(.1, .088, .068);
          if (cerca > 0.) {
            vec2 q = w.xz - v.xz / camino * min(h, 6.) * .3 + o * .35; vec3 m = lecho(q); h = mix(h, honduraEn(m), cerca);
            float veta = ruidito(vec2(q.x / 43., q.y / 150.)) * .55 + ruidito(vec2(q.x / 13., q.y / 37.)) * .45, repisa = ruidito(vec2((h + veta * 5.) / 22., q.x / 260.)), grano = ruidito(q / 7.); // el ruido trae 8 manchas por vuelta
            vec3 fina = mix(vec3(.028, .027, .024), vec3(.19, .162, .122), smoothstep(.3, .72, veta)) * mix(1., .5 + smoothstep(.36, .64, repisa), smoothstep(.5, 4., h)) * (.45 + 1.1 * smoothstep(.25, .75, grano));
            piedra = mix(piedra, fina, cerca);
          }
          float luz = exp(-h / 9.);
          cuerpo = mix(cuerpo, mix(piedra * vec3(.7, 1.05, .95), cuerpo, 1. - luz), l.y * smoothstep(0., .6, piso));
          tapa = max(tapa, l.y * smoothstep(.1, 1.2, piso));
        }
        // Algas en los primeros metros: manchones que de cerca son hebras que se mecen
        float alga = 0.;
        #ifndef SIMPLE
        if (l.z > .01 && l.x > 1. && l.x < 90. && d < 900.) {
          vec2 q = w.xz - v.xz / camino * min(hondo, 2.6) * .6 + o * .5;
          float mancha = smoothstep(.47, .6, ruidito(q / 190.) * .55 + ruidito(q.yx / 67. + .37) * .45) * smoothstep(2., 9., l.x) * (1. - smoothstep(38., 85., l.x)) * l.z * (1. - smoothstep(500., 900., d));
          if (mancha > .005) {
            // De lejos, el manchón parejo; las matas, las hebras y las puntas aparecen de a poco al acercarse
            float cerca = 1. - smoothstep(40., 150., d), forma = .85, luz = .1;
            if (cerca > 0.) {
              vec2 mece = vec2(sin(t * .9 + q.x * .7 + q.y * .3), cos(t * .7 + q.y * .6 - q.x * .2)) * .22 + (vienA.z - 1.) * vec2(.05, .03);
              vec2 a = q + mece, b = w.xz - v.xz / camino * min(hondo, 2.6) * .25 + mece * 2.1 + o * .3; // abajo las matas, más arriba las puntas
              float mata = ruidito(a / 9.), hebra = smoothstep(.5, .66, ruidito(vec2(a.x * .8 + a.y * .6, (a.y * .8 - a.x * .6) / 4.5) / 6.)), punta = smoothstep(.56, .7, ruidito(vec2(b.x * .6 - b.y * .8, (b.x * .8 + b.y * .6) / 4.) / 4.5));
              forma = mix(forma, clamp(.35 + smoothstep(.35, .65, mata) * .5 + hebra * .35 + punta * .4, 0., 1.), cerca);
              luz = (hebra * .5 + punta) * cerca + .2 * mix(.5, mata, cerca);
            }
            alga = mancha * forma * exp(-max(0., hondo - 3.) / 4.);
            vec3 verde = mix(vec3(.006, .02, .006), vec3(.035, .07, .012), luz);
            cuerpo = mix(cuerpo, verde, alga); tapa = max(tapa, alga * .9);
          }
        }
        #endif
        // Hacia el sol, las crestas dejan pasar un poco de luz verde
        cuerpo += vec3(.004, .022, .017) * pow(max(0., dot(-v.xz, normalize(sol.xz + 1e-4))), 3.) * clamp(dot(o, sol.xz) * 2., 0., 1.) * horaDir.g * (1. - climA.x);
        #ifdef REFLEJO
          e = reflect(-v, normalize(n + vec3(0., 1.1 / max(1., vienA.z), 0.))); e.y = max(e.y, .004); e = normalize(e); // más calma que baja: el espejo exagera las ondas
          vec2 pica = ((texture2D(r, w.xz / 2.7 + t * .06).rg - .5) + (texture2D(r, w.zx / 1.1 - t * .05).gb - .5)) * smoothstep(160., 8., d); vec3 brillo = reflect(-v, normalize(n * 5. + vec3(pica.x, 0., pica.y) * 2.4)); // el sol se parte en destellos, no en una mancha
          vec3 fondo = cuerpo * (.8 + .2 * max(dot(v, sol), 0.)) * (1. - .35 * climA.x) * horaAmb;
          gl_FragColor = vec4(mix(fondo, espejo(e), min(1., min(f, 1.) * espejado * (1. + .6 * lejA.w))) + vec3(1., .88, .68) * (pow(max(dot(brillo, sol), 0.), 420.) * 5. + pow(max(dot(brillo, sol), 0.), 60.) * .12) * espejado * horaDir * horaCerro(w.xz) * max(0., 1. - climA.x * 1.5), 1.);
        #else
        float alto = 1. - exp(-max(e.y, 0.) * 4.2); vec3 cielo = mix(bruma, vec3(.10, .27, .56), alto) * mix(horaHoriz / ${CIELO_FIJO.horizonte}, horaCenit / ${CIELO_FIJO.cenit}, alto);
        cielo = mix(cielo, vec3(.3, .34, .38) * (1. - .3 * climA.y) * horaAmb, climA.x);
        vec3 c = mix(cuerpo * horaAmb, cielo, f * espejado);
        c += vec3(1., .9, .7) * pow(max(dot(e, sol), 0.), 380.) * 2.5 * espejado * horaDir * horaCerro(w.xz) * max(0., 1. - climA.x * 1.5);
        gl_FragColor = vec4(c, 1.);
        #endif
        // La serpiente, unos metros abajo: se corre con la mirada y tiembla con las ondas; mirando de costado la tapa el reflejo
        float sombra = levSombra(w.xz - v.xz / max(v.y, .35) * 6. + o * 4.) * smoothstep(.02, .35, v.y);
        gl_FragColor.rgb *= mix(vec3(1.), vec3(.22, .3, .34), sombra);
        // En lo bajo se ve el fondo: cuanta más agua hay en el camino, más tapa. Lo que espeja no deja pasar
        float cubre = mix(${ORILLA}, 1., tapa); cubre = 1. - (1. - cubre) * (1. - min(f, 1.) * espejado);
        // La orilla: una lengua de agua que va y viene, con su hilo de espuma
        float lava = 0.;
        #ifndef SIMPLE
        if (piso < .7 && d < 250.) {
          float va = sin(t * .9 + ruidito(w.xz / 23.) * 9.) * .5 + .5, borde = .05 + va * .16 * min(vienA.z, 1.8), roto = smoothstep(.34, .68, ruidito(w.xz / 1.9 + t * .012) * .6 + ruidito(w.zx / 6. - t * .02) * .4);
          lava = (1. - smoothstep(0., .09, abs(piso - borde))) * roto * (1. - l.y * .5) * (1. - smoothstep(90., 250., d));
          cubre *= smoothstep(0., .06, piso);
        }
        #endif
        float blanco = max(min(max(surca.z, ola.z), 1.) * .72, lava * .55);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, espuma, blanco); gl_FragColor.a = max(cubre, blanco);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const fondo = texturaFondo(lagos.reduce((a, b) => (b.area[0][0].length > a.area[0][0].length ? b : a)), (x, z) => relieve.altura(x, z), relieve.x0); // hondura, pared y algas del Lácar
  const { n, x0, z0, lado } = relieve, alturas = texturaAlturas(relieve); // el espejo y la sombra de los cerros miran la misma
  Object.assign(m.uniforms, SALPICA_U, LEVIATAN_U, { espejado: { value: 0.55 } }, VIENTO_U, CLIMA_U, HORA_U, ENTORNO_U, { r: { value: ruido }, tRui: { value: ruido }, tCor: { value: sinCordillera }, zonaC: { value: new T.Vector4() }, sol: { value: LUZ }, tAlt: { value: alturas }, tFon: { value: fondo.textura }, zonaF: { value: fondo.zona }, tSat: { value: satelite }, zona: { value: new T.Vector4(x0, z0, lado, n) }, pasos: { value: 6 } });
  const grupo = new T.Group();
  for (const l of lagos) for (const [fuera, ...islas] of l.area) {
    const pts = (a: number[]) => Array.from({ length: a.length / 2 }, (_, i) => new T.Vector2(a[i * 2], a[i * 2 + 1]));
    const s = new T.Shape(pts(fuera)); s.holes.push(...islas.map((a) => new T.Path(pts(a))));
    const g = new T.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, l.cota, 0);
    const malla = new T.Mesh(g, m); malla.renderOrder = 6; grupo.add(malla); // después del suelo: así no se calcula lo que tapa la costa
  }
  return { grupo, material: m };
}
