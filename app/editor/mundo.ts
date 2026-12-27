import * as T from 'three';
import { Ocupado, Ribera } from '../src/ribera';
import { Arboles, leerTesela, type IndiceArboles } from '../src/arboles';
import { crearAgua, crearCielo, BRUMA, LUZ } from '../src/ambiente';
import { Arroyos, conRampa, type DatosArroyos } from '../src/arroyo';
import { Carteles, type DatosCarteles } from '../src/carteles';
import { Casas } from '../src/casas';
import { Manzanas, MaterialesSuelo, type CatalogoVeredas } from '../src/centro';
import { Chunks, bajarChunk, cargarLejos, type DatosChunk, type IndiceChunks } from '../src/chunks';
import { conCaminos, cortesDe, curva, losas, pisado, type CaminoPropio } from '../src/caminoPropio';
import { armarArroyo, conArroyos, conRios, type ArroyoPropio } from '../src/arroyosCambiados';
import { conOrillas } from '../src/orillas';
import { Tramos, fallaArroyo, reparosArroyo } from './tramos';
import { Rutas } from '../src/rutas';
import { recorrer, type DatosRutas } from '../src/rutasDatos';
import { conCalles, conIndice, correrPiso, pisosDe, rutasPartidas, type Calles as CallesCambiadas } from '../src/callesCambiadas';
import { Cuadras, medir, type Cuadra, type Medida } from './cuadras';
import { Cortes, type DatosCaminos } from '../src/caminos';
import { Sendas } from '../src/sendas';
import { cola, pedidos, traer } from '../src/cola';
import { Cercos } from '../src/cercos';
import { Capa, aplicarEdificio, frentes, ladosDe, mudanzas, type Cerco, type Ediciones, type Lugar, type Objeto } from '../src/ediciones';
import { MaterialesEdificios, type CatalogoEdificios, type Edificio } from '../src/edificios';
import { crearHitos } from '../src/hitos';
import { conCuadrados } from '../src/pies';
import { dentroDe } from '../src/relieve';
import { CERCA, acercar, usarRelieve } from '../src/normales';
import { cargarGranito } from '../src/piezas';
import { abrirAparte, imagenes, ponerPortero } from '../src/portero';
import { Relieve, abrirAlturas, type Mundo as DatosMundo } from '../src/relieve';
import { Motor, calidadRender, efectosRender } from '../src/render';
import { cargarRipio } from '../src/ripio';
import { Mudados, planosDe } from '../src/mudados';
import { nombreDeEsquina, originales, type CartelEsquina } from '../src/esquinas';
import { esLaMisma, huellaDeSenda, sendasDe, sobreMarca, type Marca, type Pintada } from '../src/marcas';
import { Pegados, buscador, type Buscar } from '../src/pegados';
import { panoDe } from '../src/pegado';
import type { Plano } from '../src/planos';
import { Propias } from '../src/propias';
import { celdasDe, hastaRampa } from '../src/planos';
import { crearSingulares } from '../src/singulares';
import { Terreno, texturaRuido } from '../src/terreno';
import { Vias } from '../src/vias';
import { Calles } from './buscar';
import { diferencias, type PieHallado } from './historia';
import { Suelos } from './pisar';

