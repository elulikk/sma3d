import * as T from 'three';
import { GOTAS_GLSL, definir } from './ambiente';
import { CLIMA_U } from './clima';
import { compartir } from './compartido';
import { ENTORNO_ALTURA, ENTORNO_GLSL, ENTORNO_U, Entorno } from './entorno';
import { VIENTO_GLSL, VIENTO_U } from './viento';
import { CAPA_LUCES, FAROL_GLSL, FAROL_U, elegirFaroles, prenderFaroles } from './faroles';
import { AIRE_GLSL, BRUMA, LUZ, LUZ_GLSL } from './atmosfera';
import { OSCURO, usarColores } from './colores';
import { HORA_U, SOL_ALTO, SOL_COLOR, hora } from './hora';
import { Posproceso } from './posproceso';
import { usarVidrios } from './vidrios';
import { parcharDano } from './dios/dano';
import { REAL_BRILLO, REAL_DESGASTE, REAL_PARS, REAL_U, SOL_REAL, usarRealismo } from './realismo';

/**
 * Motor de luz. `baja`: una sombra de 260 m y luz ambiente plana, lo más liviano. `media` y `alta`: sombras en tres mapas encajados,
 * nítidas de cerca y hasta más de un kilómetro, luz ambiente, bruma y reflejos que salen del mismo cielo (atmosfera.ts), y posproceso
 * (posproceso.ts). Se cambia en vivo con calidadRender(), y cada efecto por su cuenta con efectosRender(). En los sombreadores, `baja` es la
 * que tiene luz plana (NUM_HEMI_LIGHTS > 0); lo demás se compila aparte, para que apagado no cueste nada. `maxima` es `alta` más lo de realismo.ts
 * y posrealismo.ts: acá va todo lo pesado, sin cargarles nada a los otros.
 */
export type Nivel = 'baja' | 'media' | 'alta' | 'maxima';
export const NIVELES: Nivel[] = ['baja', 'media', 'alta', 'maxima'];
const tactil = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;

/** Un mapa de sombras: `lado` en píxeles, `alcance` en metros para cada costado, `paso` cada cuántos metros se vuelve a calcular. */
interface Mapa { lado: number; alcance: number; paso: number }
const MAPAS: Record<Nivel, Mapa[]> = {
  baja: [{ lado: tactil ? 2048 : 4096, alcance: 260, paso: 20 }],
  media: [{ lado: 2048, alcance: 42, paso: 6 }, { lado: 2048, alcance: 190, paso: 20 }, { lado: 2048, alcance: 1100, paso: 100 }],
  alta: [{ lado: 4096, alcance: 48, paso: 6 }, { lado: 4096, alcance: 240, paso: 24 }, { lado: 4096, alcance: 1600, paso: 120 }],
  maxima: [{ lado: 4096, alcance: 48, paso: 6 }, { lado: 4096, alcance: 240, paso: 24 }, { lado: 4096, alcance: 1600, paso: 120 }],
};

/** `reflejos`: lago y vidrios. `bruma` y `nubes`: simples en `baja`, con profundidad y volumen en los otros dos. */
export interface Efectos { sombras: boolean; reflejos: boolean; oclusion: boolean; brillo: boolean; bruma: boolean; nubes: boolean }
/** Los que trae prendidos cada nivel. */
export const efectosDe = (n: Nivel): Efectos => ({ sombras: true, bruma: true, nubes: true, reflejos: n !== 'baja', oclusion: n !== 'baja', brillo: n !== 'baja' });

let nivel: Nivel = tactil ? 'baja' : 'media', efectos = efectosDe(nivel), motor: Motor | undefined;
/** Cambia la calidad en vivo y deja prendidos los efectos de ese nivel; sin argumento dice cuál está puesta. Se puede llamar antes de que arranque el motor. */
export function calidadRender(n?: Nivel): Nivel {
  if (n && n !== nivel) { nivel = n; efectos = efectosDe(n); motor?.aplicar(); }
  return nivel;
}
/** Prende o apaga efectos sueltos, en cualquier nivel: `efectosRender({ sombras: false })`. Devuelve cómo quedaron todos. Va después de calidadRender(). */
export function efectosRender(cambios: Partial<Efectos> = {}): Efectos {
  const nuevos = { ...efectos, ...cambios };
  if ((Object.keys(nuevos) as (keyof Efectos)[]).some((k) => nuevos[k] !== efectos[k])) { efectos = nuevos; motor?.aplicar(); }
  return { ...efectos };
}

/** Lo de lejos que se apaga desde Ajustes (main.ts). */
export const DE_LEJOS = { niebla: true, sombrasNubes: true };

