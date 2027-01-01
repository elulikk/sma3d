import { COLORES_GLSL } from './colores';
import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { Efectos, Nivel } from './render';
import { GOTAS_GLSL } from './ambiente';
import { CLIMA_U } from './clima';
import { HORA_U } from './hora';
import { ALISAR_REBOTE, MEDIR, RAYOS, REBOTE } from './posrealismo';

/**
 * Lo que se hace sobre la imagen ya dibujada: la escena va a una textura con luz sin recortar (HDR) y antialias (4 muestras, o 2 en pantallas densas); de su
 * profundidad sale la oclusión ambiental a media resolución (rincones, aleros, pie de los árboles); el brillo de lo muy luminoso se
 * esparce apenas; y al final van exposición, curva de color y grano mínimo contra las bandas del cielo.
 */
const VERTICE = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pase = (fragmentShader: string, uniforms: Record<string, T.IUniform>, defines: Record<string, unknown> = {}) =>
  new T.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: `varying vec2 vUv;\n${fragmentShader}`, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending });

/** Oclusión por horizontes (GTAO): en cada dirección se busca hasta dónde tapan los vecinos y se integra el cielo que queda. */
const OCLUSION = `
  uniform highp sampler2D tHondo; uniform sampler2D tC; uniform vec4 lente; uniform vec2 px; uniform float radio;
  float lejos(float h){ return lente.z * lente.w / (lente.w - h * (lente.w - lente.z)); }
  float hondo(vec2 u){ return lejos(textureLod(tHondo, u, 0.).r); }
  vec3 punto(vec2 u, float z){ return vec3((u * 2. - 1.) * lente.xy * z, -z); }
  void main(){
    float h = textureLod(tHondo, vUv, 0.).r; if (h >= 1.) { gl_FragColor = vec4(1., 1e4, 0., 1.); return; }
    float z = lejos(h), r = max(radio, z * .012); vec3 P = punto(vUv, z), V = normalize(-P);
    // Normal con el vecino más parecido de cada lado, para no inventar bordes
    vec2 dx = vec2(px.x, 0.), dy = vec2(0., px.y);
    vec3 a = punto(vUv + dx, hondo(vUv + dx)) - P, b = P - punto(vUv - dx, hondo(vUv - dx)), c = punto(vUv + dy, hondo(vUv + dy)) - P, d = P - punto(vUv - dy, hondo(vUv - dy));
    vec3 N = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d));
    P += N * z * .0015;
    float largo = min(.5 * r / (z * lente.y), .16); // radio en pantalla
    if (largo < px.y * .5) { gl_FragColor = vec4(1., z, 0., 1.); return; } // tan lejos que no se notaría
    vec2 celda = mod(floor(gl_FragCoord.xy), 4.); float azar = fract((celda.x + celda.y * 4.) * .4375 + .031), azar2 = fract((celda.x * 2. + celda.y) * .3125 + .17), suma = 0.;
    for (int i = 0; i < CORTES; i++) {
      float f = (float(i) + azar) * 3.14159265 / float(CORTES); vec2 o = vec2(cos(f), sin(f));
      vec3 D = vec3(o, 0.), eje = normalize(cross(D, V)), T1 = D - V * dot(D, V), Np = N - eje * dot(N, eje); float lp = max(length(Np), 1e-4);
      float n = sign(dot(T1, Np)) * acos(clamp(dot(Np, V) / lp, 0., 1.)); vec2 hz = vec2(cos(n - 1.5707963), cos(n + 1.5707963));
      vec2 salto = o * vec2(lente.y / lente.x, 1.) * largo;
      for (int k = 0; k < PASOS; k++) {
        float s = (float(k) + azar2) / float(PASOS); s = s * s + .006; vec2 w = salto * s + sign(o) * px * .5;
        for (int l = 0; l < 2; l++) {
          vec2 u = l == 0 ? vUv - w : vUv + w; vec3 q = punto(u, hondo(u)) - P; float m = length(q), base = l == 0 ? cos(n - 1.5707963) : cos(n + 1.5707963);
          float ch = mix(base, dot(q, V) / m, clamp(1.6 - m / r * 1.6, 0., 1.) * step(textureLod(tC, u, 0.).a, 1.2)); // lo que está lejos deja de contar, y las briznas (FINO) también
          if (l == 0) hz.x = max(hz.x, ch); else hz.y = max(hz.y, ch);
        }
      }
      float h0 = max(-acos(clamp(hz.x, -1., 1.)), n - 1.5707963), h1 = min(acos(clamp(hz.y, -1., 1.)), n + 1.5707963);
      suma += lp * .25 * ((-cos(2. * h0 - n) + cos(n) + 2. * h0 * sin(n)) + (-cos(2. * h1 - n) + cos(n) + 2. * h1 * sin(n)));
    }
    gl_FragColor = vec4(mix(clamp(suma / float(CORTES), 0., 1.), 1., smoothstep(1., .25, largo / px.y * .5)), z, 0., 1.);
  }`;