declare const __VERSION__: string;
const CAPA_FOCO = 7; // la 1 es la de las luces de la calle (faroles.ts)
const dato = (n: string) => `./datos/${n}?v=${__VERSION__}`, VECINOS = [0, -1, 1].flatMap((i) => [0, -1, 1].map((j) => [i, j]));
const inflar = async (b: Blob) => new Uint8Array(await new Response(b.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
const leerJson = async (u: string) => JSON.parse(await (await traer(u)).text());

/**
 * El pueblo tal como lo dibuja el juego, con los mismos módulos, sin lo que acá molesta o no hace falta: pasto, matas, pájaros, clima y jugador.
 * `encima` se dibuja al final y tapa todo: la selección y los tiradores.
 */
export class Mundo {
  readonly escena = new T.Scene(); readonly encima = new T.Scene(); readonly camara = new T.PerspectiveCamera(60, 1, 0.3, 60000);
  render!: T.WebGLRenderer; relieve!: Relieve; chunks!: Chunks; capa!: Capa; indice!: IndiceChunks; catalogo!: CatalogoEdificios; arboles?: Arboles; casas?: Casas; calles!: Calles; cercos!: Cercos; propias!: Propias; mudados!: Mudados; private suelos!: Suelos; lugares!: DatosMundo['lugares'];
  catVeredas!: CatalogoVeredas; sendas!: Sendas; pegados!: Pegados; buscarObra!: Buscar; datos!: DatosMundo; private cortes!: DatosCaminos; private tableros: ReturnType<typeof conRampa> = []; private propiosCortes: DatosCaminos['tramos'] = []; private caminos: readonly CaminoPropio[] = [];
  private motor!: Motor; private portero!: ReturnType<typeof ponerPortero>; private terreno!: Terreno; private vias!: Vias; private arroyos!: Arroyos; private ocupado: Ocupado | null = null; private carteles!: Carteles; private hitos!: T.Group; private singulares!: ReturnType<typeof crearSingulares>;
  private crudos = new Map<string, Promise<DatosChunk>>(); private ed!: Ediciones; private iarboles?: IndiceArboles;

  materiales!: MaterialesEdificios; granito!: T.Texture;
  /** Editando un edificio: el resto del mapa se oscurece, sin árboles, y lo que devuelve se dibuja de nuevo encima, para que nada lo tape. */
  foco: (() => T.Object3D[]) | null = null;
  private enfocados: T.Object3D[] = []; private velo?: { escena: T.Scene; camara: T.Camera };
  /** El modelo hecho a mano de un edificio, si tiene uno propio. */
  hito(id: string): T.Object3D | undefined { return this.hitos.children.find((g) => g.name === id); }

  /** El modelo hecho a mano que se levanta sobre esa planta (singulares.ts): el más chico que la contiene. */
  singular(en: Lugar): T.Object3D | undefined {
    let mejor: T.Object3D | undefined, area = Infinity; const caja = new T.Box3();
    for (const g of this.singulares.grupo.children) { caja.setFromObject(g); const u = caja.max.x - caja.min.x, v = caja.max.z - caja.min.z; if (u < 160 && v < 160 && u * v < area && en[0] > caja.min.x && en[0] < caja.max.x && -en[1] > caja.min.z && -en[1] < caja.max.z) { mejor = g; area = u * v; } }
    return mejor;
  }

  async abrir(lienzo: HTMLCanvasElement, ed: Ediciones, avance: (t: string) => void) {
    this.ed = ed; abrirAparte(); avance('Bajando el terreno y el pueblo…');
    const [z, foto, mundo, indice, veredas, edificios, carteles, arroyos, caminos, rutas] = await Promise.all([traer(dato('terreno.z')).then(inflar), traer(dato('satelite.jpg')).then((b) => createImageBitmap(b)),
      ...[dato('mundo.json'), dato('chunks/indice.json'), `./texturas/veredas.json?v=${__VERSION__}`, `./texturas/edificios.json?v=${__VERSION__}`, dato('carteles.json'), dato('arroyos.json'), dato('caminos.json'), dato('rutas.json')].map(leerJson)]) as
      [Uint8Array, ImageBitmap, DatosMundo, IndiceChunks, CatalogoVeredas, CatalogoEdificios, DatosCarteles, DatosArroyos, DatosCaminos, DatosRutas];
    avance('Armando cerros y calles…'); this.indice = indice; this.catalogo = edificios; this.catVeredas = veredas; this.calles = new Calles(mundo.vias); this.cuadras = new Cuadras(mundo); this.manzanas = new Manzanas(indice.manzanas, indice.alto, indice.tierra, indice.borde, indice.rampas); this.lugares = mundo.lugares; this.vino = mundo; this.datosRutas = rutas; this.callesDe = ed.calles; this.datos = conRios(conCalles(mundo, ed.calles), ed); this.riosDe = ed; this.arroyosCrudos = arroyos; this.tramos = new Tramos(arroyos); this.cortes = caminos; this.tableros = conRampa(arroyos);
    const render = this.render = new T.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
    render.toneMapping = T.ACESFilmicToneMapping; render.toneMappingExposure = 1.05; render.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.camara.rotation.order = 'YXZ';
    this.portero = ponerPortero(render, this.escena, this.camara, () => this.motor.destino); this.motor = new Motor(render, this.escena); this.portero.alSombrear = () => this.motor.sombrasViejas();
    calidadRender('media'); efectosRender({ nubes: false, oclusion: false }); usarRelieve(true);
    const relieve = this.relieve = new Relieve(abrirAlturas(z, mundo.n), mundo.n, mundo.paso, mundo.x0, mundo.y1), satelite = new T.CanvasTexture(foto); this.ocupado = await traer(dato('ocupado.bin')).then(inflar).then((b) => new Ocupado(b)).catch(() => null); const conNuevos = conCaminos(this.datos, ed.caminos ?? []), puestos = conOrillas(conArroyos(arroyos, ed, conNuevos, this.alto), conNuevos.vias, indice.manzanas, this.ocupado, this.alto); relieve.levantar(arroyos.puentes.flatMap((p) => p.rampa ?? []), puestos.huecos); relieve.cortar(caminos);
    satelite.flipY = false; satelite.colorSpace = T.SRGBColorSpace; satelite.anisotropy = 8;
    const ruido = texturaRuido(), granito = cargarGranito(__VERSION__), ripio = cargarRipio(__VERSION__), altura = (x: number, z: number) => relieve.altura(x, z), escalon = (x: number, z: number) => this.chunks.escalon(x, z);
    const puesto = conIndice(indice, ed.calles); this.vias = new Vias(this.datos, indice.asfalto, puesto.hormigon, puestos.huecos, 8, [...conRampa(arroyos), ...pisosDe(ed.calles)], rutasPartidas(mundo, rutas, ed.calles)); this.terreno = new Terreno(relieve, satelite, this.vias, ripio); this.terreno.caminos.rehacer();
    this.capa = this.nuevaCapa(ed);
    const casas = this.materiales = new MaterialesEdificios(edificios, __VERSION__); this.granito = granito;
    this.chunks = new Chunks(puesto, null, new MaterialesSuelo(veredas, ruido, ripio, __VERSION__), casas, granito, altura, async (k) => { const d = await this.crudo(k); this.crudosYa.set(k, d); return relieve.piso(this.capa.chunk(k, d)); }); this.chunks.rampas = relieve.rampas;
    this.propias = new Propias(casas, (x, z) => relieve.natural(x, z), escalon, this.terreno.material);
    this.mudados = new Mudados(casas, (id, en) => this.crudoDe(id, en), this.enManzana, (x, z) => this.suelo(x, z), (x, z) => relieve.natural(x, z), (p) => this.propias.bordes(p));
    this.buscarObra = buscador({ ed: () => this.ed, propias: this.propias, mudados: this.mudados, traer: (id, en) => this.crudoDe(id, en), casas: () => this.casas }); this.pegados = new Pegados(this.buscarObra, granito); this.pegados.editar(ed); this.pegados.alArmar = () => this.motor?.sombrasViejas();
    this.sendas = new Sendas((x, z) => this.suelo(x, z)); this.ponerCaminos(ed); this.ponerCasas(ed); this.sendas.editar(ed.caminos ?? []); void this.mudar(ed);
    this.rutas = new Rutas(rutas, relieve, (x, z) => pisado(this.caminos, x, -z)); this.rutas.lineas(1); this.rutas.alambrar(true);
    this.chunks.alistar = (g) => this.portero.preparar(g);
    this.cercos = new Cercos(ed.cercos ?? [], casas, (x, z) => this.suelo(x, z)); this.cercos.alistar = this.chunks.alistar;
    this.arroyos = new Arroyos(puestos).armar(altura, escalon, ruido, BRUMA, LUZ, __VERSION__); this.nuevosSuelos();
    this.carteles = new Carteles(carteles, (x, z) => altura(x, z) + escalon(x, z), __VERSION__, ed.carteles);
    this.hitos = crearHitos(indice.hitos, granito); this.singulares = crearSingulares(indice.estaciones, altura, granito, casas);
    this.escena.add(this.terreno.grupo, this.chunks.grupo, this.cercos.grupo, this.propias.grupo, this.mudados.grupo, this.pegados.grupo, this.sendas.grupo, this.rutas.grupo, this.hitos, this.singulares.grupo, this.arroyos.grupo, this.carteles.grupo, crearCielo(ruido), crearAgua(mundo.lagos, ruido, relieve, satelite).grupo, this.camara);
    this.motor.entorno.relieve = relieve; this.motor.entorno.techos = () => [this.terreno.grupo, this.chunks.grupo, this.propias.grupo, this.mudados.grupo, this.hitos, this.singulares.grupo];
    // Lo que llega después
    pedidos.seguir(cargarLejos(__VERSION__)).then((b) => { this.chunks.ponerLejos(b); this.motor.sombrasViejas(); }, console.warn);
    this.conCasas = pedidos.seguir(Casas.cargar(dato('casas.bin'), altura, ed)).then((c) => { c.editar(this.ed); this.casas = c; this.escena.add(c.grupo); this.motor.sombrasViejas(); }, console.warn);
    pedidos.seguir(Arboles.cargar(relieve, escalon, satelite, __VERSION__, (x, z) => this.arroyos.enHueco(x, z) || this.propias.ocupa(x, z) || this.mudados.ocupa(x, z) || pisado(this.ed.caminos ?? [], x, -z), true, this.capa, true, this.ribera())).then((a) => {
      this.arboles = a; a.ponerRibera(this.ribera()); a.editar(this.capa, []); this.escena.add(a.grupo); this.motor.bosque = a.grupo; this.motor.soloSombra.push(a.sombras); this.motor.entorno.copas = (...c) => a.copas(...c);
    }, console.warn);
  }

  /** Las calles como vinieron, de a una cuadra. */
  cuadras!: Cuadras; private rutas!: Rutas; private datosRutas!: DatosRutas; private vino!: DatosMundo; private manzanas!: Manzanas; private callesDe?: CallesCambiadas;
  private ribera() { return new Ribera(conCaminos(this.datos, this.ed.caminos ?? []), this.arroyos.d.cauces, this.relieve); }
  private nuevosSuelos() { this.suelos = new Suelos(this.datos, this.enManzana, (x, z) => this.arroyos.enHueco(x, z), (x, z) => (this.propias.en(x, z, 0.15) ?? this.mudados.en(x, z, 0.15) ?? this.chunks.edificioEn(x, z, 0.15) ?? this.casas?.en(x, z, 0.15))?.id ?? null); }
  /** Baja lo que hay alrededor de una cuadra, para poder medirla. */
  async traerCuadra(c: Pick<Cuadra, 'puntos'>) { const { lado, esquina: [ex, ey] } = this.indice; await Promise.all([...new Set(c.puntos.flatMap(([x, y]) => [-25, 25].flatMap((u) => [-25, 25].map((v) => `${Math.floor((x + u - ex) / lado)}_${Math.floor((ey - y - v) / lado)}`))))].filter((k) => k in this.indice.chunks).map(async (k) => { const d = await this.crudo(k); this.crudosYa.set(k, d); })); await this.conCasas; }
  /** Si en un lugar (x, z) hay baldosa como vino del mapa, de la que está en ese rectángulo. */
  private baldosasCerca(x0: number, x1: number, y0: number, y1: number): (x: number, z: number) => boolean {
    const l: number[][] = []; for (const { origen: [ox, oy], veredas } of this.crudosYa.values()) for (const s of veredas) for (const v of [s.v, s.tapa ?? []]) for (let i = 0; i < v.length; i += 9) { const t = [v[i] + ox, v[i + 1] + oy, v[i + 3] + ox, v[i + 4] + oy, v[i + 6] + ox, v[i + 7] + oy]; if (Math.min(t[0], t[2], t[4]) < x1 && Math.max(t[0], t[2], t[4]) > x0 && Math.min(t[1], t[3], t[5]) < y1 && Math.max(t[1], t[3], t[5]) > y0) l.push(t); }
    return (x, z) => l.some((t) => dentroDe([t], x, -z));
  }
  /** Si en un lugar (x, z) hay un edificio, de los que están en ese rectángulo. */
  private edificiosCerca(x0: number, x1: number, y0: number, y1: number): (x: number, z: number) => boolean {
    const cerca: { o: Lugar; a: number[][] }[] = [];
    for (const { origen, edificios } of this.crudosYa.values()) for (const e of edificios) { const r = e.anillos[0], x = r[0] + origen[0], y = r[1] + origen[1], q = this.ed.edificios[e.id]?.cambios; if (x > x0 - 60 && x < x1 + 60 && y > y0 - 60 && y < y1 + 60 && !q?.lugar && !q?.fuera) cerca.push({ o: origen, a: e.anillos }); }
    return (x, z) => cerca.some(({ o, a }) => dentroDe(a, x - o[0], -z - o[1])) || !!(this.propias.en(x, z, 0.2) ?? this.mudados.en(x, z, 0.2) ?? this.casas?.en(x, z, 0.2));
  }
  private ejes?: Lugar[][];
  /** Cómo venía una cuadra y cuánto se puede ensanchar. */
  medirCuadra(c: Cuadra): Medida {
    const xs = c.puntos.map((p) => p[0]), ys = c.puntos.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...xs) - 16, Math.max(...xs) + 16, Math.min(...ys) - 16, Math.max(...ys) + 16];
    return medir(c, { ruta: ([x, y]) => (this.ejes ??= this.datosRutas.tramos.map(({ p }) => { const r = recorrer(p), l: Lugar[] = []; for (let s = 0; s < r.largo; s += 2) { const [a, b] = r.en(s); l.push([a, b]); } return l; })).some((l) => l.some(([a, b]) => Math.hypot(a - x, b - y) < 3)), manzana: (x, z) => this.manzanas.escalon(x, z) > 0, hormigon: this.indice.hormigon, puente: (p) => this.enPuente(p) || this.arroyos.enHueco(p[0], -p[1]),
      edificio: this.edificiosCerca(x0, x1, y0, y1), baldosa: this.baldosasCerca(x0, x1, y0, y1) });
  }

  /** Pone las casas propias y nivela el suelo. Hay que hacerlo antes de rearmar lo que se apoya en él. */
  private ponerCasas(ed: Ediciones): boolean {
    const l = planosDe(ed), A = new Set(this.planosMudados), B = new Set(l), tocados = [...this.propias.editar(ed.casas ?? []), ...[...A, ...B].filter((p) => A.has(p) !== B.has(p))]; this.planosMudados = l; if (!tocados.length) return false; const antes = new Set(tocados.flatMap((p) => celdasDe(this.relieve, p)));
    this.relieve.aplanar([...this.propias.planos, ...l]); this.terreno.caminos.rehacer(antes); this.terreno.rampas.rehacer(); this.motor?.sombrasViejas(); return true;
  }
  /** Pinta los caminos propios y corta la ladera con ellos. Devuelve si se movió el suelo. Va antes que las casas, que se apoyan encima. */
  private ponerCaminos(ed: Ediciones): boolean {
    const l = ed.caminos ?? [], otras = ed.calles !== this.callesDe, rios = ed.cauces !== this.riosDe.cauces || ed.arroyos !== this.riosDe.arroyos, iguales = l.length === this.caminos.length && l.every((c, i) => c === this.caminos[i]); if (iguales && !otras && !rios) return false; this.caminos = l; const { relieve } = this; let puesto = this.puesto ??= conIndice(this.indice, ed.calles);
    if (otras || rios) this.datos = conRios(conCalles(this.vino, ed.calles), ed); if (rios || ed.arroyos?.length) this.arroyos?.cambiar(conOrillas(conArroyos(this.arroyosCrudos, ed, conCaminos(this.datos, l), this.alto), conCaminos(this.datos, l).vias, this.indice.manzanas, this.ocupado, this.alto)); if (rios) { this.riosDe = ed; this.nuevosSuelos(); }
    if (otras) { this.callesDe = ed.calles; puesto = this.puesto = conIndice(this.indice, ed.calles); this.chunks.ponerManzanas(puesto); this.nuevosSuelos(); }
    this.vias.cambiar(conCaminos(this.datos, l).vias, [...this.tableros, ...pisosDe(ed.calles), ...l.flatMap(losas)], puesto.hormigon, rutasPartidas(this.vino, this.datosRutas, ed.calles), { rios: this.datos.rios, ...(this.arroyos ? { cauces: this.arroyos.d.huecos } : {}) }); if (iguales) return true; this.rutas?.apoyar(); // un camino que cruza corta las líneas y el alambrado
    const antes = this.propiosCortes; if (antes.length) relieve.cortar(this.cortes);
    const ahora = this.propiosCortes = cortesDe(l, relieve, this.datos.vias); if (ahora.length) relieve.cortar({ tramos: [...this.cortes.tramos, ...ahora] }); if (!antes.length && !ahora.length) return false;
    const tocadas = new Set<number>(); new Cortes(relieve, { tramos: [...antes, ...ahora] }).cual.forEach((c, k) => { if (c) tocadas.add(k); }); this.terreno.caminos.rehacer(tocadas); this.terreno.rampas.rehacer(); this.propias.apoyar(); this.mudados.apoyar(); return true;
  }
  /** Metros a la casa o la manzana más cercana, a lo largo de un camino: hasta dónde puede llegar su talud. */
  libre(c: CaminoPropio, cada: number): number[] {
    return curva({ ...c, puntos: c.puntos }, 0.5).reduce<{ l: [number, number][]; s: number; de: number[] | null }>((q, p) => { q.s += q.de ? Math.hypot(p[0] - q.de[0], p[1] - q.de[1]) : 0; q.de = p; if (q.s >= q.l.length * cada) q.l.push([p[0], p[1]]); return q; }, { l: [], s: 0, de: null }).l.map(([x, y]) => {
      for (let r = 0; r < 24; r += 2) for (let i = 0, n = r ? 12 : 1; i < n; i++) { const a = (i / n) * Math.PI * 2, u = x + Math.cos(a) * r, v = -y - Math.sin(a) * r; if (this.enManzana(u, v) || this.hayEdificio(u, v)) return r; } return 24;
    });
  }
  private riosDe: Pick<Ediciones, 'cauces' | 'arroyos'> = {}; private arroyosCrudos!: DatosArroyos; /** Los arroyos como vinieron, de un puente al siguiente. */ tramos!: Tramos;
  /** La altura del terreno sin cortes ni rampas, en (este, norte). */
  readonly alto = (x: number, y: number) => this.relieve.base(x, -y);
  /** Los cauces como están, sin uno de los dibujados. */
  cauces(salvo = '') { return this.arroyos.d.cauces.filter((c) => c.nombre !== `propio ${salvo}`); }
  armado(a: ArroyoPropio) { return armarArroyo(a, this.cauces(a.id), conCaminos(this.datos, this.caminos), this.alto); }
  /** Por qué no se puede poner un arroyo así, o nada. */
  fallaArroyo(a: ArroyoPropio) { return fallaArroyo(a, this.cauces(a.id), conCaminos(this.datos, this.caminos), this.alto); }
  /** Qué pisa un arroyo, para avisar. */
  reparosArroyo(a: ArroyoPropio) { return reparosArroyo(a, this.cauces(a.id), conCaminos(this.datos, this.caminos), this.alto, (x, y) => (this.hayEdificio(x, -y) ? 'casa' : this.enManzana(x, -y) ? 'manzana' : '')); }
  /** Si en un lugar hay una casa o una calle, cerca de esos puntos. Baja antes lo que falte. */
  async estorbos(puntos: Lugar[], aire: number): Promise<(x: number, y: number) => boolean> {
    await this.traerCuadra({ puntos }); const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...xs) - aire, Math.max(...xs) + aire, Math.min(...ys) - aire, Math.max(...ys) + aire], casas = this.edificiosCerca(x0, x1, y0, y1);
    const calles = conCaminos(this.datos, this.caminos).vias.filter((v) => v[0] < 2 && v[1] >= 2.5).flatMap(([, w, , p]) => { const l: number[][] = []; for (let i = 0; i + 3 < p.length; i += 2) if (Math.min(p[i], p[i + 2]) < x1 + w && Math.max(p[i], p[i + 2]) > x0 - w && Math.min(p[i + 1], p[i + 3]) < y1 + w && Math.max(p[i + 1], p[i + 3]) > y0 - w) l.push([p[i], p[i + 1], p[i + 2], p[i + 3], w / 2 + 1.5]); return l; });
    return (x, y) => calles.some(([a, b, c, d, w]) => { const m = w + (this.enManzana(x, -y) ? 2 : 0); if (Math.min(a, c) > x + m || Math.max(a, c) < x - m || Math.min(b, d) > y + m || Math.max(b, d) < y - m) return false; const u = c - a, v = d - b, t = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return Math.hypot(a + u * t - x, b + v * t - y) < m; }) || casas(x, -y);
  }
  private puesto?: IndiceChunks;
  private hayEdificio(x: number, z: number) { return !!(this.propias.en(x, z, 0.5) ?? this.mudados.en(x, z, 0.5) ?? this.chunks.edificioEn(x, z, 0.5) ?? this.casas?.en(x, z, 0.5)); }
  private planosMudados: Plano[] = [];
  /** Pone los edificios movidos o agrandados, y vacía de lejos el lugar que dejaron. */
  private async mudar(ed: Ediciones) { this.chunks.vaciar(mudanzas(ed).flatMap((m) => (m.era ? [m.era] : []))); await this.mudados.editar(ed); this.motor?.sombrasViejas(); }
  private conCasas: Promise<void> = Promise.resolve();
  private enManzana = (x: number, z: number) => this.chunks.escalon(x, z) > 0;
  /** Los lados de un edificio donde puede ir algo, primero los que dan a la calle. */
  lados(e: Edificio, origen: Lugar): { lado: number; largo: number; calle: boolean; en: Lugar; afuera: Lugar }[] {
    const calle = new Set(frentes(e, origen, this.enManzana).filter((f) => f.calle).map((f) => f.lado)), l: ReturnType<Mundo['lados']> = []; let k = 0;
    for (const r of e.anillos) for (let i = 0; i < r.length; i += 2, k++) {
      const j = (i + 2) % r.length, u = r[j] - r[i], v = r[j + 1] - r[i + 1], largo = Math.hypot(u, v); if (!e.caras[k] || largo < 2.4) continue;
      l.push({ lado: k, largo, calle: calle.has(k), en: [r[i] + u / 2 + origen[0], r[i + 1] + v / 2 + origen[1]], afuera: [v / largo, -u / largo] });
    }
    return l.sort((a, b) => +b.calle - +a.calle || b.largo - a.largo);
  }
  /** Con las flechas a la calle, para dónde va la más cercana; sin eso, norte-sur. Null si no hay calle cerca. */
  aLaCalle = true;
  rumbo(p: Lugar): number | null { return this.aLaCalle ? this.cuadras.rumbo(p) : 0; }
  /** Para dónde corre la vereda de un lugar, en radianes, o null si no hay una donde entre un cuadrado de tierra. */
  vereda(p: Lugar): number | null {
    const [x, y] = this.capa.correr.vuelta(p);
    for (const [k, { origen: [ox, oy], veredas }] of this.crudosYa) {
      const { lado } = this.indice, a = x - ox, b = y - oy; if (!k || a < -lado || a > 2 * lado || b > lado || b < -2 * lado) continue;
      for (const s of veredas) if (conCuadrados(s.id)) for (const v of [s.v, s.tapa ?? []]) for (let i = 0; i < v.length; i += 9) if (dentroDe([[v[i], v[i + 1], v[i + 3], v[i + 4], v[i + 6], v[i + 7]]], a, b)) return Math.round(Math.atan2(s.eje[1], s.eje[0]) * 1000) / 1000;
    }
    return null;
  }
  /** La vereda con baldosas que hay en un lugar. `en`: el medio de su cuadrado, para volver a encontrarla. */
  veredaEn(p: Lugar): { id: string; en: Lugar; origen: Lugar; v: number[] } | null {
    const [x, y] = this.capa.correr.vuelta(p);
    for (const [k, { origen, veredas }] of this.crudosYa) {
      const { lado } = this.indice, [ox, oy] = origen, a = x - ox, b = y - oy; if (!k || a < -lado || a > 2 * lado || b > lado || b < -2 * lado) continue;
      for (const s of veredas) for (const v of [s.v, s.tapa ?? []]) for (let i = 0; i < v.length; i += 9) if (dentroDe([[v[i], v[i + 1], v[i + 3], v[i + 4], v[i + 6], v[i + 7]]], a, b)) return { id: s.id, en: [ox + lado / 2, oy - lado / 2], origen: origen as Lugar, v: s.v.length ? s.v.map((_, i, l) => (i % 3 === 2 ? l[i] : this.capa.correr.ir([l[i - (i % 3)] + ox, l[i - (i % 3) + 1] + oy])[i % 3] - (i % 3 ? oy : ox))) : s.v };
    }
    return null;
  }
  /** Las sendas del mapa que hay cerca, como vinieron. Una puede estar partida entre dos cuadrados. */
  private sendasVinieron: { n: number; l: Pintada[] } = { n: -1, l: [] };
  /** Lo pintado en la calle en un lugar: una marca del editor o una senda del mapa, donde la dejó su calle. */
  marcaEn(p: Lugar): Marca | null {
    const l = this.ed.marcas ?? [], ya = l.find((m) => m.a && sobreMarca(m.a, p)); if (ya) return ya; if (this.sendasVinieron.n !== this.crudosYa.size) this.sendasVinieron = { n: this.crudosYa.size, l: sendasDe([...this.crudosYa.values()]) };
    const q = this.capa.correr.vuelta(p), s = this.sendasVinieron.l.find((s) => sobreMarca(s, q) && !l.some((m) => m.de && esLaMisma(s, m.de))); if (!s) return null; const [x, y] = this.capa.correr.ir(s.en); return { id: crypto.randomUUID().slice(0, 8), tipo: 'senda', de: huellaDeSenda(s), a: { ...s, en: [Math.round(x * 100) / 100, Math.round(y * 100) / 100] } };
  }
  /** Los carteles de esquina que se ven desde un lugar, como quedaron. Uno del mapa sale con un `id` nuevo. */
  esquinasCerca(x: number, z: number): CartelEsquina[] { return this.carteles.todos.filter(({ e }) => Math.hypot(e.en[0] - x, -e.en[1] - z) < 170).map(({ e, cambio }) => cambio ?? { id: crypto.randomUUID().slice(0, 8), de: e.en, a: e }); }
  /** Cómo se llamaba el cartel del mapa que cambió o se borró. */
  cartelDe(c: CartelEsquina): string { return nombreDeEsquina(c.a ?? this.carteles?.vienen.find((e) => originales([e], [c]).size)); }
  /** Los nombres de calle que usan los carteles. */
  get nombresDeCalle(): string[] { return [...new Set(this.carteles.vienen.flatMap((e) => e.tablas.map((t) => t.nombre)))].sort((a, b) => a.localeCompare(b, 'es')); }
  /** Por dónde pasa una vereda, o null si su cuadrado no está cargado. */
  lugarDeVereda(id: string): Lugar | null { for (const { origen, veredas } of this.crudosYa.values()) { const s = veredas.find((q) => q.id === id), i = s && Math.floor(s.v.length / 18) * 9; if (s && s.v.length) return [s.v[i!] + origen[0], s.v[i! + 1] + origen[1]]; } return null; }
  /** Un edificio con los cambios de `ed`, aunque en el mapa se esté viendo otra cosa. Null si su cuadrado no está cargado. */
  segun(ed: Ediciones, id: string): Edificio | null {
    const c = ed.edificios[id], suyo = c?.copia ?? id; for (const d of this.crudosYa.values()) { const e = d.edificios.find((q) => q.id === suyo); if (e) return { ...(c ? aplicarEdificio(e, c.cambios, d.origen as Lugar, this.enManzana) : e), id }; } return null;
  }
  /** El cuadrado de tierra que hay al pie de un árbol. */
  pieDe([x, y]: Lugar): PieHallado | null {
    let mejor: Objeto | null = null, d = 0.9;
    for (const [k] of this.chunks.armados) for (const o of this.objetos(k)) if (o.tipo === 'alcorque') { const q = Math.hypot(o.en[0] - x, o.en[1] - y); if (q < d) { d = q; mejor = o; } }
    if (!mejor) return null; if (mejor.cosa) { const { a, ...base } = mejor.cosa; return { base, a: a! }; }
    const { en, puesto: [, , giro, escala, datos] } = mejor, cien = (q: Lugar): Lugar => [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100], de = cien(mejor.de ?? en); return { base: { id: crypto.randomUUID().slice(0, 8), clase: 'objeto', tipo: 'alcorque', capa: 'arbolado', de }, a: { en: cien(en), giro, escala, ...(datos ? { datos } : {}) } };
  }
  /** Todos los cuadrados del pueblo, con sus objetos como quedaron. Baja los que falten. */
  async todo(): Promise<{ k: string; d: DatosChunk; objetos: Objeto[] }[]> {
    const l = await Promise.all(Object.keys(this.indice.chunks).map(async (k) => [k, await this.crudo(k)] as const)); return l.map(([k, d]) => ({ k, d, objetos: this.capa.objetos(k, d).lista }));
  }

  /** Qué no puede pisar el cerco de un edificio. */
  pisa(casa: string | undefined, cercos: readonly Cerco[]) { for (const [k, d] of this.crudosYa) this.suelos.sumar(k, correrPiso(d, this.capa.correr, this.indice.lado, (x, z) => this.relieve.base(x, z))); const q = this.suelos.para(casa, cercos), l = this.ed.caminos ?? []; return l.length ? (x: number, y: number) => q(x, y) || (pisado(l, x, y, 0.3) ? 'calle' as const : '' as const) : q; }
  /** Si ahí sube la rampa de un puente, o casi. */
  enPuente([x, y]: Lugar) { return hastaRampa(this.relieve.rampas?.lista ?? [], x, -y) < 1; }
  /** En qué manzana cae un lugar, o -1. */
  manzanaDe([x, y]: Lugar) { return this.indice.manzanas.findIndex((m) => dentroDe([m], x, y)); }
  /** Si el edificio ya venía con un cerco del mapa. */
  traiaCerco(id: string) { for (const d of this.crudosYa.values()) { const e = d.edificios.find((q) => q.id === id); if (e) return !!(e.cerco || e.detalle?.cerco); } return false; }

  private nuevaCapa(ed: Ediciones) { return new Capa(ed, this.indice, this.enManzana, (x, z) => this.relieve.base(x, z)); }
  /** Un cuadrado como vino del mapa, sin cambios. */
  crudo(k: string): Promise<DatosChunk> {
    let p = this.crudos.get(k); if (!p) { this.crudos.set(k, (p = bajarChunk(k, this.indice.chunks[k].huella))); p.catch(() => this.crudos.delete(k)); }
    return p;
  }
  /** Los objetos de un cuadrado armado, como quedaron. */
  objetos(k: string): Objeto[] {
    const d = this.crudosYa.get(k); if (!d) { void this.crudo(k).then((q) => this.crudosYa.set(k, q)); return []; }
    if (this.listas.capa !== this.capa) this.listas = { capa: this.capa, l: new Map() };
    let l = this.listas.l.get(k); if (!l) this.listas.l.set(k, (l = this.capa.objetos(k, d).lista)); return l;
  }
  private listas: { capa?: Capa; l: Map<string, Objeto[]> } = { l: new Map() };
  private crudosYa = new Map<string, DatosChunk>();
  /** Muestra otro estado de las ediciones: rearma solo lo que cambió. */
  async mostrar(ed: Ediciones) {
    const { cuadrados, arboles } = diferencias(this.ed, ed, this.capa); this.ed = ed; const capa = this.capa = this.nuevaCapa(ed);
    const { riosDe: rioAntes } = this, cortado = this.ponerCaminos(ed), movido = this.ponerCasas(ed) || cortado, mudan = this.mudar(ed); this.carteles.editar(ed.carteles); this.casas?.editar(ed); this.cercos.editar(ed.cercos ?? []); if (movido) { this.sendas.apoyar(); this.rutas.apoyar(); } this.sendas.editar(ed.caminos ?? []); if (cortado) this.cercos.apoyar(); if (this.riosDe !== rioAntes) { this.arboles?.ponerRibera(this.ribera()); arboles.push(...cambiados(rioAntes, ed)); } if (arboles.length) this.arboles?.editar(capa, arboles);
    await Promise.all([...cuadrados].map(async (k) => {
      const d = this.crudosYa.get(k) ?? await this.crudo(k); this.crudosYa.set(k, d);
      if (this.capa === capa) this.chunks.renovar(k, this.relieve.piso(capa.chunk(k, d)), movido); // si mientras tanto hubo otro cambio, ese ya se ocupa
    }));
    await mudan; if (this.ed === ed) this.pegados.editar(ed); this.motor.sombrasViejas();
  }

  /** Los cambios que no encuentran su edificio, objeto o árbol en los datos de ahora. */
  async sinDuenio(ed: Ediciones): Promise<Set<string>> {
    const falta = new Set<string>(), capa = this.nuevaCapa(ed), { lado, esquina: [ex, ey] } = this.indice, alrededor = (en: Lugar) => {
      const i = Math.floor((en[0] - ex) / lado), j = Math.floor((ey - en[1]) / lado); return VECINOS.map(([u, v]) => `${i + u}_${j + v}`).filter((k) => k in this.indice.chunks); };
    if (Object.keys(ed.edificios).length) await this.conCasas;
    for (const [clave, { en, cambios, copia }] of Object.entries(ed.edificios)) {
      const id = copia ?? clave;
      let e: Edificio | undefined; for (const k of alrededor(en)) if ((e = (await this.crudo(k)).edificios.find((q) => q.id === id))) break;
      if (e ? cambios.frentes && cambios.frentes.lados !== ladosDe(e) : this.casas && !this.casas.cruda(id)) falta.add(clave); // sin `casas` todavía no se sabe
    }
    for (const c of ed.cercos ?? []) if (c.casa && !ed.casas?.some((q) => q.id === c.casa)) {
      let esta = false; for (const k of alrededor(c.en!)) if ((await this.crudo(k)).edificios.some((q) => q.id === c.casa)) { esta = true; break; }
      if (!esta) { await this.conCasas; if (this.casas && !this.casas.cruda(c.casa)) falta.add(c.id); }
    }
    for (const m of ed.marcas ?? []) if (m.de && !sendasDe(await Promise.all([...new Set(alrededor(m.de.en))].map((k) => this.crudo(k)))).some((s) => esLaMisma(s, m.de!))) falta.add(m.id);
    const cartelesDe = new Set([...originales(this.carteles.vienen, ed.carteles ?? []).values()]); for (const c of ed.carteles ?? []) if (c.de && !cartelesDe.has(c)) falta.add(c.id);
    for (const [id, { en }] of Object.entries(ed.veredas ?? {})) if (!(await this.crudo(capa.cuadradoDe(en))).veredas.some((v) => v.id === id)) falta.add(id);
    for (const [id, c] of Object.entries(ed.cauces ?? {})) if (!this.tramos.sigue(c)) falta.add(id);
    for (const [id, c] of Object.entries(ed.calles ?? {})) { const n = c.puntos.length >> 1, [a, b] = [c.puntos[n - 1], c.puntos[n]]; if (this.cuadras.en([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])?.clave !== id) falta.add(id); } // el mapa cambió la calle
    for (const p of ed.pegados ?? []) { const o = await this.buscarObra(p.casa, p.en); if (o === null || o && !panoDe(o, p)) falta.add(p.id); }
    const objetos = ed.cosas.filter((c) => c.clase === 'objeto' && c.de), arboles = ed.cosas.filter((c) => c.clase === 'arbol' && c.de), hallados = new Set<string>();
    for (const k of new Set(objetos.flatMap((c) => alrededor(c.de!)))) for (const id of capa.objetos(k, await this.crudo(k)).hallados) hallados.add(id);
    if (arboles.length) {
      const ia = this.iarboles ??= await leerJson(dato('arboles/indice.json')) as IndiceArboles, { x0, z0 } = this.relieve;
      const claves = new Set(arboles.flatMap(({ de }) => [-1.5, 0, 1.5].flatMap((u) => [-1.5, 0, 1.5].map((v) => `${Math.floor((de![0] + u - x0) / ia.lado)}_${Math.floor((v - de![1] - z0) / ia.lado)}`))));
      for (const k of claves) if (k in ia.teselas) {
        const [i, j] = k.split('_').map(Number), a = leerTesela(await inflar(await traer(dato(`arboles/${k}.bin`))), ia.lado, ia.celda);
        for (const c of capa.arboles(a, ia.tipos, x0 + i * ia.lado, z0 + j * ia.lado, ia.lado, () => false, k)?.quitar.values() ?? []) hallados.add(c.id);
      }
    }
    for (const c of [...objetos, ...arboles]) if (!hallados.has(c.id)) falta.add(c.id);
    return falta;
  }
  async edificioCrudo(id: string, en: Lugar): Promise<Edificio | undefined> { return (await this.crudo(this.capa.cuadradoDe(en))).edificios.find((e) => e.id === id); }
  /** Un edificio como vino del mapa, con el origen de su cuadrado. `en`: dónde estaba. */
  async crudoDe(id: string, en: Lugar) { const d = await this.crudo(this.capa.cuadradoDe(en)), e = d.edificios.find((q) => q.id === id); return e ? { e, origen: d.origen as Lugar } : null; }
  suelo(x: number, z: number) { return this.relieve.altura(x, z) + this.chunks.escalon(x, z); }
  private caida = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  /** Lo que hay debajo para apoyar algo: el piso, o una escalera o terraza de los edificios hechos a mano que no pase de 1,2 m. */
  apoyo(x: number, z: number) {
    const s = this.suelo(x, z); this.caida.camera = this.camara; this.caida.ray.origin.set(x, s + 1.2, z);
    return Math.max(s, this.caida.intersectObjects([this.hitos, this.singulares.grupo], true).find((q) => (q.object as T.Mesh).isMesh)?.point.y ?? s);
  }

  /** Con la vista isométrica, dónde estaría la cámara normal que ve lo mismo: de ahí se decide qué va con detalle. */
  ojo: T.Vector3 | null = null; estira = 1;
  medir(ancho: number, alto: number) { this.render.setSize(ancho, alto, false); this.camara.aspect = ancho / alto; this.camara.updateProjectionMatrix(); }
  /** Lo que falta bajar o armar: mientras haya algo, se sigue dibujando. */
  get faltan() { return this.pegados.faltan + this.chunks.faltan + (this.arboles?.faltan ?? 0) + cola.faltan + this.portero.faltan + pedidos.faltan + imagenes.faltan + this.vias.faltan + this.vias.pintando + this.motor.porHacer; }
  dibujar() {
    const { camara, motor } = this, c = this.ojo ?? camara.position, alto = Math.max(0, c.y - this.suelo(c.x, c.z));
    this.portero.empezar(motor.sello); cola.empezar(8);
    const cercano = Math.min(4, Math.max(0.15, alto * 0.08)); if (Math.abs(cercano - camara.near) > camara.near * 0.05) { camara.near = cercano; camara.updateProjectionMatrix(); }
    camara.updateMatrixWorld(); motor.nublar(1); this.vias.seguir(c.x, c.z, alto); this.sendas.actualizar(c); if (this.rutas.actualizar(c)) motor.sombrasViejas(); this.pegados.actualizar(c.x, c.z); this.terreno.actualizar(c);
    const mira = camara.getWorldDirection(new T.Vector3());
    if (this.chunks.actualizar(c, c, mira)) motor.sombrasViejas(); if (this.cercos.actualizar(c.x, c.z)) motor.sombrasViejas();
    for (const h of this.hitos.children) acercar(h, h.position.distanceTo(c) < CERCA + 25);
    this.singulares.actualizar(c, true); this.carteles.actualizar(c.x, c.z, alto); this.arroyos.actualizar(c, 0, __VERSION__);
    motor.seguir(c.x, this.suelo(c.x, c.z), c.z, alto);
    if (this.arboles?.actualizar(c)) motor.sombrasViejas(); this.arboles?.recortar(camara);
    if (this.arboles) this.arboles.grupo.visible = !this.foco;
    for (const o of this.enfocados) o.layers.disable(CAPA_FOCO); this.enfocados = [];
    for (const g of this.foco?.() ?? []) g.traverse((o) => { o.layers.enable(CAPA_FOCO); this.enfocados.push(o); });
    motor.dibujar(this.escena, camara, alto);
    if (this.foco) this.destacar();
    const { render } = this, limpia = render.autoClear; render.autoClear = false; render.setRenderTarget(null); render.clearDepth(); render.render(this.encima, camara); render.autoClear = limpia;
    cola.empezar(8); this.portero.seguir(); cola.correr();
  }
  /** El velo sobre lo ya dibujado, y encima lo enfocado, con las mismas luces. */
  private destacar() {
    if (!this.velo) {
      const escena = new T.Scene(), velo = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ color: 0x0d1a24, transparent: true, opacity: 0.66, depthTest: false, depthWrite: false, toneMapped: false }));
      velo.frustumCulled = false; escena.add(velo); this.velo = { escena, camara: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
      for (const o of this.escena.children) if ((o as T.Light).isLight) o.layers.enable(CAPA_FOCO);
    }
    const { render, camara } = this, limpia = render.autoClear, capas = camara.layers.mask; render.autoClear = false; render.setRenderTarget(null);
    render.render(this.velo.escena, this.velo.camara); render.clearDepth(); camara.layers.set(CAPA_FOCO); render.render(this.escena, camara); camara.layers.mask = capas; render.autoClear = limpia;
  }
}

/** Un lugar de cada arroyo que cambió, para replantar sus orillas. */
function cambiados(a: Pick<Ediciones, 'cauces' | 'arroyos'>, b: Pick<Ediciones, 'cauces' | 'arroyos'>): Lugar[] {
  const l: Lugar[] = [], cada = (p: readonly (readonly number[])[]) => p.filter((_, i) => i % 40 === 0 || i === p.length - 1).map((q): Lugar => [q[0], q[1]]);
  for (const k of new Set([...Object.keys(a.cauces ?? {}), ...Object.keys(b.cauces ?? {})])) { const u = a.cauces?.[k], v = b.cauces?.[k]; if (u !== v) l.push(...cada((v ?? u)!.eje)); }
  const A = a.arroyos ?? [], B = b.arroyos ?? []; for (const q of [...A.filter((x) => !B.includes(x)), ...B.filter((x) => !A.includes(x))]) l.push(...q.puntos.map((p): Lugar => [p[0], p[1]])); return l;
}
