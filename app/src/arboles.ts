import { REAL_COPAS, REAL_COPAS_PARS } from './realismo';
import * as T from 'three';
import { cola } from './cola';
import { Ocupado, Ribera, sumar } from './ribera';
import { enClaro } from './plantados';
import { shaderConRelieve } from './normales';
import { agrandar, anchoGigante } from './gigantes';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Relieve } from './relieve';
import { definir } from './ambiente';
import { lucesDeHojas } from './render';
import { VIENTO_ARBOL, VIENTO_GLSL, especie } from './viento';
import type { Copa } from './entorno';
import type { ArbolPuesto, Capa } from './ediciones';
import { COLOR_MONTE, alcanceManto, conManto } from './manto';
import { Fotos, type Toma } from './arbolesFoto';

/** datos/arboles/indice.json (herramientas/10_arboles.py): qué teselas hay y cuántos árboles trae cada una. */
export interface IndiceArboles { lado: number; celda: number; tipos: string[]; teselas: Record<string, number> }
/** texturas/arboles.json: con qué se dibuja cada tipo. Se edita a mano (ver texturas/LEEME.md). */
export interface TipoArbol {
  nombre: string; cerca: string; media: string;
  realLejos?: string; // color de la copa lejana cuando se usa el realista; si falta, el de `lejos`
  real?: string; // versión realista (herramientas/arboles_realistas.py): un .glb con variantes, cada una en un nodo cerca-1, media-1, cerca-2...
  alto: number; tronco: number; // metros reales del modelo, y radio del tronco a esa altura
  varia?: number; // cuánto cambia el verde de un árbol a otro (1 = lo normal)
  color: string; colorReal?: string; // tinte del follaje, y el del realista si es otro
  colorTronco?: string; // tinte de la madera, para un tipo que presta el modelo de otro
  lejos: { color: string; base: number; abajo: number; arriba: number };
}
export interface CatalogoArboles { tipos: Record<string, TipoArbol> }

/** Árboles de una tesela, en metros desde su esquina noroeste. `relleno`: estimado, no detectado (ver 10_arboles.py). `podado`: de la ciudad, con el tronco limpio (arboles_urbanos.py). */
export interface Arbolado { n: number; este: Float32Array; sur: Float32Array; alto: Float32Array; copa: Float32Array; tipo: Uint8Array; relleno: Uint8Array; podado: Uint8Array }

/**
 * Tesela ya descomprimida: un byte por celda de 25 m con cuántos árboles tiene, y después cuatro listas de n bytes:
 * este (y en los tres bits altos: si está podado, y el tipo sin sus tres bits bajos) y sur dentro de la celda (m), altura (medios metros; el bit alto marca relleno) y copa (cuartos de metro × 8 + los tres bits bajos del tipo).
 */
export function leerTesela(b: Uint8Array, lado: number, celda: number): Arbolado {
  const c = lado / celda, n = (b.length - c * c) / 4, E = c * c, S = E + n, A = S + n, C = A + n;
  const f = () => new Float32Array(n), r: Arbolado = { n, este: f(), sur: f(), alto: f(), copa: f(), tipo: new Uint8Array(n), relleno: new Uint8Array(n), podado: new Uint8Array(n) };
  for (let k = 0, i = 0; k < E; k++) for (let q = b[k]; q > 0; q--, i++) {
    r.este[i] = (k % c) * celda + (b[E + i] & 31) + 0.5; r.sur[i] = Math.floor(k / c) * celda + b[S + i] + 0.5;
    r.alto[i] = (b[A + i] & 127) / 2; r.relleno[i] = b[A + i] >> 7;
    r.copa[i] = (b[C + i] >> 3) / 4; r.tipo[i] = (b[C + i] & 7) | (((b[E + i] >> 5) & 3) << 3); r.podado[i] = b[E + i] >> 7;
  }
  return r;
}

const CUADRO = 250; // metros: lo que se descarta junto cuando queda fuera de la vista
/** Metros hasta donde llega cada versión: modelo completo, modelo simple, y volumen sin textura. Después queda el color del suelo. */
export const ALCANCE = { cerca: 80, media: 260, lejos: 2200 };
/** Las fotos (arbolesFoto.ts) van del modelo simple hasta tantas veces esa distancia, sin pasar de esta parte del alcance lejano. */
const FOTO_VECES = 3, FOTO_TOPE = 0.5;
export const finFotos = (media: number, lejos: number) => (media ? Math.max(media, Math.min(media * FOTO_VECES, lejos * FOTO_TOPE)) : 0);
const uAlcance = { value: new T.Vector3(ALCANCE.media, ALCANCE.lejos, ALCANCE.cerca) }; // los mismos números, para el sombreador
const uOjo = { value: new T.Vector3(1e9, 0, 0) };
const uFoto = { value: new T.Vector2(ALCANCE.media, 14) }; // dónde terminan las fotos (sin ellas, donde el modelo simple) y en cuántos metros se deshacen
const uFotoSombra = { value: new T.Vector2(ALCANCE.media, 14) }; // para dar sombra, las copas lejanas arrancan donde se acaban las de los modelos
const BANDA = [8, 14]; // metros a cada lado del límite cerca-media y media-lejos donde una versión se va deshaciendo en la otra
const MARGEN = T.MathUtils.degToRad(5), COS_MARGEN = Math.cos(MARGEN / 2); // el giro de un cuaternión va por la mitad del ángulo
const LLENO = 0.27; // hasta esta parte del alcance lejano se dibujan todos; después cada vez menos y más anchos

/** Árboles de un cuadro de 250 m, en orden sorteado: dibujar los primeros es dibujar una muestra pareja. `limpio`: metros de tronco pelado (ver `limpioDe`). */
interface Cuadro { x: number; z: number; y: number; n: number; pos: Float32Array; dat: Float32Array; limpio: Float32Array; malla: T.Mesh<T.InstancedBufferGeometry>; /** Hacia dónde mira cada uno, si se cambió con el editor. */ giro?: (number | undefined)[]; puestos?: ArbolPuesto[]; foto?: T.Mesh<T.InstancedBufferGeometry> }
/** `malla` lleva solo los que entran en la imagen (ver `recortar`); `sombra`, todos, y se dibuja solo al rehacer los mapas de sombra. `tonos`: el color de cada uno. */
interface Pieza { malla: T.InstancedMesh; sombra: T.InstancedMesh; tonos: Float32Array; local: T.Matrix4 }
/** `bultos`: centro y radio de cada árbol, del más cercano al más lejano. `lejania`: sus distancias al centro del reparto. `pie`: dónde empiezan las hojas, en partes del alto. */
interface Modelo { piezas: Pieza[]; alto: number; radio: number; pie: number; n: number; bultos: Float32Array; lejania: Float32Array }
type Juego = Record<'cerca' | 'media', Modelo[]>[]; // por tipo de árbol; en cada nivel, sus variantes
type Tesela = { cuadros: Cuadro[]; a?: Arbolado } | 'bajando' | 'falló';

export class Arboles {
  readonly grupo = new T.Group();
  /** Los dibujos que solo dan sombra (ver `soloSombra` en render.ts). */
  readonly sombras = new T.Group();
  private teselas = new Map<string, Tesela>();
  private bajando = 0;
  /** Teselas que faltan alrededor. */
  faltan = 0;
  private modelos: Juego = [];
  private juegos = new Map<boolean, Promise<Juego>>(); private quiere = false; private margen = 20; private hay = false;
  private tipos: TipoArbol[];
  private uCentro = { value: new T.Vector3(1e9, 0, 0) };
  private cambio = false; private lejanos = true;
  private material: T.Material;
  private base = volumen(); private uColores = { value: [] as T.Color[] };

  private constructor(private indice: IndiceArboles, catalogo: CatalogoArboles, private r: Relieve, private escalon: (x: number, z: number) => number, satelite: T.Texture, private version: string, private agua: (x: number, z: number) => boolean, private capa?: Capa, private editable = false, private ribera?: Ribera) {
    this.tipos = indice.tipos.map((t) => catalogo.tipos[t]);
    alcanceManto(ALCANCE.lejos); this.grupo.add(this.sombras, this.gFotos);
    this.material = materialLejano(this.tipos, satelite, r, this.uColores); this.colorear(false);
  }

