import * as T from 'three';

/*
 * Lo que se rompe a golpes. Nada se saca de las mallas: una imagen del pueblo visto desde arriba, en celdas de medio metro, dice en cada una de qué altura a
 * qué altura ya no hay nada, y el sombreador de cada material (ver dios/dano.ts, que lo compila junto con lo suyo) no dibuja eso. Así vale igual para una casa
 * del mapa, una propia o un modelo a mano, y no se guarda en ningún lado: al recargar está todo entero.
 */
export const CELDA = 0.5;
const N = 768, LADO = N * CELDA, MARGEN = 64; // la imagen cubre un cuadrado alrededor del auto, y se rehace cuando se aleja MARGEN de su medio
const vacia = new T.DataTexture(new Uint16Array(4), 1, 1, T.RGBAFormat, T.HalfFloatType); vacia.needsUpdate = true;
export const ROTO_U = { rotoMapa: { value: vacia as T.Texture }, rotoZona: { value: new T.Vector4(0, 0, 0, 0) } }; // esquina (x, z), lado (0: nada), altura de referencia

/** Lo que va en los sombreadores. `vRoto`: el punto en el mundo. */
export const ROTO_GLSL = `
  uniform highp sampler2D rotoMapa; uniform vec4 rotoZona;
  vec4 rotoEn(vec3 p){ vec2 u = (p.xz - rotoZona.xy) / max(rotoZona.z, 1.); return rotoZona.z < 1. || min(u.x, u.y) < 0. || max(u.x, u.y) >= 1. ? vec4(0.) : textureLod(rotoMapa, u, 0.); }`;
/** Devuelve el tizne (0 a 1) y descarta lo que ya no está. */
export const ROTO_CORTE = `
  { vec4 r = rotoEn(vRoto); float h = vRoto.y - rotoZona.w; if (h > r.x && h < r.y) discard; if (r.z > 0. && h < r.w) danoQuema = max(danoQuema, r.z); }`;

/** Altura desde y hasta la que no hay nada, tizne y hasta dónde llega. Alturas en metros del mundo. */
type Hueco = [y0: number, y1: number, tizne: number, hasta: number];
const clave = (i: number, j: number) => (i + 32768) * 65536 + j + 32768;
const azar = (i: number, j: number) => { const s = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return s - Math.floor(s); };

export class Rotura {
  private huecos = new Map<number, Hueco>(); /** Celdas cuyo hueco no llega al piso (un boquete arriba en la pared): por ahí no se pasa. */ private altos = new Set<number>(); private datos?: Uint16Array; private textura?: T.DataTexture; private centro: [number, number] | null = null; private base = 0; private planos = [new T.Plane(new T.Vector3(0, 1, 0), 1e7)];
  activa = false;
  /** Cambia todos los sombreadores: se llama una vez, al subirse al auto. */
  prender(render: T.WebGLRenderer) { if (this.activa) return false; this.activa = true; if (render.clippingPlanes.length) return false; render.clippingPlanes = this.planos; return true; }

  /** Si ahí ya se puede pasar: el boquete es lo bastante alto. */
  roto(x: number, z: number) { if (!this.huecos.size) return false; const k = clave(Math.floor(x / CELDA), Math.floor(z / CELDA)), h = this.huecos.get(k); return !!h && h[1] - h[0] > 1.2 && !this.altos.has(k); }
  /** Si a la altura `y` ya no hay nada. */
  hueco(x: number, z: number, y: number) { const h = this.huecos.get(clave(Math.floor(x / CELDA), Math.floor(z / CELDA))); return !!h && y > h[0] && y < h[1]; }

