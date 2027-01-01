import * as T from 'three';
import { bordeDeHojas, luzDeFollaje, GLSL_RUIDO } from './arboles';

// Fotos de árboles: entre el modelo simple y las copas lejanas, cada árbol se dibuja con una foto de su propio modelo, sacada desde varios
// costados y alturas. Son cuatro triángulos por árbol y los acomoda la placa: no pasan por el procesador. Las fotos se sacan acá mismo, al
// cargar, así sirven para cualquier modelo. Guardan solo el color; la luz, la sombra y el clima se les ponen después, como a los modelos.

/** Lado de cada foto en píxeles, cuántos costados y cuántas alturas. */
export interface Toma { celda: number; costados: number; alturas: number }
/** Lo que hace falta de un modelo: sus partes, y las medidas con que lo escala arboles.ts. */
export interface ModeloFoto { piezas: { malla: T.InstancedMesh; local: T.Matrix4 }[]; alto: number; radio: number; pie: number; varia: number }
/** Uniforms de arboles.ts: dónde está el que mira, hasta dónde llega cada versión y dónde terminan las fotos (y en cuántos metros se deshacen). */
export interface Alcances { ojo: { value: T.Vector3 }; alcance: { value: T.Vector3 }; foto: { value: T.Vector2 } }

const TOPE = T.MathUtils.degToRad(66); // la foto de más arriba; mirando más a plomo se usa esa
const AIRE = 1.03; // margen alrededor del árbol en cada foto

export class Fotos {
  listo = false;
  readonly material: T.MeshLambertMaterial;
  /** La tarjeta: dos paños, partidos donde empiezan las hojas para poder podar. `position` = (lado -1 o 1, fila 0, 1 o 2, 0). */
  readonly base: T.BufferGeometry;
  private destino: T.WebGLRenderTarget;
  private hechos = 0; private cols: number; private celda: number;
  private medidas: { radio: number; alto: number }[];