/**
 * Reflejo del piso mojado: donde la transparencia vino negativa (render.ts) se sigue el rayo rebotado por la imagen ya dibujada hasta dar
 * contra algo. Sale a media resolución, con cuánto pesa en la transparencia; lo que no encuentra queda con el cielo que ya tenía.
 */
const ESPEJO = `${GOTAS_GLSL}
  uniform highp sampler2D tHondo; uniform sampler2D tC; uniform vec4 lente, climA; uniform vec2 px; uniform mat4 mundo, vista;
  float lejos(float h){ return lente.z * lente.w / (lente.w - h * (lente.w - lente.z)); }
  float hondo(vec2 u){ return lejos(textureLod(tHondo, u, 0.).r); }
  vec2 enPantalla(vec3 q){ return q.xy / (-q.z * lente.xy) * .5 + .5; }
  float ruido(vec2 p){ vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); vec4 h = fract(sin(vec4(0., 1., 57., 58.) + dot(i, vec2(1., 57.))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
  void main(){
    gl_FragColor = vec4(0.);
    float a = textureLod(tC, vUv, 0.).a, h = textureLod(tHondo, vUv, 0.).r; if (a > -.02 || h >= 1.) return;
    float charco = step(1.5, -a), f = clamp(-a - 2. * charco, 0., .9), z = lejos(h); vec3 P = vec3((vUv * 2. - 1.) * lente.xy * z, -z), w = (mundo * vec4(P, 1.)).xyz;
    // El agua de un charco está quieta salvo por las gotas; el asfalto mojado tiene grano y el reflejo sale roto y estirado
    vec2 n = (vec2(ruido(w.xz * 11.), ruido(w.xz * 11. + 31.)) - .5) * mix(.09, .006, charco) * smoothstep(60., 10., z);
    if (charco > 0. && climA.y > 0. && z < 26.) n += climGotas(w.xz, climB.x) * .16 * climA.y * smoothstep(26., 8., z);
    vec3 N = normalize((vista * vec4(n.x, 1., n.y, 0.)).xyz), R = reflect(normalize(P), N);
    float azar = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), paso = .12 + z * .012, t = paso * (.4 + azar * .6), antes = 0.;
    for (int i = 0; i < 34; i++) {
      vec3 q = P + R * t; if (q.z > -lente.z) return;
      vec2 u = enPantalla(q); if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) return;
      float d = -q.z - hondo(u);
      if (d > 0. && d < paso * 1.6 + .4) {
        for (int k = 0; k < 5; k++) { float m = (antes + t) * .5; vec3 c = P + R * m; if (-c.z - hondo(enPantalla(c)) > 0.) t = m; else antes = m; }
        u = enPantalla(P + R * t);
        vec2 borde = smoothstep(vec2(0.), vec2(.07), u) * smoothstep(vec2(0.), vec2(.07), 1. - u); float largo = mix(px.y * 5., px.y * .6, charco);
        vec3 c = vec3(0.); for (int k = -2; k <= 2; k++) c += textureLod(tC, u + vec2(0., float(k) * largo), 0.).rgb;
        float peso = f * borde.x * borde.y;
        gl_FragColor = vec4(max(c / 5., 0.) * peso, peso); return;
      }
      antes = t; t += paso; paso *= 1.14;
    }
  }`;