  /** Boquete redondo de radio `r` centrado en el aire, en (x, y, z). Devuelve las celdas que cambiaron, como `abrir`. */
  bola(x: number, y: number, z: number, r: number, piso: (x: number, z: number) => number, entra: (x: number, z: number) => boolean) {
    const nuevas: [x: number, z: number, y0: number, y1: number][] = [], R = r + 0.6;
    for (let i = Math.floor((x - R) / CELDA); i <= (x + R) / CELDA; i++) for (let j = Math.floor((z - R) / CELDA); j <= (z + R) / CELDA; j++) {
      const X = (i + 0.5) * CELDA, Z = (j + 0.5) * CELDA, a = Math.hypot(X - x, Z - z), borde = r + (azar(i, j) - 0.5) * 0.9; if (a > R || !entra(X, Z)) continue;
      const k = clave(i, j), h = this.huecos.get(k), hay = h && h[1] > h[0], suelo = piso(X, Z);
      if (a >= borde) { if (!h) this.poner(i, j, [0, 0, 0.6, y + r]); continue; }
      const medio = Math.sqrt(borde * borde - a * a); let y0 = y - medio + (azar(j, i) - 0.5) * 0.5, y1 = y + medio + (azar(i + 7, j) - 0.5) * 0.5;
      if (y0 < suelo + 0.9) y0 = suelo + 0.14; if (hay) { y0 = Math.min(y0, h[0]); y1 = Math.max(y1, h[1]); }
      if (y1 <= y0 || (hay && y0 >= h[0] && y1 <= h[1])) continue;
      if (y0 > suelo + 0.9) this.altos.add(k); else this.altos.delete(k);
      this.poner(i, j, [y0, y1, 0.65, y1 + 0.9]); nuevas.push([X, Z, y0, y1]);
    }
    this.subir(); return nuevas;
  }
  get cuantas() { return this.huecos.size; }

  /**
   * Abre un boquete redondo y desparejo de radio `r` alrededor de (x, z), hasta `alto` metros sobre el piso. `entra`: qué celdas son de lo que se rompe.
   * Devuelve las que cambiaron, con el piso y el techo de cada una.
   */
  abrir(x: number, z: number, r: number, alto: number, piso: (x: number, z: number) => number, entra: (x: number, z: number) => boolean) {
    const nuevas: [x: number, z: number, y0: number, y1: number][] = [], R = r + 0.9;
    for (let i = Math.floor((x - R) / CELDA); i <= (x + R) / CELDA; i++) for (let j = Math.floor((z - R) / CELDA); j <= (z + R) / CELDA; j++) {
      const X = (i + 0.5) * CELDA, Z = (j + 0.5) * CELDA, d = Math.hypot(X - x, Z - z), borde = r + (azar(i, j) - 0.5) * 0.9; if (d > R || !entra(X, Z)) continue;
      const k = clave(i, j), h = this.huecos.get(k), arriba = this.altos.has(k), y0 = h && h[1] > h[0] && !arriba ? h[0] : piso(X, Z) + 0.14;
      if (d <= borde) {
        let y1 = y0 + alto * (1 - 0.35 * (d / borde) ** 2) + (azar(j, i) - 0.5) * 1.1; if (h && h[1] >= y1 && !arriba) continue;
        if (arriba) { y1 = Math.max(y1, h![1]); this.altos.delete(k); }
        this.poner(i, j, [y0, y1, 0.45, y1 + 0.9]); nuevas.push([X, Z, y0, y1]);
      } else if (!h) this.poner(i, j, [0, 0, 0.55, y0 + alto * 0.8]); // alrededor queda rajado
    }
    this.subir(); return nuevas;
  }
  /** Una columna de lo que se viene abajo: de `y0` a `y1` ya no hay nada. Después hay que llamar a `subir`. */
  columna(x: number, z: number, y0: number, y1: number) {
    const i = Math.floor(x / CELDA), j = Math.floor(z / CELDA), h = this.huecos.get(clave(i, j)), hay = h && h[1] > h[0], alto = hay ? Math.max(h[1], y1) : y1; this.altos.delete(clave(i, j));
    this.poner(i, j, [hay ? Math.min(h[0], y0) : y0, alto, 0.5, alto + 0.9]);
  }
  /** Saca lo que está plantado justo ahí (un árbol): no quema ni raja alrededor. */
  quitar(x: number, z: number, piso: (x: number, z: number) => number) {
    for (let i = Math.floor((x - 0.45) / CELDA); i <= (x + 0.45) / CELDA; i++) for (let j = Math.floor((z - 0.45) / CELDA); j <= (z + 0.45) / CELDA; j++) {
      const h = this.huecos.get(clave(i, j)); if (h && h[1] > h[0]) continue;
      const y = piso((i + 0.5) * CELDA, (j + 0.5) * CELDA); this.poner(i, j, [y + 0.14, y + 2.4, 0, y]);
    }
    this.subir();
  }
  /** Un golpe que no llega a romper: queda marcado. */
  marcar(x: number, z: number, piso: (x: number, z: number) => number, cuanto: number) {
    for (let i = Math.floor((x - 0.9) / CELDA); i <= (x + 0.9) / CELDA; i++) for (let j = Math.floor((z - 0.9) / CELDA); j <= (z + 0.9) / CELDA; j++) {
      const X = (i + 0.5) * CELDA, Z = (j + 0.5) * CELDA; if (Math.hypot(X - x, Z - z) > 0.5 + azar(i, j) * 0.5) continue;
      const h = this.huecos.get(clave(i, j)); if (h && h[1] > h[0]) continue; this.poner(i, j, [0, 0, Math.min(0.5, (h?.[2] ?? 0) + cuanto), piso(X, Z) + 0.9 + azar(j, i)]);
    }
    this.subir();
  }
  borrar() { this.huecos.clear(); this.altos.clear(); this.centro = null; ROTO_U.rotoZona.value.z = 0; this.textura?.dispose(); this.textura = undefined; this.datos = undefined; ROTO_U.rotoMapa.value = vacia; }

