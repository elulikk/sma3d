import * as T from 'three';
import { ARBOLES_SUBIDA, CERCOS_SUBIDA } from './subida';
import { COSAS_PLAZA, FUERA_PLAZA } from './plazaSanMartin';
import { cola, pedidos, respirar, traer } from './cola';
import { cargarFotoSuelo } from './fotoSuelo';
import { abrirAparte, imagenes, ponerPortero } from './portero';
import { Carga } from './carga';
import { cerrarIntro } from './intro';
import { viento } from './viento';
import { HORA_U, hora } from './hora';
import { SOL } from './atmosfera';
import { reflejarCordillera } from './ambiente';
import { enHoras } from './sol';
import { Pajaros } from './pajaros';
import { SonidoAmbiente, distanciaAlAgua, distanciaAlArroyo, mezcla } from './ambienteSonido';
import { CLASE } from './suelos';
import { CLIMA_U, Lluvia, clima } from './clima';
import { MusicaParca, tormenta } from './tormenta';
import './estilo.css';
import { SaltoVista } from './saltoVista';
import { EscobaVista } from './escobaVista';
import { HipogrifoVista } from './hipogrifoVista';
import cambios from '../cambios.json';
import { aGeo, aLocal, } from './geo';
import { bajoElLago, cotaAgua, Relieve, abrirAlturas, type Mundo } from './relieve';
import type { DatosCaminos } from './caminos';
import { Vias } from './vias';
import { Terreno, texturaRuido } from './terreno';
import { esPared, ponerPedregal } from './pedregal';
import { cargarRipio } from './ripio';
import { pedirAsfalto } from './asfalto';
import { pedirPisos } from './pisos';
import { Tapas, ubicarTapas } from './tapas';
import { CERCA, RIPIO_N, acercar, usarRelieve } from './normales';
import { BRUMA, LUZ, crearAgua, crearCielo, definir } from './ambiente';
import { CESPED, MaterialesSuelo, type CatalogoVeredas } from './centro';
import { MaterialesEdificios, type CatalogoEdificios } from './edificios';
import { usarArbolado, usarCalle } from './calle';
import { Cercos } from './cercos';
import { conCalles, conIndice, pisosDe, rutasPartidas } from './callesCambiadas';
import { conArroyos, conRios } from './arroyosCambiados';
import { conOrillas } from './orillas';
import { conCaminos, cortesDe, losas, pisado } from './caminoPropio';
import { Sendas } from './sendas';
import { Rutas } from './rutas';
import type { DatosRutas } from './rutasDatos';
import { Pegados, buscador } from './pegados';
import { manchas } from './mapa';
import './mapa3d.css';
import type { Destino, Mapa3d } from './mapa3d';
import { Mudados, planosDe } from './mudados';
import { Propias, aMundo, contorno } from './propias';
import { alcancePatio } from './patio';
import { usarCatalogo, type Catalogo } from './props';
import { INICIO, Capa, VACIAS, mudanzas, validar, type Ediciones } from './ediciones';
import { Salpicadura } from './salpicadura';
import { Honduras, Leviatan, HONDO } from './leviatan';
import { Chunks, bajarChunk, cargarLejos, type IndiceChunks } from './chunks';
import { Carteles, type DatosCarteles } from './carteles';
import { crearHitos } from './hitos';
import { chocaCostanera } from './costanera';
import { amarre, chocaMuelle, estorbaEnElAgua, tablas } from './muelle';
import { Barco } from './lanchaVista';
import { atrio } from './parroquia';
import { contornos, crearSingulares } from './singulares';
import { crearIslita } from './islita';
import { Arroyos, conRampa, type DatosArroyos } from './arroyo';
import { cargarGranito, usarBanderines } from './piezas';
import { aGiro, aRumbo, cardinal, leerVista, textoVista } from './vista';
import { Arboles } from './arboles';
import { Casas, usarDetalleCasas, type Casa } from './casas';
import { Pasto } from './pasto';
import { Maleza } from './maleza';
import { Riscos } from './riscos';
import { Suelos } from './suelos';
import { Ocupado, Ribera } from './ribera';
import { DESPEGUE, Jugador, OJOS, enVehiculo, suave, type Modo } from './jugador';
import { Controles } from './controles';
import { CENTRO, Desbloqueos, OBJETOS, claveDe, type Clave } from './desbloqueos';
import { Objetos } from './objetos';
import { recogiblesDe } from './recogibles';
import { Calzada } from './calzada';
import { Manejo } from './manejo';
import { VEHICULOS } from './vehiculos';
import { Personaje } from './personaje';
import { CamaraPie } from './camaraPie';
import { Aterrizaje } from './aterrizaje';
import { campoVolando } from './poses';
import { crearTrajeVuelo } from './vuelo';
import { crearParca } from './parca';
import { crearEstampido } from './estampido';
import { crearCordillera } from './cordillera';
import { Barrera, SONIDO } from './velocidad';
import { Sonido } from './dios/sonido';
import type { Estilo } from './jugador';
import { Motor, DE_LEJOS, calidadRender, efectosRender } from './render';
import { crearAutos, crearHumo, escalaPuntos, humoSegun, lucesDeCalle, lucesDeCasas } from './lejos';
import { conectarPantalla } from './pantalla';
import { vigilarVersiones } from './actualizar';
import { ajustes } from './ajustes';
import { usarManto } from './manto';
import { engancharGraficos } from './graficos';
import { crearBrujula, crearPanel } from './panel';
import { ModoDios } from './dios/modo';
import { intocable } from './dios/dano';
import { Derrumbe, type Duro } from './derrumbe';
import { golpes } from './golpes';
import { Bolas, gatillo } from './bolas';
import { texturaAlturas } from './entorno';

declare const __VERSION__: string;
const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const dato = (n: string) => `./datos/${n}?v=${__VERSION__}`;

// La foto grande está agrandada desde una de 10 m por píxel: en un celular o con calidad baja alcanza la chica, que pesa y ocupa la tercera parte
const CHICA = matchMedia('(pointer:coarse)').matches || ajustes.preajuste === 'papa' || ajustes.preajuste === 'baja';
const FOTO = CHICA ? 'satelite-chico.webp' : 'satelite.jpg', LA_OTRA = CHICA ? 'satelite.jpg' : 'satelite-chico.webp';

let reloj = 0;
function avisar(t: string) {
  const a = $('aviso'); a.textContent = t;
  a.hidePopover?.(); a.showPopover?.(); // de nuevo arriba de todo, también de un diálogo abierto
  a.classList.add('ver');
  clearTimeout(reloj); reloj = window.setTimeout(() => { a.classList.remove('ver'); a.hidePopover?.(); }, 3500);
}