  constructor(private modelos: ModeloFoto[], private toma: Toma, maximo: number, u: Alcances) {
    const porModelo = toma.costados * toma.alturas, total = modelos.length * porModelo;
    let celda = toma.celda, cols = 0, filas = 0;
    for (; celda >= 32; celda -= 16) { cols = Math.min(Math.floor(maximo / celda), Math.ceil(Math.sqrt(total))); filas = Math.ceil(total / cols); if (filas * celda <= maximo) break; }
    this.celda = celda; this.cols = cols;
    this.destino = new T.WebGLRenderTarget(cols * celda, filas * celda, { colorSpace: T.SRGBColorSpace, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
    this.destino.texture.anisotropy = 2;
    this.medidas = modelos.map(medir);

    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0, -1, 2, 0, 1, 2, 0], 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(new Array(18).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]); this.base = g;

    const m = new T.MeshLambertMaterial({ side: T.DoubleSide }); this.material = m;
    m.defines = { ...m.defines, DANO_PIE: 'aPos.xyz', SIN_BRILLO: '' };
    bordeDeHojas(m);
    const n = modelos.length;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, {
        tFoto: { value: this.destino.texture }, hoja: { value: new T.Vector2(cols, filas) },
        medidas: { value: modelos.map((q, i) => new T.Vector4(this.medidas[i].radio, q.radio, q.pie, q.varia)) },
      });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 aPos, aDat; attribute float aLimpio; attribute vec2 aImp; // modelo y giro
          uniform vec3 ojo, alcance; uniform vec2 foto; uniform vec4 medidas[${n}];
          varying vec2 vParte, vUvFoto; varying vec4 vVista; varying float vModelo; varying vec3 vTono, vDer, vArr, vHac;
          float partido(float limite, float banda, float d) { return 1. - smoothstep(limite - banda, limite + banda, d); }`)
        .replace('#include <beginnormal_vertex>', `
          vec4 md = medidas[int(aImp.x + .5)]; // radio de la foto, radio del modelo, donde empiezan las hojas, cuánto varía el verde
          float alto = aPos.w, ancho = aDat.x / md.y * md.x, lejos = distance(aPos.xyz, ojo);
          vParte = vec2(partido(alcance.x, 14., lejos), partido(foto.x, foto.y, lejos));
          vec3 centro = aPos.xyz + vec3(0., alto * .5, 0.), al = cameraPosition - centro;
          float plano = max(length(al.xz), .001), sube = clamp(atan(al.y, plano), 0., ${TOPE.toFixed(5)});
          vec2 h = al.xz / plano; float cs = cos(sube), sn = sin(sube);
          vec3 derecha = vec3(h.y, 0., -h.x), hacia = vec3(h.x * cs, sn, h.y * cs), arriba = vec3(-h.x * sn, cs, -h.y * sn);
          float medio = (alto * .5 * cs + ancho * sn) * ${AIRE};
          // de qué costado y altura es la foto; entre dos, se mezclan por puntos
          float a = fract((atan(h.x, h.y) - aImp.y) / 6.2831853) * ${toma.costados}., e = sube / ${TOPE.toFixed(5)} * ${toma.alturas - 1}.;
          vVista = vec4(floor(a), smoothstep(.3, .7, fract(a)), floor(e), smoothstep(.3, .7, fract(e))); vModelo = aImp.x;
          float z = aDat.z, tz = 1. + (z - .5) * .36 * md.w, tb = (fract(z * 7.13) * .16 - .08) * md.w; vTono = vec3(tz + tb, tz, tz - tb * .5);
          vec3 objectNormal = hacia;`)
        .replace('#include <begin_vertex>', `
          float fila = position.y, hojas = md.z * alto, enFoto = .5 + (hojas - alto * .5) / (2. * medio), y;
          if (fila < .5) { y = -medio; vUvFoto.y = 0.; } else if (fila > 1.5) { y = medio; vUvFoto.y = 1.; }
          else { y = (aLimpio > 0. ? max(aLimpio, hojas) : hojas) - alto * .5; vUvFoto.y = clamp(enFoto, 0., 1.); } // los de la ciudad, con el tronco limpio
          vUvFoto.x = position.x * .5 + .5;
          vec3 transformed = centro + derecha * (position.x * ancho * ${AIRE}) + arriba * y + hacia * (ancho * .5); // adelantada: que no la tape su propia ladera ni su sombra
          vDer = (viewMatrix * vec4(derecha, 0.)).xyz; vArr = (viewMatrix * vec4(arriba, 0.)).xyz; vHac = (viewMatrix * vec4(hacia, 0.)).xyz;
          if (vParte.y <= vParte.x) transformed = vec3(0., -1e5, 0.);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          uniform sampler2D tFoto; uniform vec2 hoja;
          varying vec2 vParte, vUvFoto; varying vec4 vVista; varying float vModelo; varying vec3 vTono, vDer, vArr, vHac;
          ${GLSL_RUIDO}`)
        .replace('#include <map_fragment>', `
          float q = ruidoPantalla(); if (q < vParte.x || q >= vParte.y) discard;
          float k = mod(vVista.x + step(fract(q * 7.31 + .37), vVista.y), ${toma.costados}.), j = min(vVista.z + step(fract(q * 13.7 + .11), vVista.w), ${toma.alturas - 1}.);
          float cual = floor(vModelo + .5) * ${porModelo}. + j * ${toma.costados}. + k, fila_ = floor((cual + .5) / hoja.x);
          vec2 uvF = (vec2(cual - fila_ * hoja.x, fila_) + clamp(vUvFoto, .015, .985)) / hoja, dx = dFdx(vUvFoto) / hoja, dy = dFdy(vUvFoto) / hoja;
          vec4 s = textureGrad(tFoto, uvF, dx, dy);
          vec2 px = dFdx(vUvFoto) * ${celda}., py = dFdy(vUvFoto) * ${celda}.;
          float cubre_ = s.a * (1. + max(0., .5 * log2(max(dot(px, px), dot(py, py)))) * .25); // de lejos, sin compensar, la copa se vacía
          if (cubre_ < .32) discard;
          diffuseColor.rgb *= s.rgb / max(s.a, .004) * vTono * .9; // la tarjeta casi no se hace sombra a sí misma: sin bajarla, sale más clara que el modelo diffuseColor.a = clamp((cubre_ - .32) * 2.5 + .45, 0., 1.);`)
        .replace('#include <normal_fragment_begin>', `
          vec2 cc = (vUvFoto - vec2(.5, .58)) * 2.; // la copa como un bulto, igual que en los modelos
          float faceDirection = 1.; vec3 normal = normalize(vDer * cc.x + vArr * cc.y + vHac * sqrt(max(.12, 1. - dot(cc, cc)))), nonPerturbedNormal = normal;`);
      luzDeFollaje(s);
    };
    m.customProgramCacheKey = () => `foto-arbol-${n}-${toma.costados}-${toma.alturas}-${celda}`;
  }

  /** Saca las fotos de un modelo (uno por cuadro, para que no se trabe). Devuelve true cuando ya están todas. */
  paso(render: T.WebGLRenderer): boolean {
    if (this.listo) return true;
    const { costados, alturas, } = this.toma, { celda, cols, destino } = this;
    const escena = new T.Scene(), camara = new T.OrthographicCamera(0, destino.width, destino.height, 0, -1e4, 1e4), i = this.hechos, modelo = this.modelos[i], { radio, alto } = this.medidas[i];
    const materiales: T.ShaderMaterial[] = [];
    for (const { malla, local } of modelo.piezas) {
      const o = malla.material as T.MeshLambertMaterial; malla.geometry.computeBoundingBox();
      for (let j = 0; j < alturas; j++) {
        const e = alturas > 1 ? (TOPE * j) / (alturas - 1) : 0, medio = (alto * 0.5 * Math.cos(e) + radio * Math.sin(e)) * AIRE, ex = celda / (2 * radio * AIRE), ey = celda / (2 * medio);
        const mat = material(o, malla.geometry.boundingBox!, new T.Vector2(ex, ey)); materiales.push(mat);
        for (let k = 0; k < costados; k++) {
          const f = (2 * Math.PI * k) / costados, c = i * costados * alturas + j * costados + k;
          const r = new T.Vector3(Math.cos(f), 0, -Math.sin(f)), d = new T.Vector3(Math.cos(e) * Math.sin(f), Math.sin(e), Math.cos(e) * Math.cos(f)), u = new T.Vector3().crossVectors(d, r);
          const malla2 = new T.Mesh(malla.geometry, mat); malla2.matrixAutoUpdate = false; malla2.frustumCulled = false;
          malla2.matrix.makeTranslation(((c % cols) + 0.5) * celda, (Math.floor(c / cols) + 0.5) * celda, 0)
            .multiply(new T.Matrix4().makeScale(ex, ey, 1))
            .multiply(new T.Matrix4().set(r.x, r.y, r.z, 0, u.x, u.y, u.z, 0, d.x, d.y, d.z, 0, 0, 0, 0, 1))
            .multiply(new T.Matrix4().makeTranslation(0, -alto / 2, 0)).multiply(local);
          escena.add(malla2);
        }
      }
    }
    const antes = render.getRenderTarget(), auto = render.autoClear, color = render.getClearColor(new T.Color()), alfa = render.getClearAlpha();
    render.autoClear = false; render.setClearColor(0x000000, 0); render.setRenderTarget(destino);
    if (!i) render.clear();
    render.render(escena, camara);
    render.setRenderTarget(antes); render.setClearColor(color, alfa); render.autoClear = auto;
    for (const m of materiales) m.dispose();
    return (this.listo = ++this.hechos >= this.modelos.length);
  }

  /** Si la placa perdió todo, hay que sacarlas de nuevo. */
  rehacer() { this.hechos = 0; this.listo = false; }
  soltar() { this.destino.dispose(); this.material.dispose(); this.base.dispose(); }
}