/* ---------- Sombras: tres luces iguales, cada una con su mapa; el sombreador usa la primera y busca en los mapas del más fino al más grueso. */
const SOMBRAS = `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
  // \`n\`: la normal de la cara, en unidades del mapa por metro. El punto se despega de la superficie justo lo que abarca la muestra, así una cara no se tapa a sí misma.
  // Borde: fino si lo que tapa está cerca del piso y más ancho si está lejos, como la sombra de una copa contra la de un cordón
  float luzTapa(sampler2DShadow m, vec3 p, vec3 n, float px, float metro, float giro){
    vec3 q = p + n * (.02 + .2 + px / metro); q.z -= 3. / LARGO_SOL; float lejos = 0.;
    if (metro * .2 > px * 1.1) for (int k = 0; k < 4; k++) lejos += texture(m, vec3(q.xy + vogelDiskSample(k, 4, giro) * metro * .2, q.z)); // ¿algo tapa a más de 3 m? En los mapas gruesos no hace falta: el borde mide siempre un píxel
    float r = max(px * 1.1, metro * mix(.2, .03, lejos * .25)), s = 0.;
    q = p + n * (.012 + (r + px * .8) / metro);
    for (int k = 3; k < 7; k++) s += texture(m, vec3(q.xy + vogelDiskSample(k, 7, giro) * r, q.z));
    if (s < .001 || s > 3.999) return s * .25; // si las cuatro de afuera coinciden, no es un borde
    for (int k = 0; k < 3; k++) s += texture(m, vec3(q.xy + vogelDiskSample(k, 7, giro) * r, q.z));
    if (realA.x > .5) { for (int k = 0; k < 9; k++) s += texture(m, vec3(q.xy + vogelDiskSample(k, 9, giro + 1.7) * r, q.z)); return s / 16.; } // con siete se ve la trama
    return s / 7.;
  }
  // \`corre\`: cuánto se movió con el viento la copa que da esta sombra. Se lee el mapa donde estaba antes de moverse
  float luzSombra(vec3 cara, vec3 corre){
    float s = 0., falta = 1., giro = interleavedGradientNoise(gl_FragCoord.xy) * PI2;
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
      if (falta > .001) {
        vec3 p = vDirectionalShadowCoord[ i ].xyz - mat3(directionalShadowMatrix[ i ]) * corre; vec2 b = abs(p.xy - .5); float f = 1. - smoothstep(.43, .495, max(b.x, b.y));
        if (f > 0. && p.z < 1.) {
          s += falta * f * luzTapa(directionalShadowMap[ i ], p, mat3(directionalShadowMatrix[ i ]) * cara, 1. / directionalLightShadows[ i ].shadowMapSize.x, directionalLightShadows[ i ].shadowRadius, giro); falta *= 1. - f;
        }
      }
    }
    #pragma unroll_loop_end
    return s + falta;
  }
  // Para el follaje: una sola muestra por mapa. Son muchas hojas encimadas, y el borde fino no se distingue
  float sombraHoja(){
    float s = 0., falta = 1.;
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
      if (falta > .001) {
        vec3 p = vDirectionalShadowCoord[ i ].xyz; vec2 b = abs(p.xy - .5); float f = 1. - smoothstep(.43, .495, max(b.x, b.y));
        if (f > 0. && p.z < 1.) { s += falta * f * texture(directionalShadowMap[ i ], vec3(p.xy, p.z - .22 / LARGO_SOL)); falta *= 1. - f; }
      }
    }
    #pragma unroll_loop_end
    return s + falta;
  }
  vec3 vienSombra(vec3 rayo, vec3 cara){
    if (vienB.w < .5) return vec3(0.);
    vec3 q = cameraPosition + rayo - entoCentro.xyz; vec2 u = (q.xz - horaLuz.xz / horaLuz.y * q.y) / entoCentro.w; vec2 b = abs(u); if (max(b.x, b.y) > .98) return vec3(0.);
    float cede = textureLod(entoMapa, entoUv(u), 0.).g; if (cede < .002) return vec3(0.);
    vec2 pie = cameraPosition.xz + rayo.xz; vec2 v = vienVa(pie, 0.) * cede + vienA.z * min(cede, .1) * .28 * vec2(sin(vienA.w * 3.3 + pie.x * 2.1 + pie.y), cos(vienA.w * 2.9 + pie.y * 2.3)); // las hojas, además, tiemblan
    vec3 d = vec3(v.x, 0., v.y); float a = dot(cara, horaLuz);
    return a < .15 ? vec3(0.) : d - horaLuz * dot(d, cara) / a; // sin salirse de la cara que recibe la sombra
  }
#endif`;
const AL_SOL = 'if (receiveShadow && horaAsoma > .002 && directLight.color.r > .002 && dot(geometryNormal, directLight.direction) > 0.) {';
/** Las luces de un material de hojas: la sombra corta de arriba, y también en las caras que no miran al sol, que dejan pasar la luz. */
export const lucesDeHojas = () => T.ShaderChunk.lights_fragment_begin.replace(AL_SOL, 'if (receiveShadow && horaAsoma > .002 && directLight.color.r > .002) luzSoleado = sombraHoja();\n    if (false) {');
const TAPADO = new T.Color().setRGB(0.42, 0.47, 0.52); // horizonte de un día gris, en `baja`
const NIEBLA = new T.Color().setRGB(0.72, 0.75, 0.8); // la de la mañana, en `baja`
const JUNTAR = 20; // cuadros
const LARGO = 3200; // metros de punta a punta que ve cada mapa a lo largo del rayo de sol