  /** Se carga aparte: la app arranca sin esperarlos, y si algo falla queda sin árboles. */
  static async cargar(r: Relieve, escalon: (x: number, z: number) => number, satelite: T.Texture, version: string, agua: (x: number, z: number) => boolean = () => false, realistas = false, capa?: Capa, editable = false, ribera?: Ribera) {
    const json = async (u: string) => { const a = await fetch(`${u}?v=${version}`); if (!a.ok) throw new Error(`${u}: ${a.status}`); return a.json(); };
    const [indice, catalogo] = await Promise.all([json('./datos/arboles/indice.json'), json('./texturas/arboles.json')]) as [IndiceArboles, CatalogoArboles];
    const a = new Arboles(indice, catalogo, r, escalon, satelite, version, (x, z) => enClaro(x, -z) || agua(x, z), capa, editable, ribera);
    const orillas = !ribera || ribera.ocupado ? null : fetch(`./datos/ocupado.bin?v=${version}`).then(async (f) => { if (!f.ok || !f.body) throw new Error(`ocupado.bin: ${f.status}`); ribera.ocupado = new Ocupado(new Uint8Array(await new Response(f.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())); }).catch((e) => console.warn('orillas', e));
    await Promise.all([a.realistas(realistas), orillas]);
    return a;
  }

  /** Pasa a los modelos realistas o a los simples, en vivo. Cada juego se baja la primera vez que se pide; mientras tanto sigue el otro. */
  async realistas(si: boolean) {
    this.quiere = si;
    if (!this.juegos.has(si)) this.juegos.set(si, this.bajarModelos(si));
    try {
      const j = await this.juegos.get(si)!; if (this.quiere !== si || j === this.modelos) return;
      for (const t of this.modelos) for (const m of [...t.cerca, ...t.media]) { m.n = 0; for (const { malla, sombra } of m.piezas) malla.visible = sombra.visible = false; }
      this.sinFotos(); this.modelos = j; this.repartir(); this.colorear(si);
      const m = this.material as T.MeshLambertMaterial; m.flatShading = !si; definir(m, 'REDONDO', si); m.needsUpdate = true; // las copas lejanas acompañan: redondas o facetadas
    } catch (e) { this.juegos.delete(si); throw e; }
  }

  private colorear(real: boolean) { this.uColores.value = this.tipos.map((t) => new T.Color((real && t.realLejos) || t.lejos.color)); }

  private bajarModelos(real: boolean): Promise<Juego> {
    const cargador = new GLTFLoader(), bajadas = new Map<string, Promise<T.Object3D>>(); // dos tipos pueden usar el mismo archivo, cada uno con su color
    const bajar = (f: string) => { let p = bajadas.get(f); if (!p) bajadas.set(f, (p = cargador.loadAsync(f.startsWith('/@fs/') ? f : `./texturas/arboles/${f}?v=${this.version}`).then((g) => g.scene))); return p; };
    // Solo en desarrollo: `?arbol=ornamental:/@fs/ruta/modelo.glb` cambia el modelo de un tipo, para probar los que no se pueden publicar
    const pide = import.meta.env.DEV ? new URLSearchParams(location.search).get('arbol')?.match(/^([a-z]+):(.+)$/) : null, prueba: [string, number] | null = pide ? [pide[2], this.indice.tipos.indexOf(pide[1])] : null;
    return Promise.all(this.tipos.map(async (t) => {
      if (real && prueba?.[1] === this.tipos.indexOf(t)) t = { ...t, real: prueba[0], colorReal: '#ffffff' };
      if (real && t.real) {
        const nodos = (await bajar(t.real)).children, de = (n: string) => nodos.filter((o) => o.name.startsWith(n));
        return { cerca: de('cerca').map((o) => this.preparar(o, t, 0, true)), media: de('media').map((o, i) => this.preparar(o, t, 1, true, de('cerca')[i])) };
      }
      const [cerca, media] = await Promise.all([bajar(t.cerca), bajar(t.media)]);
      return { cerca: [this.preparar(cerca, t, 0, false)], media: [this.preparar(media, t, 1, false)] };
    }));
  }

  /** Cualquier glTF sirve: se mide solo y se lleva a la altura del catálogo, con el pie en el suelo. `igualA`: tomar las medidas de ese otro. */
  private preparar(escena: T.Object3D, t: TipoArbol, nivel: 0 | 1, real: boolean, igualA = escena): Modelo {
    escena.updateMatrixWorld(true); igualA.updateMatrixWorld(true);
    const caja = new T.Box3().setFromObject(igualA), piezas: Pieza[] = [], k = t.alto / caja.max.y; // y = 0 es el nivel del suelo
    const modelo: Modelo = { piezas, alto: t.alto, pie: pieDeHojas(escena, caja.max.y), radio: (radioDeHojas(igualA) ?? Math.max(caja.max.x, -caja.min.x, caja.max.z, -caja.min.z)) * k, n: 0, bultos: new Float32Array(0), lejania: new Float32Array(0) };
    escena.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      o.geometry.computeBoundingBox(); const m = mate(o.material as T.MeshStandardMaterial, nivel, especie(t.cerca.split('-')[0]), o.geometry.boundingBox!);
      const malla = new T.InstancedMesh(o.geometry, m, 0); malla.frustumCulled = false; malla.receiveShadow = true;
      const sombra = new T.InstancedMesh(o.geometry, m, 0), pieza: Pieza = { malla, sombra, tonos: new Float32Array(0), local: new T.Matrix4() }; sombra.frustumCulled = false; sombra.castShadow = true;
      // A un mapa de sombras chico solo le tocan los árboles cercanos: están en orden, así que alcanza con dibujar los primeros
      sombra.onBeforeShadow = (_r, _o, _c, luz) => { const hasta = (luz as T.OrthographicCamera).right * 2.6 + 30; sombra.count = cuantosHasta(modelo.lejania, modelo.n, hasta); };
      sombra.onAfterShadow = () => { sombra.count = 0; };
      sombra.customDepthMaterial = sombraDe(m); if (!MADERA.test(m.name)) m.color.multiply(new T.Color((real && t.colorReal) || t.color)); else if (t.colorTronco) m.color.multiply(new T.Color(t.colorTronco)); // el tinte es para el follaje
      pieza.local.makeScale(k, k, k).multiply(o.matrixWorld); piezas.push(pieza); this.grupo.add(malla); this.sombras.add(sombra);
    });
    return modelo;
  }

  /** Hasta dónde llega cada versión, en metros (ajustes "Árboles: …"); todo en cero, sin árboles. Cada una termina más lejos que la anterior. */
  alcanzar(cerca: number, media: number, lejos: number) {
    if (media) media = Math.max(media, cerca + 2 * BANDA[1]);
    if (lejos) lejos = Math.max(lejos, media + 100);
    Object.assign(ALCANCE, { cerca, media, lejos }); uAlcance.value.set(media, lejos, cerca); alcanceManto(lejos); this.repartir();
  }

  /** Ajuste "Árboles: fotos a lo lejos": con qué calidad se sacan, o null sin ellas. */
  verFotos(toma: Toma | null) {
    const clave = toma ? `${toma.celda}/${toma.costados}/${toma.alturas}` : '';
    if (clave === this.clave) return;
    this.clave = clave; this.toma = toma; this.sinFotos(); this.repartir();
  }
  /** Con qué se sacan y se dibujan las fotos. Sin esto (el editor) no hay. */
  fotografiar(render: T.WebGLRenderer) {
    this.render = render; render.domElement.addEventListener('webglcontextrestored', () => { this.fotos?.rehacer(); this.repartir(); });
  }
  private render?: T.WebGLRenderer; private toma: Toma | null = null; private clave = '';
  private fotos?: Fotos; private gFotos = new T.Group(); // aparte: sombraBosque (render.ts) no tiene que tomarlas por copas lejanas

  private sinFotos() {
    for (const t of this.teselas.values()) if (typeof t !== 'string') for (const c of t.cuadros) this.sinFoto(c);
    this.fotos?.soltar(); this.fotos = undefined;
  }
  private repartir() {
    const { media, lejos } = ALCANCE; uFoto.value.x = this.fotos?.listo ? finFotos(media, lejos) : media; uFoto.value.y = this.fotos?.listo ? Math.max(14, uFoto.value.x * 0.08) : 14; this.cambio = true;
    uFotoSombra.value.set(Math.min(uFoto.value.x, media * SOMBRA_VECES), 14);
  }
  /** Saca las fotos que falten, un modelo por vez. */
  private revelar() {
    const { render, toma } = this;
    if (!render || !toma || !this.modelos.length || this.fotos?.listo) return;
    this.fotos ??= new Fotos(this.modelos.flatMap((t, i) => t.media.map((m) => ({ ...m, varia: this.tipos[i].varia ?? 1 }))), toma, render.capabilities.maxTextureSize, { ojo: uOjo, alcance: uAlcance, foto: uFoto });
    if (this.fotos.paso(render)) this.repartir();
  }
  /** Las fotos de un cuadro: comparten dónde está y cómo es cada árbol con las copas lejanas, y suman de qué modelo es la foto. */
  private ponerFoto(c: Cuadro): T.Mesh<T.InstancedBufferGeometry> {
    const f = this.fotos!, g = new T.InstancedBufferGeometry(), de = c.malla.geometry, desde = this.modelos.map((_, t) => this.modelos.slice(0, t).reduce((s, q) => s + q.media.length, 0)), imp = new Float32Array(c.n * 2);
    for (let i = 0; i < c.n; i++) {
      const o = i * 4, tipo = c.dat[o + 1], azar = c.dat[o + 2], vs = this.modelos[tipo].media;
      imp[i * 2] = desde[tipo] + variante(vs, c.dat[o], c.pos[o + 3], azar, c.limpio[i]); imp[i * 2 + 1] = c.giro?.[i] ?? azar * Math.PI * 2;
    }
    g.index = f.base.index; Object.assign(g.attributes, f.base.attributes);
    for (const a of COMPARTIDOS) g.setAttribute(a, de.attributes[a]);
    g.setAttribute('aImp', new T.InstancedBufferAttribute(imp, 2)); g.boundingSphere = de.boundingSphere; g.instanceCount = c.n;
    const m = new T.Mesh(g, f.material); m.matrixAutoUpdate = false; m.receiveShadow = true; this.gFotos.add(m);
    return m;
  }
  /** Los atributos que comparte con las copas lejanas (y la tarjeta, con las demás fotos) se sacan antes, o se borrarían de la placa para todos. */
  private sinFoto(c: Cuadro) {
    if (!c.foto) return;
    const g = c.foto.geometry; this.gFotos.remove(c.foto); c.foto = undefined;
    g.setIndex(null); for (const a of ['position', 'normal', ...COMPARTIDOS]) g.deleteAttribute(a);
    g.dispose();
  }

  /** Las copas lejanas (ajuste "Bosque lejano"). Sin ellas, tampoco se bajan los árboles de más lejos. */
  verLejanos(si: boolean) { this.lejanos = si; }

  /** Ajuste "Bosque lejano en detalle": cambia la figura de las copas lejanas, y hay que rearmar los cuadros. */
  detallar(si: boolean) {
    if (si === this.ultra) return; this.ultra = si;
    for (const [k, t] of this.teselas) if (typeof t !== 'string') { for (const c of t.cuadros) this.arrancar(c); this.teselas.delete(k); }
    this.base = volumen(si ? 3 : 1); definir(this.material as T.MeshLambertMaterial, 'ULTRA', si); this.material.needsUpdate = true; this.cambio = true;
  }
  private ultra = false;

  /** Pide y suelta teselas, y rearma lo cercano cada 20 m (60 volando). Devuelve true si cambió algo que da sombra. */
  actualizar(cam: T.Vector3): boolean {
    uOjo.value.copy(cam); this.revelar();
    const { lado } = this.indice, { r } = this, M = ALCANCE.media, L = this.lejanos ? ALCANCE.lejos : M, suelta = M ? L + (this.lejanos ? 700 : 150) : -1, alto = cam.y - r.altura(cam.x, cam.z);
    const faltan: [number, string, number, number][] = [];
    if (alto < L) for (let j = Math.floor((cam.z - L - r.z0) / lado); j <= (cam.z + L - r.z0) / lado; j++) for (let i = Math.floor((cam.x - L - r.x0) / lado); i <= (cam.x + L - r.x0) / lado; i++) {
      const k = `${i}_${j}`;
      if (!this.indice.teselas[k] || this.teselas.has(k)) continue;
      const d = this.lejania(i, j, cam); if (d < L) faltan.push([d, k, i, j]);
    }
    faltan.sort((a, b) => a[0] - b[0]); this.faltan = faltan.length + this.bajando;
    for (const [, k, i, j] of faltan) { if (this.bajando >= 4) break; void this.bajar(k, i, j); }
    for (const [k, t] of this.teselas) {
      if (typeof t === 'string') continue;
      const [i, j] = k.split('_').map(Number);
      if (this.lejania(i, j, cam) > suelta) { for (const c of t.cuadros) this.arrancar(c); this.teselas.delete(k); continue; }
      for (const c of t.cuadros) {
        const d = Math.max(0, Math.hypot(cam.x - c.x, cam.y - c.y, cam.z - c.z) - CUADRO * 0.75), m = this.lejanos ? muestra(d / L) : 0;
        c.malla.visible = m > 0; c.malla.geometry.instanceCount = Math.ceil(c.n * m);
        const conFoto = uFoto.value.x > M && d < uFoto.value.x + uFoto.value.y && d + CUADRO * 1.5 > M - BANDA[1]; // le toca a alguno de sus árboles
        if (conFoto) (c.foto ??= this.ponerFoto(c)).visible = true; else if (c.foto) c.foto.visible = false;
      }
    }
    const p = this.uCentro.value, salto = alto > 40 ? 60 : 20, q = (v: number) => Math.round(v / salto) * salto; // volando no hace falta tan seguido
    if (!this.cambio && p.x === q(cam.x) && p.y === q(cam.y) && p.z === q(cam.z)) return false;
    this.cambio = false; p.set(q(cam.x), q(cam.y), q(cam.z)); this.margen = salto * 0.87; // lo más lejos que puede estar el ojo de este punto
    return this.acomodar();
  }

  /** Vuelve a apoyar todo en el suelo (cuando se prenden o apagan los cortes de los caminos). */
  apoyar() {
    for (const t of this.teselas.values()) if (typeof t !== 'string') for (const { pos, n, malla } of t.cuadros) {
      let movio = false;
      for (let o = 0; o < n * 4; o += 4) { const y = Math.fround(this.r.altura(pos[o], pos[o + 2]) + this.escalon(pos[o], pos[o + 2]) - 0.05); if (y !== pos[o + 1]) { pos[o + 1] = y; movio = true; } }
      if (movio) malla.geometry.attributes.aPos.needsUpdate = true; // las fotos usan el mismo
    }
    this.cambio = true;
  }

  /** Libera un cuadro. La figura base la comparten todos: hay que sacarla antes, o se borraría de la placa de video para los demás. */
  private arrancar(c: Cuadro) {
    this.sinFoto(c); const { malla } = c, g = malla.geometry; this.grupo.remove(malla);
    g.setIndex(null); for (const a of Object.keys(this.base.attributes)) g.deleteAttribute(a);
    g.dispose();
  }

  private lejania(i: number, j: number, cam: T.Vector3) {
    const { lado } = this.indice, x = this.r.x0 + i * lado, z = this.r.z0 + j * lado;
    return Math.hypot(Math.max(x - cam.x, 0, cam.x - x - lado), Math.max(z - cam.z, 0, cam.z - z - lado));
  }

  private async bajar(k: string, i: number, j: number) {
    this.teselas.set(k, 'bajando'); this.bajando++;
    try {
      const f = await fetch(`./datos/arboles/${k}.bin?v=${this.version}`);
      if (!f.ok || !f.body) throw new Error(`${k}: ${f.status}`);
      const b = new Uint8Array(await new Response(f.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
      const a = leerTesela(b, this.indice.lado, this.indice.celda);
      this.teselas.set(k, { cuadros: await cola.hacer(() => this.lejania(i, j, uOjo.value), () => this.plantar(a, i, j)), ...(this.editable ? { a } : {}) }); this.cambio = true;
    } catch (e) {
      console.warn('árboles', e); this.teselas.set(k, 'falló'); setTimeout(() => this.teselas.delete(k), 15000);
    } finally { this.bajando--; }
  }

  /** Si se plantan las orillas de los arroyos (ajuste "Orillas frondosas"). */
  verOrillas(si: boolean) { if (si === this.orillas) return; this.orillas = si; for (const [k, t] of this.teselas) if (typeof t !== 'string') { for (const c of t.cuadros) this.arrancar(c); this.teselas.delete(k); } this.cambio = true; }
  private orillas = true;
  /** Los arroyos cambiaron (editor). */
  ponerRibera(r: Ribera) { r.ocupado = this.ribera?.ocupado ?? null; this.ribera = r; }
  /** Los de la tesela con los de la orilla, que van al final. */
  private conOrillas(a: Arbolado, i: number, j: number): Arbolado {
    if (!this.ribera || !this.orillas) return a; const { lado, tipos } = this.indice, x0 = this.r.x0 + i * lado, z0 = this.r.z0 + j * lado;
    const hay = Array.from({ length: a.n }, (_, k) => [x0 + a.este[k], -z0 - a.sur[k]] as [number, number]);
    return sumar(a, this.ribera.de(x0, -z0 - lado, lado, hay, (x, y) => this.agua(x, -y)), tipos, x0, z0);
  }

  private plantar(vino: Arbolado, i: number, j: number): Cuadro[] {
    const a = this.conOrillas(vino, i, j);
    const { r } = this, { lado } = this.indice, c = lado / CUADRO, x0 = r.x0 + i * lado, z0 = r.z0 + j * lado;
    const listas: number[][] = Array.from({ length: c * c }, () => []);
    for (let k = 0; k < a.n; k++) if (!this.agua(x0 + a.este[k], z0 + a.sur[k])) listas[Math.floor(a.sur[k] / CUADRO) * c + Math.floor(a.este[k] / CUADRO)].push(k);
    const tapado = this.ribera?.ocupado, ocupado = tapado ? (x: number, y: number) => tapado.en(x, y) : undefined;
    const cambios = this.capa?.arboles(a, this.indice.tipos, x0, z0, lado, (k) => k in this.indice.teselas, `${i}_${j}`);
    return [...listas.flatMap((l, q) => {
      if (!l.length) return [];
      const azar = sorteo(i * 7919 + j * 104729 + q);
      for (let k = l.length - 1; k > 0; k--) { const o = Math.floor(azar() * (k + 1)); [l[k], l[o]] = [l[o], l[k]]; }
      const pos = new Float32Array(l.length * 4), dat = new Float32Array(l.length * 4), limpio = new Float32Array(l.length), caja = new T.Box3(), v = new T.Vector3(), puestos: ArbolPuesto[] = [];
      l.forEach((k, o) => {
        const de: [number, number] = [x0 + a.este[k], -z0 - a.sur[k]], en = (k < vino.n && this.capa?.correr.ir(de)) || de, // los de la orilla ya salen del arroyo corrido
           x = en[0], z = -en[1], y = r.altura(x, z) + this.escalon(x, z) - 0.05;
        const g = k < vino.n && !a.podado[k] ? agrandar(x, z, y, () => r.pendiente(x, z, 20), ocupado) : 1, copa = a.copa[k] * anchoGigante(g);
        const s = azar(), h = a.alto[k] * g; pos.set([x, y, z, h], o * 4);
        const p = (limpio[o] = a.podado[k] ? limpioDe(h, s) : 0), vs = this.modelos[a.tipo[k]].media, m = vs[p ? varianteDe(vs, copa / h, s) : 0], R = (m.radio * h) / m.alto; // el mismo ancho que va a tener de cerca
        dat.set([anchoDe(copa, R, p ? ANGOSTO : undefined) * R, a.tipo[k], s, o / l.length], o * 4);
        caja.expandByPoint(v.set(x, y, z)); caja.expandByPoint(v.set(x, y + h, z));
        if (this.editable) puestos.push({ tipo: this.indice.tipos[a.tipo[k]], en: [x, -z], alto: h, copa, azar: s, giro: s * Math.PI * 2, podado: !!a.podado[k], ...(en === de ? {} : { de }) });
      });
      const quedan = cambios?.quitar.size ? [...l.keys()].filter((o) => !cambios.quitar.has(l[o])) : null; // recién acá: así los demás conservan su forma
      if (quedan) {
        if (!quedan.length) return [];
        const solo = (f: Float32Array, n: number) => Float32Array.from(quedan.flatMap((o) => [...f.subarray(o * n, o * n + n)]));
        return [this.cuadro(solo(pos, 4), solo(dat, 4), solo(limpio, 1), caja, { puestos: quedan.map((o) => puestos[o]) })];
      }
      return [this.cuadro(pos, dat, limpio, caja, { puestos })];
    }), ...this.agregados(cambios?.poner ?? [])];
  }

  /** Los que puso el editor: un cuadro aparte cada 250 m. */
  private agregados(cosas: NonNullable<ReturnType<Capa['arboles']>>['poner']): Cuadro[] {
    const por = new Map<string, typeof cosas>();
    for (const c of cosas) { const k = c.a!.en.map((v) => Math.floor(v / CUADRO)).join(); por.set(k, [...(por.get(k) ?? []), c]); }
    return [...por.values()].map((l) => {
      const caja = new T.Box3(), pos: number[] = [], dat: number[] = [], limpio: number[] = [], giro: number[] = [], puestos: ArbolPuesto[] = [];
      for (const cosa of l) {
        const { en, alto: h = 8, copa = 2, azar: s = 0.5, podado = false, giro: g } = cosa.a!, tipo = this.indice.tipos.indexOf(cosa.tipo), x = en[0], z = -en[1], y = this.r.altura(x, z) + this.escalon(x, z) - 0.05;
        const p = podado ? limpioDe(h, s) : 0, vs = this.modelos[tipo].media, m = vs[p ? varianteDe(vs, copa / h, s) : 0], R = (m.radio * h) / m.alto;
        pos.push(x, y, z, h); dat.push(anchoDe(copa, R, p ? ANGOSTO : undefined) * R, tipo, s, 0); limpio.push(p); giro.push(g);
        caja.expandByPoint(new T.Vector3(x, y, z)); caja.expandByPoint(new T.Vector3(x, y + h, z)); puestos.push({ tipo: cosa.tipo, en, alto: h, copa, azar: s, giro: g, podado, cosa });
      }
      return this.cuadro(new Float32Array(pos), new Float32Array(dat), new Float32Array(limpio), caja, { giro, puestos });
    });
  }

  private cuadro(pos: Float32Array, dat: Float32Array, limpio: Float32Array, caja: T.Box3, resto: Pick<Cuadro, 'giro' | 'puestos'>): Cuadro {
    const g = new T.InstancedBufferGeometry(); g.index = this.base.index; Object.assign(g.attributes, this.base.attributes);
    g.setAttribute('aPos', new T.InstancedBufferAttribute(pos, 4)); g.setAttribute('aDat', new T.InstancedBufferAttribute(dat, 4)); g.setAttribute('aLimpio', new T.InstancedBufferAttribute(limpio, 1));
    g.boundingSphere = caja.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += 10; g.instanceCount = limpio.length;
    const malla = new T.Mesh(g, this.material), m = caja.getCenter(new T.Vector3()); malla.matrixAutoUpdate = false; this.grupo.add(malla);
    return { x: m.x, y: m.y, z: m.z, n: limpio.length, pos, dat, limpio, malla, ...resto };
  }

  // ---------- para el editor
  /** Cambia la capa de ediciones y replanta las teselas que tocan esos lugares. */
  editar(capa: Capa, lugares: [number, number][]) {
    this.capa = capa; const { lado } = this.indice;
    for (const [k, t] of this.teselas) {
      if (typeof t === 'string' || !t.a) continue;
      const [i, j] = k.split('_').map(Number), x = this.r.x0 + i * lado, z = this.r.z0 + j * lado;
      if (!lugares.some(([e, n]) => e > x - lado && e < x + 2 * lado && -n > z - lado && -n < z + 2 * lado)) continue;
      const viejos = t.cuadros; t.cuadros = this.plantar(t.a, i, j); for (const c of viejos) this.arrancar(c); this.cambio = true;
    }
  }
  /** Los árboles cargados a menos de `d` metros, con la altura de su pie. */
  *puestosCerca(x: number, z: number, d: number): Generator<{ p: ArbolPuesto; y: number }> {
    for (const c of this.cuadrosCerca(x, z, d)) for (const [i, p] of (c.puestos ?? []).entries()) if (Math.abs(p.en[0] - x) < d && Math.abs(-p.en[1] - z) < d) yield { p, y: c.pos[i * 4 + 1] };
  }
  get tiposDeArbol() { return this.indice.tipos.map((t, i) => ({ tipo: t, nombre: this.tipos[i].nombre, color: this.tipos[i].lejos.color })); }
  /** Si ya se cargó la tesela de un lugar, para saber si un cambio encontró su árbol. */
  hallados(): Set<string> {
    const s = new Set<string>(), { lado } = this.indice;
    for (const [k, t] of this.teselas) if (typeof t !== 'string' && t.a) { const [i, j] = k.split('_').map(Number); for (const c of this.capa?.arboles(this.conOrillas(t.a, i, j), this.indice.tipos, this.r.x0 + i * lado, this.r.z0 + j * lado, lado, () => false, k)?.quitar.values() ?? []) s.add(c.id); }
    return s;
  }

  private *cuadrosCerca(x: number, z: number, d: number) {
    for (const t of this.teselas.values()) if (typeof t !== 'string') for (const c of t.cuadros)
      if (Math.abs(c.x - x) < d + CUADRO && Math.abs(c.z - z) < d + CUADRO) yield c;
  }

  /**
   * Reparte los árboles cercanos entre el modelo completo y el simple, del más cercano al más lejano (lo de adelante tapa, y lo de atrás no se pinta).
   * En los límites van en las dos listas: cuál se ve, y cuánto, lo decide el sombreador con la distancia de verdad (ver `GLSL_NIVEL`).
   */
  private acomodar(): boolean {
    const p = this.uCentro.value, { cerca: C, media: M } = ALCANCE, g = this.margen, conFotos = uFoto.value.x > M;
    // Con fotos el modelo simple se ve hasta más cerca, pero su sombra sigue un poco más allá: es la que ya había
    const hasta = M ? (conFotos ? M * SOMBRA_VECES : M) + BANDA[1] + g : 0, cerca = C + BANDA[0] + g, desde = C - BANDA[0] - g;
    const listas = this.modelos.map((t) => ({ cerca: t.cerca.map(() => [] as number[]), media: t.media.map(() => [] as number[]) })), arboles: [number, Cuadro, number][] = [];
    for (const c of this.cuadrosCerca(p.x, p.z, hasta)) for (let i = 0; i < c.n * 4; i += 4) {
      const d = Math.hypot(c.pos[i] - p.x, c.pos[i + 1] - p.y, c.pos[i + 2] - p.z);
      if (d < hasta) arboles.push([d, c, i]);
    }
    arboles.sort((a, b) => a[0] - b[0]);
    for (const [d, { pos, dat, limpio, giro }, i] of arboles) {
      const t = listas[dat[i + 1]], datos = [pos[i], pos[i + 1], pos[i + 2], pos[i + 3], dat[i], dat[i + 2], d, limpio[i / 4], giro?.[i / 4] ?? dat[i + 2] * Math.PI * 2];
      const cual = variante(this.modelos[dat[i + 1]].media, dat[i], pos[i + 3], dat[i + 2], limpio[i / 4]); // las variantes son las mismas en los dos niveles
      if (d < cerca) t.cerca[cual].push(...datos);
      if (d > desde) t.media[cual].push(...datos);
    }
    const antes = this.hay, m4 = new T.Matrix4(), q = new T.Quaternion(), arriba = new T.Vector3(0, 1, 0), e = new T.Vector3(), o = new T.Vector3(); this.hay = arboles.length > 0;
    this.modelos.forEach((par, t) => (['cerca', 'media'] as const).forEach((nivel) => par[nivel].forEach((m, v) => {
      const l = listas[t][nivel][v]; m.n = l.length / 9;
      if (m.lejania.length < m.n) { const cap = Math.ceil(m.n * 1.4) + 32; m.lejania = new Float32Array(cap); m.bultos = new Float32Array(cap * 4); } // crece de a saltos, para no pedir memoria a cada paso
      for (let i = 0; i < m.n; i++) {
        const k = i * 9, s = l[k + 3] / m.alto; m.lejania[i] = l[k + 6];
        m.bultos.set([l[k], l[k + 1] + l[k + 3] / 2, l[k + 2], Math.hypot(l[k + 3] / 2, m.radio * anchoDe(l[k + 4], m.radio * s, l[k + 7] ? ANGOSTO : undefined) * s)], i * 4);
      }
      for (const p of m.piezas) {
        const { malla, sombra, local } = p, cap = m.lejania.length;
        if (sombra.instanceMatrix.count < m.n) {
          malla.dispose(); sombra.dispose(); p.tonos = new Float32Array(cap * 3); sombra.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(cap * 16), 16);
          malla.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(cap * 16), 16); malla.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        }
        sombra.count = 0; sombra.visible = malla.visible = m.n > 0;
        for (let i = 0; i < m.n; i++) {
          const k = i * 9, copa = l[k + 4], azar = l[k + 5], alto = l[k + 3], limpio = l[k + 7], s = alto / m.alto;
          e.set(anchoDe(copa, m.radio * s, limpio ? ANGOSTO : undefined) * s, s, 0); e.z = e.x;
          m4.compose(o.set(l[k], l[k + 1], l[k + 2]), q.setFromAxisAngle(arriba, l[k + 8]), e).multiply(local);
          if (limpio) { const n = m4.elements; n[3] = m.pie * alto; n[7] = Math.max(limpio, n[3]); n[11] = alto; } // la fila de abajo, que siempre es 0 0 0 1, lleva la poda (ver GLSL_PODA)
          sombra.setMatrixAt(i, m4);
          p.tonos.set(tono(azar, this.tipos[t].varia), i * 3);
        }
        sombra.instanceMatrix.needsUpdate = true;
      }
    })));
    this.corte.length = 0; // lo que se ve hay que elegirlo de nuevo
    return this.hay || antes;
  }

  private corte: number[] = []; // desde dónde y hacia dónde se eligió lo que se ve
  /**
   * Una vez por cuadro, con la cámara ya ubicada: deja en el dibujo solo los árboles que entran en la imagen, con un margen de 5° y 3 m para no
   * rehacerlo a cada rato. Lo que queda atrás es la mayor parte, y son miles de hojas cada uno.
   */
  recortar(cam: T.PerspectiveCamera) {
    const { x, y, z } = cam.position, q = cam.quaternion, c = this.corte;
    if (c.length && Math.hypot(x - c[0], y - c[1], z - c[2]) < 3 && Math.abs(q.x * c[3] + q.y * c[4] + q.z * c[5] + q.w * c[6]) > COS_MARGEN && c[7] === cam.fov && c[8] === cam.aspect) return;
    this.corte = [x, y, z, q.x, q.y, q.z, q.w, cam.fov, cam.aspect];
    const alto = Math.tan(T.MathUtils.degToRad(cam.fov) / 2), ay = Math.atan(alto) + MARGEN, ax = Math.atan(alto * cam.aspect) + MARGEN;
    const lados = [[Math.cos(ax), 0, -Math.sin(ax)], [-Math.cos(ax), 0, -Math.sin(ax)], [0, Math.cos(ay), -Math.sin(ay)], [0, -Math.cos(ay), -Math.sin(ay)]].map(([a, b, d]) => new T.Vector3(a, b, d).applyQuaternion(q));
    const hastaMedia = ALCANCE.media + BANDA[1] + this.margen; // más allá solo dan sombra
    for (const t of this.modelos) for (const m of [...t.cerca, ...t.media]) {
      if (!m.n) continue;
      let n = 0;
      for (let i = 0; i < m.n && m.lejania[i] <= hastaMedia; i++) {
        const k = i * 4, dx = m.bultos[k] - x, dy = m.bultos[k + 1] - y, dz = m.bultos[k + 2] - z, r = m.bultos[k + 3] + 3;
        if (lados.some((l) => l.x * dx + l.y * dy + l.z * dz < -r)) continue;
        for (const { malla, sombra, tonos } of m.piezas) {
          const de = sombra.instanceMatrix.array, a = malla.instanceMatrix.array, tinte = malla.instanceColor!.array;
          for (let w = 0; w < 16; w++) a[n * 16 + w] = de[i * 16 + w];
          for (let w = 0; w < 3; w++) tinte[n * 3 + w] = tonos[i * 3 + w];
        }
        n++;
      }
      for (const { malla } of m.piezas) {
        malla.count = n; malla.visible = n > 0;
        for (const [b, de] of [[malla.instanceMatrix, 16], [malla.instanceColor!, 3]] as const) { b.clearUpdateRanges(); b.addUpdateRange(0, n * de); b.needsUpdate = true; }
      }
    }
  }

  choca(x: number, z: number, deX: number, deZ: number): boolean {
    for (const c of this.cuadrosCerca(x, z, 1)) if (chocaTronco(c, this.tipos, x, z, deX, deZ)) return true;
    return false;
  }

  /** Los troncos a menos de `d` metros: círculos contra los que pega el auto. */
  troncos(x: number, z: number, d: number) {
    const l: { x: number; z: number; r: number; alto: number }[] = [];
    for (const { n, pos, dat } of this.cuadrosCerca(x, z, d)) for (let i = 0; i < n * 4; i += 4) if (Math.abs(pos[i] - x) < d && Math.abs(pos[i + 2] - z) < d) { const t = this.tipos[dat[i + 1]]; l.push({ x: pos[i], z: pos[i + 2], r: Math.max(0.1, (t.tronco * pos[i + 3]) / t.alto), alto: pos[i + 3] }); }
    return l;
  }

  /** Las copas a menos de `d` metros, para que su sombra acompañe al viento. */
  copas(x: number, z: number, d: number, ver: (c: Copa) => void) {
    this.modelos.forEach((par, t) => {
      const cede = especie(this.tipos[t].cerca.split('-')[0]).x;
      for (const m of par.cerca) for (let i = 0; i < m.n; i++) {
        const k = i * 4, [bx, by, bz] = m.bultos.subarray(k, k + 3), R = m.bultos[k + 3]; if (Math.abs(bx - x) > d || Math.abs(bz - z) > d) continue;
        const { sombra, local } = m.piezas[0], alto = m.alto * Math.hypot(...sombra.instanceMatrix.array.slice(i * 16 + 4, i * 16 + 7)) / Math.hypot(...local.elements.slice(4, 7)); ver([bx, by - alto / 2, bz, alto, Math.sqrt(Math.max(0, R * R - alto * alto / 4)), cede]);
      }
    });
  }

  /** Para mostrar o depurar: cuántos árboles hay en cada versión. */
  cuenta() {
    const suma = (v: Modelo[]) => v.reduce((s, m) => s + m.n, 0);
    let lejos = 0; for (const t of this.teselas.values()) if (typeof t !== 'string') for (const c of t.cuadros) if (c.malla.visible) lejos += c.malla.geometry.instanceCount;
    return { cerca: this.modelos.reduce((s, m) => s + suma(m.cerca), 0), media: this.modelos.reduce((s, m) => s + suma(m.media), 0), lejos, teselas: this.teselas.size };
  }
}

