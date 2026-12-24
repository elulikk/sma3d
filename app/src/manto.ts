import * as T from 'three';
import { pedidos } from './cola';
import { SOL_FIJO as SOL } from './atmosfera'; // el dibujo de las copas se hace una sola vez, con la hora fija

// Manto de copas: de lejos, el propio terreno se ve como el techo de un bosque. Tapa el piso donde los árboles de arboles.ts se ralean
// y sigue solo más allá. No agrega triángulos: es color, sombra y relieve en el sombreador del terreno.

declare const __VERSION__: string;
const LADO = 150; // metros que cubre la textura de copas antes de repetirse

const punto = (r: number, g: number, b: number, a: number) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
/** Uniforms compartidos. tMonte: r = parte cubierta por copas, g = altura (ver herramientas/13_bosque.py). uManto: metros donde empieza y donde ya está entero. */
export const MANTO = { tMonte: { value: punto(0, 0, 0, 255) as T.Texture }, tCopas: { value: punto(128, 128, 128, 128) as T.Texture }, uManto: { value: new T.Vector2() } };

/** El manto entra antes de que los árboles empiecen a ralearse. `lejos`: hasta dónde se dibujan (ALCANCE.lejos de arboles.ts). */
export const alcanceManto = (lejos: number) => { MANTO.uManto.value.set(lejos * 0.07, lejos * 0.2); };
alcanceManto(2200);

const materiales: T.Material[] = [];
let prendido = true, carga: Promise<void> | undefined;

/** Engancha un material: su sombreador lleva el manto entre #ifdef MANTO y #endif. */
export function conManto<M extends T.Material>(m: M): M { materiales.push(m); poner(m); return m; }

/** Prende o apaga el manto en vivo. Apagado queda fuera del sombreador, libera sus texturas de la placa y, si nunca se prendió, ni se baja. */
export function usarManto(si: boolean) {
  if (si === prendido) return;
  prendido = si; materiales.forEach(poner);
  if (!si) for (const t of [MANTO.tMonte.value, MANTO.tCopas.value]) t.dispose(); // vuelven solas a la placa al prenderlo
}
export const mantoPrendido = () => prendido;

function poner(m: T.Material) {
  const { MANTO: _, ...resto } = m.defines ?? {}; m.defines = prendido ? { ...resto, MANTO: '' } : resto; m.needsUpdate = true;
  if (prendido) carga ??= pedidos.seguir(cargar());
}

/** Se carga aparte: mientras no llega, o si falla, el terreno queda con el color del satélite. */
async function cargar() {
  try {
    const r = await fetch(`./datos/bosque.webp?v=${__VERSION__}`); if (!r.ok) throw new Error(`bosque.webp: ${r.status}`);
    const i = await createImageBitmap(await r.blob()), n = i.width, c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d', { willReadFrequently: true })!, d = new Uint8Array(n * n * 2);
    const leer = (canal: number) => { const p = x.getImageData(0, 0, n, n).data; for (let k = 0; k < n * n; k++) d[k * 2 + canal] = p[k * 4]; };
    x.drawImage(i, 0, 0); leer(0);
    x.drawImage(i, 0, n, n / 4, n / 4, 0, 0, n, n); leer(1); // la altura viene a un cuarto de tamaño
    MANTO.tCopas.value = texturaCopas(); MANTO.tMonte.value = preparar(new T.DataTexture(d, n, n, T.RGFormat)); i.close();
  } catch (e) { console.warn('manto de copas', e); }
}

function preparar(t: T.DataTexture) {
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/**
 * Techo de bosque visto desde arriba, que se repite sin costura. rb = inclinación hacia x y z, g = altura, a = luz: tono de cada copa,
 * huecos oscuros y la sombra que se hacen entre ellas con el sol de la app. El promedio de `a` es la mitad: de lejos no aclara ni oscurece.
 */
export function datosCopas(px = 512) {
  const C = 18, celda = LADO / C, m = LADO / px, h = new Float32Array(px * px), tono = new Float32Array(px * px), d = new Uint8Array(px * px * 4);
  let s = 11; const azar = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const copas = Array.from({ length: C * C }, () => ({ x: 0.5 + (azar() - 0.5) * 0.75, y: 0.5 + (azar() - 0.5) * 0.75, r: celda * (0.5 + azar() * 0.3), alto: 6 + azar() * 6, tono: 0.78 + azar() * 0.44, gajos: azar() * 6.28 }));
  const v = (k: number, n: number) => (k + n) % n;
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const X = (i + 0.5) * m, Y = (j + 0.5) * m, ci = Math.floor(X / celda), cj = Math.floor(Y / celda), k = j * px + i;
    tono[k] = 1;
    for (let b = cj - 1; b <= cj + 1; b++) for (let a = ci - 1; a <= ci + 1; a++) {
      const c = copas[v(b, C) * C + v(a, C)], dx = X - (a + c.x) * celda, dy = Y - (b + c.y) * celda;
      const q = Math.hypot(dx, dy) / (c.r * (1 + 0.13 * Math.sin(Math.atan2(dy, dx) * 5 + c.gajos))); // contorno irregular
      if (q >= 1) continue;
      const y = c.alto * (0.35 + 0.65 * Math.sqrt(1 - q * q)); if (y > h[k]) { h[k] = y; tono[k] = c.tono; }
    }
  }
  const llano = Math.hypot(SOL.x, SOL.z), luz = new Float32Array(px * px); let suma = 0;
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const k = j * px + i; let tapa = 0;
    for (let p = 1; p <= 10; p++) { // hacia el sol, de a un metro
      const o = h[v(j + Math.round((SOL.z / llano) * p / m), px) * px + v(i + Math.round((SOL.x / llano) * p / m), px)];
      tapa = Math.max(tapa, Math.min(1, (o - h[k] - (p * SOL.y) / llano) / 1.5));
    }
    suma += luz[k] = tono[k] * (0.4 + 0.6 * Math.min(1, h[k] / 7)) * (1 - 0.55 * tapa);
  }
  const mitad = (0.5 * px * px) / suma;
  for (let j = 0; j < px; j++) for (let i = 0; i < px; i++) {
    const k = j * px + i, gx = (h[j * px + v(i - 1, px)] - h[j * px + v(i + 1, px)]) / (2 * m), gz = (h[v(j - 1, px) * px + i] - h[v(j + 1, px) * px + i]) / (2 * m), e = 127 / Math.hypot(1, gx, gz);
    d[k * 4] = 128 + gx * e; d[k * 4 + 1] = (h[k] / 12) * 255; d[k * 4 + 2] = 128 + gz * e; d[k * 4 + 3] = Math.min(255, luz[k] * mitad * 255);
  }
  return d;
}