/* ---------- Bruma, vidrios y cuánta luz directa hay. */
const VIDRIO = `
#if defined( VIDRIO ) && defined( USE_MAP )
  { // Los vidrios se reconocen por el celeste de la textura: adentro oscuro, y encima el cielo o la vereda de enfrente
    #ifdef USE_NORMALMAP
    float vidrio = smoothstep(.36, .1, mapN.z); // con relieve (normales.ts) el mapa dice justo dónde hay vidrio
    #else
    float vidrio = clamp((sampledDiffuseColor.b - sampledDiffuseColor.r * 1.08) / (sampledDiffuseColor.b + sampledDiffuseColor.r + .02) * 9., 0., 1.);
    #endif
    if (vidrio > 0.) { // sin vLuzRayo: con la luz simple no existe
      vec3 v = transformDirectionByInverseViewMatrix(-normalize(vViewPosition), viewMatrix), n = transformNormalByInverseViewMatrix(nonPerturbedNormal, viewMatrix); // la cara lisa: el bisel del relieve, mirando arriba, dejaba motitas de sol
      vec2 q = fract(sin(floor(vMapUv * vec2(2., 1.)) * mat2(12.99, 78.23, 39.35, 11.14)) * 4375.85) - .5; vec3 e = reflect(v, normalize(n + q.xyx * .05)); // cada paño, apenas torcido: no reflejan todos lo mismo
      float roce = 1. - max(dot(-v, n), 0.), a = atan(e.z, e.x), techos = .13 + .05 * sin(a * 7.) * sin(a * 3.1 + 1.) + .03 * sin(a * 31.);
      vec3 enfrente = mix(vec3(.1, .095, .085), vec3(.2, .17, .13), smoothstep(-.4, .05, e.y)) * (.8 + .2 * sin(a * 19.)) * horaAmb;
      vec3 r = mix(enfrente, luzFondo(e), smoothstep(techos - .02, techos + .02, e.y));
      vec3 c = mix(outgoingLight * .45, r, .1 + .85 * pow(roce, 4.)) + vec3(1., .88, .68) * horaDir * pow(max(dot(e, horaLuz), 0.), 900.) * 12. * step(0., dot(n, horaLuz)) * luzSoleado * max(0., 1. - climA.x * 1.5);
      if (horaCielo.z > 0.) { // de noche, algunas ventanas con luz: siempre las mismas de cada pared
        vec3 rayo = (vec4(-vViewPosition, 0.) * viewMatrix).xyz, pw = cameraPosition + rayo, cara = transformNormalByInverseViewMatrix(nonPerturbedNormal, viewMatrix); vec2 en = fract(vMapUv); // la cara lisa: con el relieve cambiaría en los bordes
        float az = fract(sin(dot(vec3(floor(vMapUv), floor(dot(pw, cara) * .31 + dot(floor(cara.xz * 8. + .5), vec2(7., 13.)))), vec3(12.99, 78.23, 37.72))) * 43758.55), cual = fract(az * 131.);
        float cortina = cual < .55 ? .8 + .2 * sin(en.x * 90.) * smoothstep(60., 15., -rayo.y + length(rayo)) : .35 + .75 * smoothstep(.1, .8, en.y); // corrida, o el cuarto alumbrado desde el techo
        c += mix(vec3(1., .46, .14), vec3(1., .66, .33), fract(az * 57.)) * horaCielo.z * step(az, horaCielo.w) * (.09 + .15 * fract(az * 313.)) * cortina;
      }
      outgoingLight = mix(outgoingLight, c, vidrio); luzDirecta = mix(luzDirecta, .8, vidrio);
    }
  }
#endif`;

/* ---------- Mojado: vale para todo lo que tiene luz. Los pisos se oscurecen y reflejan el cielo; en lo llano se junta agua; bajo techo, seco. */
const HOJAS = '( defined( HOJAS ) || defined( FINO ) || ! defined( OPAQUE ) )';
const MOJADO = `
  ${GOTAS_GLSL}
  float climHondo = -.1; // cuánto se junta el agua acá: lo pone el terreno (sobre todo contra el cordón; el pasto no)
  float climEspejo = 0.; // lo que le toca reflejar de verdad en el posproceso (posproceso.ts)
  float climMoja = 0., climCharco = 0.; vec3 climN = vec3(0., 1., 0.); // para el reflejo, que va al final
  float climRuido(vec2 p){ vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); vec4 h = fract(sin(vec4(0., 1., 57., 58.) + dot(i, vec2(1., 57.))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
  void climMojar(inout vec3 c, inout vec3 normal, vec3 rayo, vec3 cara){
    vec3 p = cameraPosition + rayo, q = p - entoCentro.xyz; float d = length(rayo); climMoja = climA.z;
    vec2 u = (q.xz + cara.xz * .45) / entoCentro.w; if (climB.y > .5 && max(abs(u.x), abs(u.y)) < .98) climMoja *= 1. - smoothstep(.5, 1.4, textureLod(entoMapa, entoUv(u), 0.).r - ALTURA. - q.y);
    float arriba = smoothstep(-.1, .6, cara.y); climMoja *= mix(.45, 1., arriba);
    if (climA.w > 0. && climB.z > .5 && climHondo > -.3 && d < 110. && cara.y > .97) {
      float h = climRuido(p.xz / 3.1) * .6 + climRuido(p.xz / .9 + 5.) * .25 + climRuido(p.xz / .23) * .06 + climHondo, tope = mix(1.05, .58, climA.w);
      climCharco = smoothstep(tope, tope + .07, h) * smoothstep(.97, .99, cara.y) * smoothstep(110., 50., d) * step(.5, climMoja);
    }
    c *= mix(1., mix(.52, .3, climCharco), climMoja);
    // En las paredes el agua baja en chorreaduras, más oscuras
    if (climMoja > .01 && d < 90.) c *= 1. - .34 * climA.z * (1. - arriba) * smoothstep(.45, .75, climRuido(vec2((p.x + p.z) * 2.7, p.y * .3))) * smoothstep(90., 40., d);
    climN = normalize(mix(inverseTransformDirection(normal, viewMatrix), vec3(0., 1., 0.), max(climCharco, climMoja * .5 * arriba)));
    if (climCharco > 0. && climA.y > 0. && d < 26.) { vec2 g = climGotas(p.xz, climB.x) * .16 * climA.y * climCharco * smoothstep(26., 8., d); climN = normalize(climN + vec3(g.x, 0., g.y)); }
    climMoja *= arriba * smoothstep(420., 120., d) * (1. - .85 * step(climHondo, -.5)); normal = normalize((viewMatrix * vec4(climN, 0.)).xyz);
  }`;
