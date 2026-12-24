import * as T from 'three';
import type { Copa } from './entorno';

/**
 * Pájaros, pocos y de vez en cuando: bandurrias que cruzan alto o picotean en el pasto de una plaza (y se vuelan si alguien se acerca), y zorzales
 * que van de una copa a otra. Nunca más de un grupo en el aire y uno en el pasto. Las formas se hacen acá y las alas se mueven en el sombreador.
 */
export interface Lugar {
  /** Altura del piso. */ suelo(x: number, z: number): number;
  /** Si es pasto cuidado y abierto, sin nada encima. */ cesped(x: number, z: number): boolean;
  copas(x: number, z: number, d: number, ver: (c: Copa) => void): void;
}
type Clase = 'bandurria' | 'zorzal';
interface Pajaro {
  clase: Clase; estado: 'cruza' | 'salta' | 'camina' | 'sube'; p: T.Vector3; v: T.Vector3; giro: number; talla: number;
  /** Fase del aleteo, cuán abiertas van las alas y cuánto baja la cabeza. */ fase: number; abre: number; pica: number;
  t: number; espera: number; hacia: T.Vector3; desde: T.Vector3; largo: number;
}
export const TOPE = 5; // por clase
const CRUCERO = { bandurria: 12.5, zorzal: 8 }, ALETEO = { bandurria: 3.1, zorzal: 9 }, ALZADA = 0.36, SUSTO = 10; // m/s, aleteos por segundo, metros
const LEJOS = 300;

/** Partes: 0 cuerpo, 1 alas (x = a lo largo del ala), 2 cuello y cabeza, 3 patas. El pico mira a +z. */
function forma(clase: Clase): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], par: number[] = [], c = new T.Color(), B = clase === 'bandurria';
  const suma = (g: T.BufferGeometry, color: number, parte: number) => {
    const q = g.index ? g.toNonIndexed() : g, p = q.attributes.position, n = q.attributes.normal; c.set(color);
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b); par.push(parte); }
  };
  const huevo = (rx: number, ry: number, rz: number, x: number, y: number, z: number, inclina = 0) => new T.SphereGeometry(1, 8, 6).scale(rx, ry, rz).rotateX(inclina).translate(x, y, z);
  const palo = (a: number[], b: number[], ra: number, rb: number) => {
    const u = new T.Vector3(...a), w = new T.Vector3(...b), d = w.clone().sub(u), g = new T.CylinderGeometry(rb, ra, d.length(), 5, 1);
    return g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate((u.x + w.x) / 2, (u.y + w.y) / 2, (u.z + w.z) / 2);
  };
  /** Ala: tiras a lo largo, con la punta más angosta y hacia atrás. [x, borde de adelante, borde de atrás] */
  const ala = (perfil: number[][], color: number, punta: number) => {
    for (const s of [1, -1]) for (let i = 0; i + 1 < perfil.length; i++) {
      const [x0, a0, b0] = perfil[i], [x1, a1, b1] = perfil[i + 1], g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([x0 * s, 0, a0, x1 * s, 0, a1, x0 * s, 0, b0, x1 * s, 0, a1, x1 * s, 0, b1, x0 * s, 0, b0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Array.from({ length: 18 }, (_, k) => +(k % 3 === 1)), 3));
      suma(g, i > perfil.length - 3 ? punta : color, 1);
    }
  };
  if (B) { // lomo gris, panza negra, cuello ocre, pico largo y curvo, patas rojizas
    suma(huevo(0.088, 0.095, 0.21, 0, 0, 0, 0.12), 0x77797a, 0); suma(huevo(0.075, 0.06, 0.15, 0, -0.045, -0.02), 0x2b2a2a, 0); suma(huevo(0.05, 0.022, 0.13, 0, -0.01, -0.24, 0.1), 0x2a2b2e, 0);
    suma(palo([0, 0.02, 0.15], [0, 0.17, 0.27], 0.052, 0.034), 0xc99a55, 2); suma(huevo(0.036, 0.036, 0.052, 0, 0.19, 0.29), 0xbd8440, 2);
    suma(palo([0, 0.19, 0.33], [0, 0.165, 0.42], 0.012, 0.009), 0x1c1b1b, 2); suma(palo([0, 0.165, 0.42], [0, 0.11, 0.48], 0.009, 0.004), 0x1c1b1b, 2);
    for (const s of [1, -1]) suma(palo([0.035 * s, -0.06, 0], [0.04 * s, -ALZADA, 0.02], 0.009, 0.007), 0xa8483c, 3);
    ala([[0.05, 0.11, -0.12], [0.3, 0.14, -0.13], [0.48, 0.08, -0.12], [0.62, -0.03, -0.12]], 0x85878a, 0x26272a);
  } else { // zorzal: lomo pardo, cabeza oscura, pico y patas naranjas
    suma(huevo(0.038, 0.04, 0.078, 0, 0, 0, -0.15), 0x5a5146, 0); suma(huevo(0.03, 0.03, 0.055, 0, -0.014, 0.012), 0x8f7a5c, 0); suma(huevo(0.018, 0.006, 0.055, 0, -0.004, -0.105), 0x2c2824, 0);
    suma(huevo(0.026, 0.026, 0.03, 0, 0.03, 0.075), 0x2b2724, 2); suma(palo([0, 0.028, 0.1], [0, 0.024, 0.125], 0.006, 0.001), 0xe08a2a, 2);
    for (const s of [1, -1]) suma(palo([0.014 * s, -0.03, 0], [0.016 * s, -0.075, 0.008], 0.003, 0.003), 0xc9822f, 3);
    ala([[0.022, 0.045, -0.04], [0.09, 0.05, -0.045], [0.15, 0.015, -0.045], [0.185, -0.02, -0.04]], 0x4d453c, 0x322d28);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('pajP', new T.Float32BufferAttribute(par, 1));
  return g;
}