/** ¿Un paso choca contra un tronco? Solo frena al acercarse: si se aparece adentro de uno, se puede salir. */
export function chocaTronco({ n, pos, dat }: Pick<Cuadro, 'n' | 'pos' | 'dat'>, tipos: TipoArbol[], x: number, z: number, deX: number, deZ: number): boolean {
  for (let i = 0; i < n * 4; i += 4) {
    const dx = pos[i] - x, dz = pos[i + 2] - z;
    if (dx > 2 || dx < -2 || dz > 2 || dz < -2) continue;
    const t = tipos[dat[i + 1]], d = Math.hypot(dx, dz);
    if (d < (t.tronco * pos[i + 3]) / t.alto + 0.25 && d < Math.hypot(pos[i] - deX, pos[i + 2] - deZ)) return true;
  }
  return false;
}

/** Parte de los árboles que se dibuja a una distancia (0 a 1 del alcance). Igual que en el sombreador de `materialLejano`. */
export const muestra = (d: number) => Math.min(1, Math.max(0, (1 - d) / (1 - LLENO)));
/** Cuánto se ensancha el modelo para dar la copa medida, sin deformarlo de más. */
export const anchoDe = (copa: number, radioModelo: number, menos = 0.7) => Math.min(1.5, Math.max(menos, copa / radioModelo));
/** Los de la ciudad se pueden angostar más: están entre la calle y la pared. */
const ANGOSTO = 0.35; // con esto llegan a la copa más fina de copas_paredes.py
/** Metros de tronco pelado de un árbol podado: de 2,9 a 3,3, y en los muy chicos hasta donde da. */
export const limpioDe = (alto: number, azar: number) => Math.min(2.9 + 0.4 * ((azar * 31.7) % 1), alto * 0.5);
/** De las variantes de un modelo, una de las que dan esa copa (radio / alto) sin deformarse; si no hay, la más parecida. */
export function varianteDe(v: { radio: number; alto: number }[], copa: number, azar: number): number {
  const f = v.map((m) => (copa * m.alto) / m.radio), bien = [...f.keys()].filter((i) => f[i] > 0.72 && f[i] < 1.36);
  if (bien.length) return bien[Math.floor(((azar * 977) % 1) * bien.length)];
  return f.reduce((mejor, q, i) => (Math.abs(Math.log(q)) < Math.abs(Math.log(f[mejor])) ? i : mejor), 0);
}
/** Qué variante le toca a un árbol ya plantado (la misma para el modelo y para su foto). */
const variante = (v: Modelo[], copa: number, alto: number, azar: number, limpio: number) => (limpio ? varianteDe(v, copa / alto, azar) : Math.floor(((azar * 977) % 1) * v.length));
const COMPARTIDOS = ['aPos', 'aDat', 'aLimpio'];
const SOMBRA_VECES = 1.45;
const MADERA = /corteza|tronco|bark|trunk|wood/i;
/** Dónde empiezan las hojas de un modelo, en partes de su alto. El 1 % más bajo son puntas sueltas: al podar suben con el resto. */
function pieDeHojas(o: T.Object3D, alto: number): number {
  const l: number[] = [], v = new T.Vector3();
  o.traverse((m) => { if (m instanceof T.Mesh && !MADERA.test(m.material.name)) for (let p = m.geometry.attributes.position, i = 0; i < p.count; i++) l.push(v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).y); });
  return Math.min(0.9, Math.max(0.04, (l.sort((a, b) => a - b)[Math.floor(l.length * 0.01)] ?? 0) / alto));
}
/** Radio de copa de un modelo con tarjetas de hojas: hasta donde llega el 95 %. Medido hasta la punta más salida, la copa se vería un cuarto más angosta que lo pedido. */
function radioDeHojas(o: T.Object3D): number | undefined {
  const l: number[] = [], v = new T.Vector3();
  o.traverse((m) => { if (m instanceof T.Mesh && m.material.alphaTest > 0) for (let p = m.geometry.attributes.position, i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); l.push(Math.hypot(v.x, v.z)); } });
  return l.sort((a, b) => a - b)[Math.floor(l.length * 0.95)];
}
/** Variación de color de cada árbol, chica y siempre igual. */
const tono = (azar: number, varia = 1): [number, number, number] => { const a = 1 + (azar - 0.5) * 0.36 * varia, b = (((azar * 7.13) % 1) * 0.16 - 0.08) * varia; return [a + b, a, a - b * 0.5]; };
/** En una lista de menor a mayor, cuántos de los primeros `n` no pasan de `hasta`. */
export function cuantosHasta(l: ArrayLike<number>, n: number, hasta: number) { let a = 0, b = n; while (a < b) { const m = (a + b) >> 1; if (l[m] <= hasta) a = m + 1; else b = m; } return a; }
const sorteo = (s: number) => () => ((s = (s * 48271 + 11) % 2147483647) / 2147483647);