const REFLEJA = `
  #if NUM_HEMI_LIGHTS == 0 && ! ${HOJAS}
  if (climMoja > .01 && climB.z > .5) {
    vec3 v = normalize(vLuzRayo), e = reflect(v, climN); e.y = abs(e.y); float roce = pow(1. - max(dot(-v, climN), 0.), 4.), plano = step(.96, climN.y), f = climMoja * mix(mix(.04 + .3 * roce, .04 + .46 * roce, plano), .16 + .8 * roce, climCharco);
    outgoingLight = mix(outgoingLight, luzFondo(e) * mix(.5, 1., smoothstep(.03, .3, e.y)), f); luzDirecta = mix(luzDirecta, .8, f); // bajo, refleja lo de enfrente: más oscuro
    if (plano * f > .03) climEspejo = min(f, .9) + 2. * step(.5, climCharco); // los charcos, aparte: reflejan nítido
  }
  #endif`;

/** Se cambia una sola vez el sombreador de three, y así vale para todos los materiales sin tocarlos de a uno. */
function parchar() {
  const C = T.ShaderChunk as Record<string, string>;
  if (C.shadowmap_pars_fragment.includes('luzSombra')) return;
  C.shadowmap_pars_fragment += VIENTO_GLSL + SOMBRAS.replaceAll('LARGO_SOL', LARGO.toFixed(1));
  // Lo que le resta sol a cada punto desde lejos, calculado por vértice: las sombras de las nubes que pasan y, en la cordillera, la de sus propios cerros
  const conSol = 'defined( LAMBERT ) || defined( STANDARD ) || defined( PHONG )';
  C.fog_pars_vertex += `\n#if ${conSol}\n varying float vLejSol;\n uniform vec4 lejA; uniform vec3 horaLuz;\n #ifdef CORDILLERA\n attribute float soleado;\n #endif
  float lejRuidoV(vec2 p){ vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); vec4 h = fract(sin(mod(vec4(0., 1., 57., 58.) + dot(i, vec2(1., 57.)), 6283.)) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }\n#endif\n`;
  C.fog_vertex += `\n#if ${conSol}
    vLejSol = 1.;
    #ifdef CORDILLERA
    vLejSol = soleado;
    #endif
    if (lejA.y > 0.) { vec3 lp = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz + cameraPosition; vec2 lq = (lp.xz + horaLuz.xz / max(horaLuz.y, .3) * (2140. - lp.y) + lejA.z * vec2(7., 4.)) / 1100.; // donde su rayo de sol cruza las nubes, que corren como las del cielo
      vLejSol *= 1. - lejA.y * smoothstep(.5, .68, lejRuidoV(lq) * .66 + lejRuidoV(lq * 2.9) * .34); }
  #endif\n`;
  C.fog_pars_fragment += `\n#if ${conSol}\n varying float vLejSol;\n#endif\n`;
  compartir({ ...VIENTO_U, ...ENTORNO_U, ...CLIMA_U, ...HORA_U, ...REAL_U, ...FAROL_U });
  const antes = C.lights_fragment_begin, desde = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
  if (!antes.includes(desde)) throw new Error('three cambió lights_fragment_begin: revisar render.ts');
  // Bruma con profundidad: es la que se usa cuando la de la escena es T.Fog; con T.FogExp2 queda la simple de three
  const honda = 'defined( USE_FOG ) && ! defined( FOG_EXP2 )';
  const rayo = `( ${honda} ) || ( defined( LAMBERT ) || defined( STANDARD ) || defined( PHONG ) ) && NUM_HEMI_LIGHTS == 0`; // con luz del cielo, también sin bruma: lo usan el viento y lo mojado
  C.fog_pars_vertex += `\n#if ${rayo}\n varying vec3 vLuzRayo;\n#endif\n`;
  C.fog_vertex += `\n#if ${rayo}\n vLuzRayo = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;\n#endif\n`;
  C.fog_pars_fragment += `\n#if ${rayo}\n varying vec3 vLuzRayo;\n#endif\n${AIRE_GLSL}\n${ENTORNO_GLSL}\n${MOJADO.replace('ALTURA', String(ENTORNO_ALTURA))}\n${REAL_PARS}\n${FAROL_GLSL}\n`;
  usarColores();
  // Va antes de la curva de color, y así da lo mismo dibujar derecho a la pantalla o pasar por el posproceso
  C.tonemapping_fragment = `#if ${honda}
    gl_FragColor.rgb = luzAire(gl_FragColor.rgb, cameraPosition.y, vLuzRayo);
    #if defined( OPAQUE ) && ! defined( TONE_MAPPING )
      if (gl_FragColor.a >= 0.) gl_FragColor.a = mix(1., gl_FragColor.a, luzPasaAire(cameraPosition.y, vLuzRayo).g); // negativa: piso que refleja
    #endif
  #endif
  ${C.tonemapping_fragment}`;
  // La bruma liviana de `baja`, que al menos vaya azulando: cada color con su distancia
  const simple = 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );';
  if (!C.fog_fragment.includes(simple)) throw new Error('three cambió fog_fragment: revisar render.ts');
  C.fog_fragment = `#if ! ( ${honda} )\n${C.fog_fragment.replace(simple, `
    #ifdef FOG_EXP2
    float lejD = min(vFogDepth, 12000.) + max(vFogDepth - 12000., 0.) * .12; vec3 lejF = 1. - exp(-fogDensity * fogDensity * lejD * lejD * vec3(.7, 1., 1.6)); // pasados los 12 km cierra mucho más despacio: si no, la cordillera no existe gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * mix(vec3(.84, .95, 1.12), vec3(1.), lejF.g), lejF);
    #else
    ${simple}
    #endif`)}\n#endif`;
  // En lo opaco, la transparencia no se usa: ahí va qué parte de la luz es directa, para que la oclusión del posproceso oscurezca solo la ambiente.
  // Derecho a la pantalla (TONE_MAPPING) no: ahí la transparencia se vería
  const conLuz = '( defined( LAMBERT ) || defined( STANDARD ) || defined( PHONG ) )';
  C.opaque_fragment = `#if ${conLuz}
    // Hasta lo más oscuro devuelve un poco del cielo por el brillo de su superficie: sin esto, la madera barnizada en sombra queda negra
    #ifdef LAMBERT
    { vec3 r = irradiance * RECIPROCAL_PI * .035; reflectedLight.indirectDiffuse += r; outgoingLight += r; }
    #endif
    ${REAL_BRILLO.replaceAll('NO_LISO', HOJAS)}
    float luzDirecta = 1. - clamp(dot(reflectedLight.indirectDiffuse, vec3(.33)) / max(dot(outgoingLight, vec3(.33)), 1e-4), 0., 1.);
    ${VIDRIO}
    ${REFLEJA}
  #endif
  ${C.opaque_fragment}
  #if ${conLuz} && defined( OPAQUE ) && ! defined( TONE_MAPPING )
    #ifdef FINO
    gl_FragColor.a = 2.; // briznas (pasto, coirón): ni se oscurecen ni oscurecen a lo de al lado, o el pasto a la sombra queda negro
    #else
    gl_FragColor.a = climEspejo > 0. ? -climEspejo : luzDirecta; // negativa: piso mojado, y cuánto refleja
    #endif
  #endif`;
  C.lights_lambert_fragment = `
  ${REAL_DESGASTE.replaceAll('NO_LISO', HOJAS)}
  if (climA.x + climA.z > .002) {
    #if ${HOJAS}
    diffuseColor.rgb *= 1. + .45 * climA.x - .15 * climA.z; // sin sol, la luz igual atraviesa las hojas
    #elif NUM_HEMI_LIGHTS == 0
    vec3 climCara = normalize(cross(dFdx(vLuzRayo), dFdy(vLuzRayo))); climMojar(diffuseColor.rgb, normal, vLuzRayo, dot(climCara, vLuzRayo) > 0. ? -climCara : climCara);
    #else
    diffuseColor.rgb *= 1. - .38 * climA.z;
    #endif
  }
  ${C.lights_lambert_fragment}`;
  // La chapa de los autos (Phong): además de oscurecerse, brilla por todos lados
  C.lights_phong_fragment = `
  #if NUM_HEMI_LIGHTS == 0 && ! ${HOJAS}
  if (climA.z > .002) {
    vec3 climCara = normalize(cross(dFdx(vLuzRayo), dFdy(vLuzRayo))); climMojar(diffuseColor.rgb, normal, vLuzRayo, dot(climCara, vLuzRayo) > 0. ? -climCara : climCara);
    climMoja = max(climMoja, .7 * climA.z);
  }
  #endif
  ${C.lights_phong_fragment}`;
  parcharDano();
  const plana = '#if ( NUM_HEMI_LIGHTS > 0 )';
  if (!antes.includes(plana)) throw new Error('three cambió lights_fragment_begin: revisar render.ts');
  C.lights_pars_begin += LUZ_GLSL;
  const unSol = 'getDirectionalLightInfo( directionalLight, directLight );';
  if (!antes.includes(unSol)) throw new Error('three cambió lights_fragment_begin: revisar render.ts');
  C.lights_fragment_begin = antes.replace(plana, `#if NUM_HEMI_LIGHTS == 0
    vec3 luzHacia = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
    irradiance += climA.x > 0. ? mix(luzCielo(luzHacia), mix(vec3(.62, .62, .6), vec3(1.78, 1.92, 2.08), .5 + .5 * luzHacia.y) * (1. - .3 * climA.y) * horaAmb, climA.x) : luzCielo(luzHacia); // tapado: pareja, de todos lados
    if (faroN > 0) reflectedLight.directDiffuse += luzFaroles(cameraPosition + vLuzRayo, luzHacia) * BRDF_Lambert( material.diffuseColor );
  #endif
  ${plana}`).replace(desde, `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && defined( RE_Direct )
    getDirectionalLightInfo( directionalLights[ 0 ], directLight );
    float luzSoleado = 1.;
    #ifdef CORDILLERA
    float horaAsoma = 1.; // más allá del mapa: su sombra viene calculada por vértice
    #else
    float horaAsoma = horaCerro(cameraPosition.xz + vLuzRayo.xz); // lo que está detrás de un cerro no mira los otros mapas
    #endif
    vec3 luzCara = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); // la cara tal cual, sin el relieve de la textura
    ${AL_SOL}
      if (dot(luzCara, directLight.direction) < 0.) luzCara = -luzCara;
      vec3 vienCara = (vec4(luzCara, 0.) * viewMatrix).xyz;
      luzSoleado = luzSombra(vienCara * sqrt(1. - pow2(dot(luzCara, directLight.direction))), vienSombra(vLuzRayo, vienCara));
    }
    if (horaSol.y < -.02) luzSoleado = mix(.55, 1., luzSoleado); // la luna recorta apenas: una sombra dura a esa luz parece una pared pintada a la mitad
    luzSoleado *= horaAsoma; directLight.color *= luzSoleado * vLejSol;
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  #elif ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
    float luzSoleado = 1.;`).replace(unSol, `${unSol} directLight.color *= vLejSol;`);
}