  /** Una vez por cuadro: si el que mira se alejó del medio de la imagen, se rehace alrededor. */
  seguir(x: number, z: number, y: number) {
    if (!this.huecos.size || (this.centro && Math.max(Math.abs(x - this.centro[0]), Math.abs(z - this.centro[1])) < MARGEN)) return;
    this.rehacer(x, z, y);
  }
  private rehacer(x: number, z: number, y: number) {
    this.centro = [Math.round(x / CELDA) * CELDA, Math.round(z / CELDA) * CELDA]; this.base = Math.round(y);
    if (!this.textura) { this.datos = new Uint16Array(N * N * 4); this.textura = new T.DataTexture(this.datos, N, N, T.RGBAFormat, T.HalfFloatType); this.textura.magFilter = this.textura.minFilter = T.NearestFilter; ROTO_U.rotoMapa.value = this.textura; }
    this.datos!.fill(0); ROTO_U.rotoZona.value.set(this.centro[0] - LADO / 2, this.centro[1] - LADO / 2, LADO, this.base);
    for (const [k, h] of this.huecos) this.pintar(Math.floor(k / 65536) - 32768, (k % 65536) - 32768, h);
    this.textura.needsUpdate = true;
  }
  private poner(i: number, j: number, h: Hueco) {
    this.huecos.set(clave(i, j), h); if (!this.centro) this.rehacer((i + 0.5) * CELDA, (j + 0.5) * CELDA, h[3]); this.pintar(i, j, h);
  }
  private pintar(i: number, j: number, [y0, y1, tizne, hasta]: Hueco) {
    const u = i - Math.round((this.centro![0] - LADO / 2) / CELDA), v = j - Math.round((this.centro![1] - LADO / 2) / CELDA); if (u < 0 || v < 0 || u >= N || v >= N) return;
    const o = (v * N + u) * 4, d = this.datos!, f = T.DataUtils.toHalfFloat, hay = y1 > y0;
    d[o] = f(hay ? y0 - this.base : 0); d[o + 1] = f(hay ? y1 - this.base : 0); d[o + 2] = f(tizne); d[o + 3] = f(hasta - this.base);
  }
  /** Manda a la placa lo que cambió. */
  subir() { if (this.textura) this.textura.needsUpdate = true; }
}