/** Promedia el dibujo de 4 × 4 de la oclusión sin pasarse de un objeto a otro. */
const ALISAR = `
  uniform sampler2D tO; uniform vec2 px;
  void main(){
    float z = textureLod(tO, vUv, 0.).g, s = 0., p = 0.;
    for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) { vec2 q = textureLod(tO, vUv + (vec2(i, j) - 1.5) * px, 0.).rg; float w = exp(-abs(q.g - z) / (z * .02 + .05) * 2.) + 1e-4; s += q.r * w; p += w; }
    gl_FragColor = vec4(s / p, z, 0., 1.);
  }`;
const BAJAR = `
  uniform sampler2D tC; uniform vec2 px; uniform float tope;
  void main(){
    vec3 s = vec3(0.); float p = 0.;
    for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec3 c = min(textureLod(tC, vUv + vec2(i, j) * px, 0.).rgb, vec3(tope)); float w = (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); if (tope < 100.) w /= 1. + dot(c, vec3(.15)); s += c * w; p += w; }
    gl_FragColor = vec4(s / p, 1.);
  }`;
const SUBIR = `
  uniform sampler2D tC, tA; uniform vec2 px;
  void main(){
    vec3 s = vec3(0.); for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) s += textureLod(tC, vUv + vec2(i, j) * px, 0.).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.);
    gl_FragColor = vec4(mix(textureLod(tA, vUv, 0.).rgb, s / 16., .62), 1.);
  }`;