function material(media: number, raiz: number): T.MeshLambertMaterial {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float pajP; attribute vec4 pajV; // ángulo del ala, abierta, cabeza, patas')
      .replace('#include <begin_vertex>', `vec3 transformed = position;
        if (pajP > .5 && pajP < 1.5) { // la punta va atrasada; plegada, queda contra el lomo
          float l = sign(position.x), d = max(abs(position.x) - ${raiz.toFixed(3)}, 0.), a = pajV.x, punta = max(d - ${media.toFixed(3)}, 0.), b = a * .55 - .12;
          transformed.x = l * (${raiz.toFixed(3)} + mix(d * .06, (d - punta) * cos(a) + punta * cos(b), pajV.y)); transformed.y += .02 + mix(-d * .06, (d - punta) * sin(a) + punta * sin(b), pajV.y);
          transformed.z = mix(position.z * .55 - d * .42, position.z, pajV.y);
        } else if (pajP > 1.5 && pajP < 2.5) { // baja la cabeza girando desde el pecho; al volar, estira el cuello
          vec2 q = position.yz - vec2(.02, .12) * ${(media * 4).toFixed(3)}; float a = pajV.z, c = cos(a), n = sin(a); transformed.yz = vec2(q.x * c - q.y * n, q.x * n + q.y * c) + vec2(.02, .12) * ${(media * 4).toFixed(3)};
        } else if (pajP > 2.5) transformed = mix(vec3(position.x, -.03, position.z + position.y * .6), position, pajV.w);`);
  };
  m.customProgramCacheKey = () => `pajaro${media}`;
  return m;
}

export class Pajaros {
  readonly grupo = new T.Group();
  activos = true;
  readonly volando: Pajaro[] = []; readonly enPasto: Pajaro[] = [];
  private mallas?: Record<Clase, { m: T.InstancedMesh; v: T.InstancedBufferAttribute }>;
  private faltaVuelo = 12; private faltaPasto = 3; // segundos hasta el próximo intento
  private aux = new T.Object3D(); private lluvia = 0;
  constructor(private l: Lugar, private azar: () => number = Math.random) { this.aux.rotation.order = 'YXZ'; }

  private entre(a: number, b: number) { return a + (b - a) * this.azar(); }
  private nuevo(clase: Clase, estado: Pajaro['estado'], x: number, y: number, z: number): Pajaro {
    return { clase, estado, p: new T.Vector3(x, y, z), v: new T.Vector3(), giro: this.entre(0, 6.28), talla: this.entre(0.92, 1.08), fase: this.entre(0, 6.28), abre: +(estado !== 'camina'), pica: 0, t: 0, espera: 0, hacia: new T.Vector3(x, y, z), desde: new T.Vector3(x, y, z), largo: 1 };
  }

