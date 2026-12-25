import * as T from 'three';
import { HORA_U } from '../hora';
import { BOCA, OLA_GLSL, perfil, radioDe, type Alza } from './formas';

const FIN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** La transparencia de la imagen lleva otra cosa (ver render.ts): lo que se mezcla no la toca. */
const MEZCLA = { transparent: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor } as const;
const LAVA = `uniform sampler2D tRui; uniform float t;
  // Costra oscura partida en placas, con lo vivo abajo. \`p\`: en metros, corriendo con la lava
  vec3 lava(vec2 p, float calor){
    float a = texture2D(tRui, p / 46.).r, b = texture2D(tRui, p.yx / 19. + .3).g, c = texture2D(tRui, p / 7.).b, g = abs(a - .5) * 1.5 + abs(b - .5) * .8 + (c - .5) * .25;
    float vivo = smoothstep(.42, .02, g) * calor; return mix(vec3(.028, .022, .02) * (.6 + c), mix(vec3(1.5, .09, .005), vec3(4.6, .95, .07), vivo * vivo), smoothstep(.02, .4, vivo));
  }`;

/** Todos los materiales del modo dios, hechos de una vez: así se preparan antes de usarlos y ningún desastre frena la imagen al estrenarse. */
export class Materiales {
  readonly t = { value: 0 }; readonly roca: T.MeshLambertMaterial; private ruido: { value: T.Texture };
  readonly rayo: T.ShaderMaterial; readonly mira: T.ShaderMaterial; readonly bola: T.ShaderMaterial; readonly ola: T.ShaderMaterial; readonly manga: T.ShaderMaterial; readonly lava: T.ShaderMaterial; readonly onda: T.ShaderMaterial;
  constructor(ruido: T.Texture, alturas: T.Texture, zona: T.Vector4, version: string) {
    this.ruido = { value: ruido }; const tRui = this.ruido, { t } = this;
    const map = new T.TextureLoader().load(`./texturas/suelos/roca.jpg?v=${version}`); map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    this.roca = new T.MeshLambertMaterial({ map, vertexColors: true, defines: { DANO_NO: '' } } as T.MeshLambertMaterialParameters); this.roca.defines = { DANO_NO: '' };
    this.rayo = new T.ShaderMaterial({ ...MEZCLA, uniforms: { fuerza: { value: 0 } }, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, vertexShader: 'varying float vX; void main(){ vX = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying float vX; uniform float fuerza; void main(){ float n = 1. - abs(vX); gl_FragColor = vec4(mix(vec3(2., 3., 9.), vec3(26., 28., 34.), smoothstep(.5, .9, n)), n * n * fuerza); ${FIN} }` });
    this.mira = new T.ShaderMaterial({ ...MEZCLA, uniforms: { t }, depthTest: false, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, vertexShader: 'varying float vA; void main(){ vA = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying float vA; uniform float t; void main(){ gl_FragColor = vec4(1.6, .32, .06, .55 + .4 * step(.5, fract(vA * 24. + t * .5))); ${FIN} }` });
    this.bola = new T.ShaderMaterial({ uniforms: { tRui, t }, vertexShader: 'varying vec3 vP, vN; void main(){ vP = position; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP, vN; ${LAVA} void main(){ vec3 c = lava(vP.xy * 40. + vP.z * 23. + t * 9., 1.); gl_FragColor = vec4(c + vec3(5., 1.5, .2) * pow(1. - abs(normalize(vN).z), 1.5), 1.); ${FIN} }` });
    this.ola = new T.ShaderMaterial({ ...MEZCLA, side: T.DoubleSide, forceSinglePass: true, depthWrite: true,
      uniforms: { tRui, t, tAlt: { value: alturas }, zona: { value: zona }, ola: { value: new T.Vector4() }, nace: { value: new T.Vector3() }, horaAmb: HORA_U.horaAmb, horaDir: HORA_U.horaDir, horaHoriz: HORA_U.horaHoriz, horaLuz: HORA_U.horaLuz },
      vertexShader: `${OLA_GLSL} uniform vec3 nace; varying vec3 w; varying vec2 vO;
        void main(){ float frente = ola.y * ola.w + 6., d = frente * (1. - pow(1. - position.x, 3.)), l = olaNivel(d); vec2 r = vec2(cos(position.y), sin(position.y)); vO = vec2(l, d);
          w = vec3(nace.x + r.x * d, nace.y + l - (l < .06 ? 3. : 0.), nace.z + r.y * d); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `${OLA_GLSL} uniform sampler2D tAlt, tRui; uniform float t; uniform vec4 zona; uniform vec3 nace, horaAmb, horaDir, horaHoriz, horaLuz; varying vec3 w; varying vec2 vO;
        void main(){
          float suelo = texture2D(tAlt, ((w.xz - zona.xy) / zona.z * (zona.w - 1.) + .5) / zona.w).r + 640., hondo = w.y - suelo, d = distance(w.xz, nace.xz), q = ola.y * ola.w - d; if (vO.x < .05) discard;
          vec2 r = (w.xz - nace.xz) / max(d, 1.), corre = r * t * 9.; float a = texture2D(tRui, (w.xz - corre) / 31.).r, b = texture2D(tRui, (w.zx - corre.yx * .7) / 11.).g, c = texture2D(tRui, (w.xz - corre * .5) / 97.).b;
          float cae = (olaNivel(d + 4.) - olaNivel(d - 4.)) / 8.; vec3 n = normalize(vec3(-r.x * cae + (a - .5) * .5, 1., -r.y * cae + (b - .5) * .5)), v = normalize(cameraPosition - w);
          float tierra = step(.5, suelo - nace.y), roce = pow(1. - max(dot(n, v), 0.), 4.), espuma = clamp(smoothstep(150., 10., q) * smoothstep(.36, .62, a * .55 + b * .45 + .12) + smoothstep(3.5, .2, hondo) * tierra * smoothstep(.35, .6, b) + smoothstep(.66, .8, a * .5 + c * .5) * .7, 0., 1.);
          vec3 agua = mix(vec3(.02, .085, .1), vec3(.12, .095, .06), tierra * .8) * (horaAmb * .7 + horaDir * .5 * max(dot(n, horaLuz), 0.)); agua = mix(agua, horaHoriz * .8, roce * .6) + vec3(1., .9, .7) * horaDir * pow(max(dot(reflect(-v, n), horaLuz), 0.), 90.);
          gl_FragColor = vec4(mix(agua, vec3(.62, .68, .7) * (horaAmb * .7 + horaDir * .35), espuma * .85), mix(.95, 1., espuma) * smoothstep(0., .5, hondo + tierra * .2 + (1. - tierra))); ${FIN} }` });
    // La onda de fuego: un rollo que se agranda. `forma`: radio, alto, fuerza
    this.onda = new T.ShaderMaterial({ ...MEZCLA, side: T.DoubleSide, forceSinglePass: true, depthWrite: false, uniforms: { tRui, t, forma: { value: new T.Vector3(1, 1, 0) } },
      vertexShader: 'attribute vec2 aO; uniform vec3 forma; varying vec2 vO; varying float vL; void main(){ vO = aO; vL = distance(position, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D tRui; uniform float t; uniform vec3 forma; varying vec2 vO; varying float vL;
        void main(){ float s = vO.x * forma.x, e = forma.y; float a = texture2D(tRui, vec2(s / (e * 3.2), vO.y * .55 - t * .42)).r, b = texture2D(tRui, vec2(s / (e * 1.1) + .4, vO.y * 1.1 - t * .8)).g, c = texture2D(tRui, vec2(s / (e * 9.), t * .05)).b;
          float f = a * .55 + b * .45 + (c - .5) * .5, llama = smoothstep(vO.y * .95 - .1, vO.y * .95 + .22, f + .12) * smoothstep(1., .75, vO.y) * smoothstep(0., .05, vO.y + .02);
          vec3 color = mix(vec3(1.5, .1, .006), vec3(3.6, .85, .07), clamp((1. - vO.y) * 1.1 - .35 + (b - .4) * 1.3, 0., 1.)); color = mix(vec3(.05, .035, .03), color, smoothstep(.28, .5, f + (1. - vO.y) * .3));
          gl_FragColor = vec4(color, llama * forma.z * smoothstep(3., 25., vL)); ${FIN} }` });
    // La lava que corre: `dato` es espesor y calor; `viaje`, cuánto se corrió el dibujo en cada tanda (ver lava.ts)
    this.lava = new T.ShaderMaterial({ uniforms: { tRui, fase: { value: 0 }, horaAmb: HORA_U.horaAmb, horaDir: HORA_U.horaDir, horaLuz: HORA_U.horaLuz }, side: T.DoubleSide,
      vertexShader: 'attribute vec2 dato, cuesta; attribute vec4 viaje; varying vec4 vV; varying vec2 vD, vC, vP; void main(){ vD = dato; vV = viaje; vC = cuesta; vP = position.xz; vec4 p = viewMatrix * vec4(position, 1.); p.xyz *= .9985; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform sampler2D tRui; uniform float fase; uniform vec3 horaAmb, horaDir, horaLuz; varying vec4 vV; varying vec2 vD, vC, vP;
        vec3 placas(vec2 p, float lejos){ float a = texture2D(tRui, p / 130.).r, b = texture2D(tRui, p.yx / 52. + .3).g, c = texture2D(tRui, p / 17.).b; return vec3(abs(a - .5) * 1.3 + abs(b - .5) * 1.1 + (c - .5) * .3 * lejos, c, b); }
        void main(){
          float orilla = texture2D(tRui, vP / 21.).g; if (vD.x < .3 + (orilla - .5) * .5) discard;
          float lejos = 1. - smoothstep(1.5, 9., length(fwidth(vP)));
          vec3 q = mix(placas(vP - vV.zw, lejos), placas(vP - vV.xy, lejos), 1. - abs(fase * 2. - 1.));
          float calor = clamp(vD.y * 1.12, 0., 1.) * mix(.55, 1., smoothstep(.3, 1.8, vD.x)), grieta = mix(.015, .5, calor * calor), vivo = smoothstep(grieta, grieta * .15, q.x) * smoothstep(.02, .25, calor);
          vec3 n = normalize(vec3(-vC.x + (q.z - .5) * .9 * lejos, 1., -vC.y + (q.y - .5) * .9 * lejos)), roca = vec3(.05, .044, .042) * (.55 + q.y * .9) * (horaAmb * .7 + horaDir * .6 * max(dot(n, horaLuz), 0.));
          vec3 brasa = mix(vec3(1., .045, .003), vec3(3.1, .58, .03), vivo * smoothstep(.25, .95, calor));
          gl_FragColor = vec4(roca + vec3(.5, .03, .002) * calor * calor * .5 + brasa * vivo, 1.); ${FIN} }` });
    this.manga = new T.ShaderMaterial({ ...MEZCLA, side: T.DoubleSide, forceSinglePass: true, depthWrite: false, uniforms: { tRui, t, forma: { value: new T.Vector3(1, 1, 0) }, horaAmb: HORA_U.horaAmb, horaDir: HORA_U.horaDir },
      vertexShader: `uniform vec3 forma; uniform float t; varying vec3 vP; varying float vC; // forma: radio, alto, cuánto hay
        void main(){ float h = position.y, r = forma.x * (.55 + 7. * pow(h, 2.3)), a = position.x; vec3 p = vec3(cos(a) * r, h * forma.y, sin(a) * r); p.xz += vec2(sin(h * 3.1 + t * .7), cos(h * 2.6 + t * .55)) * h * forma.y * .1;
          vP = vec3(a / 6.2832, h, r); vec4 mv = modelViewMatrix * vec4(p, 1.); vC = abs(dot(normalize(vec3(cos(a), 0., sin(a)) * mat3(1.)), normalize(cameraPosition - (modelMatrix * vec4(p, 1.)).xyz))); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D tRui; uniform vec3 forma, horaAmb, horaDir; uniform float t; varying vec3 vP; varying float vC;
        void main(){ float a = texture2D(tRui, vec2(vP.x * 2. - t * .55 + vP.y * 1.6, vP.y * 1.5 - t * .12)).r * .6 + texture2D(tRui, vec2(vP.x * 5. - t * 1.1 + vP.y * 3., vP.y * 4.)).g * .4;
          gl_FragColor = vec4(mix(vec3(.075, .064, .054), vec3(.19, .19, .2), vP.y) * (.6 + a * .8) * (horaAmb * .7 + horaDir * .3), smoothstep(.12, .5, a) * smoothstep(0., .45, vC) * .92 * forma.z * smoothstep(1., .7, vP.y)); ${FIN} }` });
  }
  /** Lo que brilla adentro de un cráter o en la boca del volcán. */
  brasa() {
    return new T.ShaderMaterial({ ...MEZCLA, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { tRui: this.ruido, t: this.t, calor: { value: 1 }, hasta: { value: 0.7 }, escala: { value: 1 }, lago: { value: 0 } },
      vertexShader: 'attribute float aQ; varying float vQ; varying vec2 vP; void main(){ vQ = aQ; vP = position.xz; vec4 p = modelViewMatrix * vec4(position, 1.); p.xyz *= .9985; gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying float vQ; varying vec2 vP; uniform float calor, hasta, lago, escala; ${LAVA} void main(){ float n = texture2D(tRui, vP * escala / 23.).r, a = max(smoothstep(.5, .3, abs(n - .5) * 4. + .25) * smoothstep(hasta, hasta * .3, vQ), lago * smoothstep(${(BOCA * 0.95).toFixed(3)}, ${(BOCA * 0.8).toFixed(3)}, vQ)) * calor;
        gl_FragColor = vec4(lava(vP * escala + t * 2. * escala, .6 + .6 * calor), a); ${FIN} }` });
  }
}

const ANILLOS = 52, LADOS = 144;
/** El terreno nuevo de un cráter o un volcán. `base`: la altura que había. */
export class Relleno {
  readonly grupo = new T.Group(); readonly brasa: T.ShaderMaterial; private pos: T.BufferAttribute; private base: Float32Array; private xz: Float32Array; private maximo: number;
  constructor(readonly a: Alza, base: (x: number, z: number) => number, m: Materiales) {
    const n = (ANILLOS + 1) * LADOS, g = new T.BufferGeometry(), col = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx: number[] = []; this.maximo = a.r; this.base = new Float32Array(n); this.xz = new Float32Array(n * 2);
    for (let i = 0; i <= ANILLOS; i++) for (let k = 0; k < LADOS; k++) {
      const q = this.q(i), ang = (k / LADOS) * Math.PI * 2, x = a.x + Math.cos(ang) * q * a.r, z = a.z + Math.sin(ang) * q * a.r, o = i * LADOS + k; this.xz.set([x, z], o * 2); this.base[o] = base(x, z);
      const v = a.que === 'volcan' ? 0.3 + 0.28 * q : 0.28 + 0.4 * q * q, s = 1 + 0.07 * Math.sin(ang * 7 + 1.3 * Math.sin(ang * 3)) + 0.1 * Math.sin(ang * 23 + q * 9) * Math.sin(q * 31 + ang * 5); col.set([v * 1.04 * s, v * 0.93 * s, v * 0.84 * s], o * 3); uv.set([(x - a.x) / 13, (z - a.z) / 13], o * 2);
      if (i < ANILLOS) { const b = i * LADOS + ((k + 1) % LADOS); idx.push(o, b, o + LADOS, b, b + LADOS, o + LADOS); }
    }
    this.pos = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', this.pos); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setAttribute('aQ', new T.BufferAttribute(new Float32Array(n), 1)); g.setIndex(idx);
    const roca = new T.Mesh(g, m.roca), luz = new T.Mesh(g, (this.brasa = m.brasa())); roca.castShadow = roca.receiveShadow = true; luz.renderOrder = 8; if (a.que === 'volcan') { this.brasa.uniforms.lago.value = 1; this.brasa.uniforms.hasta.value = 0.32; }
    this.brasa.uniforms.escala.value = Math.min(1, 55 / a.r); this.grupo.add(roca, luz); this.formar();
  }
  private q(i: number) { return this.a?.que === 'volcan' ? (i / ANILLOS) ** 1.25 : i / ANILLOS; }
  /** Vuelve a poner cada punto en su altura. */
  formar() {
    const { a, pos, xz, base } = this, g = (this.grupo.children[0] as T.Mesh).geometry, aq = g.getAttribute('aQ'), r = radioDe(a);
    for (let o = 0; o < pos.count; o++) {
      const x = xz[o * 2], z = xz[o * 2 + 1], d = Math.hypot(x - a.x, z - a.z), sube = perfil(a, d, Math.atan2(z - a.z, x - a.x));
      pos.setXYZ(o, x, base[o] + sube - (d >= r * 0.985 ? (a.que === 'crater' ? 0.5 : 3) : 0), z); aq.setX(o, d / r);
    }
    pos.needsUpdate = aq.needsUpdate = true; g.computeVertexNormals(); g.boundingSphere = new T.Sphere(new T.Vector3(a.x, base[0], a.z), this.maximo + a.h);
  }
  soltar() { (this.grupo.children[0] as T.Mesh).geometry.dispose(); this.brasa.dispose(); }
}