/** GLSL: qué parte de cada versión se ve a una distancia. Las dos usan el mismo ruido de pantalla: lo que una deja de pintar lo pinta la otra. */
const GLSL_NIVEL = `
  uniform vec3 ojo, alcance; // alcance = media, lejos, cerca
  float partido(float limite, float banda, float d) { return 1. - smoothstep(limite - banda, limite + banda, d); }`;
export const GLSL_RUIDO = 'float ruidoPantalla() { vec3 p = fract(floor(gl_FragCoord.xyx) * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }';

/**
 * GLSL: un punto del modelo, ya en el mundo y podado. La copa se corre para que empiece a los metros pedidos y el tronco se estira hasta ahí: nada queda
 * cortado ni colgando. La usan el modelo de cerca, el de media distancia y su sombra; las copas lejanas suben su anillo de abajo a la misma altura.
 */
const GLSL_PODA = `
  vec4 enPie(mat4 m, vec3 p) {
    vec3 poda = vec3(m[0].w, m[1].w, m[2].w); m[0].w = m[1].w = m[2].w = 0.; // dónde empezaban las hojas, dónde van a empezar, y el alto
    vec4 q = m * vec4(p, 1.); if (poda.z <= 0.) return q;
    float h = q.y - m[3].y;
    #ifdef FOLLAJE
    h = max(h, poda.x);
    #endif
    if (h > poda.x) h = poda.y + (h - poda.x) * (poda.z - poda.y) / (poda.z - poda.x); else if (h > 0.) h *= poda.y / poda.x;
    q.y = m[3].y + h; return q;
  }`;