/** Radio (desde el eje) y alto del modelo tal como quedó escalado. */
function medir({ piezas }: ModeloFoto) {
  let radio = 0.1, alto = 0.1; const v = new T.Vector3();
  for (const { malla, local } of piezas) for (let p = malla.geometry.attributes.position, i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(local); radio = Math.max(radio, Math.hypot(v.x, v.z)); alto = Math.max(alto, v.y); }
  return { radio, alto };
}

/** El que saca la foto: el color del material, sin luces, con la misma sombra entre las hojas que ponen los modelos (ver `mate` en arboles.ts). */
function material(o: T.MeshLambertMaterial, copa: T.Box3, escala: T.Vector2) {
  const hojas = o.alphaTest > 0 && !!o.map; o.map?.updateMatrix();
  return new T.ShaderMaterial({
    side: o.side, vertexColors: o.vertexColors, defines: { ...(o.map ? { CON_FOTO: '' } : {}), ...(hojas ? { HOJAS: '' } : {}) },
    uniforms: {
      map: { value: o.map }, uvT: { value: o.map?.matrix ?? new T.Matrix3() }, tinte: { value: o.color }, corte: { value: o.alphaTest }, escala: { value: escala },
      copaC: { value: copa.getCenter(new T.Vector3()) }, copaH: { value: copa.getSize(new T.Vector3()).multiplyScalar(0.5) },
    },
    vertexShader: `
      uniform mat3 uvT; uniform vec3 copaC, copaH; uniform vec2 escala; varying vec2 vUvF; varying vec3 vCopa, vLugar, vPinta;
      void main() {
        vUvF = (uvT * vec3(uv, 1.)).xy; vCopa = (position - copaC) / copaH; vPinta = vec3(1.);
        #ifdef USE_COLOR
        vPinta = color.rgb;
        #endif
        vec4 w = modelMatrix * vec4(position, 1.); vLugar = vec3(w.xy / escala, w.z); gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform vec3 tinte; uniform float corte; varying vec2 vUvF; varying vec3 vCopa, vLugar, vPinta;
      void main() {
        vec3 c = tinte * vPinta;
        #ifdef CON_FOTO
        vec4 t = texture2D(map, vUvF); c *= t.rgb;
          #ifdef HOJAS
          vec2 enPx = vUvF * vec2(textureSize(map, 0)), pdx = dFdx(enPx), pdy = dFdy(enPx);
          float a = t.a * (1. + max(0., .5 * log2(max(dot(pdx, pdx), dot(pdy, pdy)))) * .28);
          a *= smoothstep(.1, .38, abs(normalize(cross(dFdx(vLugar), dFdy(vLugar))).z));
          if (a < corte) discard;
          vec3 gajo = vCopa * 7.; float hueco = sin(gajo.x + sin(gajo.y * 1.3)) * sin(gajo.y * 1.2 + sin(gajo.z)) * sin(gajo.z + sin(gajo.x * .9));
          float afuera = smoothstep(.25, .95, length(vCopa * vec3(1., .9, 1.)) + hueco * .16) * (.72 + .28 * smoothstep(-.9, .5, vCopa.y)), brillo = dot(t.rgb, vec3(.3, .55, .15)) / max(.01, dot(textureLod(map, vUvF, 6.).rgb, vec3(.3, .55, .15)));
          c *= mix(.58, 1.12, afuera) * mix(.74, 1.14, smoothstep(.45, 1.35, brillo));
          #else
          if (t.a < corte) discard;
          #endif
        #endif
        gl_FragColor = vec4(c, 1.);
      }`,
  });
}
