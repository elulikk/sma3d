import * as T from 'three';

/**
 * Fuego de manos y botas: por cada boca, una llama hueca con el centro blanco, un halo que mira a la cámara y una estela que queda atrás.
 * Todo es una sola malla con un solo sombreador, sin luces ni texturas. Suma luz a la imagen, así que da igual en qué orden se dibuje.
 */
const N = 4, LADOS = 10, TRAMOS = 7;

function malla() {
  const pos: number[] = [], cual: number[] = [], idx: number[] = []; // pos: (largo 0-1 o x, vuelta o y, tipo); tipo 0 llama, 1 halo, 2 estela
  for (let b = 0; b < N; b++) {
    let i = pos.length / 3;
    for (let k = 0; k <= TRAMOS; k++) for (let l = 0; l <= LADOS; l++) { pos.push(k / TRAMOS, (l / LADOS) * Math.PI * 2, 0); cual.push(b); }
    for (let k = 0; k < TRAMOS; k++) for (let l = 0; l < LADOS; l++) { const a = i + k * (LADOS + 1) + l, c = a + LADOS + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    for (const tipo of [1, 2]) {
      i = pos.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(tipo === 1 ? x : (x + 1) / 2, y, tipo); cual.push(b); }
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('cual', new T.Float32BufferAttribute(cual, 1)); g.setIndex(idx); return g;
}

export function crearPropulsores() {
  const vec = () => Array.from({ length: N }, () => new T.Vector3());
  const u = { boca: { value: vec() }, sale: { value: vec() }, fuerza: { value: new Float32Array(N) }, ancho: { value: new Float32Array(N) }, estela: { value: new T.Vector3() }, luz: { value: 0 }, t: { value: 0 } };
  const m = new T.Mesh(malla(), new T.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, // la transparencia de la imagen lleva otra cosa: ver render.ts
    vertexShader: `attribute float cual; uniform vec3 boca[${N}], sale[${N}], estela; uniform float fuerza[${N}], ancho[${N}], t;
      varying vec3 vP; varying float vF; varying vec2 vC;
      void main() {
        int b = int(cual + .5); vec3 o = boca[b], d = sale[b]; float f = fuerza[b], r = ancho[b];
        float tiembla = 1. + .07 * sin(t * 53. + cual * 2.1) + .05 * sin(t * 91. + cual * 4.7);
        vP = position; vF = f; vC = vec2(0.); vec4 mv;
        if (position.z < .5) {
          float s = position.x, L = r * 13. * f * tiembla; vec3 q = abs(d.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), x = normalize(cross(d, q)), y = cross(d, x), n = x * cos(position.y) + y * sin(position.y);
          float gordo = r * (.55 + .45 * min(f, 1.)) * (.75 + 1.5 * s) * pow(1. - s, .7) * (1. + .12 * s * sin(s * 19. - t * 47. + position.y * 2. + cual));
          mv = modelViewMatrix * vec4(o + d * s * L + n * gordo, 1.);
          vec3 nv = normalize((modelViewMatrix * vec4(n + d * .25, 0.)).xyz); vC.x = abs(dot(nv, normalize(mv.xyz)));
        } else if (position.z < 1.5) {
          mv = modelViewMatrix * vec4(o + d * .03, 1.); mv.xyz -= normalize(mv.xyz) * .1; mv.xy += position.xy * r * (1.4 + 3.4 * f) * tiembla; vC = position.xy;
        } else {
          mv = modelViewMatrix * vec4(o + estela * position.x, 1.); vec3 dv = (modelViewMatrix * vec4(estela, 0.)).xyz, w = cross(dv, mv.xyz); float l = length(w);
          mv.xyz += (l > 1e-5 ? w / l : vec3(0.)) * position.y * r * (.7 + 1.3 * position.x); vC.y = position.y;
        }
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float luz, t; varying vec3 vP; varying float vF; varying vec2 vC;
      const vec3 CELESTE = vec3(.12, .55, 1.), AMARILLO = vec3(1., .5, .1), ROJO = vec3(1., .13, .03);
      void main() {
        vec3 c; float vivo = smoothstep(0., .5, vF);
        if (vP.z < .5) {
          float s = vP.x, medio = vC.x * vC.x, nucleo = medio * medio * smoothstep(.62, .05, s);
          vec3 borde = mix(AMARILLO, ROJO, smoothstep(.35, .95, s)); // celeste al salir, amarillo y rojo en la punta
          c = mix(CELESTE, borde, smoothstep(.2, .7, s)) * (.15 + .85 * medio) * pow(1. - s, 1.1) * .75 + vec3(1.4, 1.55, 1.7) * nucleo;
          c *= (.35 + .65 * vivo) * (.94 + .06 * sin(s * 30. - t * 60.));
        } else if (vP.z < 1.5) {
          float d = max(0., 1. - length(vC)); c = (mix(CELESTE, AMARILLO, .25 * vivo) * d * d * .55 + vec3(1.2, 1.4, 1.6) * pow(d, 7.)) * (.3 + .7 * vivo);
        } else {
          float x = vP.x, e = 1. - vC.y * vC.y; c = mix(vec3(.45, .65, 1.), ROJO, smoothstep(.1, .8, x)) * e * e * (1. - x) * (1. - x) * smoothstep(0., .12, x) * luz * .5;
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 1050;
  return { malla: m, u };
}