function texturaCopas() { const n = 512, t = new T.DataTexture(datosCopas(n), n, n); t.wrapS = t.wrapT = T.RepeatWrapping; return preparar(t); }

/** GLSL: color del monte en un punto, a partir del satélite. Lo usan el manto y los árboles lejanos, para que no se note dónde terminan. */
export const COLOR_MONTE = `
  vec3 colorMonte(vec3 sat, float cota) {
    float luz = dot(sat, vec3(.3, .5, .2));
    vec3 verde = mix(vec3(.05, .083, .03), vec3(.068, .1, .032), smoothstep(950., 1250., cota)); // arriba, lenga: más clara
    float monte = smoothstep(-.012, .02, sat.g - sat.r);                                          // donde se ve tierra, manda el verde
    return mix(verde * (.8 + 2. * min(luz, .25)), sat * min(1., .13 / max(luz, .001)), .15 + .5 * monte);
  }`;

export const MANTO_GLSL = `
  #ifdef MANTO
  uniform sampler2D tMonte, tCopas; uniform vec2 uManto;
  ${COLOR_MONTE}
  #endif`;

/** Va en el terreno, antes de pintar calles y arroyos. Usa uvZ, vMundo, dist, g2 y lejano (satélite); cambia suelo y nMundo. */
export const MANTO_SUELO = `
        #ifdef MANTO
        vec2 monte = texture2D(tMonte, uvZ).rg;
        // Tres tamaños: copas, grupos y lomas de monte. Cada uno se borra solo con la distancia, y queda el siguiente
        vec4 c1 = texture2D(tCopas, vMundo.xz / ${LADO.toFixed(1)}), c2 = texture2D(tCopas, vMundo.xz / 673. + .37), c3 = texture2D(tCopas, vMundo.xz / 3109. + .71);
        // En las barrancas se mira la textura de costado: desde arriba, las copas saldrían estiradas
        bool alEste = abs(nMundo.x) > abs(nMundo.z); vec2 lado = (alEste ? vMundo.zy : vMundo.xy) / ${LADO.toFixed(1)};
        vec2 ladoX = (alEste ? dFdx(vMundo.zy) : dFdx(vMundo.xy)) / ${LADO.toFixed(1)}, ladoY = (alEste ? dFdy(vMundo.zy) : dFdy(vMundo.xy)) / ${LADO.toFixed(1)};
        c1 = mix(c1, textureGrad(tCopas, lado, ladoX, ladoY), smoothstep(.8, .66, nMundo.y));
        float p2 = .25 + .35 * smoothstep(800., 3500., dist), p3 = .3 * smoothstep(2000., 7000., dist);
        float tupido = smoothstep(.05, .45, monte.r + (c2.g - .5) * .1 * step(.02, monte.r));
        float copas = smoothstep(0., .3, tupido * 1.3 - 1. + c1.g) * smoothstep(uManto.x, uManto.y, dist);
        float luzCopas = 2. * c1.a * (1. + (2. * c2.a - 1.) * p2) * (1. + (2. * c3.a - 1.) * p3);
        suelo = mix(suelo, colorMonte(lejano, vMundo.y) * luzCopas * (.88 + .24 * g2.r), copas);
        vec2 inclina = (c1.rb * 2. - 1.) * (.6 + .5 * min(1., monte.g * 2.)) + (c2.rb * 2. - 1.) * p2 + (c3.rb * 2. - 1.) * p3;
        nMundo = normalize(nMundo + vec3(inclina.x, 0., inclina.y) * copas);
        #endif`;
