import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { intocable } from './dios/dano';
import { CAPA_LUCES } from './faroles';
import { HORA_U } from './hora';
import type { Casa } from './casas';
import type { Mundo } from './relieve';

/**
 * La vida que se ve a lo lejos: humo de chimeneas, luces de casas y calles de noche, y autos que van por las calles. Todo es mínimo a propósito
 * (placas, puntos y dos cajas por auto), con una llamada de dibujo por cosa, y cada una se apaga sola desde Ajustes.
 */
const azar = (i: number, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const esMezclado = { // suma o mezcla sin tocar la transparencia de la imagen, que lleva otra cosa: ver render.ts
  transparent: true, depthWrite: false, toneMapped: false, blending: T.CustomBlending, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
} as const;
const quieto = (o: T.Object3D) => { o.frustumCulled = false; o.layers.set(CAPA_LUCES); o.traverse((q) => q.layers.set(CAPA_LUCES)); intocable(o); return o; }; // en esa capa no hace de techo (entorno.ts)

/** Cuánto humo hay a cada hora: las estufas a la mañana y a la noche. `hora` de 0 a 24. */
export function humoSegun(hora: number, lluvia: number) {
  const tramo = (a: number, b: number) => { const t = Math.min(1, Math.max(0, (hora - a) / (b - a))); return t * t * (3 - 2 * t); };
  const manana = tramo(5.5, 7) * (1 - tramo(10, 12.5)), noche = Math.max(tramo(17.5, 20.5), 1 - tramo(0, 2));
  return Math.min(1, 0.3 + 0.7 * Math.max(manana, noche * 0.9) + 0.3 * lluvia);
}

/** Qué casas tienen la chimenea prendida: repartidas, y más las del pueblo que las del campo. */
export function conChimenea(casas: readonly Pick<Casa, 'anillo'>[], cuantas: number): number[] {
  return casas.map((c, i) => [i, azar(i, 3) * (1 + Math.hypot(c.anillo[0], c.anillo[1]) / 1500)]).sort((a, b) => a[1] - b[1]).slice(0, cuantas).map((q) => q[0]);
}
const centro = (a: number[]) => { let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; } return [(2 * x) / a.length, (2 * y) / a.length]; };