type Extra = [IndiceChunks, CatalogoVeredas, CatalogoEdificios, DatosCarteles, DatosArroyos, DatosRutas];
/** Todo lo que hace falta para armar el mundo. Lo que falla se reintenta solo (ver `traer`). */
async function bajar(alAvanzar: (p: number) => void) {
  const lista: [string, number][] = [[dato('terreno.z'), 1.16e6], [dato(FOTO), CHICA ? 1.24e6 : 4.06e6], [dato('mundo.json'), 0.76e6], [dato('chunks/indice.json'), 0.3e6],
    [`./texturas/veredas.json?v=${__VERSION__}`, 5e3], [`./texturas/edificios.json?v=${__VERSION__}`, 2e4], [dato('carteles.json'), 7e4], [dato('arroyos.json'), 2.3e5], [dato('rutas.json'), 1.2e5], [`./texturas/props.json?v=${__VERSION__}`, 1e4]];
  const leidos = lista.map(() => 0), total = lista.reduce((n, [, p]) => n + p, 0);
  const [t, s, ...json] = await Promise.all(lista.map(([u, peso], i) => traer(u, { alLlegar: (n) => { leidos[i] = Math.min(n, peso); alAvanzar(leidos.reduce((a, b) => a + b) / total); } })));
  const [mundo, ...extra] = await Promise.all(json.map(async (b) => JSON.parse(await b.text()))) as [Mundo, ...Extra, Catalogo];
  usarCatalogo(extra.pop() as Catalogo);
  const alturas = abrirAlturas(new Uint8Array(await new Response(t.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), mundo.n);
  const foto = new Blob([s], { type: CHICA ? 'image/webp' : 'image/jpeg' });
  return { mundo, extra, alturas, imagen: await createImageBitmap(foto) };
}

/** Lo cambiado con el editor (ediciones.ts). Si falta o está roto, el mapa va como vino. Pregunta siempre si hay algo nuevo: cambia sin que cambie la versión. */
let huellaEdiciones = '';
const traerEdiciones = (): Promise<Ediciones> => traer(dato('ediciones.json'), { cache: 'no-cache' }).then(async (b) => {
  if (import.meta.env.PROD) void b.arrayBuffer().then((d) => crypto.subtle.digest('SHA-256', d)).then((h) => { huellaEdiciones = [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join(''); }).catch(() => {});
  return validar(JSON.parse(await b.text()));
}).catch((e) => { console.warn(e); return VACIAS; });

const conArboles = <E extends { cosas: unknown[]; edificios: object }>(e: E): E => ({ ...e, edificios: { ...e.edificios, ...FUERA_PLAZA }, cosas: [...ARBOLES_SUBIDA, ...COSAS_PLAZA.filter((c) => c.clase === 'arbol'), ...e.cosas] });
async function iniciar() {
  abrirAparte();
  const carga = new Carga();
  const pedida = location.hash.match(/^#ver=(-?[\d.]+(?:,-?[\d.]+){4})$/)?.[1].split(',').map(Number); // este, norte, metros sobre el suelo, giro y cabeceo: así llega el editor
  if (pedida) carga.elegir('volar');
  const traerCaminos = (): Promise<DatosCaminos | null> => traer(dato('caminos.json')).then(async (b) => JSON.parse(await b.text())).catch((e) => { console.warn(e); return null; });
  const caminos = ajustes.valores.caminos ? traerCaminos() : null; // apagados, ni se bajan; si falla, quedan pintados sobre la ladera
  const ediciones = traerEdiciones();
  const { mundo: crudo, extra, alturas, imagen } = await carga.insistir(() => bajar((p) => carga.etapa('bajar', p)));
  const hechas = await ediciones, { calles } = hechas, mundo = conRios(conCalles(crudo, calles), hechas); // las calles del mapa que cambió el editor
  const [indiceCrudo, catalogo, catalogoEdificios, datosCarteles, arroyosCrudos, rutasCrudas] = extra, indice = conIndice(indiceCrudo, calles), datosRutas = rutasPartidas(crudo, rutasCrudas, calles);
  carga.etapa('armar', 0); await respirar();

  const render = new T.WebGLRenderer({ canvas: $<HTMLCanvasElement>('lienzo'), antialias: ajustes.valores.suavizado, powerPreference: 'high-performance' });
  ajustes.registrar('suavizado', () => {}); // el navegador lo fija al crear el lienzo: vale desde la próxima carga
  render.capabilities.getMaxAnisotropy(); // preguntarlo frena hasta que la placa termina lo que tenga: mejor ahora, que no tiene nada
  render.toneMapping = T.ACESFilmicToneMapping; render.toneMappingExposure = 1.05;
  const escena = new T.Scene();
  const camara = new T.PerspectiveCamera(ajustes.valores.campo, 1, 0.2, 280000); camara.rotation.order = 'YXZ';
  let motor: Motor;
  const portero = ponerPortero(render, escena, camara, () => motor.destino);
  motor = new Motor(render, escena); // luces, sombras, cielo y posproceso: ver render.ts
  portero.alSombrear = () => motor.sombrasViejas();
  ajustes.alCambiar((_, c) => carga.cambio(c)); // antes que todos los demás: necesita la última imagen de como estaba
  const graficos = engancharGraficos(render, motor);

  // Dónde hay casas y veredas: sin eso los arroyos no se abren (orillas.ts)
  const ocupado = await traer(dato('ocupado.bin')).then(async (b) => new Ocupado(new Uint8Array(await new Response(b.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()))).catch((e) => { console.warn('ocupado', e); return null; });
  const relieve = new Relieve(alturas, mundo.n, mundo.paso, mundo.x0, mundo.y1), datosArroyos = conOrillas(conArroyos(arroyosCrudos, hechas, conCaminos(mundo, hechas.caminos ?? []), (x, y) => relieve.base(x, -y)), conCaminos(mundo, hechas.caminos ?? []).vias, indice.manzanas, ocupado, (x, y) => relieve.base(x, -y)); relieve.conIsla().levantar(datosArroyos.puentes.flatMap((p) => p.rampa ?? []), datosArroyos.huecos);
  const satelite = new T.CanvasTexture(imagen);
  satelite.flipY = false; satelite.colorSpace = T.SRGBColorSpace; satelite.anisotropy = 8;
  void cargarFotoSuelo(CHICA, __VERSION__); // el suelo del pueblo, como en Unreal
  ajustes.registrar('bosqueLejano', usarManto); // antes del terreno: apagado, ni se baja
  // antes de armar el terreno y de sembrar o plantar nada: dónde es piedra. Si no llega, la montaña queda como la muestra el satélite
  await pedidos.seguir(traer(dato('pedregal.z')).then((b) => new Response(b.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())).then((b) => ponerPedregal(b, relieve.x0, relieve.z0, relieve.lado)).catch((e) => console.warn('pedregal', e));
  const ripio = cargarRipio(__VERSION__), nuevos = (await ediciones).caminos ?? [], conNuevos = conCaminos(mundo, nuevos), vias = new Vias(conNuevos, indice.asfalto, indice.hormigon, datosArroyos.huecos, 8, [...conRampa(datosArroyos), ...nuevos.flatMap(losas), ...pisosDe(calles)], datosRutas), terreno = new Terreno(relieve, satelite, vias, ripio);
  let datosCaminos = await caminos, pidiendoCaminos = false;
  const alCortar: (() => void)[] = []; // lo que ya estaba apoyado en el suelo se vuelve a apoyar
  const verCaminos = (si: boolean) => {
    if (si && !datosCaminos) {
      if (pidiendoCaminos) return;
      pidiendoCaminos = true;
      void pedidos.seguir(traerCaminos()).then((d) => { pidiendoCaminos = false; datosCaminos = d; if (d) verCaminos(ajustes.valores.caminos); else avisar('No se pudieron cargar los caminos de montaña'); });
      return;
    }
    if (si === relieve.conCaminos) return;
    relieve.cortar(si ? datosCaminos! : undefined); if (si && nuevos.length) relieve.cortar({ tramos: [...datosCaminos!.tramos, ...cortesDe(nuevos, relieve, mundo.vias)] }); terreno.caminos.rehacer(); terreno.rampas.rehacer(); for (const f of alCortar) f();
  };
  ajustes.registrar('caminos', verCaminos);
  carga.etapa('armar', 0.4); await respirar();
  const ruido = texturaRuido(), granito = cargarGranito(__VERSION__);
  const capa = new Capa(conArboles(await ediciones), indice, (x, z) => chunks.escalon(x, z) > 0, (x, z) => relieve.base(x, z));
  const materialesSuelo = new MaterialesSuelo(catalogo, ruido, ripio, __VERSION__);
  const materialesCasas = new MaterialesEdificios(catalogoEdificios, __VERSION__);
  const chunks: Chunks = new Chunks(indice, null, materialesSuelo, materialesCasas, granito, (x, z) => relieve.altura(x, z), async (k, h) => {
    const d = await bajarChunk(k, h); try { return relieve.piso(capa.chunk(k, d)); } catch (e) { console.warn('ediciones', k, e); return relieve.piso(d); } // un cambio que no se puede armar no deja el cuadrado pelado
  }); chunks.rampas = relieve.rampas;
  materialesSuelo.suelo = (x, z) => relieve.altura(x, z);
  chunks.alistar = (g) => portero.preparar(g);
  const propias = new Propias(materialesCasas, (x, z) => relieve.natural(x, z), (x, z) => chunks.escalon(x, z), terreno.material); propias.editar(capa.ed.casas ?? []);
  const traerEdificio = async (id: string, en: [number, number]) => { const k = capa.cuadradoDe(en), d = await bajarChunk(k, indice.chunks[k].huella), e = d.edificios.find((q) => q.id === id); return e ? { e, origen: d.origen } : null; };
  const mudados = new Mudados(materialesCasas, traerEdificio, (x, z) => chunks.escalon(x, z) > 0, (x, z) => relieve.altura(x, z) + chunks.escalon(x, z), (x, z) => relieve.natural(x, z), (p) => propias.bordes(p));
  const planos = [...propias.planos, ...planosDe(capa.ed)], mudas = mudanzas(capa.ed); if (planos.length) { relieve.aplanar(planos); terreno.caminos.rehacer(); alCortar.push(() => { propias.apoyar(); mudados.apoyar(); }); }
  if (mudas.length) { chunks.vaciar(mudas.flatMap((m) => (m.era ? [m.era] : []))); void pedidos.seguir(mudados.editar(capa.ed)).then(() => motor.sombrasViejas(), (e) => console.warn('mudados', e)); }
  const pegados = new Pegados(buscador({ ed: () => capa.ed, propias, mudados, traer: traerEdificio, casas: () => casas }), granito); pegados.editar(capa.ed); pegados.alArmar = () => motor.sombrasViejas();
  const sendas = new Sendas((x, z) => relieve.altura(x, z) + chunks.escalon(x, z)); sendas.editar(nuevos); if (nuevos.length) alCortar.push(() => sendas.apoyar());
  const rutas = new Rutas(datosRutas, relieve, (x, z) => pisado(nuevos, x, -z)); alCortar.push(() => rutas.apoyar());
  const cercos = new Cercos([...CERCOS_SUBIDA, ...(capa.ed.cercos ?? [])], materialesCasas, (x, z) => relieve.altura(x, z) + chunks.escalon(x, z)); cercos.alistar = chunks.alistar;
  carga.etapa('armar', 0.6); await respirar();
  const carteles3D = new Carteles(datosCarteles, (x, z) => relieve.altura(x, z) + chunks.escalon(x, z), __VERSION__, capa.ed.carteles);
  const arroyos = new Arroyos(datosArroyos).armar((x, z) => relieve.altura(x, z), (x, z) => chunks.escalon(x, z), ruido, BRUMA, LUZ, __VERSION__);
  const islita = crearIslita((x, z) => relieve.altura(x, z), __VERSION__, granito); alCortar.push(() => islita.apoyar()); terreno.caminos.rehacer();
  const cielo = crearCielo(ruido), agua = crearAgua(mundo.lagos, ruido, relieve, satelite), trajes = { traje: crearTrajeVuelo(), parca: crearParca() }, estampido = crearEstampido(), hitos = crearHitos(indice.hitos, granito), singulares = crearSingulares(indice.estaciones, (x, z) => relieve.altura(x, z), granito, materialesCasas), tapas = new Tapas(relieve, ubicarTapas(mundo, indice));
  carga.etapa('armar', 0.8); await respirar();
  motor.entorno.relieve = hora.relieve = relieve;
  const lluvia = new Lluvia(); motor.entorno.techos = () => [terreno.grupo, chunks.grupo, propias.grupo, mudados.grupo, hitos, singulares.grupo, ...(casas ? [casas.grupo] : [])];
  const todosTrajes = Object.values(trajes), figuras = [...todosTrajes.flatMap((q) => [q.grupo, q.polvo]), estampido.malla]; let trajeVuelo: Pick<typeof trajes.traje, 'grupo' | 'actualizar' | 'aterrizar' | 'volver'> & Pick<typeof trajes.parca, 'seguir' | 'aterrizar'> = trajes.traje;
  escena.add(terreno.grupo, chunks.grupo, rutas.grupo, cercos.grupo, propias.grupo, mudados.grupo, pegados.grupo, sendas.grupo, hitos, singulares.grupo, islita.grupo, tapas.grupo, arroyos.grupo, carteles3D.grupo, cielo, agua.grupo, lluvia.grupo, ...todosTrajes.flatMap((q) => [q.grupo, q.polvo]), estampido.malla, camara);
  const sacudon = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.2 : 1; // quien pidió menos movimiento en Windows casi no lo nota
  let aterrizaje: Aterrizaje | undefined; const aterrizar = () => { if (jugando && j.modo === 'volar' && !aterrizaje) aterrizaje = new Aterrizaje(j); };
  let vueloTerceraPersona = ajustes.valores.vueloTerceraPersona;
  ajustes.registrar('vueloTerceraPersona', (v) => { vueloTerceraPersona = v; }); ajustes.registrar('propulsores', (si) => { for (const q of todosTrajes) q.propulsores(si); });
  let cordillera: T.Group | undefined, pidiendoCordillera = false; // llega después: no demora el arranque
  ajustes.registrar('cordillera', (si) => {
    if (cordillera) { cordillera.visible = si; terreno.borde.visible = !si; reflejarCordillera(agua.material, si ? cordillera.userData.grilla : undefined); } if (!si || cordillera || pidiendoCordillera) return; pidiendoCordillera = true;
    const abrirZ = async (b: Blob) => new Uint8Array(await new Response(b.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    pedidos.seguir(Promise.all([traer(dato('cordillera.z')).then(abrirZ), traer(dato('horizonte.z')).then(abrirZ).catch((e) => { console.warn('horizonte', e); return undefined; })])).then(([b, lejano]) => cola.hacer(0, () => { cordillera = crearCordillera(b, relieve, lejano, agua.material, satelite); cordillera.visible = ajustes.valores.cordillera; terreno.borde.visible = !cordillera.visible; escena.add(cordillera); reflejarCordillera(agua.material, cordillera.visible ? cordillera.userData.grilla : undefined); }))
      .catch((e) => { pidiendoCordillera = false; console.warn('cordillera', e); }); // si falta, queda el borde de siempre
  });

  // ---------- lo que se ve a lo lejos (lejos.ts): humo, luces de noche y autos
  const celu = matchMedia('(pointer: coarse)').matches;
  let humo: ReturnType<typeof crearHumo> | undefined, ventanas: T.Points | undefined, focos: T.Points | undefined, autos: ReturnType<typeof crearAutos> | undefined;
  const armarDeLejos = () => { // cada cosa, la primera vez que hace falta
    const a = ajustes.valores;
    if (a.humo && !humo && casas) { humo = crearHumo(casas.todas, celu ? 150 : 700, celu ? 4 : 6); escena.add(humo.objeto); }
    if (a.lucesLejanas && !ventanas && casas) { ventanas = lucesDeCasas(casas.todas); escena.add(ventanas); }
    if (a.lucesLejanas && !focos) { focos = lucesDeCalle(mundo.vias, (x, z) => relieve.altura(x, z)); escena.add(focos); }
    if (a.autosLejanos && !autos) { autos = crearAutos(mundo.vias, celu ? 48 : 260, (x, z) => relieve.altura(x, z) + 0.05); escena.add(autos.objeto); }
  };
  const vidaLejana = (dt: number) => {
    const a = ajustes.valores, noche = a.lucesLejanas && HORA_U.horaCielo.value.z > 0.01, parte = celu || calidadRender() === 'maxima' ? 1 : 0.5; // en Superultra, el doble
    armarDeLejos();
    if (humo) { humo.limitar(parte); humo.actualizar(dt, viento.velocidad, a.humo ? humoSegun(hora.viva ? hora.hora : 18, CLIMA_U.climA.value.y) : 0); }
    if (ventanas) ventanas.visible = noche; if (focos) focos.visible = noche;
    if (autos) { autos.objeto.visible = a.autosLejanos; if (a.autosLejanos) { autos.limitar(parte); autos.actualizar(dt, camara.position); } }
    escalaPuntos(render.getPixelRatio());
    if (cordillera?.visible && hora.efectos) cordillera.userData.sombrear(SOL);
  };
  ajustes.registrar('niebla', (v) => { DE_LEJOS.niebla = v; }); ajustes.registrar('sombrasNubes', (v) => { DE_LEJOS.sombrasNubes = v; });
  for (const c of ['humo', 'lucesLejanas', 'autosLejanos'] as const) ajustes.registrar(c, () => {}); // se leen en cada cuadro
  const suelos = new Suelos(relieve, conNuevos, indice, (x, z) => chunks.escalon(x, z), datosArroyos.huecos, datosRutas), datosEn: Chunks['datosEn'] = (...c) => (hayCasas ? chunks.datosEn(...c) : null);
  if (propias.planos.length) suelos.sumarCasas((capa.ed.casas ?? []).map((c) => contorno(c).flatMap(([u, v]) => aMundo(c, u, v))));
  if (mudas.length) suelos.sumarCasas(mudas.flatMap((m) => (m.es ? [m.es] : [])));
  suelos.sumarCasas(contornos(indice.estaciones));
  let hayCasas = false; // hasta saber dónde están, no se siembra
  const pasto = new Pasto(suelos, datosEn, satelite, ruido); escena.add(pasto.grupo);
  alCortar.push(() => { pasto.resembrar(); maleza?.resembrar(); arboles?.apoyar(); motor.sombrasViejas(); });
  let maleza: Maleza | undefined; // arbustos, yuyos y piedras
  let pidiendoMaleza = false;
  ajustes.registrar('arbustos', (v) => { // apagados desde el arranque, ni se bajan
    if (maleza) maleza.densidad = v;
    if (maleza || !v || pidiendoMaleza) return;
    pidiendoMaleza = true;
    pedidos.seguir(Maleza.cargar(suelos, datosEn, __VERSION__, ajustes.valores.arbolesRealistas)).then((m) => { maleza = m; void m.realistas(ajustes.valores.arbolesRealistas); m.densidad = ajustes.valores.arbustos; escena.add(m.grupo); if (import.meta.env.DEV) Object.assign((window as any).sma, { maleza }); },
      (e) => { pidiendoMaleza = false; console.warn('maleza', e); });
  });
  let arboles: Arboles | undefined; // llegan después: no demoran el arranque
  let pidiendo = false;
  const traerArboles = () => {
    pidiendo = true;
    pedidos.seguir(Arboles.cargar(relieve, (x, z) => chunks.escalon(x, z), satelite, __VERSION__, (x, z) => bajoElLago(mundo.lagos, relieve, x, z) || arroyos.enHueco(x, z) || propias.ocupa(x, z) || mudados.ocupa(x, z) || pisado(nuevos, x, -z) || esPared(x, z) || Math.hypot(x - CENTRO.x, z - CENTRO.z) < 7 || recogiblesDe(hechas).some((r) => Math.hypot(x - r.en[0], z + r.en[1]) < 3), ajustes.valores.arbolesRealistas, capa, false, new Ribera(conNuevos, datosArroyos.cauces, relieve))).then((a) => {
      arboles = a; void a.realistas(ajustes.valores.arbolesRealistas); a.fotografiar(render); alcanceArboles(); fotosArboles(); a.verLejanos(ajustes.valores.bosqueLejano); a.detallar(ajustes.valores.arbolesUltra); a.verOrillas(ajustes.valores.orillas); escena.add(a.grupo); motor.bosque = a.grupo; motor.soloSombra.push(a.sombras); motor.entorno.copas = (...c) => a.copas(...c); if (import.meta.env.DEV) Object.assign((window as any).sma, { arboles });
    }, (e) => { pidiendo = false; console.warn(e); avisar('No se pudieron cargar los árboles'); });
  };
  const alcanceArboles = () => { const v = ajustes.valores, si = v.arboles > 0; arboles?.alcanzar(si ? v.arbolesCerca : 0, si ? v.arbolesMedia : 0, si ? v.arbolesLejos : 0); };
  // Las fotos de los árboles: más chicas en el teléfono (memoria de video) y más grandes con la luz realista
  const conDedo = matchMedia('(pointer:coarse)').matches, fotosArboles = () => { const v = ajustes.valores; arboles?.verFotos(!v.arbolesFotos ? null : conDedo ? { celda: 64, costados: 8, alturas: 2 } : { celda: v.calidadRender === 'maxima' ? 128 : 96, costados: 8, alturas: 3 }); };
  ajustes.registrar('arboles', (k) => { usarArbolado(k > 0); if (arboles) alcanceArboles(); else if (k && !pidiendo) traerArboles(); }); // apagados desde el arranque, ni se bajan
  for (const c of ['arbolesCerca', 'arbolesMedia', 'arbolesLejos'] as const) ajustes.registrar(c, alcanceArboles);
  ajustes.registrar('arbolesFotos', fotosArboles); ajustes.alCambiar((_, c) => { if (c.includes('calidadRender')) fotosArboles(); });
  ajustes.registrar('orillas', (si) => { arboles?.verOrillas(si); if (suelos.frondoso !== si) { suelos.frondoso = si; pasto.resembrar(); maleza?.resembrar(); } });
  ajustes.registrar('bosqueLejano', (si) => arboles?.verLejanos(si));
  ajustes.registrar('arbolesUltra', (si) => arboles?.detallar(si));
  ajustes.registrar('arbolesRealistas', (si) => arboles && pedidos.seguir(arboles.realistas(si)).catch((e) => { console.warn('árboles', e); avisar('No se pudieron cargar los árboles'); }));
  ajustes.registrar('arbolesRealistas', (si) => maleza && pedidos.seguir(maleza.realistas(si)).catch((e) => console.warn('maleza', e)));
  ajustes.registrar('agua', (v) => { definir(agua.material, 'SIMPLE', v === 'baja'); arroyos.simple(v === 'baja'); });
  let dios: ModoDios | undefined;
  const subido = (x: number, z: number) => { const y = tablas(x, z) ?? atrio(x, z, (a, b) => relieve.altura(a, b)); return y === null ? chunks.escalon(x, z) : Math.max(0, y - relieve.altura(x, z)); };
  // Lo que se rompe a golpes con el auto (derrumbe.ts). No se guarda: al recargar está entero
  const duro = (x: number, z: number, margen: number): Duro | null => {
    if (dios?.arrasado(x, z)) return null;
    const e = chunks.edificioEn(x, z, margen); if (e) return { de: e, alto: e.pisos * e.alto + 2, color: 'anillo' in e ? casas?.coloresDe(e as Casa).muro : (e as { color?: string }).color };
    const otra = propias.en(x, z, margen) ?? mudados.en(x, z, margen); if (otra) return { de: otra, alto: 7 };
    return cercos.hay(x, z, margen + 0.3) ? { alto: 2, color: '#7a5a3a', blando: true } : null;
  };
  const derrumbe = new Derrumbe((x, z) => relieve.altura(x, z) + chunks.escalon(x, z), duro), roto = (x: number, z: number) => derrumbe.rotura.roto(x, z);
  const j: Jugador = new Jugador(relieve, mundo.lagos, subido, (x, z, abajo) => autoManejo.ocupa(x, z) || biciManejo.ocupa(x, z) || arroyos.choca(x, z, j.x, j.z, abajo) || !dios?.arrasado(x, z) && !roto(x, z) && (chunks.choca(x, z) || !!riscos?.encima.choca(x, z, j.x, j.z) || chocaMuelle(x, z, j.x, j.z) || chocaCostanera(x, z, j.x, j.z) || !!maleza?.choca(x, z, j.x, j.z) || !!arboles?.choca(x, z, j.x, j.z) || cercos.choca(x, z, j.x, j.z) || propias.choca(x, z) || mudados.choca(x, z)), (x, z, t, abajo) => arroyos.hondura(x, z, t, abajo));
  let riscos: Riscos | undefined, pidiendoRiscos = false; // las moles de la montaña llegan después
  const enRisco = (x: number, z: number) => (riscos && ajustes.valores.riscos ? riscos.encima.altura(x, z) : 0); j.risco = enRisco;
  ajustes.registrar('riscos', (si) => {
    if (riscos) { riscos.grupo.visible = si; motor.sombrasViejas(); } if (!si || riscos || pidiendoRiscos) return; pidiendoRiscos = true;
    pedidos.seguir(traer(dato('riscos.z')).then((b) => new Response(b.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()).then((b) => cola.hacer(0, () => {
      riscos = new Riscos(b, (x, z) => relieve.base(x, z), __VERSION__, (x, z) => !!dios?.arrasado(x, z)); riscos.grupo.visible = ajustes.valores.riscos; escena.add(riscos.grupo); if (import.meta.env.DEV) Object.assign((window as any).sma, { riscos });
    }))).catch((e) => { pidiendoRiscos = false; console.warn('riscos', e); });
  });
  const casa: ConstructorParameters<typeof Manejo>[0] = {
    suelo: (x, z) => { const t = relieve.altura(x, z); return t + subido(x, z) + enRisco(x, z) - arroyos.hondura(x, z, t, false); }, liso: (x, z) => relieve.altura(x, z), agua: (x, z) => cotaAgua(mundo.lagos, x, z), adentro: (x, z) => relieve.adentro(x, z, 30), mojado: () => CLIMA_U.climA.value.z,
    calzada: new Calzada(mundo.vias, (x, z) => chunks.escalon(x, z)), granito, avisar, edificio: (x, z) => !dios?.arrasado(x, z) && !roto(x, z) && (!!chunks.edificioEn(x, z, 0.2) || propias.choca(x, z) || mudados.choca(x, z)),
    pared: (x, z, a, b) => arroyos.choca(x, z, a, b, false) || !dios?.arrasado(x, z) && !roto(x, z) && (!!chunks.edificioEn(x, z, 0.05) || !!riscos?.encima.choca(x, z, a, b) || chocaMuelle(x, z, a, b) || chocaCostanera(x, z, a, b) || !!maleza?.choca(x, z, a, b) || cercos.choca(x, z, a, b) || propias.choca(x, z) || mudados.choca(x, z)),
    troncos: (x, z, d) => arboles?.troncos(x, z, d).filter((t) => !dios?.arrasado(t.x, t.z) && !roto(t.x, t.z)) ?? [], muebles: (x, z, d) => chunks.mueblesCerca(x, z, d).filter((p) => !dios?.arrasado(p.bultos[0].x, p.bultos[0].z)), romper: (p) => chunks.romperMueble(p), cortar: (x, z) => chunks.cortarCables(x, z), cambioSombra: () => motor.sombrasViejas(), golpear: (x, z, dx, dz, v) => derrumbe.golpe(x, z, dx, dz, v), aguantaNo: (p, v) => derrumbe.mueble(p, v), trizas: (t, x, y, z, vx, vz, f) => derrumbe.trizas(t, x, y, z, vx, vz, f),
    tumbar: (x, z, dx, dz, v) => { const t = arboles?.troncos(x, z, 2.5).find((q) => !roto(q.x, q.z) && Math.hypot(q.x - x, q.z - z) < q.r + 0.8); return !!t && derrumbe.arbol(t, dx, dz, v); },
  };
  // Cada uno queda donde se lo dejó; `manejo` es el último al que se subió
  const autoManejo = new Manejo(casa), biciManejo = new Manejo(casa, VEHICULOS.bici), vehiculos = [autoManejo, biciManejo]; let manejo: Manejo | Barco = autoManejo;
  for (const v of vehiculos) { v.apartar = (x, z, vx, vz) => derrumbe.escombros.apartar(x, z, vx, vz); escena.add(v.grupo); intocable(v.vista.suelto); }
  escena.add(derrumbe.escombros.grupo, derrumbe.caidos.grupo, derrumbe.polvo.malla); intocable(derrumbe.polvo.malla);
  // Cuántos pedazos y cuánto polvo según el equipo y la calidad elegida
  const nivelRotura = () => derrumbe.nivel(ajustes.preajuste === 'superultra' ? 2 : matchMedia('(pointer: coarse)').matches || ajustes.preajuste === 'baja' || ajustes.preajuste === 'papa' ? 0 : 1); ajustes.alCambiar(nivelRotura); nivelRotura(); golpes.ojo = camara.position;
  ajustes.registrar('sonidoAuto', (si) => { golpes.activo = si; autoManejo.sonido.activo = si; if (!si) autoManejo.callar(); }); ajustes.registrar('salpicaduras', (si) => { for (const v of vehiculos) v.detalle = si ? 1 : 0.35; }); document.addEventListener('visibilitychange', () => { if (document.hidden) manejo.callar(); });
  // ---------- las bolas de plasma del traje (bolas.ts)
  const bolas = new Bolas({
    piso: (x, z) => relieve.altura(x, z) + chunks.escalon(x, z) + enRisco(x, z), agua: casa.agua, duro: (x, z) => duro(x, z, 0.15)?.alto ?? 0,
    troncos: (x, z, d) => arboles?.troncos(x, z, d).filter((t) => !dios?.arrasado(t.x, t.z)) ?? [], muebles: casa.muebles, romper: casa.romper, cortar: casa.cortar, cambioSombra: casa.cambioSombra,
  }, derrumbe, granito); escena.add(bolas.grupo);
  const disparando = gatillo($('lienzo'), $('tDisparo'), () => jugando && !carga.tapado && j.modo === 'volar' && j.estilo === 'traje' && !aterrizaje && !document.querySelector('dialog[open]'));
  const miraHacia = new T.Vector3(), blanco = new T.Vector3(), palma = new T.Vector3(); let pendiente = -1;
  /** Con la cámara ya ubicada: si toca, sale una bola de la mano hacia el medio de la pantalla. */
  const disparar = (dt: number) => {
    if (pendiente >= 0) {
      camara.updateMatrixWorld(); camara.getWorldDirection(miraHacia);
      bolas.apuntar(camara.position, miraHacia, camara.position.distanceTo(j as unknown as T.Vector3) + 2, blanco);
      if (trajeVuelo === trajes.traje && trajes.traje.grupo.visible) trajes.traje.mano(pendiente, palma);
      else palma.set(pendiente ? 0.35 : -0.35, -0.3, -0.9).applyMatrix4(camara.matrixWorld);
      bolas.tirar(palma, blanco, j.vel); pendiente = -1;
    }
    const mano = bolas.listo(dt, disparando()); if (mano >= 0) { pendiente = mano; trajes.traje.disparar(mano); } // sale al cuadro que viene, con el brazo ya estirado
  };
  // ---------- caminar en tercera persona (personaje.ts y camaraPie.ts)
  const personaje = new Personaje(), camaraPie = new CamaraPie(); escena.add(personaje.grupo); let pidiendoPersonaje = false;
  const traerPersonaje = () => {
    if (personaje.hay || pidiendoPersonaje) return; pidiendoPersonaje = true;
    personaje.cargar().then(() => { personaje.grupo.visible = true; portero.preparar([personaje.grupo]); personaje.grupo.visible = false; }, (e) => { console.warn('personaje', e); avisar('No se pudo cargar el personaje: revisá la conexión'); })
      .finally(() => { pidiendoPersonaje = false; });
  };
  const otraCamara = () => { const si = !ajustes.valores.camaraPie; ajustes.poner('camaraPie', si); avisar(si ? 'Cámara: tercera persona' : 'Cámara: primera persona'); };
  $('tCam').onclick = otraCamara;
  // Dónde puede estar la cámara: sobre el piso y fuera de las casas y los cercos
  const camaraLibre = (x: number, y: number, z: number) => {
    const suelo = relieve.altura(x, z) + subido(x, z) + enRisco(x, z); if (y < suelo + 0.25) return false;
    if (dios?.arrasado(x, z) || roto(x, z)) return true;
    const e = chunks.edificioEn(x, z, 0.25); if (e && y < e.piso + e.pisos * e.alto + 1.5) return false;
    if (propias.en(x, z, 0.25) || mudados.en(x, z, 0.25)) return y > suelo + 7;
    return y > suelo + 1.8 || !cercos.choca(x, z, j.x, j.z);
  };
  const vecinos = { x: Infinity, z: 0, v: 0 }, vecinos2 = { ...vecinos }; // buscar edificios alrededor cuesta: vale mientras no se mueva unos metros
  const contar = (m: typeof vecinos, x: number, z: number) => {
    if (Math.abs(x - m.x) + Math.abs(z - m.z) < 5) return m.v;
    let n = 0; for (const [r, k] of [[9, 6], [24, 10]]) for (let i = 0; i < k; i++) { const a = (i / k) * 6.283; if (chunks.edificioEn(x + Math.cos(a) * r, z + Math.sin(a) * r) && !dios?.arrasado(x, z)) n++; }
    m.x = x; m.z = z; return (m.v = Math.min(1, n / 5));
  };
  j.cercania = (x, z) => (j.sobreSuelo() > 80 ? 0 : x === j.x && z === j.z ? contar(vecinos, x, z) : contar(vecinos2, x, z));
  const barrera = new Barrera(), trueno = new Sonido();
  const pajaros = new Pajaros({
    suelo: (x, z) => j.suelo(x, z), copas: (...c) => arboles?.copas(...c),
    cesped: (x, z) => {
      const d = datosEn(x - 25, z - 25, x + 25, z + 25); if (!d || chunks.choca(x, z) || arboles?.choca(x, z, j.x, j.z)) return false;
      const g = suelos.mirar({ x0: x - 1, y0: -z - 1, x1: x + 1, y1: -z + 1 }, d); let r = g.next(); while (!r.done) r = g.next();
      return r.value.en(x, z) && r.value.clase === CLASE.pasto && r.value.casa > 5;
    },
  });
  intocable(pajaros.grupo); for (const f of figuras) intocable(f);
  escena.add(pajaros.grupo); ajustes.registrar('pajaros', (si) => { pajaros.activos = si; });
  // Los sonidos del lugar (ambienteSonido.ts): empiezan con el primer clic o tecla ya adentro del juego
  const ambiente = new SonidoAmbiente((capa) => `./sonidos/${capa}.mp3?v=${__VERSION__}`);
  ajustes.registrar('sonidoAmbiente', (v) => { ambiente.volumen = v; });
  const metal = new MusicaParca(`./sonidos/metal.mp3?v=${__VERSION__}`); // con la parca (tormenta.ts)
  ajustes.registrar('musicaParca', (v) => { metal.volumen = v; });
  tormenta.calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const que of ['pointerdown', 'keydown']) addEventListener(que, () => { if (jugando) ambiente.abrir(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { ambiente.pausar(); metal.pausar(); } else if (jugando) ambiente.abrir(); });
  let lejosAgua = Infinity, lejosArroyo = Infinity, faltaEscuchar = 0;
  const salida = { ...CENTRO, giro: (hechas.inicio ?? INICIO).giro }; // siempre se entra cayendo en el centro de la plaza San Martín
  let jugando = false;
  // Si se llegó de un salto a un lugar que todavía no estaba cargado, puede haber quedado adentro de una casa
  chunks.alCompletar = () => { if (jugando && enVehiculo(j.modo)) { const { x, z, giro } = manejo.auto; if (chunks.edificioEn(x, z)) manejo.traer(x, z, giro); } else if (jugando && j.modo === 'caminar' && chunks.edificioEn(j.x, j.z)) j.cambiar(j.modo); };

  let casas: Casas | undefined, pidiendoCasas = false, pidiendoLejos = false;
  const traerLejos = () => { // los volúmenes no demoran la portada: aparecen cuando llegan
    if (pidiendoLejos) return;
    pidiendoLejos = true;
    pedidos.seguir(cargarLejos(__VERSION__).then((b) => cola.hacer(0, () => chunks.ponerLejos(b)))).then(() => { motor.sombrasViejas(); }).catch((e) => { pidiendoLejos = false; console.warn(e); avisar('No se pudieron cargar los edificios lejanos'); });
  };
  const verCasas = (si: boolean) => { // escondidas tampoco frenan el paso
    if (si) traerLejos();
    chunks.verLejanos = si; chunks.lejanas = si ? casas : undefined; motor.sombrasViejas();
    if (casas) { casas.grupo.visible = si; if (si) chunks.alCompletar(); return; }
    if (!si && !pidiendoCasas) hayCasas = true; // no van a llegar: el pasto no las espera
    if (!si || pidiendoCasas) return;
    pidiendoCasas = true;
    pedidos.seguir(Casas.cargar(dato('casas.bin'), (x, z) => relieve.altura(x, z), capa.ed)).then((c) => { casas = c; pegados.apoyar(); suelos.sumarCasas(c.todas.map((q) => q.anillo)); hayCasas = true; escena.add(c.grupo); verCasas(ajustes.valores.edificiosLejanos); if (import.meta.env.DEV) Object.assign((window as any).sma, { casas: c }); },
      (e) => { pidiendoCasas = false; hayCasas = true; console.warn(e); avisar('No se pudieron cargar las casas'); });
  };
  ajustes.registrar('edificiosLejanos', verCasas);
  ajustes.registrar('detalleCasas', (si) => { usarDetalleCasas(si); alcancePatio(si ? 45 : 20); });

  // ---------- interfaz
  let despega = 1; // de 0 a 1: al echar a volar, la cámara sale de los ojos y se va atrás del traje
  // Lo que se encontró en el mapa (desbloqueos.ts y objetos.ts). Caminar está siempre
  const ganados = new Desbloqueos((() => { try { return localStorage; } catch { return undefined; } })()), objetos = new Objetos(recogiblesDe(hechas), (x, z) => Math.max(relieve.altura(x, z) + chunks.escalon(x, z), cotaAgua(mundo.lagos, x, z))); // sobre el agua, el aro flota
  const fichaDe = (id: Clave) => OBJETOS.find((q) => q.id === id)!, enElAgua = (x: number, z: number) => cotaAgua(mundo.lagos, x, z) > relieve.altura(x, z);
  // Cuántos se pueden tener: lo que hay en el mapa y lo ya encontrado
  const total = () => OBJETOS.filter((o) => ganados.tiene(o.id) || objetos.sitios.some((s) => s.da === o.id)).length;
  escena.add(objetos.grupo);
  let llegada = false; // cayendo al entrar: no se cambia de modo ni se viaja hasta tocar el piso
  const elegir = (m: Modo, estilo: Estilo = 'traje') => {
    if (llegada && m !== 'salto') return void avisar('Primero aterrizá');
    const pide = claveDe(m, estilo);
    if (pide && !llegada && !(pedida && m === 'volar') && !ganados.tiene(pide)) return void avisar(`Todavía no encontraste: ${fichaDe(pide).nombre}. Mirá en «Objetos» dónde está`);
    if (enVehiculo(m) && document.body.dataset.modo === m && j.modo === m) return;
    if (document.body.dataset.modo === 'salto' && m !== 'salto') salto.terminar(salto.salto.fase !== 'piso');
    // De la escoba o el hipogrifo: volando con el traje sigue en el aire; si no, quedan ahí y se sigue desde abajo
    const deja = montura(document.body.dataset.modo); if (deja && m !== document.body.dataset.modo) { deja.bajar(); if (m !== 'volar') { const d = j.claro(j.x, j.z); j.x = d.x; j.z = d.z; j.y = d.y + OJOS.caminar; } }
    if (montura(m) && document.body.dataset.modo === m) return;
    if (enVehiculo(document.body.dataset.modo) && document.body.dataset.modo !== m) { const giro = manejo.auto.giro, [x, z] = manejo.bajar(m === 'volar'); if (relieve.adentro(x, z, 30)) { j.x = x; j.z = z; j.giro = giro; } control.desvio = undefined; }
    const otro = m === 'volar' && estilo !== j.estilo, seguia = otro && j.modo === 'volar', { x: vx, y: vy, z: vz } = j.velocidad;
    if (m === 'volar') { j.estilo = estilo; if (otro) { aterrizaje = undefined; for (const q of todosTrajes) q.grupo.visible = false; trajes.parca.estado.humo.olvidar(); trajeVuelo = trajes[estilo]; trajeVuelo.volver(); } }
    if (m === 'volar' && j.modo !== m && jugando) { despega = 0; trajeVuelo.volver(); }
    if (m === 'caminar' && j.modo !== m) { camaraPie.saltar(); personaje.rumbo = j.giro; }
    const pies = j.modo === 'volar' ? j.y - 1.5 : j.suelo(); // dónde queda la escoba o el hipogrifo al montarse
    j.cambiar(m); if (seguia) j.empujar(vx, vy, vz); // cambiar de traje en el aire no frena
    document.querySelectorAll<HTMLElement>('#barraModos button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === m && (m !== 'volar' || (b.dataset.estilo ?? 'traje') === estilo))));
    document.body.dataset.modo = m; document.body.dataset.estilo = m === 'volar' ? estilo : ''; dios?.empuniar(m === 'volar' && estilo === 'parca');
    if (m === 'salto') { aterrizaje = undefined; if (llegada) { salto.llegar(j, CENTRO.x, CENTRO.z, salida.giro); traerPersonaje(); } else saltar(); }
    if (m === 'escoba' || m === 'hipogrifo') { aterrizaje = undefined; montar(m, pies); }
    // Con el auto y con el traje se rompen cosas: los materiales tienen que saber recortarse
    if (m === 'auto' || m === 'volar' && estilo === 'traje') { if (dios) dios.dano.golpes = true; if (derrumbe.rotura.prender(render) && jugando) { carga.que = m === 'auto' ? 'el auto' : 'el traje'; carga.cambio(['sombras']); } }
    if (enVehiculo(m)) {
      manejo = m === 'bici' ? biciManejo : m === 'lancha' ? barco : autoManejo; const tactil = matchMedia('(pointer: coarse)').matches;
      if (m === 'lancha') { if (!lanchaExplicada) { lanchaExplicada = true; avisar(tactil ? 'Flechas: avanzar y frenar · Palanca: doblar (hasta el borde, a fondo) · «Caminar» para bajarte' : 'W acelera · Shift a fondo · S frena · E cámara · R vuelve al muelle · 1 te bajás'); } }
      else if (!manejo.puesto) avisar(tactil ? 'Flechas: avanzar y frenar · Palanca: doblar' + (m === 'bici' ? ' (hasta el borde, apurás)' : '') : m === 'bici' ? 'W pedalea · Shift apura · S frena · E cámara · R vuelve a la calle' : 'W acelera · S frena · Espacio, freno de mano · E cámara · R vuelve a la calle');
      manejo.subir(j.x, j.z, j.giro); control.desvio = (dx, dy) => { manejo.camara.mover(dx, dy); return true; };
    }
  };
  /** Pone al que mira donde arranca cada modo. Todavía no se ve ni se maneja nada: falta preparar ese lugar. */
  const salpica = new Salpicadura(); escena.add(salpica.malla); ajustes.registrar('salpicaduras', (si) => { salpica.activa = si; }); ajustes.registrar('espejoLago', (v) => { agua.material.uniforms.espejado.value = v; });
  // La serpiente del lago (leviatan.ts). Con ?serpiente en la dirección viene a buscarte y asoma seguido, para verla sin esperar
  const lacar = mundo.lagos.reduce((a, b) => (b.area[0][0].length > a.area[0][0].length ? b : a)), orilla = lacar.area[0][0];
  const xs = orilla.filter((_, i) => !(i % 2)), zs = orilla.filter((_, i) => i % 2).map((y) => -y);
  const leviatan = new Leviatan(new Honduras(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), (x, z) => relieve.altura(x, z) < lacar.cota - HONDO && cotaAgua([lacar], x, z) > 0), lacar.cota);
  leviatan.seguido = new URLSearchParams(location.search).has('serpiente'); if (leviatan.seguido) leviatan.falta = 0;
  escena.add(leviatan.grupo);
  // La lancha del lago (lancha.ts y lanchaVista.ts): espera en el muelle
  const barco = new Barco({
    cota: lacar.cota, amarre: amarre(), avisar, libre: (x, z) => !chunks.edificioEn(x, z, 0.25), piso: (x, z) => Math.max(relieve.altura(x, z) + subido(x, z), cotaAgua([lacar], x, z)),
    navega: (x, z) => relieve.adentro(x, z, 30) && relieve.altura(x, z) < lacar.cota - 0.3 && cotaAgua([lacar], x, z) > 0 && !estorbaEnElAgua(x, z),
    tierra: (x, z) => relieve.adentro(x, z, 30) && (tablas(x, z) !== null || relieve.altura(x, z) > lacar.cota + 0.1) && !casa.pared(x, z, x, z),
  });
  escena.add(barco.grupo); intocable(barco.grupo); ajustes.registrar('sonidoAuto', (si) => { barco.activo = si; if (!si) barco.callar(); });
  let lanchaExplicada = false;
  // Tirarse en paracaídas (salto.ts y saltoVista.ts)
  const piso = (x: number, z: number) => Math.max(j.suelo(x, z), cotaAgua(mundo.lagos, x, z));
  const salto = new SaltoVista({ suelo: piso, adentro: (x, z) => relieve.adentro(x, z, 40), seguro: (x, z) => j.claro(x, z), libre: camaraLibre, avisar }, $<HTMLButtonElement>('bSalto'));
  escena.add(salto.grupo); intocable(salto.grupo); ajustes.registrar('sonidoVuelo', (si) => { salto.activo = si; if (!si) salto.callar(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) salto.callar(); else if (document.body.dataset.modo === 'salto') salto.oir(); });
  let saltoExplicado = false;
  const saltar = () => {
    salto.empezar(j, 0, 0); traerPersonaje(); // el centro del pueblo es la plaza San Martín
    if (!saltoExplicado) { saltoExplicado = true; avisar(matchMedia('(pointer: coarse)').matches ? 'Tocá «¡Saltar!» cuando quieras · Palanca para dirigirte · Flecha abajo para bajar más rápido' : 'Espacio: saltar y abrir el paracaídas · WASD y mouse para dirigirte · Shift baja más rápido'); }
  };
  /** Tocó el piso: sigue caminando, visto de atrás. */
  const llegar = () => {
    const s = salto.salto, lejos = Math.hypot(s.x - j.x, s.z - j.z) > 12, entrando = llegada; llegada = false; j.x = s.x; j.z = s.z; j.giro = s.rumbo; j.cabeceo = -0.12;
    if (!ajustes.valores.camaraPie) ajustes.poner('camaraPie', true);
    elegir('caminar'); personaje.rumbo = s.rumbo; if (lejos) avisar('Caíste donde no se podía: te corriste a un lugar firme');
    if (entrando) avisar(ganados.cuantos < total() ? `Plaza San Martín. Encontraste ${ganados.cuantos} de ${total()} objetos: juntá los que tienen luz, o miralos en «Objetos»${matchMedia('(pointer: coarse)').matches ? '' : ' (O)'}` : 'Plaza San Martín. Ya tenés todo: elegí arriba cómo seguir');
  };
  // La escoba voladora (escoba.ts y escobaVista.ts) y el hipogrifo (hipogrifo.ts y hipogrifoVista.ts)
  const casaDeVuelo = {
    suelo: (x: number, z: number) => j.suelo(x, z), agua: (x: number, z: number) => cotaAgua(mundo.lagos, x, z), adentro: (x: number, z: number) => relieve.adentro(x, z, 40), libre: camaraLibre, avisar,
    techo: (x: number, z: number) => {
      if (dios?.arrasado(x, z) || roto(x, z)) return -Infinity;
      const e = chunks.edificioEn(x, z, 0.5); if (e) return e.piso + e.pisos * e.alto + 1;
      return propias.en(x, z, 0.5) || mudados.en(x, z, 0.5) ? relieve.altura(x, z) + 8 : -Infinity;
    },
  };
  const escoba = new EscobaVista(casaDeVuelo), hipogrifo = new HipogrifoVista(casaDeVuelo), monturas = [escoba, hipogrifo];
  const montura = (m?: string) => (m === 'escoba' ? escoba : m === 'hipogrifo' ? hipogrifo : undefined);
  for (const v of monturas) escena.add(v.grupo, v.suelta);
  ajustes.registrar('sonidoVuelo', (si) => { for (const v of monturas) { v.activo = si; if (!si) v.callar(); } });
  document.addEventListener('visibilitychange', () => { for (const v of monturas) if (document.hidden) v.callar(); else if (v === montura(document.body.dataset.modo)) v.oir(); });
  const explicadas = new Set<string>();
  const montar = (m: 'escoba' | 'hipogrifo', pies: number) => {
    const v = montura(m)!, ojos = OJOS[m];
    v.oir(); v.subir(j.x, pies, j.z, j.giro); j.x = v.vuelo.x; j.z = v.vuelo.z; j.y = v.vuelo.y + ojos; j.cabeceo = Math.max(-0.35, Math.min(0.35, j.cabeceo));
    if (explicadas.has(m)) return; explicadas.add(m); const tactil = matchMedia('(pointer: coarse)').matches;
    avisar(m === 'escoba'
      ? (tactil ? 'Palanca y mirada para volar · Flechas: subir y bajar · «Caminar» para aterrizar y bajarte' : 'W adelante, hacia donde mirás · Espacio sube · Q baja · Shift rápido · F aterriza · 1 te bajás')
      : (tactil ? 'Palanca para caminar · Flecha de arriba: despegar y subir · «Caminar» para bajarte' : 'W camina, Shift galopa · Espacio despega y sube · Q baja · F aterriza · 1 te bajás'));
  };
  /** En el aire, primero aterriza y después se baja; sobre el agua lo deja en la costa. */
  const bajarseDeMontura = () => { const v = montura(j.modo)!, e = v.vuelo; if (e.enPiso || !e.aterrizar()) elegir('caminar'); else v.bajarse = true; };
  const posarse = () => { if (!montura(j.modo)!.vuelo.aterrizar()) avisar('Sobre el agua no se puede aterrizar'); };
  const colocar = (m: Modo) => {
    jugando = true; llegada = m === 'salto';
    j.modo = m; j.x = salida.x; j.z = salida.z; j.y = j.suelo() + DESPEGUE.alto; j.giro = salida.giro; j.cabeceo = 0.02;
    elegir(m); precargar();
    if (pedida && m === 'volar' && j.ir(pedida[0], -pedida[1])) { j.y = j.suelo() + Math.max(2, pedida[2]); j.giro = pedida[3]; j.cabeceo = pedida[4]; }
    camaraPie.saltar(); personaje.rumbo = j.giro;
  };
  const abrirCampo = (g: number) => { if (camara.fov !== g) { camara.fov = g; camara.updateProjectionMatrix(); } };
  let campoPegado = false; // el de una vista pegada dura hasta moverse. Con la pantalla parada, cerrarlo dejaría ver muy poco a los costados
  const campoDe = () => { // volando se abre con la velocidad; apenas toca el piso va al de caminar, mientras la cámara entra en los ojos
    const { campo, campoPie, campoVelocidad } = ajustes.valores, aPie = j.modo === 'caminar' || (aterrizaje && aterrizaje.golpe >= 0);
    if (j.modo === 'salto') return campo + (campoVelocidad && salto.salto.fase === 'libre' ? Math.min(14, salto.salto.vel * 0.18) : 0);
    if (montura(j.modo)) return campo + (campoVelocidad ? Math.min(12, j.vel * 0.27) : 0);
    if (enVehiculo(j.modo)) return campoVelocidad ? manejo.camara.campo + campo - 68 : campo;
    return aPie && camara.aspect >= 1 ? campoPie : j.modo === 'volar' && campoVelocidad ? campoVolando(campo, j.vel) + (barrera.golpe >= 0 ? 9 * Math.exp(-barrera.golpe * 2.5) * sacudon : 0) : campo;
  };
  const vista = () => {
    const [lat, lon] = aGeo(j.x, j.z);
    return { lat, lon, rumbo: aRumbo(j.giro), inclinacion: T.MathUtils.radToDeg(j.cabeceo), ojo: j.y - j.suelo(), campo: camara.fov };
  };
  const pisando = () => (j.modo === 'volar' || j.modo === 'salto' || montura(j.modo) ? null : chunks.veredaEn(j.x, j.z));
  const mirando = () => chunks.mirado(camara.position, camara.getWorldDirection(new T.Vector3()));
  const copiar = () => {
    const v = pisando(), e = mirando(), t = textoVista(vista()) + (v ? ` · vereda ${v}` : '') + (e ? ` · edificio ${e.id}${e.nombre && ` (${e.nombre})`}` : '');
    return navigator.clipboard.writeText(t).then(() => avisar(`Copiado: ${t}`), () => avisar(t));
  };
  for (const c of ['campo', 'campoPie', 'campoVelocidad'] as const) ajustes.registrar(c, () => { campoPegado = false; });
  ajustes.registrar('relieve', usarRelieve);
  ajustes.registrar('banderines', usarBanderines);
  ajustes.registrar('calle', (si) => { usarCalle(si); motor.sombrasViejas(); });
  ajustes.registrar('lineasRuta', (v) => rutas.lineas(v)); ajustes.registrar('alambrados', (si) => { rutas.alambrar(si); motor.sombrasViejas(); });
  ajustes.registrar('efectosClima', (v) => { clima.efectos = v; });
  ajustes.registrar('clima', (v) => { clima.elegir(v); if (!jugando) clima.saltar(); });
  ajustes.registrar('efectosHora', (v) => { hora.efectos = v; hora.saltar(); });
  ajustes.registrar('modoHora', (v) => { hora.modo = v; if (v !== 'real') hora.hora = ajustes.valores.horaDelDia; hora.saltar(); $('dHora').hidden = v === 'fija'; });
  let aMano = false; // al mover la hora o el mes, se deja la fija o la real
  const elegida = () => { hora.hora = ajustes.valores.horaDelDia % 24; hora.mes = ajustes.valores.mes; hora.saltar(); if (aMano && hora.modo !== 'acelerado') ajustes.poner('modoHora', 'mano'); };
  ajustes.registrar('horaDelDia', elegida); ajustes.registrar('mes', elegida); aMano = true;
  ajustes.registrar('duraDia', (v) => { hora.dura = v; });
  ajustes.registrar('viento', (v) => { viento.ajuste = v; });
  ajustes.registrar('pasto', (v) => { pasto.densidad = v; });
  ajustes.registrar('velocidadLibre', (si) => { j.libre = si; });
  ajustes.registrar('nombres', (v) => { $('carteles').hidden = !v; });
  ajustes.registrar('cuadros', (v) => { $('dCuadros').hidden = !v; });
  const brujula = crearBrujula($('brujula'));
  crearPanel($('controlesAjustes'));
  const abrir = (id: string) => { document.exitPointerLock?.(); control.soltar(); $<HTMLDialogElement>(id).showModal(); };
  // ---------- mapa (mapa3d.ts): se arma la primera vez que se abre
  let mapa: Mapa3d | undefined, armando = false; const dMapa = $<HTMLDialogElement>('dMapa');
  const abrirMapa = async () => {
    manejo.callar(); abrir('dMapa'); if (mapa) return mapa.abrir(j.x, j.z, j.giro); if (armando) return;
    armando = true; const espera = $('mCargando'); espera.textContent = 'Dibujando el mapa…'; espera.hidden = false;
    try {
      const inflar = async (b: Blob) => new Uint8Array(await new Response(b.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
      const [{ crearMapa3d }, lejos, simples] = await Promise.all([import('./mapa3d'), cargarLejos(__VERSION__), traer(dato('casas.bin')).then(inflar)]);
      mapa = await crearMapa3d({ mundo, relieve, indice, imagen, lejos, casas: simples, manchas: manchas(capa.ed), caminos: nuevos, chica: CHICA, ir: irA });
      espera.hidden = true; if (dMapa.open) mapa.abrir(j.x, j.z, j.giro);
    } catch (e) { console.warn('mapa', e); espera.textContent = 'No se pudo armar el mapa. Cerralo y abrilo de nuevo para probar otra vez.'; }
    armando = false;
  };
  dMapa.addEventListener('close', () => { mapa?.cerrar(); if (CHICA) { mapa?.soltar(); mapa = undefined; } }); // en el celular no quedan dos lienzos ocupando memoria
  /** Ir a lo elegido en el mapa. A un lugar con frente se llega mirándolo: a pie, desde la calle; volando, por arriba de los techos. */
  const irA = ({ x, z, frente, lugar }: Destino) => {
    if (!lugar) return void viajar(x, z);
    const f = frente ?? 180, r = T.MathUtils.degToRad(f), vuela = j.modo === 'volar' || !!montura(j.modo), d = vuela ? 40 : frente === undefined ? 25 : 14;
    if (!viajar(x + Math.sin(r) * d, z - Math.cos(r) * d)) return;
    if (enVehiculo(j.modo)) return; // queda en la calle más cercana, como lo deja viajar
    j.giro = aGiro((f + 180) % 360); j.cabeceo = vuela ? -0.4 : 0; if (j.modo === 'volar') j.y = j.suelo() + 21;
  };
  const viajar = (x: number, z: number) => {
    if (llegada) { avisar('Primero aterrizá'); return false; }
    if (j.modo === 'salto') elegir('caminar'); // irse por el mapa corta el salto
    $<HTMLDialogElement>('dMapa').close();
    if (relieve.adentro(x, z, 30) && Math.hypot(x - j.x, z - j.z) > 200) carga.viaje(); // lejos: queda la imagen de donde estaba hasta que el otro lugar esté armado
    if (!j.ir(x, z)) { avisar('Ese punto queda fuera del mapa'); return false; } if (enVehiculo(j.modo)) manejo.traer(x, z, manejo.auto.giro);
    const v = montura(j.modo); if (v) { v.traer(x, z, j.giro); j.y = v.vuelo.y + OJOS[j.modo]; }
    campoPegado = false; camaraPie.saltar(); personaje.rumbo = j.giro;
    return true;
  };
  const control = new Controles($<HTMLCanvasElement>('lienzo'), j, (k) => {
    if (dios?.tecla(k)) return;
    if (k === 'Digit1') { if (montura(j.modo)) bajarseDeMontura(); else elegir('caminar'); } else if (k === 'Digit2') elegir('volar'); else if (k === 'Digit3') elegir('volar', 'parca'); else if (k === 'Digit4') elegir('auto'); else if (k === 'Digit5') elegir('bici'); else if (k === 'Digit6') elegir('lancha'); else if (k === 'Digit7') elegir('salto'); else if (k === 'Digit8') elegir('escoba'); else if (k === 'Digit9') elegir('hipogrifo'); else if (montura(j.modo) && k === 'KeyF') posarse(); else if (j.modo === 'salto' && k === 'KeyR') { if (!llegada) saltar(); } else if (k === 'KeyO') abrirObjetos(); else if (k === 'KeyF') aterrizar(); else if (enVehiculo(j.modo) && k === 'KeyE') avisar(`Cámara: ${manejo.otraVista().toLowerCase()}`); else if (enVehiculo(j.modo) && k === 'KeyR') manejo.enderezar(); else if (j.modo === 'caminar' && k === 'KeyE') otraCamara();
    else if (k === 'KeyM') abrirMapa(); else if (k === 'KeyH') abrir('dAyuda'); else if (k === 'KeyG') abrir('dAjustes'); else if (k === 'KeyC') copiar();
    else if (k === 'KeyN') ajustes.poner('nombres', !ajustes.valores.nombres); else if (k === 'KeyP') dios?.alternar();
    else if (k === 'KeyV') { ajustes.poner('velocidadLibre', !ajustes.valores.velocidadLibre); avisar(ajustes.valores.velocidadLibre ? 'Sin velocidad máxima: con Shift seguís acelerando' : 'Velocidad máxima según la altura'); }
  }, (e) => { if (dios?.rueda(e)) return true; if (j.modo !== 'caminar' || !ajustes.valores.camaraPie) return false; camaraPie.acercar(e.deltaY < 0 ? 1 / 1.15 : 1.15); return true; });
  dios = new ModoDios({
    render, camara, relieve, lagos: mundo.lagos, ruido, alturas: texturaAlturas(relieve), version: __VERSION__, ruina: (x, z, r) => derrumbe.ruina(x, z, r), huellas: dato('huellas.json'), ojo: camara.position, avisar, lienzo: $('lienzo'), lugar: $('dios'), barra: $('poderesParca'), enRisco,
    jugando: () => jugando && !carga.tapado, rumbo: () => Math.atan2(-Math.cos(j.giro), -Math.sin(j.giro)), sombras: () => motor.sombrasViejas(), nublar: (si) => clima.elegir(si ? 'nublado' : ajustes.valores.clima), apoyar: () => { for (const f of alCortar) f(); },
    otras: () => { const l = casas?.todas ?? []; if (l.length !== otras.n) otras = { n: l.length, a: [...l.map((c) => c.anillo), ...indice.hitos.edificios.map((e) => e.anillos[0].map((v, i) => v + indice.hitos.origen[i % 2]))] }; return otras.a; },
    tapar: () => { carga.que = 'el modo dios'; carga.cambio(['sombras']); }, reconstruido: () => derrumbe.borrar(),
  }); escena.add(dios.grupo); let otras: { n: number; a: number[][] } = { n: -1, a: [] };
  document.querySelectorAll<HTMLElement>('[data-modo]').forEach((b) => (b.onclick = () => {
    if (document.body.classList.contains('inicio')) carga.elegir(b.dataset.modo as Modo);
    else if (j.modo === 'volar' && b.dataset.modo === 'caminar' && matchMedia('(pointer: coarse)').matches) aterrizar(); // en el celular no hay tecla F
    else if (montura(j.modo) && b.dataset.modo === 'caminar') bajarseDeMontura();
    else elegir(b.dataset.modo as Modo, b.dataset.estilo as Estilo | undefined);
    b.blur();
  }));
  // Lo que ya se tiene se baja de antemano: así al subirse no aparece de a poco
  const precargar = () => {
    if (ganados.tiene('auto')) autoManejo.precargar();
    if (ganados.tiene('bici')) biciManejo.precargar();
    if (ganados.tiene('lancha')) void barco.precargar();
    if (ganados.tiene('escoba')) void escoba.precargar();
    if (ganados.tiene('hipogrifo')) void hipogrifo.precargar();
    trajes.traje.precargar(); // también sin tenerlo: está flotando en la plaza, a la vista al caer
  };
  // Los botones de arriba: solo lo que ya se tiene
  const marcarGanados = () => {
    if (jugando) precargar();
    for (const b of document.querySelectorAll<HTMLElement>('#barraModos button')) b.hidden = !ganados.permite(b.dataset.modo as Modo, b.dataset.estilo as Estilo | undefined);
    $('nObjetos').textContent = `${ganados.cuantos}/${total()}`;
  };
  const abrirObjetos = () => {
    const lista = $('listaObjetos'); lista.replaceChildren();
    for (const o of OBJETOS) {
      const li = document.createElement('li'), nombre = document.createElement('strong'), dato = document.createElement('span'); nombre.textContent = o.nombre;
      if (ganados.tiene(o.id)) {
        const b = document.createElement('button'); b.textContent = matchMedia('(pointer: coarse)').matches ? 'Usar' : `Usar (${o.tecla})`; b.onclick = () => { $<HTMLDialogElement>('dObjetos').close(); elegir(o.modo, o.estilo); };
        dato.textContent = '✓ Encontrado'; li.append(nombre, dato, b);
      } else {
        const lejos = (s: (typeof objetos.sitios)[number]) => Math.hypot(s.x - j.x, s.z - j.z), s = objetos.sitios.filter((q) => q.da === o.id).sort((a, b) => lejos(a) - lejos(b))[0];
        if (!s) dato.textContent = 'Por ahora no está en el mapa';
        else { const d = lejos(s); dato.textContent = `A ${d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`}, hacia el ${cardinal((T.MathUtils.radToDeg(Math.atan2(s.x - j.x, j.z - s.z)) + 360) % 360)}`; }
        li.append(nombre, dato);
      }
      lista.append(li);
    }
    $('cuantos').textContent = `Encontraste ${ganados.cuantos} de ${total()}`; abrir('dObjetos');
  };
  $('bObjetos').onclick = abrirObjetos; marcarGanados();
  let seguro = 0; const bReiniciar = $('bReiniciar');
  bReiniciar.onclick = () => { // dos toques: borrar sin querer no tiene vuelta
    if (!seguro || performance.now() - seguro > 4000) { seguro = performance.now(); bReiniciar.textContent = 'Tocá de nuevo para borrar lo encontrado'; return; }
    seguro = 0; bReiniciar.textContent = 'Reiniciar objetos encontrados';
    if (jugando && !llegada && j.modo !== 'caminar') elegir('caminar');
    ganados.reiniciar(); marcarGanados(); $<HTMLDialogElement>('dAjustes').close(); avisar('Listo: hay que encontrar todo de nuevo');
  };
  // Dónde queda cada vehículo a la vista: se lo acomoda cuando el pueblo ya está cargado ahí
  const acomodar = (s: (typeof objetos.sitios)[number]) => {
    if (enElAgua(s.x, s.z)) { s.puesto = true; return; }
    if (Math.hypot(s.x - j.x, s.z - j.z) > 220 || !hayCasas || !chunks.datosEn(s.x - 25, s.z - 25, s.x + 25, s.z + 25)) return;
    s.puesto = true;
    if (s.da === 'auto' && s.propio) { if (!autoManejo.puesto) autoManejo.estacionar(s.x, s.z, 0, true); s.x = autoManejo.auto.x; s.z = autoManejo.auto.z; return; }
    const d = j.claro(s.x, s.z); s.x = d.x; s.z = d.z; if (!s.propio) return;
    if (s.da === 'bici') { if (!biciManejo.puesto) biciManejo.estacionar(s.x, s.z, 0, true); s.x = biciManejo.auto.x; s.z = biciManejo.auto.z; }
    else if (s.da === 'escoba' || s.da === 'hipogrifo') montura(s.da)!.dejar(s.x, s.z, 0);
  };
  /** Los objetos del mapa: se muestran y, al pasar caminando, quedan para siempre. */
  const buscar = (dt: number, t: number) => {
    for (const s of objetos.sitios) if (!s.puesto) acomodar(s);
    objetos.actualizar(j.x, j.z, t, (id) => ganados.tiene(id));
    for (const [id, traje] of [['volar', trajes.traje], ['parca', trajes.parca]] as const) { // flotando, esperando dueño
      const s = objetos.sitios.find((q) => q.da === id);
      if (!s || ganados.tiene(id) || (pedida && j.modo === 'volar') || !dt) continue; // con dt 0 las cuentas del traje quedan en NaN para siempre
      const ver = Math.hypot(s.x - j.x, s.z - j.z) < 300;
      traje.grupo.visible = ver; if (id === 'parca') traje.polvo.visible = ver;
      if (ver) traje.actualizar(s.x, relieve.altura(s.x, s.z) + chunks.escalon(s.x, s.z) + 1.75, s.z, Math.atan2(s.x - j.x, s.z - j.z), 0, 0, dt);
    }
    if (j.modo !== 'caminar' || carga.tapado) return;
    for (const s of objetos.sitios) {
      const o = fichaDe(s.da), agua = enElAgua(s.x, s.z);
      if (!s.puesto || ganados.tiene(s.da) || Math.hypot(s.x - j.x, s.z - j.z) > (agua ? 9 : o.radio) || (!agua && Math.abs(j.suelo() - j.suelo(s.x, s.z)) > 4)) continue; // al agua no se entra: se junta desde la orilla
      ganados.encontrar(s.da); marcarGanados();
      if (s.da === 'volar' || s.da === 'parca') { const traje = s.da === 'volar' ? trajes.traje : trajes.parca; traje.grupo.visible = false; traje.volver(); if (s.da === 'parca') trajes.parca.polvo.visible = false; }
      avisar(`¡Encontraste: ${o.nombre}! ${matchMedia('(pointer: coarse)').matches ? 'Usalo desde los botones de arriba' : `Usalo con la tecla ${o.tecla}`} · ${ganados.cuantos} de ${total()}`);
    }
  };
  $('bMapa').onclick = abrirMapa; $('bAjustes').onclick = $('bAjustes0').onclick = () => abrir('dAjustes'); $('bAyuda').onclick = () => abrir('dAyuda'); $('bAcerca').onclick = () => abrir('dAcerca'); $('bCopiar').onclick = copiar;
  conectarPantalla([$('bPantalla'), $('bPantalla0')], avisar);
  document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => {
    if (e.target === d || (e.target as HTMLElement).closest('[data-cerrar]')) d.close();
  }));
  $('ir').onsubmit = (e) => {
    e.preventDefault();
    const c = leerVista($<HTMLInputElement>('irA').value);
    if (!c) return avisar('Pegá coordenadas (-40.1575, -71.3535), lo que copia la tecla C, o el enlace largo de Street View');
    if (c.rumbo !== undefined) elegir((c.ojo ?? 0) > 5 ? 'volar' : 'caminar', j.estilo);
    if (!viajar(...aLocal(c.lat, c.lon)) || c.rumbo === undefined) return;
    j.giro = aGiro(c.rumbo); j.cabeceo = T.MathUtils.degToRad(c.inclinacion ?? 0);
    if (j.modo === 'volar') j.y = j.suelo() + c.ojo!;
    if (c.campo) { campoPegado = true; abrirCampo(Math.min(100, Math.max(15, c.campo))); } // vuelve al normal al moverse
  };

  // ---------- nombres
  const carteles = [...mundo.lugares, ['barrio', 'La Islita', -3866, 350, 0] as Mundo['lugares'][number]].map(([clase, nombre, x, y, mayor]) => {
    const e = document.createElement('span'); e.textContent = nombre; e.className = clase; $('carteles').append(e);
    return { e, alcance: clase === 'cerro' ? 14000 : mayor ? 7000 : 2200, p: new T.Vector3(x, relieve.altura(x, -y) + (clase === 'cerro' ? 25 : 30), -y), w: 0, tapa: true, visto: -99 };
  });
  {
    const e = document.createElement('span'); e.textContent = 'Lago Lácar'; e.className = 'lago'; $('carteles').append(e);
    carteles.push({ e, alcance: 12000, p: new T.Vector3(-5200, 646, 600), w: 0, tapa: true, visto: -99 });
    const a = document.createElement('span'); a.textContent = 'Aeropuerto Chapelco'; $('carteles').append(a);
    carteles.push({ e: a, alcance: 24000, p: new T.Vector3(18600, 815, -9170), w: 0, tapa: true, visto: -99 });
  }
  const v = new T.Vector3();
  const tapado = (p: T.Vector3) => { // ¿hay un edificio o un cerro en el medio?
    if (chunks.mirado(camara.position, v.subVectors(p, camara.position).normalize(), Math.min(150, p.distanceTo(camara.position)), 2)) return true;
    for (let k = 1; k < 24; k++) { v.lerpVectors(camara.position, p, k / 24); if (relieve.altura(v.x, v.z) > v.y + 4) return true; }
    return false;
  };
  // Averiguarlo es caro: cada nombre se vuelve a fijar cada 12 cuadros, repartidos, y mientras tanto vale lo último
  const sigueTapado = (c: (typeof carteles)[number]) => { if (cuadro - c.visto >= 12) { c.tapa = tapado(c.p); c.visto = cuadro - (c.visto < 0 ? Math.floor(Math.random() * 12) : 0); } return c.tapa; };
  const ubicarCarteles = () => {
    const puestos: number[][] = [];
    for (const c of carteles.map((c) => ({ c, d: c.p.distanceTo(camara.position) })).sort((a, b) => a.d / a.c.alcance - b.d / b.c.alcance)) {
      const { e, p } = c.c, alcance = c.c.alcance * (1 - 0.75 * CLIMA_U.climA.value.y); v.copy(p).project(camara);
      const x = (v.x * 0.5 + 0.5) * innerWidth, y = (0.5 - v.y * 0.5) * innerHeight, w = (c.c.w ||= e.offsetWidth);
      const ver = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && c.d < alcance && c.d > 60
        && !puestos.some((q) => Math.abs(q[0] - x) < (q[2] + w) / 2 + 8 && Math.abs(q[1] - y) < 20) && !sigueTapado(c.c);
      e.style.visibility = ver ? 'visible' : 'hidden';
      if (!ver) continue;
      puestos.push([x, y, w]);
      e.style.opacity = String(Math.min(1, (1 - c.d / alcance) * 3)); e.style.transform = `translate(${x - w / 2}px,${y - 10}px)`;
    }
  };

  // ---------- bucle
  const ajustar = () => {
    render.setSize(innerWidth, innerHeight, false); camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix();
  };
  addEventListener('resize', ajustar); ajustar();
  let antes = performance.now(), t = 0, cuadro = 0, contados = 0, desde = antes;
  // Adónde se está yendo, para tener armado el lugar antes de llegar: cayendo, el punto de llegada (desde el avión no se pide nada, por la altura); rápido, unos segundos más adelante
  const porDelante = () => {
    if (j.modo === 'salto' && salto.salto.fase !== 'piso') { const x = llegada ? CENTRO.x : j.x, z = llegada ? CENTRO.z : j.z; return { x, y: relieve.altura(x, z), z }; }
    if (j.vel < 12) return undefined;
    const d = Math.min(400, j.vel * 4); return { x: j.x - Math.sin(j.giro) * d, y: j.y, z: j.z - Math.cos(j.giro) * d };
  };
  const dibujar = (ahora: number) => {
    if (dMapa.open && mapa) { antes = ahora; return; } // el mapa tapa todo
    const dt = Math.min(0.05, Math.max(0.001, (ahora - antes) / 1000)), ms = ahora - antes; antes = ahora; t += dt; cuadro++;
    portero.empezar(motor.sello); cola.empezar(cola.cargando ? 30 : jugando ? 4 : 8);
    if (jugando) {
      const e = control.leer(), manejando = enVehiculo(j.modo), quieto = carga.tapado || !!document.querySelector('dialog[open]');
      if (aterrizaje && !aterrizaje.vale(j)) { aterrizaje = undefined; trajeVuelo.volver(); }
      if (!quieto) { if (!aterrizaje) j.paso(e, dt); else if (aterrizaje.paso(j, dt)) { aterrizaje = undefined; trajeVuelo.volver(); elegir('caminar'); } }
      if (j.modo === 'salto' && !quieto) { salto.paso(e, j, dt); if (salto.salto.fase === 'piso') llegar(); }
      const m = montura(j.modo); if (m && !quieto) { m.paso(e, j, dt); if (m.bajarse) { if (m.vuelo.enPiso) elegir('caminar'); else if (!m.vuelo.bajando) m.bajarse = false; } }
      if (manejando) { if (quieto) manejo.callar(); else manejo.paso(control.conducir(dt), dt); const a = manejo.auto; j.x = a.x; j.z = a.z; j.y = a.y + 1.2; j.giro = a.giro; j.cabeceo = 0; j.vel = a.vel; }
      if (barrera.paso(j.vel, quieto ? 0 : dt, j.modo === 'volar')) { if (ajustes.valores.sonidoVuelo) { trueno.abrir(); trueno.golpe(1, 1.9, 520, 0, 0.008); trueno.golpe(0.8, 1.4, 300, 48, 0.008); } const e = $('mach'); e.classList.remove('va'); void e.offsetWidth; e.classList.add('va'); }
      estampido.paso(dt, j.x, j.y, j.z, j.velocidad, vueloTerceraPersona ? barrera.cono : 0, vueloTerceraPersona ? barrera.golpe : -1);
      if (j.vel > 0.5) campoPegado = false;
      if (!campoPegado) { const g = campoDe(), d = g - camara.fov; abrirCampo(Math.abs(d) < 0.05 ? g : camara.fov + (j.modo === 'volar' ? T.MathUtils.clamp(d * dt * 4, -60 * dt, 60 * dt) : d * Math.min(1, dt * 7))); } // al cambiar de modo se cierra o se abre de a poco
      const pie = j.modo === 'caminar' ? Math.sin(j.recorrido * 4.2) * 0.028 * Math.min(1, j.vel) : 0;
      const tres = j.modo === 'volar' && vueloTerceraPersona;
      if (j.modo === 'volar') despega = Math.min(1, despega + dt / DESPEGUE.dura);
      const atras = aterrizaje ? aterrizaje.lejos : suave(despega);
      trajeVuelo.grupo.visible = tres && atras > 0.2; // más cerca, la cámara está adentro del casco
      if (tres) {
        if (aterrizaje && aterrizaje.resta < 1) trajeVuelo.aterrizar(j.x, j.y, j.z, j.giro, aterrizaje.resta, aterrizaje.golpe, aterrizaje.lejos, aterrizaje.fuerza, dt); else trajeVuelo.actualizar(j.x, j.y, j.z, j.giro, j.cabeceo, j.inclinacion, dt);
        trajeVuelo.seguir(camara, j, atras); camara.position.y = Math.max(camara.position.y, relieve.altura(camara.position.x, camara.position.z) + enRisco(camara.position.x, camara.position.z) + 0.6);
      } else {
        camara.position.set(j.x, j.y + pie, j.z);
        camara.rotation.set(j.cabeceo, j.giro, j.inclinacion);
      }
      const aPie = j.modo === 'caminar' && ajustes.valores.camaraPie;
      if (aPie) traerPersonaje(); else camaraPie.saltar();
      if (aPie && personaje.hay) {
        const paso = quieto ? 0 : dt, v = j.velocidad;
        camaraPie.seguir(camara, j, dt, camaraLibre);
        if (Math.hypot(v.x, v.z) > 0.4) personaje.girar(Math.atan2(-v.x, -v.z), paso); // mira para donde va
        const pies = j.y - j.estatura; personaje.animar(j.vel, paso, !j.apoyado); personaje.poner(j.x, pies, j.z, (j.estatura + 0.19) / 1.74, j.apoyado ? pies : j.suelo());
        personaje.grupo.visible = !camaraPie.encima;
      } else personaje.grupo.visible = false;
      if (manejando) manejo.seguir(camara, dt, sacudon);
      salto.siempre(quieto ? 0 : dt, t);
      if (j.modo === 'salto') salto.seguir(camara, j, dt);
      buscar(quieto ? 0 : dt, t);
      for (const v of monturas) v.siempre(quieto ? 0 : dt, t); const mio = montura(j.modo); if (mio) { traerPersonaje(); mio.seguir(camara, j, dt); }
      const ola = dios?.desastres?.aguaEn(j.x, j.z) ?? -Infinity;
      if (ola > j.suelo() + 1 && j.modo === 'caminar') { const [vx, vz] = dios!.desastres!.empuje(j.x, j.z), nx = j.x + vx * dt, nz = j.z + vz * dt; if (relieve.adentro(nx, nz, 30)) { j.x = nx; j.z = nz; } camara.position.y = Math.max(camara.position.y, ola + 0.5 + Math.sin(t * 2.1) * 0.25); camara.rotation.z += Math.sin(t * 1.7) * 0.06 * sacudon; } // la ola se lo lleva flotando
      const tiembla = (dios?.desastres?.sacude ?? 0) ** 2 * sacudon; if (tiembla > 1e-4) { camara.position.x += Math.sin(t * 61) * 0.22 * tiembla; camara.position.y += Math.sin(t * 73 + 1) * 0.22 * tiembla; camara.rotation.z += Math.sin(t * 47) * 0.014 * tiembla; camara.rotation.x += Math.sin(t * 53 + 2) * 0.01 * tiembla; }
      const zumba = barrera.sacude * sacudon; if (zumba > 0.01 && j.modo === 'volar') { camara.position.x += Math.sin(t * 71) * 0.09 * zumba; camara.position.y += Math.sin(t * 83 + 1) * 0.09 * zumba; camara.rotation.z += Math.sin(t * 57) * 0.016 * zumba; camara.rotation.x += Math.sin(t * 64 + 2) * 0.008 * zumba; }
      if (aterrizaje) { const [lado, sube, gira] = aterrizaje.temblor; camara.position.x += Math.cos(j.giro) * lado * sacudon; camara.position.z -= Math.sin(j.giro) * lado * sacudon; camara.position.y += sube * sacudon; camara.rotation.z += gira * sacudon; }
    } else { // portada: vuelta lenta sobre la bahía
      const a = 2.2 + t * 0.02;
      camara.position.set(Math.sin(a) * 2900 - 300, 1450, Math.cos(a) * 2900); camara.lookAt(200, 640, 0);
      [j.x, j.y, j.z] = camara.position.toArray();
    }
    const alto = Math.max(0, j.sobreSuelo());
    hora.paso(dt, j.x, j.suelo() + 1.7, j.z); clima.paso(dt); viento.paso(dt);
    const parca = jugando && j.modo === 'volar' && j.estilo === 'parca'; tormenta.paso(dt, parca, hora.viva); metal.paso(dt, parca); motor.nublar(clima.sol); const pixel = (2 * Math.tan(T.MathUtils.degToRad(camara.fov / 2))) / render.domElement.height; lluvia.actualizar(dt, alto, pixel);
    if (jugando) {
      // Dónde está el agua se mira cada tanto: cuesta más que el resto
      if ((faltaEscuchar -= dt) < 0) { faltaEscuchar = 0.4; lejosAgua = distanciaAlAgua(j.x, j.z, (x, z) => bajoElLago(mundo.lagos, relieve, x, z)); lejosArroyo = distanciaAlArroyo(j.x, j.z, datosArroyos.cauces); }
      const suena = mezcla({ sol: hora.viva ? hora.altura : 30, alto, msnm: j.suelo(), vel: j.modo === 'salto' && salto.salto.fase === 'libre' ? j.vel * 2.2 : j.vel, lluvia: CLIMA_U.climA.value.y, viento: viento.ajuste * viento.clima, lago: lejosAgua, arroyo: lejosArroyo, centro: Math.hypot(j.x, j.z), enAuto: j.modo === 'auto' || j.modo === 'salto' && salto.salto.fase === 'avion' });
      const tapa = 1 - tormenta.k; suena.pajaros *= tapa; suena.grillos *= tapa; suena.pueblo *= tapa; // con la parca se callan
      ambiente.paso(suena);
    }
    for (const v of vehiculos) v.siempre(dt, pixel); if (jugando) barco.siempre(dt, j.x, j.z, j.modo === 'caminar' && ganados.tiene('lancha')); derrumbe.paso(dt, pixel); disparar(dt); bolas.paso(dt, camara.position); if (bolas.sacude > 0.02) { camara.position.x += Math.sin(t * 61) * 0.12 * bolas.sacude * sacudon; camara.position.y += Math.sin(t * 73 + 1) * 0.12 * bolas.sacude * sacudon; } derrumbe.rotura.seguir(j.x, j.z, j.y); const estela = j.modo === 'lancha' ? barco.estela : null;
    if (j.modo === 'lancha') salpica.paso(dt, t, estela ?? j, estela ? lacar.cota : -Infinity, pixel, !!estela, { gotas: 0.35, arrastre: 0.25 });
    else salpica.paso(dt, t, j, j.modo === 'volar' && alto < 30 && cotaAgua(mundo.lagos, j.x, j.z) > j.suelo() ? cotaAgua(mundo.lagos, j.x, j.z) : -Infinity, pixel, jugando && j.modo === 'volar');
    const cercano = Math.min(j.modo === 'salto' ? (salto.salto.fase === 'avion' ? 4 : 1) : trajeVuelo.grupo.visible ? 1.5 : personaje.grupo.visible || montura(j.modo) ? 0.15 : 15, Math.max(0.1, alto * 0.12)); // el plano cercano sube con la altura: más precisión a lo lejos
    if (Math.abs(cercano - camara.near) > camara.near * 0.05) { camara.near = cercano; camara.updateProjectionMatrix(); }
    camara.updateMatrixWorld(); if (control.suelto !== dios!.abierto) control.suelto = dios!.abierto; if (!carga.tapado) dios!.paso(dt);
    vias.seguir(j.x, j.z, alto); sendas.actualizar(camara.position); pegados.actualizar(camara.position.x, camara.position.z); terreno.actualizar(camara.position);
    // En la portada se va cargando la plaza, que es de donde se sale
    const plaza = !jugando && !carga.tapado, centro = jugando || !plaza ? camara.position : { x: salida.x, y: j.suelo(salida.x, salida.z), z: salida.z };
    if (chunks.actualizar(centro, camara.position, { x: -Math.sin(j.giro), z: -Math.cos(j.giro) }, jugando ? porDelante() : undefined)) motor.sombrasViejas(); if (cercos.actualizar(camara.position.x, camara.position.z)) motor.sombrasViejas(); if (rutas.actualizar(camara.position)) motor.sombrasViejas();
    if ((jugando && alto < 60) || carga.adelanta) { RIPIO_N.pedir(__VERSION__); CESPED.pedir(__VERSION__); pedirAsfalto(__VERSION__); pedirPisos(__VERSION__); }
    for (const h of hitos.children) acercar(h, h.position.distanceTo(camara.position) < CERCA + 25);
    singulares.actualizar(camara.position, ajustes.valores.detalleCasas); islita.actualizar(camara.position, ajustes.valores.detalleCasas);
    if (jugando) { carteles3D.actualizar(j.x, j.z, alto); tapas.actualizar(j.x, j.z, alto); }
    if (jugando) pajaros.actualizar(dt, camara.position.x, camara.position.y, camara.position.z, [-Math.sin(j.giro), -Math.cos(j.giro)], alto, CLIMA_U.climA.value.y);
    motor.apuro = cola.cargando; motor.seguir(j.x, j.suelo(), j.z, alto);
    if (arboles?.actualizar(camara.position)) motor.sombrasViejas();
    arboles?.recortar(camara); if (riscos?.grupo.visible && riscos.actualizar(camara)) motor.sombrasViejas();
    // Mientras se carga, el pasto y las matas esperan a que estén los cuadrados: sin ellos no saben dónde crecer
    const siembra = !carga.tapado || !chunks.faltan;
    if (jugando) { if (siembra) pasto.actualizar(camara, alto, t); } else if (plaza) pasto.preparar(salida.x, salida.z, t);
    if (siembra && maleza?.actualizar(camara, alto, t)) motor.sombrasViejas(2); // en el mapa más grueso una mata no llega a un píxel
    if (jugando) leviatan.paso(dt, t, { x: j.x, z: j.z, alto });
    vidaLejana(dt);
    arroyos.actualizar(camara.position, t, __VERSION__); agua.material.uniforms.t.value = t; (cielo.material as T.ShaderMaterial).uniforms.t.value = t;
    if (carga.tapado && jugando) { pajaros.alistar(); portero.preparar([materialesSuelo.muestra, pajaros.grupo, leviatan.grupo, personaje.grupo, objetos.grupo, ...figuras, salpica.malla, ...autoManejo.preparar, ...biciManejo.preparar, barco.grupo, salto.grupo, escoba.grupo, escoba.suelta, hipogrifo.grupo, hipogrifo.suelta, ...dios!.preparar, ...[humo?.objeto, ventanas, focos, autos?.objeto].filter((o) => !!o)]); } // aparecen más tarde: que no estrenen sombreador jugando
    graficos.paso(jugando && !carga.tapado ? ms : 0, carga.borrador);
    motor.dibujar(escena, camara, alto);
    cola.empezar(cola.cargando ? 25 : jugando ? 3 : 8); portero.seguir(); cola.correr(); // lo que tardó el dibujo no cuenta
    if (carga.tapado) return;
    if (jugando) brujula(aRumbo(j.giro));
    if (jugando && enVehiculo(j.modo)) { $('tVel').textContent = String(Math.round(j.vel * 3.6)); $('tMarcha').textContent = manejo.marcha; $('tablero').style.setProperty('--vueltas', String(Math.min(1, manejo.auto.vueltas / manejo.auto.ficha.motor.corte))); }
    if (jugando && ajustes.valores.nombres) ubicarCarteles();
    contados++;
    if (ahora - desde > 500) {
      $('dCuadros').textContent = `${Math.round((contados * 1000) / (ahora - desde))} cuadros/s · ${Math.round(graficos.escala * 100)} %`;
      contados = 0; desde = ahora;
    }
    if (jugando && cuadro % 6 === 0) {
      if (hora.viva) $('dHora').textContent = `${enHoras(Math.floor(hora.hora * 60 + 1e-6) / 60)}${hora.altura > 0 && hora.aca < 0.5 ? ' · sol tras el cerro' : ''}`;
      $('dHora').hidden = !hora.viva;
      $('dVel').textContent = `${Math.round(j.vel * 3.6)} km/h${j.modo === 'volar' && j.vel > SONIDO * 0.8 ? ` · Mach ${(j.vel / SONIDO).toFixed(1).replace('.', ',')}` : ''}${j.modo === 'volar' && j.libre ? ' · sin límite' : ''}`;
      $('dAlt').textContent = `${Math.round(j.suelo())} msnm` + (j.modo === 'volar' ? ` · ${Math.round(alto)} m de vuelo` : j.modo === 'salto' ? ` · ${Math.max(0, Math.round(salto.salto.alto))} m de altura` : montura(j.modo) ? ` · ${Math.round(montura(j.modo)!.vuelo.alto)} m de vuelo` : '');
      const e = mirando(), v = [pisando()?.replace(/-/g, ' '), e?.nombre].filter(Boolean).join(' · ');
      $('dVereda').hidden = !v; if (v) $('dVereda').textContent = v;
      const c = vista();
      $('dCoord').textContent = `${c.lat.toFixed(6)}, ${c.lon.toFixed(6)}`;
      $('dCamara').textContent = `${cardinal(c.rumbo)} ${c.rumbo.toFixed(0)}° · incl. ${c.inclinacion.toFixed(0)}° · ojo ${c.ojo.toFixed(1)} m · campo ${c.campo.toFixed(0)}° · E ${j.x.toFixed(0)} N ${(-j.z).toFixed(0)}`;
    }
  };
  const cerca = () => (arboles?.faltan ?? 0) + (jugando ? Math.ceil((pasto.cuenta().faltan + (maleza?.cuenta().faltan ?? 0)) / 20) : 0);
  carga.enganchar({
    render, portero, dibujar, colocar,
    faltan: () => {
      const cuadrados = chunks.faltan, programas = portero.faltan, bajando = pedidos.faltan + imagenes.faltan, armando = cola.faltan + cerca() + vias.faltan + terreno.caminos.faltan;
      return { falta: { bajadas: bajando, manzanas: cuadrados, materiales: programas, armado: armando },
        que: cuadrados ? `faltan ${cuadrados} manzanas` : bajando ? `bajando casas, árboles, modelos y texturas (${bajando})` : armando ? 'plantando y armando' : `faltan ${programas} materiales` };
    }, sombras: () => motor.porHacer, alTerminar: (si) => { motor.tranquilo = si; },
    // Con la portada a la vista se va dejando lista la plaza, que es de donde se suele salir
    adelantar: () => { portero.preparar([pasto.grupo, tapas.grupo, carteles3D.grupo, ...(maleza ? [maleza.grupo] : []), ...(arboles ? [arboles.grupo] : [])]); },
    entrar: () => { control.activo = true; antes = performance.now(); }, avisar,
    // Jugando, sin tapar: lo que está por aparecer cerca o se está bajando
    pendiente: () => (jugando ? imagenes.faltan + pedidos.faltan + chunks.faltanEn(200) : 0),
  });
  if (import.meta.env.DEV || import.meta.env.MODE === 'medir') Object.assign(window, { sma: { objetos, ganados, escoba, hipogrifo, salto, personaje, camaraPie, ambiente, manejo: autoManejo, biciManejo, barco, derrumbe, bolas, cercos, leviatan, dios, carga, portero, cola, vista, arroyos, chunks, carteles3D, j, trajes, barrera, elegir, render, camara, terreno, vias, rutas, escena, dibujar, relieve, tapas, usarRelieve, pasto, ajustes, graficos, motor, viento, clima, pajaros, hora, HORA_U, CLIMA_U, calidadRender, efectosRender } });

  await carga.portada();
}

$('version').textContent = `versión ${__VERSION__}`;
for (const c of cambios) {
  const d = document.createElement('details'), h = document.createElement('summary'), u = document.createElement('ul'); d.open = c === cambios[0];
  h.innerHTML = '<strong></strong> <small></small>'; h.firstElementChild!.textContent = `${c.version} · ${c.titulo}`; h.lastElementChild!.textContent = c.fecha.split('-').reverse().join('/');
  for (const l of c.cambios) { const i = document.createElement('li'); i.textContent = l; u.append(i); }
  d.append(h, u); $('novedades').append(d);
}
if (import.meta.env.PROD) vigilarVersiones(__VERSION__, $<HTMLButtonElement>('actualizar'), avisar, (f) => !f.includes(LA_OTRA), () => huellaEdiciones);
iniciar().catch((e) => {
  console.error(e); cerrarIntro(true); $('barraCarga').hidden = $('elegir').hidden = true;
  $('estado').textContent = /webgl/i.test(String(e)) ? 'Este navegador no puede mostrar 3D: activá la aceleración por hardware y recargá.' : 'Algo falló al armar el mapa. Recargá la página para probar de nuevo.';
});
