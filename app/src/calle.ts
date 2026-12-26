import * as T from 'three';

/*
 * Cables de la calle y el ajuste que los apaga junto con los postes y lo demás que ubica herramientas/10_calle.py.
 * Cada cable es una cinta que mira siempre a la cámara y nunca es más angosta que un píxel: de lejos no titila, se va borrando.
 */

/** Un tendido entre dos puntos (este y norte relativos al cuadrado): `tipo` 0 a lo largo de la calle, 1 cruce de esquina, 2 bajada a una casa. */
export type Tendido = [e1: number, n1: number, e2: number, n2: number, tipo: number];

/** Cada cable del tendido: cuánto se aparta del eje, altura en cada punta, grosor y cuánto cuelga (parte del largo). Las alturas son las del poste (sueltos.ts). */
const CABLES: [costado: number, alto: number, fin: number, grosor: number, panza: number][][] = [
  [[-0.45, 7.98, 7.98, 0.016, 0.012], [0, 8.12, 8.12, 0.016, 0.01], [0.45, 7.98, 7.98, 0.016, 0.014], [-0.13, 7.15, 7.15, 0.036, 0.017], [0.13, 6.72, 6.72, 0.028, 0.02]],
  [[-0.1, 7.6, 7.6, 0.018, 0.014], [0.12, 6.9, 6.9, 0.03, 0.02]],
  [[0, 6.72, 3.6, 0.02, 0.025]],
];
const TROZOS = 10;

type P3 = number[];
/** Un hilo que cuelga o va tirante: sus puntos (x, y, z) y el grosor en metros. */
export interface Hilo { puntos: P3[]; grosor: number }
/** Muchos hilos en una sola malla. */
export function mallaHilos(hilos: Hilo[]): T.Mesh {
  const pos: number[] = [], tangente: number[] = [], lado: number[] = [], indice: number[] = [];
  for (const { puntos, grosor } of hilos) {
    const n = puntos.length - 1, primero = lado.length;
    for (let i = 0; i <= n; i++) {
      const p = puntos[i], a = puntos[Math.max(0, i - 1)], b = puntos[Math.min(n, i + 1)];
      for (const s of [-1, 1]) { pos.push(p[0], p[1], p[2]); tangente.push(b[0] - a[0], b[1] - a[1], b[2] - a[2]); lado.push(s * grosor / 2); }
      if (i < n) { const q = primero + i * 2; indice.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('tangente', new T.Float32BufferAttribute(tangente, 3)); g.setAttribute('medio', new T.Float32BufferAttribute(lado, 1));
  g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(indice); g.computeBoundingSphere();
  const m = new T.Mesh(g, material); m.name = 'cables'; m.onBeforeRender = medirAlto;
  return m;
}

/** Cuántos vértices ocupa un tendido en la malla de `mallaCables`, que los pone uno atrás de otro. */
export const verticesDe = ([e1, n1, e2, n2, tipo]: Tendido) => (CABLES[tipo]?.length ?? 0) * 2 * ((Math.hypot(e2 - e1, n2 - n1) > 14 ? TROZOS : TROZOS / 2) + 1);
/** Los cables de un cuadrado en una sola malla. `piso`: altura del suelo en (x, z) del mundo. */
export function mallaCables(tendidos: Tendido[], origen: [number, number], piso: (x: number, z: number) => number): T.Mesh {
  const [ox, oy] = origen, hilos: Hilo[] = [];
  for (const [e1, n1, e2, n2, tipo] of tendidos) {
    const x1 = e1 + ox, z1 = -n1 - oy, x2 = e2 + ox, z2 = -n2 - oy, largo = Math.hypot(x2 - x1, z2 - z1), y1 = piso(x1, z1), y2 = piso(x2, z2);
    const cx = -(z2 - z1) / largo, cz = (x2 - x1) / largo; // de costado
    for (const [costado, alto, fin, grosor, panza] of CABLES[tipo] ?? []) {
      const n = largo > 14 ? TROZOS : TROZOS / 2;
      hilos.push({ grosor, puntos: Array.from({ length: n + 1 }, (_, i) => { const f = i / n; return [x1 + (x2 - x1) * f + cx * costado, y1 + alto + (y2 + fin - y1 - alto) * f - panza * largo * 4 * f * (1 - f), z1 + (z2 - z1) * f + cz * costado]; }) });
    }
  }
  return mallaHilos(hilos);
}

/** Píxeles de alto de donde se está dibujando: de ahí sale cuánto mide un píxel a cada distancia. */
export const alto = { value: 1080 };
export const medirAlto = (render: T.WebGLRenderer) => { alto.value = render.getRenderTarget()?.height ?? render.domElement.height; };
const material = new T.MeshLambertMaterial({ color: 0x232427, transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true });
material.onBeforeCompile = (s) => {
  s.uniforms.altoPx = alto;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tangente; attribute float medio; uniform float altoPx; varying float vCubre;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      float px = max(.01, -mvPosition.z) * 2. / (projectionMatrix[1][1] * altoPx), mitad = max(abs(medio), px * .55);
      vCubre = abs(medio) / mitad;
      mvPosition.xyz += normalize(cross((modelViewMatrix * vec4(tangente, 0.)).xyz, mvPosition.xyz)) * sign(medio) * mitad;
      gl_Position = projectionMatrix * mvPosition;`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCubre;')
    .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= pow(vCubre, .55);');
};
material.customProgramCacheKey = () => 'cables';

// ---------- lo que se prende y se apaga de a un grupo por cuadrado
/** `seguir` anota el grupo de un cuadrado (con `cuando` = false, se ve justo si está apagado) y devuelve cómo olvidarlo. */
function interruptor() {
  const grupos = new Map<T.Object3D, boolean>(); let ver = true;
  return {
    usar(si: boolean) { ver = si; for (const [g, cuando] of grupos) g.visible = si === cuando; },
    hay: () => ver,
    seguir(g: T.Object3D, cuando = true): () => void { g.visible = ver === cuando; grupos.set(g, cuando); return () => { grupos.delete(g); }; },
  };
}
/** El ajuste "Postes, cables y cosas de la calle". */
const calle = interruptor();
export const usarCalle = calle.usar, hayCalle = calle.hay, seguirCalle = calle.seguir;
/** Lo que va al pie de los árboles de vereda: sin árboles (ajuste en cero, como en Papa) no quedan cuadrados de tierra vacíos. */
const arbolado = interruptor();
export const usarArbolado = arbolado.usar, hayArbolado = arbolado.hay, seguirArbolado = arbolado.seguir;