export function crearHumo(casas: readonly Casa[], cuantas: number, bocanadas: number) {
  const cuales = conChimenea(casas, cuantas), base = new Float32Array(cuales.length * bocanadas * 4), fase = new Float32Array(cuales.length * bocanadas * 2);
  cuales.forEach((i, n) => {
    const c = casas[i], [x, y] = centro(c.anillo), px = x + (c.anillo[0] - x) * 0.35, py = y + (c.anillo[1] - y) * 0.35;
    for (let j = 0; j < bocanadas; j++) { const k = n * bocanadas + j; base.set([px, c.piso + c.alto + 1.2, -py, azar(i, 7)], k * 4); fase.set([(j + azar(k, 2) * 0.5) / bocanadas, azar(k, 5)], k * 2); }
  });
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('base', new T.InstancedBufferAttribute(base, 4)); g.setAttribute('fase', new T.InstancedBufferAttribute(fase, 2)); g.instanceCount = cuales.length * bocanadas;
  const u = { t: { value: 0 }, va: { value: new T.Vector2() }, cuanto: { value: 0 }, horaAmb: HORA_U.horaAmb, horaDir: HORA_U.horaDir, horaHoriz: HORA_U.horaHoriz };
  const m = new T.Mesh(g, new T.ShaderMaterial({
    ...esMezclado, toneMapped: true, uniforms: u, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 base; attribute vec2 fase; uniform float t, cuanto; uniform vec2 va; varying vec2 vP; varying float vA, vL;
      void main() {
        float k = fract(t / 11. + fase.x + base.w), s = fase.y * 6.28; vP = position.xy;
        vec3 p = base.xyz + vec3(va.x * k * k * 14. + sin(s + t * .31) * k * 1.6, k * (9. + base.w * 7.) - length(va) * k * k * .9, va.y * k * k * 14. + cos(s + t * .23) * k * 1.6);
        vec4 mv = viewMatrix * vec4(p, 1.); float d = -mv.z, r = max(.35 + k * 3.4, d * .0017); // de lejos no baja del píxel
        mv.xy += position.xy * r; vL = 1. - exp(-d / 9000.);
        vA = cuanto * smoothstep(0., .12, k) * (1. - k) * smoothstep(6., 30., d) * smoothstep(6000., 3500., d) * step(base.w, .35 + cuanto);
        gl_Position = vA > .004 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: `uniform vec3 horaAmb, horaDir, horaHoriz; varying vec2 vP; varying float vA, vL;
      void main() {
        float a = (1. - smoothstep(.2, 1., length(vP))) * vA * .75; if (a < .004) discard;
        gl_FragColor = vec4(mix(vec3(.23, .25, .29) * horaAmb + vec3(.17, .15, .13) * horaDir * (.6 + .4 * vP.y), horaHoriz, vL), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 1040; quieto(m);
  return {
    objeto: m,
    /** Qué parte se dibuja, de 0 a 1: primero las del pueblo. */
    limitar(f: number) { g.instanceCount = Math.ceil(cuales.length * f) * bocanadas; },
    actualizar(dt: number, viento: [number, number], cantidad: number) { u.t.value = (u.t.value + dt) % 3300; u.va.value.set(viento[0] / 6, viento[1] / 6); u.cuanto.value = cantidad; m.visible = cantidad > 0.01; },
  };
}

/* ---------- Luces: un punto por casa y por foco de calle. */
const ESCALA = { value: 1 };
const puntos = () => new T.ShaderMaterial({
  ...esMezclado, uniforms: { horaCielo: HORA_U.horaCielo, escala: ESCALA }, blendSrc: T.OneFactor, blendDst: T.OneFactor,
  vertexShader: `attribute vec4 luz; uniform vec4 horaCielo; uniform float escala; varying vec3 vC;
    void main() {
      vec4 mv = viewMatrix * vec4(position, 1.); float d = -mv.z;
      // de cerca ya están las ventanas y los faroles de verdad; las de las casas (luz.a < 1) se prenden según la hora
      float k = horaCielo.z * smoothstep(110., 320., d) * step(luz.a, min(.99, horaCielo.w * 2.2) + step(1., luz.a)) * exp(-d / 26000.);
      mv.xyz *= 1. - .004; // despegado de la pared: de lejos la profundidad no distingue tan fino
      gl_PointSize = clamp(2600. / max(d, 1.), 1.6, 4.5) * escala; vC = luz.rgb * k * (.55 + .45 * smoothstep(5000., 700., d));
      gl_Position = k > .003 ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
    }`,
  fragmentShader: 'varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (1. - smoothstep(.35, 1., r)), 1.); }',
});
function nube(pos: number[], luz: number[]) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('luz', new T.Float32BufferAttribute(luz, 4));
  const p = new T.Points(g, puntos()); p.renderOrder = 1041; quieto(p); return p;
}

/** Las ventanas prendidas de las casas simples, que de lejos no las muestran. */
export function lucesDeCasas(casas: readonly Casa[]) {
  const pos: number[] = [], luz: number[] = [];
  casas.forEach((c, i) => {
    if (azar(i, 11) > 0.72) return;
    const a = c.anillo, n = a.length / 2, k = Math.floor(azar(i, 13) * n), j = (k + 1) % n, [cx, cy] = centro(a), x = (a[k * 2] + a[j * 2]) / 2, y = (a[k * 2 + 1] + a[j * 2 + 1]) / 2, l = Math.hypot(x - cx, y - cy) || 1;
    pos.push(x + ((x - cx) / l) * 0.4, c.piso + Math.min(c.alto * 0.55, 2), -(y + ((y - cy) / l) * 0.4));
    const t = azar(i, 17), f = 0.9 + azar(i, 19) * 1.1; luz.push(f * 1.25, f * (0.62 + t * 0.2), f * (0.24 + t * 0.3), azar(i, 23) * 0.99);
  });
  return nube(pos, luz);
}

const CON_LUZ = new Set(['primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified', 'primary_link', 'secondary_link', 'tertiary_link']);
/** Dónde hay focos de alumbrado: cada 45 m por las calles del pueblo, de un costado y del otro. */
export function focosDeCalle(vias: Mundo['vias'], hasta = 6000): [number, number][] {
  const r: [number, number][] = [], visto = new Set<string>();
  for (const [tipo, ancho, , p, clase = ''] of vias) {
    if (tipo > 1 || !CON_LUZ.has(clase)) continue;
    let sigue = 20, lado = 1;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], l = Math.hypot(dx, dy); if (!l) continue;
      for (; sigue < l; sigue += 45, lado = -lado) {
        const x = p[i] + (dx * sigue) / l - ((dy / l) * lado * ancho) / 2, y = p[i + 1] + (dy * sigue) / l + ((dx / l) * lado * ancho) / 2, k = `${Math.round(x / 22)}_${Math.round(y / 22)}`;
        if (Math.hypot(x, y) < hasta && !visto.has(k)) { visto.add(k); r.push([x, -y]); }
      }
      sigue -= l;
    }
  }
  return r;
}
export function lucesDeCalle(vias: Mundo['vias'], suelo: (x: number, z: number) => number) {
  const pos: number[] = [], luz: number[] = [];
  focosDeCalle(vias).forEach(([x, z], i) => { pos.push(x, suelo(x, z) + 5.5, z); const blanco = azar(i, 29) < 0.2, f = 1.5; luz.push(f * (blanco ? 0.8 : 1.15), f * (blanco ? 0.9 : 0.66), f * (blanco ? 1 : 0.22), 1); });
  return nube(pos, luz);
}

/* ---------- Autos */
const CLASES: Record<string, number> = { primary: 5, secondary: 4, tertiary: 2, residential: 0.8, primary_link: 1, secondary_link: 1 };
interface Calle { p: number[]; largos: number[]; largo: number; peso: number; ancho: number }
export function callesParaAutos(vias: Mundo['vias']): Calle[] {
  const r: Calle[] = [];
  for (const [tipo, ancho, , q, clase = ''] of vias) {
    const peso = CLASES[clase]; if (tipo > 1 || !peso || q.length < 4) continue;
    const p = q.map((v, i) => (i % 2 ? -v : v)), largos: number[] = []; let largo = 0;
    for (let i = 0; i + 3 < p.length; i += 2) { largo += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); largos.push(largo); }
    if (largo > 5) r.push({ p, largos, largo, peso: (peso * largo) / (1 + (Math.hypot(p[0], p[1]) / 2000) ** 2), ancho }); // más en el pueblo que en la ruta lejana
  }
  return r;
}
/** Punto y rumbo a `s` metros del principio. */
export function enCalle(c: Calle, s: number) {
  let i = 0; while (i < c.largos.length - 1 && s > c.largos[i]) i++;
  const desde = i ? c.largos[i - 1] : 0, l = c.largos[i] - desde || 1, k = Math.min(1, Math.max(0, (s - desde) / l)), ax = c.p[i * 2], az = c.p[i * 2 + 1], dx = c.p[i * 2 + 2] - ax, dz = c.p[i * 2 + 3] - az;
  return { x: ax + dx * k, z: az + dz * k, dx: dx / l, dz: dz / l };
}
const punta = (x: number, z: number) => `${Math.round(x)}_${Math.round(z)}`;

export function crearAutos(vias: Mundo['vias'], cuantos: number, suelo: (x: number, z: number) => number) {
  const calles = callesParaAutos(vias), total = calles.reduce((n, c) => n + c.peso, 0), cruces = new Map<string, [Calle, boolean][]>();
  for (const c of calles) for (const [k, fin] of [[punta(c.p[0], c.p[1]), false], [punta(c.p[c.p.length - 2], c.p[c.p.length - 1]), true]] as const) { const l = cruces.get(k); if (l) l.push([c, fin]); else cruces.set(k, [[c, fin]]); }
  const sortear = (v: number) => { let s = v * total; for (const c of calles) if ((s -= c.peso) <= 0) return c; return calles[0]; };
  const autos = Array.from({ length: calles.length ? cuantos : 0 }, (_, i) => { const calle = sortear(azar(i, 31)); return { calle, s: azar(i, 37) * calle.largo, va: azar(i, 41) < 0.5 ? 1 : -1, vel: 7 + azar(i, 43) * 7 }; });

  const caja = (ancho: number, alto: number, largo: number, y: number, z: number, tono: number) => {
    const g = new T.BoxGeometry(ancho, alto, largo).translate(0, y, z); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(tono), 3)); return g;
  };
  const geo = mergeGeometries([caja(1.8, 0.7, 4.2, 0.75, 0, 1), caja(1.65, 0.6, 2.1, 1.4, -0.25, 0.28), caja(1.9, 0.4, 2.9, 0.22, 0, 0.05)])!;
  const chapa = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ vertexColors: true }), autos.length);
  const pintura = [0xe8e8e6, 0x2a2d31, 0x9aa0a6, 0x8f1f1f, 0x20407a, 0xcfc9b8, 0x3f4a3a], color = new T.Color();
  autos.forEach((_, i) => chapa.setColorAt(i, color.setHex(pintura[Math.floor(azar(i, 47) * pintura.length)])));
  const pos = new Float32Array(autos.length * 6), luz: number[] = []; autos.forEach(() => luz.push(2.4, 2.2, 1.7, 1, 1.5, 0.08, 0.04, 1)); // adelante blanca, atrás roja
  const faros = nube(Array.from(pos), luz), puntas = faros.geometry.getAttribute('position') as T.BufferAttribute; puntas.setUsage(T.DynamicDrawUsage);
  const grupo = new T.Group(); grupo.add(chapa, faros); quieto(grupo);
  const m = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), uno = new T.Vector3(1, 1, 1), cero = new T.Vector3(0, 0, 0), arriba = new T.Vector3(0, 1, 0);
  return {
    objeto: grupo,
    limitar(f: number) { chapa.count = Math.ceil(autos.length * f); faros.geometry.setDrawRange(0, chapa.count * 2); },
    actualizar(dt: number, ojo: T.Vector3) {
      for (let i = 0; i < autos.length; i++) {
        const a = autos[i]; a.s += a.va * a.vel * dt;
        if (a.s < 0 || a.s > a.calle.largo) { // en la esquina sigue por alguna de las otras; si no hay, pega la vuelta
          const fin = a.s > a.calle.largo, n = a.calle.p.length, sigue = cruces.get(punta(a.calle.p[fin ? n - 2 : 0], a.calle.p[fin ? n - 1 : 1]))!.filter(([c]) => c !== a.calle);
          if (sigue.length) { const [c, porElFin] = sigue[Math.floor(Math.random() * sigue.length)]; a.calle = c; a.va = porElFin ? -1 : 1; a.s = porElFin ? c.largo : 0; }
          else { a.va = -a.va; a.s = Math.min(a.calle.largo, Math.max(0, a.s)); }
        }
        const e = enCalle(a.calle, a.s), dx = e.dx * a.va, dz = e.dz * a.va, lado = Math.max(1.2, a.calle.ancho / 4), x = e.x - dz * lado, z = e.z + dx * lado, d = Math.hypot(x - ojo.x, z - ojo.z);
        // Cerca no se muestran: atravesarían lo que está ahí
        const ver = Math.hypot(d, ojo.y - 700) > 230 && d < 7000, y = ver ? suelo(x, z) : -9999;
        chapa.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromAxisAngle(arriba, Math.atan2(dx, dz)), ver ? uno : cero));
        puntas.setXYZ(i * 2, x + dx * 2.2, y + 0.8, z + dz * 2.2); puntas.setXYZ(i * 2 + 1, x - dx * 2.2, y + 0.9, z - dz * 2.2);
      }
      chapa.instanceMatrix.needsUpdate = puntas.needsUpdate = true;
    },
  };
}

/** Tamaño de los puntos según la pantalla: se llama con la relación de píxeles. */
export const escalaPuntos = (p: number) => { ESCALA.value = p; };