  /** Una vez por cuadro. `mira`: hacia dónde da la cámara (x, z). `lluvia`: 0 a 1. */
  actualizar(dt: number, x: number, y: number, z: number, mira: [number, number], alto: number, lluvia: number) {
    if (!this.activos) { if (this.grupo.visible) { this.volando.length = this.enPasto.length = 0; this.grupo.visible = false; } return; }
    this.lluvia = lluvia;
    if (!this.volando.length && (this.faltaVuelo -= dt) < 0) {
      this.faltaVuelo = this.entre(25, 95);
      if (this.azar() > lluvia * 0.94 && alto < 200) { if (this.azar() < 0.4 || alto > 30 || !this.deCopaEnCopa(x, z)) this.cruzar(x, z); }
    }
    if (!this.enPasto.length && (this.faltaPasto -= dt) < 0) { this.faltaPasto = 7; if (lluvia < 0.3 && alto < 30 && this.posar(x, z, mira)) this.faltaPasto = this.entre(80, 220); }
    this.mover(this.volando, dt, x, z); this.pastar(dt, x, y, z); this.dibujar();
  }

  /** De dos a cinco, en diagonal, bien arriba. */
  cruzar(x: number, z: number) {
    const a = this.entre(0, 6.28), d = [Math.sin(a), Math.cos(a)], lado = this.entre(-45, 45), n = 2 + Math.floor(this.azar() * 4), x0 = x - d[0] * LEJOS * 0.95 + d[1] * lado, z0 = z - d[1] * LEJOS * 0.95 - d[0] * lado, y = this.l.suelo(x, z) + this.entre(24, 46);
    for (let i = 0; i < n; i++) {
      const s = (i % 2 ? 1 : -1) * Math.ceil(i / 2), atras = Math.ceil(i / 2) * 2.3 + this.azar(), b = this.nuevo('bandurria', 'cruza', x0 - d[0] * atras + d[1] * s * 2.4, y + this.entre(-0.8, 0.8), z0 - d[1] * atras - d[0] * s * 2.4);
      b.v.set(d[0], 0, d[1]).multiplyScalar(CRUCERO.bandurria); this.volando.push(b);
    }
  }
  /** Dos o tres, de una copa a otra. Salen de adentro de las hojas y terminan adentro. */
  deCopaEnCopa(x: number, z: number): boolean {
    const l: Copa[] = []; this.l.copas(x, z, 60, (c) => { if (c[3] > 4 && Math.hypot(c[0] - x, c[2] - z) > 7) l.push([...c]); }); if (l.length < 2) return false;
    for (let k = 0; k < 8; k++) {
      const a = l[Math.floor(this.azar() * l.length)], b = l[Math.floor(this.azar() * l.length)], d = Math.hypot(a[0] - b[0], a[2] - b[2]); if (d < 10 || d > 60) continue;
      for (let i = 0, n = 2 + Math.floor(this.azar() * 2); i < n; i++) { const p = this.nuevo('zorzal', 'salta', 0, 0, 0); this.enCopa(a, p.desde); this.enCopa(b, p.hacia); p.p.copy(p.desde); p.espera = i * this.entre(0.5, 1.6); p.largo = d; this.volando.push(p); }
      return true;
    }
    return false;
  }
  private enCopa([cx, cy, cz, alto, r]: Copa, a: T.Vector3) { const g = this.entre(0, 6.28), q = r * this.entre(0.1, 0.4); a.set(cx + Math.sin(g) * q, cy + alto * this.entre(0.72, 0.86), cz + Math.cos(g) * q); }

