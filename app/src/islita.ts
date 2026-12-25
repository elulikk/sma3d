import * as T from 'three';
import { roca } from './arroyo';
import { AGUA, ISLA, PLAYAS, ZONA, adentro, enPlaya, enTierra } from './isla';
import { Piezas } from './piezas';
import { azarDe } from './suelos';

// Lo que se ve de La Islita además del terreno (isla.ts) y los árboles (plantados.ts): el pedregullo de las playas, el agua clara donde es playo, las piedras y los troncos.
type Alto = (x: number, z: number) => number;
const VE = 1500, FINO = 420;
const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Un tronco parado: grueso y con raíces abajo, fino arriba, algo torcido. */
function torcido(r: number, largo: number, s: number) {
  const g = new T.CylinderGeometry(r * 0.35, r * 1.05, largo, 9, 10), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const f = p.getY(i) / largo + 0.5, pie = 1 + 0.9 * Math.max(0, 0.1 - f) * 10 * (0.4 + 0.6 * azarDe(i, s)), a = 1 + 0.16 * (azarDe(i * 3, s + 5) - 0.5); p.setX(i, p.getX(i) * pie * a + Math.sin(f * 3.3 + s) * r * 0.9 - Math.sin(1.65 + s) * r * 0.9); p.setZ(i, p.getZ(i) * pie * a + Math.sin(f * 5 + s * 2) * r * 0.25); }
  g.computeVertexNormals(); return g;
}
/** Una grilla apoyada donde `de` dice que hay algo: su altura y su color con transparencia, o nada. */
function grilla(paso: number, de: (x: number, y: number) => [y: number, r: number, g: number, b: number, a: number] | null): T.BufferGeometry {
  const n = Math.round((ZONA.x1 - ZONA.x0) / paso), m = Math.round((ZONA.y1 - ZONA.y0) / paso), pos: number[] = [], col: number[] = [], idx: number[] = [], cual = new Int32Array((n + 1) * (m + 1)).fill(-1);
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const x = ZONA.x0 + i * paso, y = ZONA.y1 - j * paso, q = de(x, y); if (!q) continue; cual[j * (n + 1) + i] = pos.length / 3; pos.push(x, q[0], -y); col.push(q[1], q[2], q[3], q[4]); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = cual[j * (n + 1) + i], b = cual[j * (n + 1) + i + 1], c = cual[(j + 1) * (n + 1) + i], d = cual[(j + 1) * (n + 1) + i + 1]; if (Math.min(a, b, c, d) < 0) continue; idx.push(a, c, b, b, c, d); } // la misma diagonal que el terreno
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
const pinta = (atras: number) => new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -atras, polygonOffsetUnits: -atras * 2 });

