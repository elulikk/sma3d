import * as T from 'three';
import { Arboles, leerTesela, type IndiceArboles } from '../src/arboles';
import { crearAgua, crearCielo, BRUMA, LUZ } from '../src/ambiente';
import { Arroyos, type DatosArroyos } from '../src/arroyo';
import { Carteles, type DatosCarteles } from '../src/carteles';
import { Casas } from '../src/casas';
import { MaterialesSuelo, type CatalogoVeredas } from '../src/centro';
import { Chunks, bajarChunk, cargarLejos, type DatosChunk, type IndiceChunks } from '../src/chunks';
import type { DatosCaminos } from '../src/caminos';
import { cola, pedidos, traer } from '../src/cola';
import { Capa, type Ediciones, type Lugar, type Objeto } from '../src/ediciones';
import { MaterialesEdificios, type CatalogoEdificios, type Edificio } from '../src/edificios';
import { crearHitos } from '../src/hitos';
import { CERCA, acercar, usarRelieve } from '../src/normales';
import { cargarGranito } from '../src/piezas';
import { abrirAparte, imagenes, ponerPortero } from '../src/portero';
import { Relieve, abrirAlturas, type Mundo as DatosMundo } from '../src/relieve';
import { Motor, calidadRender, efectosRender } from '../src/render';
import { cargarRipio } from '../src/ripio';
import { crearSingulares } from '../src/singulares';
import { Terreno, texturaRuido } from '../src/terreno';
import { Vias } from '../src/vias';
import { diferencias } from './historia';

