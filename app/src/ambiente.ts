import * as T from 'three';
import type { Lago } from './relieve';

export const SOL = new T.Vector3(-0.55, 0.62, -0.56).normalize(); // tarde de verano: el sol al noroeste
export const BRUMA = new T.Color(0xa9c1cc);

/** Prende o apaga un #define: lo apagado queda afuera del sombreador y no cuesta nada. */
export function definir(m: T.Material, nombre: string, si: boolean) {
  const d = (m.defines ??= {}) as Record<string, string>; if (nombre in d === si) return;
  if (si) d[nombre] = ''; else delete d[nombre];
  m.needsUpdate = true;
}

export function crearCielo() {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { sol: { value: SOL }, bruma: { value: BRUMA }, t: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sol, bruma; uniform float t;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 v = normalize(d); float y = max(v.y, 0.);
        vec3 c = mix(bruma, vec3(.10, .27, .56), 1. - exp(-y * 4.2));
        float s = max(dot(v, sol), 0.);
        c += vec3(1., .85, .6) * (pow(s, 9.) * .13 + pow(s, 220.) * .4) + vec3(8.) * smoothstep(.99985, .99995, s);
        #ifdef NUBES
        vec2 q = v.xz / (y + .12) * 1.7 + t * .004; float f = 0., a = .5;
        for (int i = 0; i < 5; i++) { f += a * n(q); q = q * 2.07 + 3.1; a *= .5; }
        c = mix(c, vec3(.93, .95, .97), smoothstep(.53, .82, f) * smoothstep(.02, .25, y) * .75);
        #endif
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const malla = new T.Mesh(new T.SphereGeometry(1, 32, 24), m);
  malla.frustumCulled = false; malla.renderOrder = -1;
  return malla;
}

export function crearAgua(lagos: Lago[], ruido: T.Texture) {
  const m = new T.ShaderMaterial({
    fog: true,
    uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { sol: { value: SOL }, bruma: { value: BRUMA }, t: { value: 0 }, r: { value: null } }]),
    vertexShader: `varying vec3 w;
      #include <fog_pars_vertex>
      void main(){ w = position; vec4 mvPosition = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 w; uniform vec3 sol, bruma; uniform float t; uniform sampler2D r;
      #include <common>
      #include <fog_pars_fragment>
      void main(){
        vec3 v = normalize(cameraPosition - w); float d = distance(cameraPosition, w);
        #ifdef SIMPLE
        vec2 o = vec2(0.);
        #else
        vec2 o = (texture2D(r, w.xz / 9. + vec2(t * .05, t * .03)).rg - .5) + (texture2D(r, w.zx / 31. - vec2(t * .02, t * .025)).gb - .5)
               + (texture2D(r, w.xz / 210. + t * .004).br - .5) * .8;
        #endif
        vec3 n = normalize(vec3(o.x, 5. + d * .004, o.y));
        float f = .02 + .98 * pow(1. - max(dot(n, v), 0.), 5.);
        vec3 e = reflect(-v, n);
        vec3 cielo = mix(bruma, vec3(.10, .27, .56), 1. - exp(-max(e.y, 0.) * 4.2));
        vec3 c = mix(vec3(.008, .05, .075), cielo, f * .85);
        c += vec3(1., .9, .7) * pow(max(dot(e, sol), 0.), 380.) * 2.5;
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  m.uniforms.r.value = ruido; m.uniforms.sol.value = SOL;
  const grupo = new T.Group();
  for (const l of lagos) for (const [fuera, ...islas] of l.area) {
    const pts = (a: number[]) => Array.from({ length: a.length / 2 }, (_, i) => new T.Vector2(a[i * 2], a[i * 2 + 1]));
    const s = new T.Shape(pts(fuera)); s.holes.push(...islas.map((a) => new T.Path(pts(a))));
    const g = new T.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, l.cota, 0);
    grupo.add(new T.Mesh(g, m));
  }
  return { grupo, material: m };
}
