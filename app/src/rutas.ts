import * as T from 'three';
import { alto, mallaHilos, medirAlto, type Hilo } from './calle';
import { cola } from './cola';
import type { Relieve } from './relieve';
import { LINEA, apoyos, ladoDe, lineas, recorrer, type DatosRutas, type TramoRuta } from './rutasDatos';

/*
 * Lo que las rutas tienen encima del suelo: las líneas pintadas y el alambrado de los costados. El asfalto y la banquina los pinta calles.ts.
 * Todo por pedazos que se arman al acercarse y se sueltan al alejarse. Dónde va cada cosa lo dice datos/rutas.json (herramientas/16_rutas.py).
 */
const LARGO = 200;                             // metros de ruta por pedazo
const LINEAS = { ver: 800, soltar: 1100 }, ALAMBRE = { ver: 280, soltar: 380 };
const CORTE = [12, 4.5];                       // cada cuántos metros empieza una raya de la línea cortada, y cuánto mide
const POSTES = 7.2, VARILLAS = 3;              // metros entre postes, y en cuántas partes los dividen las varillas
const HILOS = [0.24, 0.44, 0.64, 0.84, 1.06];  // alturas del alambre

interface Pedazo { x: number; z: number; radio: number; que: typeof LINEAS; armar: () => T.Object3D | null; hecho?: T.Object3D | null; armando: boolean; vez: number }

/**
 * Pintura: tiras apoyadas en el suelo, un poco más anchas que la línea. El borde justo lo calcula el sombreador según cuánto mide un píxel ahí:
 * de cerca queda nítido, y de lejos la línea se aclara en vez de titilar.
 */
function pintura() {
  const m = new T.MeshLambertMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.altoPx = alto;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 costado; attribute vec4 raya; uniform float altoPx; varying vec4 vRaya; varying float vLejos;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 enMundo = (modelMatrix * vec4(position, 1.)).xyz, va = enMundo - cameraPosition; vLejos = length(va); va /= max(vLejos, .01);
      float px = 2. * vLejos / (projectionMatrix[1][1] * altoPx), cruza = dot(costado.xz, va.xz) / max(length(va.xz), .001);
      float media = min(${LINEA.medio.toFixed(3)} + .02 + px * 1.5 * mix(1., 1. / max(abs(va.y), .02), cruza * cruza), 1.5); // mirada de través y al ras, un píxel abarca mucho suelo
      transformed += costado * raya.w * media; vRaya = vec4(raya.xyz, raya.w * media);`)
      // Un pelo más cerca de la cámara, sobre la misma línea de vista: no se corre en la pantalla y el suelo no la tapa
      .replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz *= .996; gl_Position = projectionMatrix * mvPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vRaya; varying float vLejos;
      float hasta(float x) { return floor(x / ${CORTE[0].toFixed(2)}) * ${CORTE[1].toFixed(2)} + min(mod(x, ${CORTE[0].toFixed(2)}), ${CORTE[1].toFixed(2)}); }
      #ifdef GASTADA
      float azarP(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); vec4 h = fract(sin(vec4(0., 1., 57., 58.) + dot(i, vec2(1., 57.))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
      #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float w = max(fwidth(vRaya.w), .001), l = max(fwidth(vRaya.x), .001), m = ${LINEA.medio.toFixed(3)};
      float cubre = clamp((vRaya.w + m) / w + .5, 0., 1.) - clamp((vRaya.w - m) / w + .5, 0., 1.); // qué parte del píxel tapa la línea
      if (vRaya.y > .5) cubre *= clamp((hasta(vRaya.x + l * .5) - hasta(vRaya.x - l * .5)) / l, 0., 1.);
      vec3 color = mix(vec3(.6, .6, .57), vec3(.68, .4, .03), vRaya.z);
      #ifdef GASTADA
      float fino = 1. - smoothstep(.02, .08, max(w, l * .3)), falta = azarP(vec2(vRaya.x * 26., vRaya.w * 34.)) * .6 + azarP(vec2(vRaya.x * 7., vRaya.w * 11. + 40.)) * .4, tramo = azarP(vec2(vRaya.x * .35, 9. + vRaya.z * 5.));
      cubre *= mix(.86, smoothstep(.2, .34, falta + .22 - tramo * .16), fino);
      #else
      cubre *= .86;
      #endif
      diffuseColor = vec4(color, cubre * (1. - smoothstep(${(LINEAS.ver * 0.7).toFixed(1)}, ${LINEAS.ver.toFixed(1)}, vLejos)));
      if (diffuseColor.a < .004) discard;`);
  };
  m.customProgramCacheKey = () => 'pintura-ruta';
  return m;
}