const LUZ_TORMENTA = new T.Color(0x8fa0d8), NIEBLA_TORMENTA = new T.Color(0x14151d);

export class Motor {
  readonly luz = new T.DirectionalLight(SOL_COLOR, 3.1);
  readonly pos: Posproceso; readonly entorno: Entorno;
  private luces = [this.luz, new T.DirectionalLight(0, 0), new T.DirectionalLight(0, 0)];
  private plana = new T.HemisphereLight(0xbcd6ea, 0xc2b69c, 1.85);
  private mapas: Mapa[] = [];
  private pendientes = new Set<number>(); // mapas que ya no cubren donde está el que mira
  private viejos = new Set<number>(); // los que cubren bien, pero cambió algo de lo que da sombra
  private hechos = [0, 0, 0]; private cuadro = 0; // en qué cuadro se rehízo cada uno
  private rumbos = [0, 1, 2].map(() => ({ sol: LUZ.clone(), ex: new T.Vector3(), ey: new T.Vector3() })); private girado = 0; // hacia dónde estaba el sol cuando se hizo cada mapa, y sus costados
  private quiere: { lado?: number; alcance?: number } = {};

  /** Dibujos que solo sirven para dar sombra: en la imagen no salen, y se saltean si no hay ningún mapa por rehacer. */
  soloSombra: T.Object3D[] = [];
  /** Grupo de los árboles, para que los lejanos también den sombra (ver sombraBosque). */
  bosque?: T.Object3D;