  /** Dos o tres bandurrias en un pasto cercano, donde no se esté mirando: que no aparezcan de la nada. */
  posar(x: number, z: number, [mx, mz]: [number, number]): boolean {
    for (let k = 0; k < 4; k++) {
      const a = this.entre(0, 6.28), d = this.entre(20, 75), dx = Math.sin(a), dz = Math.cos(a), px = x + dx * d, pz = z + dz * d;
      if (dx * mx + dz * mz > 0.35 && d < 60) continue;
      if (![[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([u, w]) => this.l.cesped(px + u, pz + w))) continue;
      for (let i = 0, n = 2 + Math.floor(this.azar() * 2); i < n; i++) { const bx = px + this.entre(-2.6, 2.6), bz = pz + this.entre(-2.6, 2.6), b = this.nuevo('bandurria', 'camina', bx, this.l.suelo(bx, bz), bz); b.espera = this.entre(1, 6); this.enPasto.push(b); }
      return true;
    }
    return false;
  }

  private pastar(dt: number, x: number, y: number, z: number) {
    const l = this.enPasto; if (!l.length) return;
    let susto = this.lluvia > 0.6, lejos = true;
    for (const b of l) if (b.estado === 'camina') { const d = Math.hypot(b.p.x - x, b.p.y - y + 1, b.p.z - z); if (d < SUSTO) susto = true; if (d < 130) lejos = false; } else lejos = false;
    if (lejos) { l.length = 0; return; }
    if (susto) l.forEach((b, i) => { if (b.estado === 'camina' && b.largo) { b.largo = 0; b.espera = i * this.entre(0.12, 0.4); } }); // se avisan entre ellas
    for (const b of l) if (b.estado === 'camina') {
      b.espera -= dt;
      if (!b.largo && b.espera < 0) { // a volar, para el otro lado
        const a = Math.atan2(b.p.x - x, b.p.z - z) + this.entre(-0.5, 0.5); b.estado = 'sube'; b.t = 0; b.fase = 1.5; b.p.y += ALZADA; b.v.set(Math.sin(a) * 2.5, 2.2, Math.cos(a) * 2.5); b.hacia.set(Math.sin(a), 0.24, Math.cos(a)); continue;
      }
      const q = b.hacia.clone().sub(b.p), d = Math.hypot(q.x, q.z);
      if (b.largo && b.espera < 0) { // elige: seguir picoteando o caminar unos pasos
        b.t = 0; b.espera = this.entre(2, 6);
        if (this.azar() < 0.55) { const a = b.giro + this.entre(-1.3, 1.3), s = this.entre(0.6, 2), hx = b.p.x + Math.sin(a) * s, hz = b.p.z + Math.cos(a) * s; if (this.l.cesped(hx, hz)) b.hacia.set(hx, 0, hz); }
      }
      b.t += dt; const anda = d > 0.06; let pica = 0;
      if (anda) { const g = Math.atan2(q.x, q.z), v = Math.atan2(Math.sin(g - b.giro), Math.cos(g - b.giro)); b.giro += v * Math.min(1, dt * 4); const s = Math.min(d, dt * 0.42) / d; b.p.x += q.x * s; b.p.z += q.z * s; b.p.y = this.l.suelo(b.p.x, b.p.z); pica = 0.25 + 0.12 * Math.sin(b.t * 9); } // cabecea al andar
      else pica = b.largo ? 1.25 + 0.28 * Math.max(0, Math.sin(b.t * 5.5)) * +(Math.sin(b.t * 1.1) > -0.4) : 0;
      if (!b.largo) pica = 0; // alerta
      b.pica += (pica - b.pica) * Math.min(1, dt * 6); b.abre = 0;
    }
    this.mover(l, dt, x, z);
  }

  private mover(l: Pajaro[], dt: number, x: number, z: number) {
    for (let i = l.length - 1; i >= 0; i--) {
      const b = l[i]; if (b.estado === 'camina') continue;
      if (b.estado === 'salta') {
        if ((b.espera -= dt) > 0) continue;
        b.t += (dt * CRUCERO.zorzal) / b.largo; if (b.t >= 1) { l.splice(i, 1); continue; }
        const t = b.t, p = b.desde.clone().lerp(b.hacia, t); p.y += Math.sin(t * Math.PI) * b.largo * 0.07 + Math.sin(t * b.largo * 0.8 + b.fase) * 0.12 * Math.sin(t * Math.PI); b.v.copy(p).sub(b.p).divideScalar(dt); b.p.copy(p); b.giro = Math.atan2(b.v.x, b.v.z);
        b.abre = 0.55 + 0.45 * suave(Math.sin(b.t * b.largo * 0.8) + 0.6); // ondea: unos aletazos y un rato con las alas juntas
      } else {
        b.t += dt; if (b.estado === 'sube') { const v = CRUCERO.bandurria * Math.min(1, 0.3 + b.t * 0.3), k = Math.min(1, dt * 1.6), sube = b.p.y - b.desde.y > 45 ? 0.02 : b.hacia.y; b.v.x += (b.hacia.x * v - b.v.x) * k; b.v.z += (b.hacia.z * v - b.v.z) * k; b.v.y += (sube * Math.max(v, 8) - b.v.y) * k; b.abre = Math.min(1, b.abre + dt * 6); b.pica *= 1 - Math.min(1, dt * 5); }
        b.p.addScaledVector(b.v, dt); b.p.y += Math.sin(b.t * 0.9 + b.talla * 40) * 0.12 * dt; const g = Math.atan2(b.v.x, b.v.z); b.giro += Math.atan2(Math.sin(g - b.giro), Math.cos(g - b.giro)) * Math.min(1, dt * 7);
        if (Math.hypot(b.p.x - x, b.p.z - z) > LEJOS && (b.p.x - x) * b.v.x + (b.p.z - z) * b.v.z > 0) { l.splice(i, 1); continue; }
      }
      b.fase += dt * 6.283 * ALETEO[b.clase] * (b.estado === 'sube' && b.t < 3 ? 1.35 : 1);
    }
  }

  private dibujar() {
    const total = this.volando.length + this.enPasto.length; this.grupo.visible = total > 0; if (!total) return;
    this.mallas ??= this.armar(); const n = { bandurria: 0, zorzal: 0 }, { aux } = this;
    for (const l of [this.volando, this.enPasto]) for (const b of l) {
      if (b.estado === 'salta' && b.espera > 0) continue;
      const { m, v } = this.mallas[b.clase], k = n[b.clase]++, tierra = b.estado === 'camina'; let ala = 0;
      if (!tierra) { const planea = b.estado === 'cruza' ? suave(Math.sin(b.t * 0.5 + b.talla * 50) * 2 - 0.9) : 0; ala = (0.12 + Math.sin(b.fase) * 0.62) * (1 - planea) + 0.14 * planea; }
      aux.position.copy(b.p); if (tierra) aux.position.y += ALZADA * b.talla;
      else aux.position.y -= Math.sin(b.fase) * (b.clase === 'zorzal' ? 0.012 : 0.035); // el cuerpo sube cuando el ala baja
      aux.rotation.set(tierra ? 0 : -Math.atan2(b.v.y, Math.hypot(b.v.x, b.v.z)) * 0.7, b.giro, 0); aux.scale.setScalar(b.talla); aux.updateMatrix(); m.setMatrixAt(k, aux.matrix);
      v.setXYZW(k, ala, b.abre, tierra ? b.pica : 0.42 * b.abre + b.pica, tierra ? 1 : Math.max(0, 1 - b.t * 2) * +(b.estado === 'sube'));
    }
    for (const c of ['bandurria', 'zorzal'] as const) { const { m, v } = this.mallas[c]; m.count = n[c]; m.visible = n[c] > 0; m.instanceMatrix.needsUpdate = v.needsUpdate = true; }
  }
  /** Deja hechas las figuras antes de que aparezca el primero. */
  alistar() { if (this.activos) this.mallas ??= this.armar(); }
  private armar() {
    const una = (c: Clase, media: number, raiz: number) => {
      const g = forma(c), v = new T.InstancedBufferAttribute(new Float32Array(TOPE * 8), 4), m = new T.InstancedMesh(g, material(media, raiz), TOPE * 2);
      v.setUsage(T.DynamicDrawUsage); m.instanceMatrix.setUsage(T.DynamicDrawUsage); g.setAttribute('pajV', v); m.frustumCulled = false; m.receiveShadow = true; this.grupo.add(m); return { m, v };
    };
    return { bandurria: una('bandurria', 0.25, 0.05), zorzal: una('zorzal', 0.07, 0.022) };
  }
}
const suave = (v: number) => { const t = Math.min(1, Math.max(0, v)); return t * t * (3 - 2 * t); };