/** El que escribe el mapa de sombras, con la misma poda. three le pone la textura y el recorte del original. */
function sombraDe(original: T.Material) {
  const m = new T.MeshDepthMaterial(); m.defines = MADERA.test(original.name) ? {} : { FOLLAJE: '' };
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_PODA}`).replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * enPie(instanceMatrix, transformed); gl_Position = projectionMatrix * mvPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a *= 2.2;\n#include <alphatest_fragment>'); }; // en la sombra las hojas se cierran: la copa deja pasar menos sol
  m.customProgramCacheKey = () => 'sombra-arbol';
  return m;
}

/** Bordes suavizados también en el recorte de las hojas; el alfa del lienzo queda como estaba, o se vería la página por atrás. */
export function bordeDeHojas(m: T.Material) {
  m.alphaToCoverage = true; Object.assign(m, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor, blendEquationAlpha: T.MaxEquation });
}
/** GLSL, después de leer la textura: cuánto cubre una tarjeta de hojas. */
export const GLSL_RECORTE = `// De lejos la textura promedia hojas y huecos: sin compensar, la copa se vaciaría con la distancia
        vec2 enPx = vMapUv * vec2(textureSize(map, 0)), pdx = dFdx(enPx), pdy = dFdy(enPx);
        diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(pdx, pdx), dot(pdy, pdy)))) * .28;
        // Las tarjetas vistas de canto son una raya: se borran
        vec3 tarjeta = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))); diffuseColor.a *= smoothstep(.1, .38, abs(dot(tarjeta, normalize(vViewPosition))));
        diffuseColor.a = min(1., diffuseColor.a);`;
/** Cómo le da la luz a un material de hojas. */
export function luzDeFollaje(s: { fragmentShader: string }) {
  s.fragmentShader = s.fragmentShader
    .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;') // la del bulto de copa, se mire la tarjeta de donde se mire
    .replace('#include <lights_fragment_begin>', lucesDeHojas)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_HEMI_LIGHTS > 0
      reflectedLight.indirectDiffuse *= 1.35; // con luz plana, lo que rebota entre las hojas
      #endif
      #if NUM_DIR_LIGHTS > 0
      reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.15, 1.2, .5) * RECIPROCAL_PI * .5 * saturate(.35 - dot(normal, directLight.direction)); // a contraluz, la hoja deja pasar luz
      if (realA.x > .5) { // mirando hacia el sol, la hoja se enciende; y la que le da la cara brilla apenas, como encerada
        vec3 v = normalize(vViewPosition); float contra = pow(saturate(-dot(v, directLight.direction)), 3.), roce = saturate(dot(normal, normalize(v + directLight.direction)));
        reflectedLight.directDiffuse += directLight.color * (diffuseColor.rgb * vec3(1.2, 1.15, .4) * contra * .2 + .012 * pow(roce, 12.));
        float arriba = transformNormalByInverseViewMatrix(normal, viewMatrix).y;
        reflectedLight.indirectDiffuse *= .8 + .28 * saturate(arriba); // adentro, más oscuro
        #if NUM_HEMI_LIGHTS == 0
        reflectedLight.indirectDiffuse += luzCielo(vec3(0., 1., 0.)) * RECIPROCAL_PI * diffuseColor.rgb * vec3(.55, .6, .12) * saturate(.5 - arriba); // desde abajo, el cielo se cuela a través de las hojas
        #endif
      }
      #endif`)
    .replace('#include <opaque_fragment>', 'float cubre = diffuseColor.a;\n#include <opaque_fragment>\ngl_FragColor.a = cubre;'); // lo que usa alphaToCoverage
}