declare const __VERSION__: string;
const dato = (n: string) => `./datos/${n}?v=${__VERSION__}`, VECINOS = [0, -1, 1].flatMap((i) => [0, -1, 1].map((j) => [i, j]));
const inflar = async (b: Blob) => new Uint8Array(await new Response(b.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
const leerJson = async (u: string) => JSON.parse(await (await traer(u)).text());

/**
 * El pueblo tal como lo dibuja el juego, con los mismos módulos, sin lo que acá molesta o no hace falta: pasto, matas, pájaros, clima y jugador.
 * `encima` se dibuja al final y tapa todo: la selección y los tiradores.
 */
export class Mundo {
  readonly escena = new T.Scene(); readonly encima = new T.Scene(); readonly camara = new T.PerspectiveCamera(60, 1, 0.3, 60000);
  render!: T.WebGLRenderer; relieve!: Relieve; chunks!: Chunks; capa!: Capa; indice!: IndiceChunks; catalogo!: CatalogoEdificios; arboles?: Arboles; casas?: Casas;
  private motor!: Motor; private portero!: ReturnType<typeof ponerPortero>; private terreno!: Terreno; private vias!: Vias; private arroyos!: Arroyos; private carteles!: Carteles; private hitos!: T.Group; private singulares!: ReturnType<typeof crearSingulares>;
  private crudos = new Map<string, Promise<DatosChunk>>(); private ed!: Ediciones; private iarboles?: IndiceArboles;

  async abrir(lienzo: HTMLCanvasElement, ed: Ediciones, avance: (t: string) => void) {
    this.ed = ed; abrirAparte(); avance('Bajando el terreno y el pueblo…');
    const [z, foto, mundo, indice, veredas, edificios, carteles, arroyos, caminos] = await Promise.all([traer(dato('terreno.z')).then(inflar), traer(dato('satelite.jpg')).then((b) => createImageBitmap(b)),
      ...[dato('mundo.json'), dato('chunks/indice.json'), `./texturas/veredas.json?v=${__VERSION__}`, `./texturas/edificios.json?v=${__VERSION__}`, dato('carteles.json'), dato('arroyos.json'), dato('caminos.json')].map(leerJson)]) as
      [Uint8Array, ImageBitmap, DatosMundo, IndiceChunks, CatalogoVeredas, CatalogoEdificios, DatosCarteles, DatosArroyos, DatosCaminos];
    avance('Armando cerros y calles…'); this.indice = indice; this.catalogo = edificios;
    const render = this.render = new T.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
    render.toneMapping = T.ACESFilmicToneMapping; render.toneMappingExposure = 1.05; render.setPixelRatio(Math.min(devicePixelRatio, 1.5)); this.camara.rotation.order = 'YXZ';
    this.portero = ponerPortero(render, this.escena, this.camara, () => this.motor.destino); this.motor = new Motor(render, this.escena); this.portero.alSombrear = () => this.motor.sombrasViejas();
    calidadRender('media'); efectosRender({ nubes: false, oclusion: false }); usarRelieve(true);
    const relieve = this.relieve = new Relieve(abrirAlturas(z, mundo.n), mundo.n, mundo.paso, mundo.x0, mundo.y1), satelite = new T.CanvasTexture(foto); relieve.cortar(caminos);
    satelite.flipY = false; satelite.colorSpace = T.SRGBColorSpace; satelite.anisotropy = 8;
    const ruido = texturaRuido(), granito = cargarGranito(__VERSION__), ripio = cargarRipio(__VERSION__), altura = (x: number, z: number) => relieve.altura(x, z), escalon = (x: number, z: number) => this.chunks.escalon(x, z);
    this.vias = new Vias(mundo, indice.asfalto, indice.hormigon, arroyos.huecos, 8); this.terreno = new Terreno(relieve, satelite, this.vias, ripio); this.terreno.caminos.rehacer();
    this.capa = this.nuevaCapa(ed);
    this.chunks = new Chunks(indice, null, new MaterialesSuelo(veredas, ruido, ripio, __VERSION__), new MaterialesEdificios(edificios, __VERSION__), granito, altura, async (k) => { const d = await this.crudo(k); this.crudosYa.set(k, d); return this.capa.chunk(k, d); });
    this.chunks.alistar = (g) => this.portero.preparar(g);
    this.arroyos = new Arroyos(arroyos).armar(altura, escalon, ruido, BRUMA, LUZ, __VERSION__); this.carteles = new Carteles(carteles, (x, z) => altura(x, z) + escalon(x, z), __VERSION__);
    this.hitos = crearHitos(indice.hitos, granito); this.singulares = crearSingulares(indice.estaciones, altura, granito);
    this.escena.add(this.terreno.grupo, this.chunks.grupo, this.hitos, this.singulares.grupo, this.arroyos.grupo, this.carteles.grupo, crearCielo(ruido), crearAgua(mundo.lagos, ruido, relieve, satelite).grupo, this.camara);
    this.motor.entorno.relieve = relieve; this.motor.entorno.techos = () => [this.terreno.grupo, this.chunks.grupo, this.hitos, this.singulares.grupo];
    // Lo que llega después
    pedidos.seguir(cargarLejos(__VERSION__)).then((b) => { this.chunks.ponerLejos(b); this.motor.sombrasViejas(); }, console.warn);
    pedidos.seguir(Casas.cargar(dato('casas.bin'), altura)).then((c) => { this.casas = c; this.escena.add(c.grupo); this.motor.sombrasViejas(); }, console.warn);
    pedidos.seguir(Arboles.cargar(relieve, escalon, satelite, __VERSION__, (x, z) => this.arroyos.enHueco(x, z), true, this.capa, true)).then((a) => {
      this.arboles = a; a.editar(this.capa, []); this.escena.add(a.grupo); this.motor.bosque = a.grupo; this.motor.soloSombra.push(a.sombras); this.motor.entorno.copas = (...c) => a.copas(...c);
    }, console.warn);
  }

  private nuevaCapa(ed: Ediciones) { return new Capa(ed, this.indice, (x, z) => this.chunks.escalon(x, z) > 0); }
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
    if (arboles.length) this.arboles?.editar(capa, arboles);
    await Promise.all([...cuadrados].map(async (k) => {
      const d = this.crudosYa.get(k) ?? await this.crudo(k); this.crudosYa.set(k, d);
      if (this.capa === capa) this.chunks.renovar(k, capa.chunk(k, d)); // si mientras tanto hubo otro cambio, ese ya se ocupa
    }));
    this.motor.sombrasViejas();
  }

  /** Los cambios que no encuentran su edificio, objeto o árbol en los datos de ahora. */
  async sinDuenio(ed: Ediciones): Promise<Set<string>> {
    const falta = new Set<string>(), capa = this.nuevaCapa(ed), { lado, esquina: [ex, ey] } = this.indice, alrededor = (en: Lugar) => {
      const i = Math.floor((en[0] - ex) / lado), j = Math.floor((ey - en[1]) / lado); return VECINOS.map(([u, v]) => `${i + u}_${j + v}`).filter((k) => k in this.indice.chunks); };
    for (const [id, { en }] of Object.entries(ed.edificios)) { let hay = false; for (const k of alrededor(en)) if ((await this.crudo(k)).edificios.some((e) => e.id === id)) { hay = true; break; } if (!hay) falta.add(id); }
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
  suelo(x: number, z: number) { return this.relieve.altura(x, z) + this.chunks.escalon(x, z); }

  medir(ancho: number, alto: number) { this.render.setSize(ancho, alto, false); this.camara.aspect = ancho / alto; this.camara.updateProjectionMatrix(); }
  /** Lo que falta bajar o armar: mientras haya algo, se sigue dibujando. */
  get faltan() { return this.chunks.faltan + (this.arboles?.faltan ?? 0) + cola.faltan + this.portero.faltan + pedidos.faltan + imagenes.faltan + this.vias.faltan + this.motor.porHacer; }
  dibujar() {
    const { camara, motor } = this, c = camara.position, alto = Math.max(0, c.y - this.suelo(c.x, c.z));
    this.portero.empezar(motor.sello); cola.empezar(8);
    const cercano = Math.min(4, Math.max(0.15, alto * 0.08)); if (Math.abs(cercano - camara.near) > camara.near * 0.05) { camara.near = cercano; camara.updateProjectionMatrix(); }
    camara.updateMatrixWorld(); motor.nublar(1); this.vias.seguir(c.x, c.z, alto); this.terreno.actualizar(c);
    const mira = camara.getWorldDirection(new T.Vector3());
    if (this.chunks.actualizar(c, c, mira)) motor.sombrasViejas();
    for (const h of this.hitos.children) acercar(h, h.position.distanceTo(c) < CERCA + 25);
    this.singulares.actualizar(c, true); this.carteles.actualizar(c.x, c.z, alto); this.arroyos.actualizar(c, 0, __VERSION__);
    motor.seguir(c.x, this.suelo(c.x, c.z), c.z, alto);
    if (this.arboles?.actualizar(c)) motor.sombrasViejas(); this.arboles?.recortar(camara);
    motor.dibujar(this.escena, camara, alto);
    const { render } = this, limpia = render.autoClear; render.autoClear = false; render.setRenderTarget(null); render.clearDepth(); render.render(this.encima, camara); render.autoClear = limpia;
    cola.empezar(8); this.portero.seguir(); cola.correr();
  }
}