export class Rutas {
  readonly grupo = new T.Group();
  private pedazos: Pedazo[] = []; private pintura = pintura(); private madera = new T.MeshLambertMaterial({ vertexColors: true });
  private conLineas = 0; private conAlambre = false; private cambio = false; private x = NaN; private z = NaN;
  /** `ocupado(x, z)`: donde pasa un camino hecho con el editor, que no está en los datos. */
  constructor(d: DatosRutas, private r: Relieve, private ocupado: (x: number, z: number) => boolean = () => false) {
    const sumar = (en: (s: number) => readonly number[], a: number, b: number, que: typeof LINEAS, armar: () => T.Object3D | null) => {
      const [x, y] = en((a + b) / 2); this.pedazos.push({ x, z: -y, radio: (b - a) / 2, que, armar, armando: false, vez: 0 });
    };
    for (const t of d.tramos) {
      const eje = recorrer(t.p), n = Math.max(1, Math.round(eje.largo / LARGO));
      for (let i = 0; i < n; i++) { const a = (eje.largo * i) / n, b = (eje.largo * (i + 1)) / n; sumar((s) => eje.en(s), a, b, LINEAS, () => this.pintar(t, eje, a, b)); }
      for (const c of t.cerco) {
        const l = recorrer(c, 2), m = Math.max(1, Math.round(l.largo / POSTES)), junta = Math.round(LARGO / POSTES); // los pedazos terminan justo en un poste
        for (let i = 0; i < m; i += junta) { const j = Math.min(m, i + junta); sumar((s) => l.en(s), (l.largo * i) / m, (l.largo * j) / m, ALAMBRE, () => this.alambrado(l, m, i, j)); }
      }
    }
  }

  /** 0 sin líneas, 1 lisas, 2 gastadas. */
  lineas(v: number) {
    this.conLineas = v; this.x = NaN; const gasta = v === 2; if (('GASTADA' in (this.pintura.defines ?? {})) !== gasta) { this.pintura.defines = gasta ? { GASTADA: '' } : {}; this.pintura.needsUpdate = true; }
  }
  alambrar(si: boolean) { this.conAlambre = si; this.x = NaN; }
  /** Se movió el suelo: se arma todo de nuevo. */
  apoyar() { for (const p of this.pedazos) { p.vez++; p.armando = false; this.quitar(p); } this.x = NaN; }