const FINAL = `${COLORES_GLSL}
  #ifdef REAL
  uniform sampler2D tR, tL;
  // Lo mismo que colorNatural, pero sin apagar tanto: el verde va a oliva y lo demás queda como es
  vec3 colorReal(vec3 c){
    float alto = max(c.r, max(c.g, c.b)), verde = smoothstep(0., .4, (c.g - max(c.r, c.b)) / max(alto, 1e-4)), gris = dot(c, vec3(.2126, .7152, .0722));
    c = mix(c, vec3(c.g * .82, c.g * .9, c.b * .9 + c.g * .03), verde * .65);
    c = max(mix(vec3(gris), c, mix(1.1, .9, smoothstep(.4, .95, (alto - min(c.r, min(c.g, c.b))) / max(alto, 1e-4)))), 0.);
    return mix(c * vec3(.965, .99, 1.035), c * vec3(1.02, 1., .97), smoothstep(.02, .5, gris)); // sombras apenas frías, luces apenas tibias
  }
  #endif
  uniform sampler2D tC, tB, tO, tE; uniform highp sampler2D tHondo; uniform vec4 lente; uniform vec2 medio; uniform float exposicion, brillo;
  // Curva de película (ACES, ajuste de S. Hill)
  vec3 curva(vec3 c){
    c = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * c;
    c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .432951) + .238081);
    return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
  }
  void main(){
    vec4 c = texture2D(tC, vUv); c.rgb = max(c.rgb, 0.);
    #ifdef REAL
    { // un poco de filo, sin halos: nunca se pasa de lo que tienen los vecinos
      vec2 p = 1. / vec2(textureSize(tC, 0)); vec3 a = max(textureLod(tC, vUv + vec2(p.x, 0.), 0.).rgb, 0.), b = max(textureLod(tC, vUv - vec2(p.x, 0.), 0.).rgb, 0.), d = max(textureLod(tC, vUv + vec2(0., p.y), 0.).rgb, 0.), e = max(textureLod(tC, vUv - vec2(0., p.y), 0.).rgb, 0.);
      c.rgb = clamp(c.rgb + (c.rgb - (a + b + d + e) * .25) * .2, min(c.rgb, min(min(a, b), min(d, e))), max(c.rgb, max(max(a, b), max(d, e))));
    }
    #endif
    float deja = 1.;
    if (c.a < 0.) { // piso mojado
      #ifdef ESPEJO
      if (c.a < -.02) { vec4 e = texture2D(tE, vUv); c.rgb = c.rgb * (1. - e.a) + e.rgb; deja = 1. - e.a; }
      #endif
      c.a = .6;
    }
    #if defined( OCLUSION ) && defined( REAL )
    {
      float h = textureLod(tHondo, vUv, 0.).r, z = lente.z * lente.w / (lente.w - h * (lente.w - lente.z)), p = 0.; vec4 s = vec4(0.);
      vec2 g = vUv / medio - .5, f = fract(g), b = (floor(g) + .5) * medio;
      for (int k = 0; k < 4; k++) { vec2 e = vec2(k & 1, k >> 1), u = b + e * medio; float q = textureLod(tHondo, u, 0.).r; q = lente.z * lente.w / (lente.w - q * (lente.w - lente.z)); float w = mix(1. - f.x, f.x, e.x) * mix(1. - f.y, f.y, e.y) * exp(-abs(q - z) / (z * .015 + .04) * 3.) + 1e-5; s += textureLod(tO, u, 0.) * w; p += w; }
      s /= p; float alto = max(c.r, max(c.g, c.b)), directa = clamp(c.a, 0., 1.); vec3 propio = c.rgb / max(alto, 1e-3) * min(.45, .12 + alto * .5); // cuánto devuelve esta superficie, a ojo: el color ya viene con luz
      vec3 tapa = mix(vec3(s.a), vec3(1.), propio * (1. - s.a)); // en un rincón claro la luz rebota y no se pone negro
      if (h < 1.) c.rgb = c.rgb * mix(mix(tapa * tapa, tapa, smoothstep(60., 300., z)), vec3(1.), directa * .85) + s.rgb * propio * .9 * step(c.a, 1.2);
    }
    #elif defined( OCLUSION )
    {
      // De media resolución a completa, eligiendo entre los cuatro vecinos los que están a la misma distancia
      float h = textureLod(tHondo, vUv, 0.).r, z = lente.z * lente.w / (lente.w - h * (lente.w - lente.z)), s = 0., p = 0.;
      vec2 g = vUv / medio - .5, f = fract(g), b = (floor(g) + .5) * medio;
      for (int k = 0; k < 4; k++) { vec2 e = vec2(k & 1, k >> 1), q = textureLod(tO, b + e * medio, 0.).rg; float w = mix(1. - f.x, f.x, e.x) * mix(1. - f.y, f.y, e.y) * exp(-abs(q.g - z) / (z * .015 + .04) * 3.) + 1e-5; s += q.r * w; p += w; }
      float o = s / p; c.rgb *= mix(o, 1., clamp(c.a, 0., 1.) * .85);
    }
    #endif
    #ifdef REAL
    c.rgb += texture2D(tR, vUv).rgb;
    #endif
    #ifdef BRILLO
    c.rgb = mix(c.rgb, texture2D(tB, vUv).rgb, brillo);
    #endif
    c.rgb *= exposicion;
    #ifdef REAL
    c.rgb *= clamp(pow(.2 / max(textureLod(tL, vec2(.5), 0.).r, 1e-3), .45), .75, 1.5); // los ojos se acostumbran, a medias
    vec2 lado = vUv - .5; c.rgb *= 1. - .35 * dot(lado, lado); c.rgb = colorReal(curva(c.rgb));
    #else
    c.rgb = colorNatural(curva(c.rgb));
    #endif
    gl_FragColor = vec4(c.rgb, 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
  }`;

const HALO = 6; // reducciones a la mitad para esparcir el brillo