  constructor(private render: T.WebGLRenderer, private escena: T.Scene) {
    this.luz.intensity = SOL_ALTO; parchar(); this.pos = new Posproceso(render); this.entorno = new Entorno(render, LUZ); motor = this;
    render.shadowMap.enabled = true; render.shadowMap.type = T.PCFShadowMap;
    render.shadowMap.autoUpdate = false; // nada se mueve: cada mapa se recalcula solo al desplazarse
    this.rumbos.forEach((_, i) => this.girar(i));
    for (const l of this.luces) { l.shadow.autoUpdate = false; escena.add(l, l.target); }
    escena.add(this.plana);
    this.aplicar();
  }

  private girar(i: number) { const r = this.rumbos[i]; r.sol.copy(LUZ); r.ex.set(r.sol.z, 0, -r.sol.x).normalize(); r.ey.crossVectors(r.sol, r.ex); }

  /** Para el panel de ajustes: `lado` del mapa en píxeles (0 = sin sombras) y `alcance` en metros, medido como en `baja` (260 es lo normal). */
  ajustarSombras(quiere: { lado?: number; alcance?: number }) { Object.assign(this.quiere, quiere); this.aplicar(); }

  /** De qué dependen todos los sombreadores a la vez: si cambia, hay que preparar todo de nuevo (ver portero.ts). */
  get sello() { return `${this.luces.map((l) => +l.visible + +l.castShadow)}${this.plana.visible}${this.escena.fog === this.honda}${!this.escena.fog}${this.pos.hace}${this.render.clippingPlanes.length}`; }
  /** Dónde se dibuja la escena. */
  get destino() { return this.pos.destino; }
  /** Mapas de sombra que falta hacer. */
  get porHacer() { return this.luz.intensity < 0.01 ? 0 : [0, 1, 2].filter((i) => (this.pendientes.has(i) || this.viejos.has(i)) && !(i === 0 && this.altoFino)).length; }
  private altoFino = false;
  /** Con la imagen tapada los mapas viejos se rehacen sin esperar, pero recién cuando `carga.ts` no tiene nada más pendiente: antes sería hacerlos de más. */
  apuro = false; tranquilo = false;