/**
 * Corteza con relieve: la misma foto hace de mapa de alturas (lo oscuro es grieta), así no hay otra textura que bajar. Va con el ajuste de relieve, de Media
 * para arriba, y se apaga con la distancia.
 */
function relieveDeCorteza(s: { fragmentShader: string }) {
  s.fragmentShader = s.fragmentShader
    .replace('void main() {', `#ifdef CON_RELIEVE
      float altoCorteza(vec2 u, vec2 dx, vec2 dy) { return sqrt(dot(textureGrad(map, u, dx, dy).rgb, vec3(.3, .55, .15))); }
      #endif
      void main() {`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      #ifdef CON_RELIEVE
      { float va = 1. - smoothstep(14., 32., length(vViewPosition));
        if (va > 0.) {
          vec2 dx = dFdx(vMapUv), dy = dFdy(vMapUv); float h = altoCorteza(vMapUv, dx, dy), medio = sqrt(dot(textureLod(map, vMapUv, 5.).rgb, vec3(.3, .55, .15)));
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1) * faceDirection;
          vec3 sube = sign(det) * ((altoCorteza(vMapUv + dx, dx, dy) - h) * r1 + (altoCorteza(vMapUv + dy, dx, dy) - h) * r2) * .075 * va;
          vec3 nueva = abs(det) * normal - sube; float l = dot(nueva, nueva); if (l > 1e-30) normal = nueva * inversesqrt(l);
          diffuseColor.rgb *= mix(1., mix(.5, 1.12, smoothstep(.55, 1.15, h / max(.05, medio))), va); // adentro de la grieta entra menos luz
        } }
      #endif`);
}