  private quitar(p: Pedazo) {
    if (p.hecho) { if (p.que === ALAMBRE) this.cambio = true; this.grupo.remove(p.hecho); p.hecho.traverse((o) => (o as T.Mesh).geometry?.dispose()); }
    p.hecho = undefined;
  }
  /** Una vez por cuadro. Devuelve true si cambió algo que da sombra. */
  actualizar(cam: T.Vector3): boolean {
    if (!(Math.hypot(cam.x - this.x, cam.z - this.z) < 10)) {
      this.x = cam.x; this.z = cam.z;
      for (const p of this.pedazos) {
        const usa = p.que === LINEAS ? this.conLineas > 0 : this.conAlambre, d = usa ? Math.hypot(p.x - cam.x, p.z - cam.z) - p.radio : Infinity;
        if (d > p.que.soltar) { if (p.hecho !== undefined || p.armando) { p.vez++; p.armando = false; this.quitar(p); } continue; }
        if (d > p.que.ver || p.hecho !== undefined || p.armando) continue;
        p.armando = true; const v = p.vez;
        void cola.hacer(d, () => { if (p.vez !== v) return; p.armando = false; p.hecho = p.armar(); if (!p.hecho) return; p.hecho.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); this.grupo.add(p.hecho); if (p.que === ALAMBRE) this.cambio = true; });
      }
    }
    const c = this.cambio; this.cambio = false; return c;
  }

  private pintar(t: TramoRuta, eje: ReturnType<typeof recorrer>, a: number, b: number): T.Mesh | null {
    const { r } = this, [ox, on] = eje.en((a + b) / 2), oz = -on, oy = r.altura(ox, oz), pos: number[] = [], nor: number[] = [], cos: number[] = [], raya: number[] = [], indice: number[] = [], base = Math.floor(a / CORTE[0]) * CORTE[0];
    for (const l of lineas(t)) {
      const u = Math.max(a, l.desde), v = Math.min(b, l.hasta); if (v - u < 0.05) continue;
      const en = (s: number) => eje.en(s, ladoDe(l, eje.valor(s, 2)));
      const puntos = apoyos(en, u, v, r); let antes = -1;
      for (const s of puntos) {
        const [x, n, nx, ny] = en(s), z = -n, lx = nx, lz = -ny; if (this.ocupado(x, z)) { antes = -1; continue; }
        const y = r.altura(x, z), ladeo = (r.altura(x + lx * 0.2, z + lz * 0.2) - r.altura(x - lx * 0.2, z - lz * 0.2)) / 0.4, [px, pz] = r.pendiente(x, z, 2), k = 1 / Math.hypot(px, 1, pz), q = pos.length / 3;
        for (const lado of [-1, 1]) { pos.push(x - ox, y - oy + 0.018, z - oz); nor.push(-px * k, k, -pz * k); cos.push(lx, ladeo, lz); raya.push(s - base, +l.cortada, +l.amarilla, lado); }
        if (antes >= 0) indice.push(antes, q, antes + 1, antes + 1, q, q + 1); antes = q; // mirando para arriba
      }
    }
    if (!indice.length) return null;
    const g = new T.BufferGeometry();
    for (const [n, v, c] of [['position', pos, 3], ['normal', nor, 3], ['costado', cos, 3], ['raya', raya, 4]] as const) g.setAttribute(n, new T.Float32BufferAttribute(v, c));
    g.setIndex(indice); g.computeBoundingSphere(); g.boundingSphere!.radius += 2;
    const m = new T.Mesh(g, this.pintura); m.name = 'lineas-ruta'; m.position.set(ox, oy, oz); m.receiveShadow = true; m.onBeforeRender = medirAlto; return m;
  }

  /** Postes de madera, varillas entre uno y otro, y cinco hilos tirantes. */
  private alambrado(l: ReturnType<typeof recorrer>, total: number, desde: number, hasta: number): T.Group | null {
    const { r } = this, pos: number[] = [], nor: number[] = [], col: number[] = [], hilos: Hilo[] = [], tono = new T.Color(), azar = (k: number) => { const s = Math.sin(k * 12.9898 + l.largo) * 43758.5453; return s - Math.floor(s); };
    const palo = (x: number, y: number, z: number, nx: number, nz: number, g: number, abajo: number, arriba: number, dx: number, dz: number) => { // cuatro caras y la tapa
      const e = [[-g, -g], [g, -g], [g, g], [-g, g]].map(([u, v]) => [u * nx - v * nz, u * nz + v * nx]);
      const cara = (q: number[][], n: number[]) => { for (const i of [0, 2, 1, 0, 3, 2]) { pos.push(...q[i]); nor.push(...n); col.push(tono.r, tono.g, tono.b); } };
      for (let i = 0; i < 4; i++) { const a = e[i], b = e[(i + 1) % 4], m = [a[0] + b[0], a[1] + b[1]], k = 1 / Math.hypot(m[0], m[1]); cara([[x + a[0], y + abajo, z + a[1]], [x + b[0], y + abajo, z + b[1]], [x + b[0] + dx, y + arriba, z + b[1] + dz], [x + a[0] + dx, y + arriba, z + a[1] + dz]], [m[0] * k, 0, m[1] * k]); }
      if (g > 0.03) cara(e.map(([u, v]) => [x + u + dx, y + arriba, z + v + dz]), [0, 1, 0]);
    };
    let antes: number[] | null = null;
    for (let i = desde * VARILLAS; i <= hasta * VARILLAS; i++) {
      const s = (l.largo * i) / (total * VARILLAS), [x, n, nx, ny] = l.en(s), z = -n, y = r.altura(x, z), poste = i % VARILLAS === 0; if (this.ocupado(x, z)) { antes = null; continue; }
      if (poste && (i < hasta * VARILLAS || hasta === total)) { tono.set('#7d705f').multiplyScalar(0.7 + azar(i) * 0.5); palo(x, y, z, nx, -ny, 0.055 + azar(i + 0.3) * 0.02, -0.3, 1.16 + azar(i + 0.7) * 0.12, (azar(i + 0.1) - 0.5) * 0.09, (azar(i + 0.2) - 0.5) * 0.09); }
      else if (!poste) { tono.set('#8c7f6c').multiplyScalar(0.75 + azar(i) * 0.4); palo(x, y, z, nx, -ny, 0.018, 0.14, 1.1, 0, 0); }
      const aca = [x, y, z]; if (antes) for (const h of HILOS) hilos.push({ grosor: 0.005, puntos: [[antes[0], antes[1] + h, antes[2]], [x, y + h, z]] });
      antes = aca;
    }
    if (!pos.length) return null;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeBoundingSphere();
    const m = new T.Mesh(g, this.madera), sale = new T.Group(); m.name = 'alambrado'; m.castShadow = m.receiveShadow = true; sale.add(m); if (hilos.length) sale.add(mallaHilos(hilos)); return sale;
  }
}