export class Posproceso {
  private escena: T.WebGLRenderTarget;
  private ao: T.WebGLRenderTarget[]; private espejo: T.WebGLRenderTarget; private halo: T.WebGLRenderTarget[] = []; private sube: T.WebGLRenderTarget[] = [];
  private lente = { value: new T.Vector4() };
  private mEspejo: T.ShaderMaterial; private mOclusion: T.ShaderMaterial; private mAlisar: T.ShaderMaterial; private mBajar: T.ShaderMaterial; private mSubir: T.ShaderMaterial; private mFinal: T.ShaderMaterial;
  private hoja = new FullScreenQuad(); private tam = new T.Vector2();
  private usa = { oclusion: false, brillo: false, espejo: false, real: false };
  // Solo en `maxima` (posrealismo.ts)
  private rebote: T.WebGLRenderTarget[]; private rayos: T.WebGLRenderTarget[]; private ojos: T.WebGLRenderTarget[]; private ojo = 0; private cuando = 0;
  private mRebote: T.ShaderMaterial; private mParejo: T.ShaderMaterial; private mRayos: T.ShaderMaterial; private mMedir: T.ShaderMaterial; private negro = new T.DataTexture(new Uint8Array(4), 1, 1);
  /** Cuánto se aclara la imagen: los días grises, un poco. */
  claridad = 1; private exposicion = 1.95;
  /** Si hay algo para hacer; si no, la escena se dibuja derecho a la pantalla. */
  get hace() { return this.usa.oclusion || this.usa.brillo; }
  get destino() { return this.hace ? this.escena : null; }

  constructor(private render: T.WebGLRenderer) {
    const destino = (type: T.TextureDataType, format: T.PixelFormat = T.RGBAFormat, mas = {}) => new T.WebGLRenderTarget(1, 1, { type, format, depthBuffer: false, ...mas });
    this.escena = destino(T.HalfFloatType, T.RGBAFormat, { depthBuffer: true, samples: 4 }); this.escena.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
    this.ao = [0, 1].map(() => destino(T.HalfFloatType, T.RGFormat, { minFilter: T.NearestFilter, magFilter: T.NearestFilter }));
    this.espejo = destino(T.HalfFloatType);
    for (let i = 0; i < HALO; i++) { this.halo.push(destino(T.HalfFloatType)); this.sube.push(destino(T.HalfFloatType)); }
    const v = (value: unknown) => ({ value }), px = () => v(new T.Vector2());
    this.mEspejo = pase(ESPEJO, { tHondo: v(this.escena.depthTexture), tC: v(this.escena.texture), lente: this.lente, px: px(), climA: CLIMA_U.climA, climB: CLIMA_U.climB, mundo: v(new T.Matrix4()), vista: v(new T.Matrix4()) });
    this.mOclusion = pase(OCLUSION, { tHondo: v(this.escena.depthTexture), tC: v(this.escena.texture), lente: this.lente, px: px(), radio: v(1.5) }, { CORTES: 2, PASOS: 4 });
    this.mAlisar = pase(ALISAR, { tO: v(this.ao[0].texture), px: px() });
    this.mBajar = pase(BAJAR, { tC: v(null), px: px(), tope: v(0) }); this.mSubir = pase(SUBIR, { tC: v(null), tA: v(null), px: px() });
    this.rebote = [0, 1].map(() => destino(T.HalfFloatType)); this.rayos = [0, 1].map(() => destino(T.HalfFloatType)); this.ojos = [0, 1].map(() => destino(T.HalfFloatType, T.RGBAFormat, { minFilter: T.NearestFilter, magFilter: T.NearestFilter })); this.negro.needsUpdate = true;
    const ver = () => ({ tHondo: v(this.escena.depthTexture), lente: this.lente, px: px() });
    this.mRebote = pase(REBOTE, { ...ver(), tC: v(this.escena.texture), radio: v(4) }, { CORTES: 3, PASOS: 8 }); this.mParejo = pase(ALISAR_REBOTE, { ...ver(), tO: v(null), salto: v(1) });
    this.mRayos = pase(RAYOS, { ...ver(), climA: CLIMA_U.climA, ...HORA_U, tS0: v(null), tS1: v(null), mS0: v(new T.Matrix4()), mS1: v(new T.Matrix4()), mundo: v(new T.Matrix4()), ojo: v(new T.Vector3()), solColor: v(new T.Color()) });
    this.mMedir = pase(MEDIR, { tC: v(this.escena.texture), tAntes: v(null), va: v(1) });
    this.mFinal = pase(FINAL, { tR: v(this.negro), tL: v(null), tC: v(this.escena.texture), tB: v(this.sube[0].texture), tO: v(this.ao[1].texture), tE: v(this.espejo.texture), tHondo: v(this.escena.depthTexture), lente: this.lente, medio: px(), exposicion: v(1.95), brillo: v(0.06) });
  }