  aplicar() {
    const { lado, alcance } = this.quiere, tope = this.render.capabilities.maxTextureSize, alto = nivel !== 'baja';
    this.mapas = lado === 0 || !efectos.sombras ? [] : MAPAS[nivel].map((m, i) => ({ ...m, lado: Math.min(lado ?? m.lado, tope, nivel === 'media' && i ? 2048 : tope), alcance: m.alcance * (alcance ?? 260) / 260 }));
    this.luces.forEach((l, i) => {
      const m = this.mapas[i], s = l.shadow; l.castShadow = !!m; l.visible = !!m || !i;
      if (!m || s.mapSize.x !== m.lado) { s.map?.depthTexture?.dispose(); s.map?.dispose(); s.map = null; }
      if (!m) return;
      const pixel = (2 * m.alcance) / m.lado;
      s.mapSize.setScalar(m.lado); s.radius = alto ? 1 / (2 * m.alcance) : 1; // en cascada `radius` lleva cuánto mide un metro en el mapa
      s.normalBias = alto ? 0 : Math.max(0.12, pixel / 2); s.bias = alto ? 0 : -0.0002; // en cascada lo despega el sombreador
      Object.assign(s.camera, { left: -m.alcance, right: m.alcance, top: m.alcance, bottom: -m.alcance, near: 1, far: alto ? LARGO + 1 : 1600 }); s.camera.updateProjectionMatrix();
      l.target.position.set(1e9, 0, 0); l.position.copy(l.target.position).addScaledVector(LUZ, 800); l.target.updateMatrixWorld();
    });
    this.pendientes.clear(); this.viejos.clear(); this.plana.visible = !alto; // sin ella, el sombreador usa la del cielo
    this.nublar();
    this.mapas.forEach((_, i) => this.pendientes.add(i)); this.pos.usar(efectos, nivel); usarRealismo(nivel === 'maxima'); usarVidrios(efectos.reflejos); this.retocar = true;
    this.escena.fog = !efectos.bruma ? null : alto ? this.honda : this.simple;
  }
  private retocar = false; private sol = 1;
  /** Una vez por cuadro. `sol`: cuánto dejan pasar las nubes, de 0 a 1. Lo demás sale de `CLIMA_U` y de la hora. */
  nublar(sol = this.sol) {
    const { x: gris, y: llueve } = CLIMA_U.climA.value, d = HORA_U.horaDir.value, a = HORA_U.horaAmb.value, fuerza = Math.max(d.x, d.y, d.z), simple = nivel === 'baja'; this.sol = sol;
    const lej = HORA_U.lejA.value, calma = DE_LEJOS.niebla ? hora.niebla : 0;
    lej.set(efectos.bruma ? (calma * (1 - 0.7 * llueve)) / 750 : 0, DE_LEJOS.sombrasNubes && efectos.nubes ? 0.66 * (1 - Math.min(1, Math.max(0, (gris - 0.1) / 0.6))) * Math.min(1, Math.max(0, HORA_U.horaSol.value.y / 0.12)) : 0, (performance.now() / 1000) % 100000, calma);
    this.luz.color.copy(SOL_COLOR); if (hora.viva && fuerza > 0) { this.luz.color.r *= d.x / fuerza; this.luz.color.g *= d.y / fuerza; this.luz.color.b *= d.z / fuerza; }
    this.luz.intensity = (simple ? 3.1 : nivel === 'maxima' ? SOL_ALTO * SOL_REAL : SOL_ALTO) * sol * fuerza * (hora.viva && !this.finos ? hora.aca : 1); // sin el mapa de los cerros, se tapa para todo a la vez
    this.pos.claridad = (1 + 0.12 * gris) * hora.claridad * OSCURO; this.render.toneMappingExposure = (simple ? 1.05 : 1.17) * hora.claridad * OSCURO; prenderFaroles(!this.pos.hace);
    // La tormenta de la parca: casi sin sol y todo más oscuro, salvo cuando cae un relámpago
    const { x: tor, y: rayo } = HORA_U.horaTor.value;
    if (tor > 0) {
      this.luz.color.lerp(LUZ_TORMENTA, tor); this.luz.intensity = this.luz.intensity * (1 - 0.9 * tor) + 0.9 * tor + 6 * rayo;
      const baja = 1 - 0.34 * tor + 0.5 * rayo; this.pos.claridad *= baja; this.render.toneMappingExposure *= baja;
    }
    if (!simple) return;
    this.plana.intensity = 1.85 + 1.9 * gris - 0.5 * llueve; this.plana.color.set(0xbcd6ea).lerp(TAPADO, gris * 0.7); this.plana.groundColor.set(0xc2b69c);
    this.simple.color.copy(BRUMA).lerp(TAPADO, gris).lerp(NIEBLA, lej.x * 350).multiplyScalar(1 - 0.25 * llueve); this.simple.density = 0.000072 + 0.00004 * gris + 0.0008 * llueve + lej.x * 0.11;
    this.simple.color.lerp(NIEBLA_TORMENTA, tor);
    if (hora.viva) for (const c of [this.plana.color, this.plana.groundColor, this.simple.color]) { c.r *= a.x; c.g *= a.y; c.b *= a.z; }
  }
  /** Si cada lugar tiene su propia sombra de los cerros. */
  private get finos() { return nivel !== 'baja' && this.mapas.length > 1 && hora.efectos > 1; }
  private honda = new T.Fog(BRUMA); private simple = new T.FogExp2(BRUMA, 0.000036);

  /** Dibuja el cuadro. `alto`: metros sobre el suelo, para que la oclusión abarque más desde el aire. */
  dibujar(escena: T.Scene, camara: T.PerspectiveCamera, alto: number) {
    if (this.retocar) { // los materiales propios sin luces no se enteran solos de que cambió el nivel
      this.retocar = false;
      escena.traverse((o) => {
        const m = (o as T.Mesh).material as T.ShaderMaterial | undefined; if (!m?.isShaderMaterial) return;
        m.needsUpdate = true; if (m.uniforms.pasos) m.uniforms.pasos.value = nivel === 'maxima' ? 14 : nivel === 'alta' ? 9 : 6;
        if (!m.uniforms.pasos) return;
        const lago = !!m.uniforms.tAlt; definir(m, 'NUBES', efectos.nubes); definir(m, lago ? 'REFLEJO' : 'CIELO', lago ? efectos.reflejos : nivel !== 'baja');
        if (lago && !efectos.reflejos) m.uniforms.tAlt.value.dispose(); // devuelve la memoria; si se prende se vuelve a subir sola
      });
    }
    camara.layers.enable(CAPA_LUCES);
    for (const o of this.soloSombra) o.visible = this.render.shadowMap.needsUpdate;
    elegirFaroles(camara.position, nivel !== 'baja');
    if (this.pos.hace) this.pos.dibujar(escena, camara, alto, this.mapas.length > 1 && this.luz.intensity > 0.01 ? this.luces : undefined); else this.render.render(escena, camara);
  }

  /**
   * Cambió algo que da sombra (llegó un cuadrado, se reacomodaron los árboles): se rehacen los `cuantos` mapas más finos, de a uno por cuadro. Los
   * cambios seguidos se juntan: por esto, cada mapa se rehace a lo sumo una vez cada `JUNTAR` cuadros.
   */
  sombrasViejas(cuantos = 3) {
    this.entorno.envejecer();
    this.mapas.forEach((_, i) => { if (i < cuantos) this.viejos.add(i); }); }