/**
 * Los modelos sin mapas de relieve o brillo van con el material mate del resto de la app: más barato y sin velo blanco a contraluz.
 * nivel: 0 = cerca, 1 = media distancia. Con recorte (hojas) suma lo que hace falta para que el follaje se vea lleno, suave y sin titilar.
 */
function mate(o: T.MeshStandardMaterial, nivel: 0 | 1, ser: T.Vector3, copa: T.Box3): T.MeshStandardMaterial | T.MeshLambertMaterial {
  const hojas = o.alphaTest > 0 && !!o.map, m = o.normalMap || o.roughnessMap || o.metalnessMap ? o.clone()
    : new T.MeshLambertMaterial({ map: o.map, color: o.color, vertexColors: o.vertexColors, flatShading: o.flatShading, alphaTest: o.alphaTest, side: o.side, name: o.name });
  const corteza = nivel === 0 && !!m.map && MADERA.test(o.name); if (m.map) m.map.anisotropy = corteza ? 8 : 4;
  if (hojas) bordeDeHojas(m);
  m.defines = { ...m.defines, NIVEL: nivel, ...(hojas ? { HOJAS: '' } : {}), ...(MADERA.test(o.name) ? {} : { FOLLAJE: '' }) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { ojo: uOjo, alcance: uAlcance, vienSer: { value: ser }, copaC: { value: copa.getCenter(new T.Vector3()) }, copaH: { value: copa.getSize(new T.Vector3()).multiplyScalar(0.5) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        varying vec2 vParte; varying vec3 vCopa; uniform vec3 vienSer, copaC, copaH; ${VIENTO_GLSL}
        ${GLSL_NIVEL}
        ${GLSL_PODA}`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
        mvPosition = enPie(instanceMatrix, transformed); vec3 pieArbol = instanceMatrix[3].xyz;
        #else
        vec3 pieArbol = vec3(0.);
        #endif
        vec4 quieto = mvPosition; vCopa = (transformed - copaC) / copaH;
        ${VIENTO_ARBOL}
        mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;
        float dArbol = distance(pieArbol, ojo), pCerca = partido(alcance.z, min(${BANDA[0]}., alcance.z * .1), dArbol), pMedia = partido(alcance.x, ${BANDA[1]}., dArbol);
        #if NIVEL == 0
        vParte = vec2(0., pCerca);
        #else
        vParte = vec2(pCerca, pMedia);
        #endif
        if (vParte.y <= vParte.x) gl_Position = vec4(2., 2., 2., 1.);`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * quieto;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vParte; varying vec3 vCopa;\n${GLSL_RUIDO}`)
      .replace('#include <map_fragment>', `
        if (vParte.x > 0. || vParte.y < 1.) { float q = ruidoPantalla(); if (q < vParte.x || q >= vParte.y) discard; }
        #include <map_fragment>
        #ifdef HOJAS
        ${GLSL_RECORTE}
        // Sombra entre las hojas: lo de adentro y lo de abajo recibe menos cielo, los gajos dejan huecos oscuros, y la hoja que en la foto está detrás se hunde más
        vec3 gajo = vCopa * 7.; float hueco = sin(gajo.x + sin(gajo.y * 1.3)) * sin(gajo.y * 1.2 + sin(gajo.z)) * sin(gajo.z + sin(gajo.x * .9));
        float afuera = smoothstep(.25, .95, length(vCopa * vec3(1., .9, 1.)) + hueco * .16) * (.72 + .28 * smoothstep(-.9, .5, vCopa.y)), brillo = dot(sampledDiffuseColor.rgb, vec3(.3, .55, .15)) / max(.01, dot(textureLod(map, vMapUv, 6.).rgb, vec3(.3, .55, .15))); // contra el promedio de su especie
        float suave = realA.x > .5 ? 0. : .24; // sin los ojos que se acostumbran (nivel maxima), la misma sombra se vería negra
        diffuseColor.rgb *= mix(.4 + suave, 1.12, afuera) * mix(.62 + suave * .8, 1.14, smoothstep(.45, 1.35, brillo));
        #endif`);
    if (hojas) luzDeFollaje(s); else if (corteza) relieveDeCorteza(s);
  };
  return corteza ? shaderConRelieve(m) : m;
}

/** Copa de lejos: dos anillos de cinco lados y la punta, 15 triángulos. `position` = (dirección x, anillo 0/1/2, dirección z). */
/** La copa lejana: un gajo, o tres (el del medio y dos que sobresalen). En `y` va el anillo (0, 1, 2) más 4 por el número de gajo. */
export function volumen(gajos = 1) {
  const p: number[] = [], idx: number[] = [];
  for (let n = 0; n < gajos; n++) {
    const v = n * 11;
    for (const y of [0, 1]) for (let k = 0; k < 5; k++) { const a = ((k + y * 0.5) * 2 * Math.PI) / 5; p.push(Math.cos(a), y + 4 * n, Math.sin(a)); }
    p.push(0, 2 + 4 * n, 0);
    for (let k = 0; k < 5; k++) { const a = v + k, b = v + ((k + 1) % 5), c = a + 5, d = b + 5; idx.push(a, c, b, b, c, d, c, v + 10, d); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  return g;
}

function materialLejano(tipos: TipoArbol[], satelite: T.Texture, r: Relieve, colores: { value: T.Color[] }) {
  const m = new T.MeshLambertMaterial({ flatShading: true }); m.defines = { ...m.defines, DANO_PIE: 'aPos.xyz', SIN_BRILLO: '' }; // facetado, como los modelos
  m.userData.enSombra = { foto: uFotoSombra }; // ver sombraBosque en render.ts: una foto no da sombra
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      ojo: uOjo, alcance: uAlcance, foto: uFoto, tSat: { value: satelite }, zona: { value: new T.Vector3(r.x0, r.z0, r.lado) },
      colorTipo: colores, formaTipo: { value: tipos.map((t) => new T.Vector3(t.lejos.base, t.lejos.abajo, t.lejos.arriba)) },
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aPos, aDat; attribute float aLimpio; uniform vec2 foto; uniform vec3 zona; uniform sampler2D tSat; varying float vMedia; varying vec4 vMata;
        ${GLSL_NIVEL}
        uniform vec3 colorTipo[${tipos.length}]; uniform vec3 formaTipo[${tipos.length}];
        varying vec3 vCopa;
        ${COLOR_MONTE}`)
      .replace('#include <beginnormal_vertex>', `
        int tipo = int(aDat.y + .5); vec3 forma = formaTipo[tipo];
        float lejos = distance(aPos.xyz, cameraPosition) / alcance.y; // alcance = media, lejos
        float parte = clamp((1. - lejos) / ${(1 - LLENO).toFixed(3)}, 0., 1.);
        float tam = smoothstep(0., .12, parte - aDat.w * .88) * min(1.6, inversesqrt(max(parte, .1))); // los que sobran se achican hasta desaparecer
        vMedia = alcance.x > 0. ? partido(foto.x, foto.y, distance(aPos.xyz, ojo)) : 0.; if (vMedia >= 1.) tam = 0.; // ahí ya está el modelo o su foto
        float giro = aDat.z * 6.2832; mat2 g = mat2(cos(giro), sin(giro), -sin(giro), cos(giro));
        float gajo = floor((position.y + .5) / 4.), anillo = position.y - 4. * gajo, radio = anillo < .5 ? forma.y : anillo < 1.5 ? forma.z : 0.;
        float hombro = .62;
        #ifdef REDONDO
        hombro = .74; if (anillo > .5) radio *= .82; else radio *= .86;
        #endif
        // Cada copa sale distinta, con las mismas puntas: radios y alturas desparejos y la punta corrida. Así no se ven como bolas
        float clave = aDat.z * 91.7 + position.x * 13.1 + position.z * 7.3 + position.y * 3.7;
        float d1 = fract(sin(clave) * 43758.5453), d2 = fract(sin(clave * 1.7 + 4.1) * 24634.6345);
        radio *= .66 + .68 * d1; if (anillo > .5) radio *= .96;
        hombro += (d2 - .5) * .3;
        vec2 lado = g * position.xz;
        vec2 corre = vec2(0.); float chico = 1.; if (gajo > .5) { float ang = giro + gajo * 2.6 + d1; corre = vec2(cos(ang), sin(ang)) * .8 * forma.y; chico = .58; }
        float punta = 0.; if (anillo > 1.5) { punta = .92 + .16 * d2; lado = (vec2(d1, d2) - .5) * .8; radio = forma.y; }
        vec3 objectNormal = normalize(vec3(lado.x, anillo < .5 ? .25 : anillo < 1.5 ? .8 : 2., lado.y));`)
      .replace('#include <begin_vertex>', `
        float piso = max(forma.x * aPos.w, aLimpio), subida = anillo < .5 ? piso + (d2 - .5) * .22 * (aPos.w - piso) : anillo < 1.5 ? mix(piso, aPos.w, hombro) : aPos.w * punta;
        if (gajo > .5) subida = mix(piso, aPos.w, gajo < 1.5 ? .12 : .34) + (subida - piso) * .55; // los que sobresalen, más chicos y a distinta altura
        vec2 plano = (lado * radio * chico + corre) * aDat.x * tam;
        vec3 transformed = aPos.xyz + vec3(plano.x, subida * min(tam, 1.), plano.y);
        if (tam < .01) transformed = vec3(0., -1e5, 0.);
        #ifdef ULTRA
        vMata = vec4(transformed, 1. - smoothstep(.3, .85, lejos)); // las matas de hojas llegan más lejos
        #else
        vMata = vec4(transformed, 1. - smoothstep(.15, .5, lejos));
        #endif
        // Con la distancia toma el color del satélite, y al final no se nota dónde terminan
        vec3 suelo = texture2D(tSat, (aPos.xz - zona.xy) / zona.z).rgb;
        suelo = suelo * 1.5 / (1. + suelo * 1.5) + .01; suelo = mix(vec3(dot(suelo, vec3(.3, .5, .2))), suelo, .68);
        #ifdef MANTO
        suelo = colorMonte(suelo, aPos.y); // el mismo del manto
        #endif
        vCopa = mix(colorTipo[tipo] * (.66 + .68 * aDat.z) * mix(vec3(1.), vec3(1.14, 1.04, .8), fract(aDat.z * 7.13)), suelo * 1.05, .25 + .6 * smoothstep(.15, .9, lejos)) * (anillo < .5 ? .62 : anillo < 1.5 ? 1. : 1.12);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCopa; varying float vMedia; varying vec4 vMata;\n${GLSL_RUIDO}${REAL_COPAS_PARS}`)
      .replace('#include <map_fragment>', `if (vMedia > 0. && ruidoPantalla() < vMedia) discard; diffuseColor.rgb = vCopa;
        #ifdef REDONDO
        ${REAL_COPAS} else {
        vec3 q = vMata.xyz * 1.9 + sin(vMata.zxy * 1.3); diffuseColor.rgb *= 1. + .34 * vMata.w * sin(q.x) * sin(q.y * 1.4) * sin(q.z) + .12 * vMata.w * sin(q.y * 2.9 + q.x * 2.3); // matas de hojas
        float borde = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); vec3 h = vMata.xyz * 1.35; // de cerca, el contorno se deshilacha en ramas
        if (vMata.w > 0. && borde > .5 && sin(h.x + h.y * .6) * sin(h.y * 1.7 - h.z * .8) * sin(h.z * 1.2 + h.x * .5) > .5 - .5 * vMata.w * borde) discard;
        }
        #endif`)
      .replace('#include <normal_fragment_maps>', '#ifdef REDONDO\nif (realA.x > .5) normal = normalize(normal + (viewMatrix * vec4(realBulto, 0.)).xyz);\n#endif');
  };
  return conManto(m);
}