  usar({ oclusion, brillo, reflejos }: Efectos, n: Nivel) {
    this.usa = { oclusion, brillo, espejo: reflejos && n !== 'baja', real: n === 'maxima' }; const real = this.usa.real && this.hace;
    const [c, p] = n === 'alta' || n === 'maxima' ? [3, 6] : [2, 4]; Object.assign(this.mOclusion.defines, { CORTES: c, PASOS: p }); this.mOclusion.needsUpdate = true;
    const f = this.mFinal; f.defines = { ...(oclusion && { OCLUSION: '' }), ...(brillo && { BRILLO: '' }), ...(this.usa.espejo && { ESPEJO: '' }), ...(real && { REAL: '' }) }; f.uniforms.tO.value = (real ? this.rebote : this.ao)[real ? 0 : 1].texture; f.needsUpdate = true; this.exposicion = n === 'baja' ? 1.75 : 1.95;
    for (const d of [...(this.hace ? [] : [this.escena]), ...(oclusion && !real ? [] : this.ao), ...(oclusion && real ? [] : this.rebote), ...(real ? [] : [...this.rayos, ...this.ojos]), ...(this.usa.espejo ? [] : [this.espejo]), ...(brillo ? [] : [...this.halo, ...this.sube])]) d.dispose(); // devuelve la memoria de video; si hace falta se vuelve a pedir sola
  }

  private medir() {
    const { x, y } = this.render.getDrawingBufferSize(this.tam); if (this.escena.width === x && this.escena.height === y) return;
    this.escena.samples = !this.render.getContextAttributes()?.antialias ? 0 : this.render.getPixelRatio() >= 1.5 ? 2 : 4; // con píxeles tan chicos, 4 no se distinguen
    const mitad = (v: number, n: number) => Math.max(1, Math.ceil(v / 2 ** n)); this.escena.setSize(x, y);
    for (const a of [...this.ao, this.espejo, ...this.rebote, ...this.rayos]) a.setSize(mitad(x, 1), mitad(y, 1));
    for (let i = 0; i < HALO; i++) { this.halo[i].setSize(mitad(x, i + 1), mitad(y, i + 1)); this.sube[i].setSize(mitad(x, i + 1), mitad(y, i + 1)); }
  }

  private pasar(m: T.ShaderMaterial, a: T.WebGLRenderTarget | null) { this.render.setRenderTarget(a); this.hoja.material = m; this.hoja.render(this.render); }