/** Roca con la foto puesta desde los tres lados, así no hace falta desplegarla. */
function materialRoca(version: string) {
  const m = new T.MeshLambertMaterial(), t = new T.TextureLoader().load(`./texturas/suelos/roca.jpg?v=${version}`); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  m.onBeforeCompile = (s) => {
    s.uniforms.tRoca = { value: t };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo, vNor;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (instanceMatrix * vec4(position, 1.)).xyz; vNor = mat3(instanceMatrix) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo, vNor; uniform sampler2D tRoca;').replace('#include <map_fragment>', `
      vec3 w3 = pow(abs(normalize(vNor)), vec3(4.)); w3 /= w3.x + w3.y + w3.z;
      vec3 foto = texture2D(tRoca, vMundo.zy * .8).rgb * w3.x + texture2D(tRoca, vMundo.xz * .8).rgb * w3.y + texture2D(tRoca, vMundo.xy * .8).rgb * w3.z;
      diffuseColor.rgb *= foto * 1.15 * mix(.55, 1., smoothstep(${AGUA}.02, ${AGUA}.3, vMundo.y));`);
  };
  return m;
}
/** Canto rodado y arena gruesa sobre el color de cada vértice, a dos escalas para que no se note que se repite. */
function conCanto(m: T.MeshLambertMaterial, version: string) {
  const foto = (n: string) => { const t = new T.TextureLoader().load(`./texturas/suelos/${n}?v=${version}`); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return { value: t }; }, arena = foto('ripio.jpg'), canto = foto('lecho.jpg');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tArena: arena, tCanto: canto }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPiso;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPiso = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPiso; uniform sampler2D tArena, tCanto;').replace('#include <map_fragment>', `
      float mancha = texture2D(tArena, vPiso.zx / 23.7).g + texture2D(tArena, vPiso.xz / 7.9).g, sube = vPiso.y - ${AGUA}.;
      vec3 a = texture2D(tArena, vPiso.xz / 2.3).rgb, c = texture2D(tCanto, vPiso.xz / 2.1).rgb;
      float hay = smoothstep(.5, .62, mancha + .16 * smoothstep(.55, .1, sube) + .1 * smoothstep(.12, .0, abs(sube - 1.05)));
      diffuseColor.rgb *= mix(a * 1.25, c * 1.7, hay) * (.55 + mancha) * 1.05;`);
  };
  return m;
}

export interface Suelta { x: number; y: number; r: number; hunde: number; s: number }
/** Las piedras: canto de la isla, bajo el agua playa y sueltas en las playas. */
export function sueltas(): Suelta[] {
  const l: Suelta[] = []; let k = 0;
  ISLA.forEach((a, i) => { const b = ISLA[(i + 1) % ISLA.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 0; s < L; s += 1.15) { const p = azarDe(k++, 3.1), q = azarDe(k, 7.7), f = s / L, u = (b[1] - a[1]) / L, v = -(b[0] - a[0]) / L, corre = (q - 0.45) * 5; l.push({ x: a[0] + (b[0] - a[0]) * f + u * corre, y: a[1] + (b[1] - a[1]) * f + v * corre, r: 0.25 + 1.15 * p ** 2.4, hunde: 0.45, s: q }); } });
  for (const p of PLAYAS) {
    const X = p.map((q) => q[0]), Y = p.map((q) => q[1]), x0 = Math.min(...X) - 6, y0 = Math.min(...Y) - 6, w = Math.max(...X) + 6 - x0, h = Math.max(...Y) + 6 - y0;
    for (let i = 0, n = w * h * 0.3; i < n; i++) { const x = x0 + w * azarDe(k++, 11.3), y = y0 + h * azarDe(k, 5.9); if (adentro(p, x, y) < -4 || Math.abs(enTierra(x, y) - 8) > 15) continue; const a = azarDe(k, 2.2); l.push({ x, y, r: a > 0.985 ? 0.45 + azarDe(k, 9) * 0.5 : 0.04 + 0.17 * a ** 4, hunde: 0.35, s: azarDe(k, 4.4) }); }
  }
  return l;
}

export function crearIslita(altura: Alto, version: string, granito: T.Texture) {
  const grupo = new T.Group(), fino = new T.Group(); grupo.add(fino); let hecho = false;
  const ruido = (x: number, y: number) => azarDe(Math.round(x * 4) * 0.37, Math.round(y * 4) * 0.71);
  const armar = () => {
    grupo.traverse((o) => { if (o instanceof T.Mesh && o.name === 'manto') o.geometry.dispose(); }); fino.clear(); for (const o of [...grupo.children]) if (o !== fino) grupo.remove(o);
    // Pedregullo gris en las playas, más oscuro donde moja el agua; roca en el canto de la isla
    const piso = new T.Mesh(grilla(1.25, (x, y) => {
      const i = adentro(ISLA, x, y), t = enTierra(x, y); if (i < -1.5 && t < -1.5) return null; const isla = i > -1.5, h = altura(x, -y), seco = h - AGUA, a = isla ? 0.9 : enPlaya(x, y) * (1 - suave(1.9, 2.9, seco)), hoja = isla ? suave(0.9, 1.7, seco) : 0; if (a < 0.02) return null;
      const moja = 1 - 0.42 * (1 - suave(0.08, 0.32, seco)), v = (0.8 + 0.4 * ruido(x, y)) * moja, c = isla ? [0.62 - 0.36 * hoja, 0.6 - 0.35 * hoja, 0.55 - 0.41 * hoja] : [0.72, 0.72, 0.69]; return [h + 0.03, c[0] * v, c[1] * v, c[2] * v, a]; // más adentro de la isla, hojarasca
    }), conCanto(pinta(1), version)); piso.renderOrder = 5.5; piso.receiveShadow = true;
    // El fondo claro se ve a través del agua: arena, turquesa y nada, según lo hondo
    const claro = new T.Mesh(grilla(1.25, (x, y) => {
      const hondo = AGUA - altura(x, -y); if (hondo < -2.5 || hondo > 3.2 || (enTierra(x, y) > 2 && enPlaya(x, y) < 0.01)) return null; const k = suave(0, 1.6, hondo), v = 0.93 + 0.14 * ruido(x, y);
      return [AGUA + 0.02, (0.3 - 0.26 * k) * v, (0.31 - 0.13 * k) * v, (0.25 - 0.03 * k) * v, 0.72 * (1 - suave(0.5, 3.1, hondo)) * suave(-0.6, 0.02, hondo)];
    }), pinta(2)); claro.renderOrder = 6.5; claro.geometry.getAttribute('normal').array.fill(0); { const n = claro.geometry.getAttribute('normal'); for (let i = 0; i < n.count; i++) n.setY(i, 1); }
    piso.name = claro.name = 'manto'; grupo.add(piso, claro);
    const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color(), mat = materialRoca(version), todas = sueltas();
    for (let f = 0; f < 3; f++) for (const grande of [true, false]) {
      const l = todas.filter((p, i) => i % 3 === f && p.r > 0.3 === grande), g = roca(f + 40), m = new T.InstancedMesh(g, mat, l.length);
      l.forEach((p, i) => { const v = 0.95 + p.s * 0.6; m.setMatrixAt(i, m4.compose(new T.Vector3(p.x, altura(p.x, -p.y) + p.r * (0.6 - p.hunde), -p.y), q.setFromEuler(e.set((p.s - 0.5) * 0.6, p.s * 40, (0.5 - p.s) * 0.5)), new T.Vector3(p.r, p.r * (0.75 + p.s * 0.4), p.r))); m.setColorAt(i, col.setRGB(v, v * 0.98, v * 0.93)); });
      m.castShadow = grande; m.receiveShadow = true; m.computeBoundingSphere(); (grande ? grupo : fino).add(m);
    }
    // Troncos que dejó el lago, blanqueados, donde llega la crecida
    const p = new Piezas(); ([[-3779, 402, 5.5, 0.17, 80], [-3776, 384, 4, 0.13, 118], [-3752, 344, 6, 0.2, 40], [-3728, 331, 3.4, 0.12, 12], [-3780, 372, 2.6, 0.1, 65], [-3640, 270, 5, 0.17, 130], [-3612, 246, 3.8, 0.13, 125], [-3838, 358, 4.4, 0.16, 20]] as const).forEach(([x, y, L, r, g], i) => {
      const a = (g * Math.PI) / 180, dx = Math.cos(a) * L / 2, dy = Math.sin(a) * L / 2, A = new T.Vector3(x - dx, altura(x - dx, -y + dy) + r * 0.7, -y + dy), B = new T.Vector3(x + dx, altura(x + dx, -y - dy) + r * 0.7, -y - dy), d = B.clone().sub(A);
      p.suma('pintado', torcido(r, d.length(), i).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())).translate(...A.clone().addScaledVector(d, 0.5).toArray()), i % 2 ? 0xa59c8c : 0x8f8677);
      const c = A.clone().addScaledVector(d, 0.62), rama = new T.Vector3(-d.z, d.length() * 0.8, d.x).normalize(); p.suma('pintado', new T.CylinderGeometry(r * 0.2, r * 0.4, r * 6, 6).translate(0, r * 3, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), rama)).translate(...c.toArray()), 0x978d7d);
    }); grupo.add(p.grupo(granito)); hecho = true;
  };
  const centro = new T.Vector3(-3790, AGUA, -350);
  return { grupo, /** El terreno cambió: se vuelve a apoyar. */ apoyar() { hecho = false; }, actualizar(camara: T.Vector3, detalle: boolean) { const d = camara.distanceTo(centro); grupo.visible = d < VE; fino.visible = detalle && d < FINO; if (grupo.visible && !hecho) armar(); } };
}