  /**
   * Una vez por cuadro. Cada mapa acompaña al que mira a saltos de un número entero de píxeles, medidos de costado al sol: los bordes caen
   * siempre en el mismo lugar y no tiemblan al caminar. Se rehace a lo sumo uno por cuadro, el que haga más falta.
   */
  seguir(x: number, suelo: number, z: number, alto: number) {
    this.cuadro++; const altoFino = this.altoFino = this.mapas.length > 1 && alto > 90; // volando el más fino no se nota
    this.entorno.conCopas = nivel !== 'baja' && this.mapas.length > 1 && this.luz.intensity > 0.01 && LUZ.y > 0.16 && VIENTO_U.vienA.value.z > 0; this.entorno.conCerros = hora.viva && this.finos && this.luz.intensity > 0.01; this.entorno.conTechos = nivel !== 'baja' && CLIMA_U.climB.value.z > 0.5 && CLIMA_U.climA.value.z > 0; this.entorno.seguir(x, suelo, z, alto); VIENTO_U.vienB.value.w = +this.entorno.conCopas; CLIMA_U.climB.value.y = +(this.entorno.conTechos && alto < 60);
    const p = new T.Vector3(x, suelo, z), media = nivel === 'baja' ? 800 : LARGO / 2;
    if (hora.viva) this.moverSol(altoFino);
    const lugar = (m: Mapa, i: number) => {
      const { sol, ex, ey } = this.rumbos[i], pixel = (2 * m.alcance) / m.lado, q = Math.max(1, Math.round(m.paso / pixel)) * pixel, r = (v: number, k = q) => Math.round(v / k) * k;
      const c = new T.Vector3().addScaledVector(ex, r(p.dot(ex))).addScaledVector(ey, r(p.dot(ey))).addScaledVector(sol, r(p.dot(sol), 100));
      if (c.distanceToSquared(this.luces[i].target.position) > pixel * pixel * 0.25 && !(i === 0 && altoFino)) this.pendientes.add(i);
      return c;
    }, donde = this.mapas.map(lugar);
    if (this.luz.intensity < 0.01) return; // sin sol no hay sombras: cuando vuelva se hacen las que falten
    const lejos = (i: number) => this.luces[i].target.position.distanceTo(p) / this.mapas[i].alcance;
    const maduros = [...this.viejos].filter((i) => (this.apuro ? this.tranquilo : this.cuadro - this.hechos[i] >= JUNTAR) && !(i === 0 && altoFino && this.luces[0].shadow.map));
    const cual = [...this.pendientes].sort((a, b) => lejos(b) - lejos(a))[0] ?? maduros.sort((a, b) => this.hechos[a] - this.hechos[b])[0];
    if (cual === undefined) return;
    this.pendientes.delete(cual); this.viejos.delete(cual); this.hechos[cual] = this.cuadro;
    if (hora.viva) { this.girar(cual); donde[cual] = lugar(this.mapas[cual], cual); this.pendientes.delete(cual); if (!cual) this.entorno.envejecer(); }
    const l = this.luces[cual]; l.target.position.copy(donde[cual]); l.position.copy(donde[cual]).addScaledVector(LUZ, media); l.target.updateMatrixWorld(); l.updateMatrixWorld();
    if (cual === 2 && this.bosque) sombraBosque(this.bosque, p);
    l.shadow.needsUpdate = this.render.shadowMap.needsUpdate = true;
  }
  /**
   * El sol se movió: la luz gira en cada cuadro, y los mapas se rehacen de a uno, bien separados, cuando lo que se corrió la sombra ya se notaría.
   * Entre medio, cada mapa se lee con el rumbo con que se hizo.
   */
  private moverSol(altoFino: boolean) {
    const l = this.luz; l.position.copy(l.target.position).addScaledVector(LUZ, nivel === 'baja' ? 800 : LARGO / 2); l.updateMatrixWorld();
    let cual = -1, mas = 1; this.mapas.forEach((_, i) => { const g = this.rumbos[i].sol.angleTo(LUZ); if (g > 0.05) { if (!(i === 0 && altoFino)) this.pendientes.add(i); } else if (g / [0.0035, 0.006, 0.011][i] > mas && !(i === 0 && altoFino)) { mas = g / [0.0035, 0.006, 0.011][i]; cual = i; } });
    if (cual >= 0 && !this.pendientes.size && this.cuadro - this.girado >= 10) { this.girado = this.cuadro; this.pendientes.add(cual); }
  }
}

const hondos = new Map<T.Material, { m: T.MeshDepthMaterial; ojo: { value: T.Vector3 } }>();
/**
 * Los árboles lejanos se inflan y se acomodan en su sombreador: para que den sombra, el que escribe el mapa tiene que hacer la misma cuenta.
 * Se arma uno a partir del material original, con la posición del que mira en lugar de la cámara (que ahí es la del sol).
 */
function sombraBosque(grupo: T.Object3D, ojo: T.Vector3) {
  for (const o of grupo.children as T.Mesh[]) {
    if (!o.geometry?.attributes.aPos) continue;
    const original = o.material as T.Material; let h = hondos.get(original);
    if (!h) {
      const m = new T.MeshDepthMaterial({ side: T.DoubleSide }), u = { value: new T.Vector3() }; hondos.set(original, (h = { m, ojo: u }));
      m.onBeforeCompile = (s, r) => {
        s.vertexShader = s.vertexShader.replace(/#ifdef USE_DISPLACEMENTMAP[\s\S]*?#endif/, '#include <beginnormal_vertex>');
        const fragmento = s.fragmentShader; original.onBeforeCompile(s, r); s.fragmentShader = fragmento; // del original interesa solo la forma
        Object.assign(s.uniforms, original.userData.enSombra); // y lo que cambia cuando es para la sombra
        s.uniforms.ojoReal = u; s.vertexShader = s.vertexShader.replaceAll('cameraPosition', 'ojoReal').replace('#include <common>', '#include <common>\nuniform vec3 ojoReal;');
      };
      m.customProgramCacheKey = () => `sombra-${original.uuid}`;
    }
    if (JSON.stringify(h.m.defines) !== JSON.stringify(original.defines)) { h.m.defines = { ...original.defines }; h.m.needsUpdate = true; } // redondas o facetadas, la sombra igual que la copa
    h.ojo.value.copy(ojo); o.customDepthMaterial = h.m; o.castShadow = true;
  }
}