  dibujar(escena: T.Scene, camara: T.PerspectiveCamera, alto: number, luces?: T.DirectionalLight[]) {
    const { render, ao, halo, sube, usa } = this; this.medir();
    render.setRenderTarget(this.escena); render.render(escena, camara);
    const limpia = render.autoClear; render.autoClear = false;
    const y = Math.tan((camara.fov * Math.PI) / 360) / camara.zoom; this.lente.value.set(y * camara.aspect, y, camara.near, camara.far);
    const de = (m: T.ShaderMaterial, t: T.WebGLRenderTarget) => (m.uniforms.px.value as T.Vector2).set(1 / t.width, 1 / t.height);
    if (usa.real) this.realismo(camara, alto, luces);
    if (usa.oclusion && !usa.real) {
      this.mOclusion.uniforms.radio.value = 1.6 + Math.min(alto, 400) * 0.02; de(this.mOclusion, ao[0]); this.pasar(this.mOclusion, ao[0]);
      de(this.mAlisar, ao[0]); this.pasar(this.mAlisar, ao[1]);
    }
    if (usa.espejo && CLIMA_U.climB.value.z > 0.5 && CLIMA_U.climA.value.z > 0) {
      const u = this.mEspejo.uniforms; (u.mundo.value as T.Matrix4).copy(camara.matrixWorld); (u.vista.value as T.Matrix4).copy(camara.matrixWorldInverse); de(this.mEspejo, this.escena); this.pasar(this.mEspejo, this.espejo);
    }
    if (usa.brillo) {
      const b = this.mBajar.uniforms, s = this.mSubir.uniforms;
      for (let i = 0; i < HALO; i++) { const t = i ? halo[i - 1] : this.escena; b.tC.value = t.texture; b.tope.value = i ? 1e4 : 24; de(this.mBajar, t); this.pasar(this.mBajar, halo[i]); }
      for (let i = HALO - 2; i >= 0; i--) { const t = i === HALO - 2 ? halo[HALO - 1] : sube[i + 1]; s.tC.value = t.texture; s.tA.value = halo[i].texture; de(this.mSubir, t); this.pasar(this.mSubir, sube[i]); }
    }
    const f = this.mFinal.uniforms; f.exposicion.value = this.exposicion * this.claridad; (f.medio.value as T.Vector2).set(1 / ao[1].width, 1 / ao[1].height);
    this.pasar(this.mFinal, null); render.autoClear = limpia;
  }

  /** Lo que se suma en `maxima`: rebote con oclusión, rayos de sol y exposición según lo que se mira. */
  private realismo(camara: T.PerspectiveCamera, alto: number, luces?: T.DirectionalLight[]) {
    const { rebote, rayos, ojos } = this, f = this.mFinal.uniforms, de = (m: T.ShaderMaterial, t: T.WebGLRenderTarget) => (m.uniforms.px.value as T.Vector2).set(1 / t.width, 1 / t.height);
    const alisar = (a: T.WebGLRenderTarget, b: T.WebGLRenderTarget, salto: number) => { const u = this.mParejo.uniforms; u.tO.value = a.texture; u.salto.value = salto; de(this.mParejo, a); this.pasar(this.mParejo, b); };
    if (this.usa.oclusion) {
      this.mRebote.uniforms.radio.value = 4 + Math.min(alto, 400) * 0.03; de(this.mRebote, rebote[0]); this.pasar(this.mRebote, rebote[0]);
      alisar(rebote[0], rebote[1], 1); alisar(rebote[1], rebote[0], 2);
    }
    // Un mapa recién pedido todavía no tiene textura; y desde muy alto los rayos no se distinguen
    const a = luces?.[0].shadow, b = luces?.[1].shadow, hay = !!a?.map?.depthTexture && !!b?.map?.depthTexture && alto < 150 && CLIMA_U.climA.value.x < 0.95;
    f.tR.value = hay ? rayos[1].texture : this.negro;
    if (hay) {
      const u = this.mRayos.uniforms; u.tS0.value = a!.map!.depthTexture; u.tS1.value = b!.map!.depthTexture; u.mS0.value = a!.matrix; u.mS1.value = b!.matrix;
      (u.mundo.value as T.Matrix4).copy(camara.matrixWorld); (u.ojo.value as T.Vector3).setFromMatrixPosition(camara.matrixWorld); (u.solColor.value as T.Color).copy(luces![0].color).multiplyScalar(luces![0].intensity);
      this.pasar(this.mRayos, rayos[0]); alisar(rayos[0], rayos[1], 1);
    }
    const ahora = performance.now(), dt = Math.min(1, (ahora - this.cuando) / 1000), m = this.mMedir.uniforms; this.cuando = ahora;
    m.tAntes.value = ojos[this.ojo].texture; m.va.value = 1 - Math.exp(-dt * 1.6); this.ojo = 1 - this.ojo; this.pasar(this.mMedir, ojos[this.ojo]); f.tL.value = ojos[this.ojo].texture;
  }
}
