import * as T from 'three';
import { Gizmo, aEscuadra, dePasos } from './gizmo';
import { gravedad } from './gravedad';
import novedades from '../../editor/cambios.json';
import { INICIO, type Inicio, MUROS, PISO_CASA, TECHOS, ladosDe, type ArbolPuesto, type Cerco, type CambioEdificio, type Cosa, type Ediciones, type Lugar, type Objeto, type Puesta } from '../src/ediciones';
import type { Casa } from '../src/casas';
import { MEDIOS, armarCaras, ladoDe, type Edificio } from '../src/edificios';
import { juntasDe } from '../src/muebles';
import { deCasa, deEdificio } from '../src/pegados';
import { dondeVa, panoDe, type Obra, type Pegado } from '../src/pegado';
import { hayModelo } from '../src/muebles';
import { usarCatalogo } from '../src/props';
import { esColor, fichaDe, leerCatalogo, valorDe, type Prop } from './catalogo';
import { alLado, apuntar, asentar, huellaDe } from './pegar';
import { FORMAS } from '../src/techos';
import { conectar, lugarGuardado, ofrecerVolver } from './actualizar';
import { ESTIRA, INCLINA, LENTE, NORMAL, ESPERA, acotar, correr, cuartoDeVuelta, empujeDeBorde, haciaElSuelo } from './iso';
import { abrirAyuda, temaDe } from './ayuda';
import { conectarPublicar } from './publicar';
import { buscar, llano, type Sitio } from './buscar';
import { cajasDeEsquina, tocaEsquina, ladoCercano, tocaArbol, tocaCasa, tocaCerco, tocaEdificio, tocaParte, tocaForma, tocaSuelo, type Blanco } from './elegir';
import { Casar, cambiada, detalles, encima as queEncima, principales } from './casar';
import { alNivel, paredes, type CasaPropia } from '../src/propias';
import { Mudador, conLugar } from './mudar';
import { alternar, borrarVarios, cajaDe, correrVarios, largoEn, puntosDe, vive, type Con as ConJuntos, type Miembro } from './juntos';
import { conCartel, sinCartel, conInicio, conRecogibles, conMarca, sinMarca, ajustarCasa, conCasa, llevarCasa, sinCasa, Historia, conArbol, conCosa, conPegado, copiarPegados, sinPegado, conCercos, conEdificio, conFrente, sinCamino, sinCerco, sinCosa, sinEdificio, sinVereda } from './historia';
import { CLASES } from '../src/cercos';
import { Cercar, deslizador, estiloDe, muestras, plano, tarjetas, type Cercable } from './cercar';
import { TIPOS_CAMINO, curva, largoDe, type CaminoPropio } from '../src/caminoPropio';
import { Regar, type Regado } from './regar';
import { bordeTramo, conBordeTramo, corridoTramo, conArroyo, conTramo, lugarEnTramo, quieto, sinArroyo, type TramoCauce } from './tramos';
import { ANCHOS_ARROYO, type ArroyoPropio } from '../src/arroyosCambiados';
import { ANCHO_K, medioDe as medioCauce } from '../src/campoCauce';
import { FOTO, Trazar, conAncho, conTipo, reparos, tiposDeCamino } from './trazar';
import { bordeDe, conBorde, deslizadorLado, ladoHacia, izquierda, nombresDeLado, LADOS, type Lado } from './lados';
import { veredaPuesta } from '../src/callesCambiadas';
import { conBorde as conBordeCalle, conBordes, conVeredaDeLado, corridoCalle, limitesDeLado, bordeCalle, conAnchos, conCuadras, conVereda, limitesVereda, topeEntero, veredaDe, nombreDeCuadra, sinCuadras, TIPOS_CALLE, type Cuadra, type Medida } from './cuadras';
import { Anchar, conNodo, minimoDe, nodosDe, topeDe } from './anchar';
import { largo, tramo, type TipoCalle } from '../src/callesCambiadas';
import { TIPOS_MARCA, barrasDe, medidas as medidaDe, sobreMarca, type Marca, type Pintada, type TipoMarca } from '../src/marcas';
import { LARGO_NOMBRE, girada, type CartelEsquina, type Esquina, type Tabla } from '../src/esquinas';
import { Mundo } from './mundo';
import { Escenario } from './escenario';
import { dibujado } from '../src/reemplazos';
import { COLORES, aplicar, borde, bordeCamino, bordeCasa, bordeCerco, bordeVereda, grupos as gruposDeMaterial, nombreDeVereda, parteDe, tinteDe, type Brocha, type Efecto, type Material, type Sitio as Apuntado } from './materiales';
import { FORMA, MATERIALES, nombreDe } from './nombres';
import { MARCAS, OBJETOS, deArbolado, deProps, filtrar, juntar, retratar, silueta, type Planta } from './paleta';
import './estilo.css';
import { OBJETOS as PICKUPS, type Clave } from '../src/desbloqueos';
import { RECOGIBLES, TOPE_RECOGIBLES, recogiblesDe, type Recogible } from '../src/recogibles';
import { Pines, nombreDeClave } from './pickups';

declare const __VERSION__: string;
const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const hacer = <K extends keyof HTMLElementTagNameMap>(que: K, props: Record<string, unknown> = {}, ...hijos: (Node | string)[]) => { const e = Object.assign(document.createElement(que), props); e.append(...hijos); return e; };
let reloj = 0; const avisar = (t: string, ms = 4000) => { const a = $('aviso'); a.textContent = t; a.hidden = false; clearTimeout(reloj); reloj = window.setTimeout(() => { a.hidden = true; }, ms); };
const redondo = (v: number, n = 100) => Math.round(v * n) / n;

/** Lo elegido. En árboles y objetos, `base` es su identidad y `vino`, cómo estaba en el mapa (sin él, no se sabe o es agregado). */
type Eleccion = { que: 'varios'; l: Miembro[] } | { que: 'edificio'; id: string; en: Lugar } | { que: 'cerco'; id: string } | { que: 'propia'; id: string } | { que: 'camino'; id: string } | { que: 'pegado'; id: string } | { que: 'arroyo'; id: string } | { que: 'rio'; t: TramoCauce } | { que: 'calle'; c: Cuadra; toda: boolean } | { que: 'marca'; id: string; /** Como venía, si todavía no se la cambió. */ vino?: Marca } | { que: 'esquina'; id: string; vino?: CartelEsquina } | { que: 'pickup'; /** Vacío: la lista de todos. */ id: string } | { que: 'cosa'; base: Omit<Cosa, 'a'>; vino?: Puesta };
const mundo = new Mundo(); let historia: Historia, huella = '', elegido: Eleccion | null = null, sueltos = new Set<string>(), sucio = 60, guardando = false;
let ladoElegido: number | null = null; // el frente que muestra el panel del edificio
/** El edificio en modo edición. `sel`: su elección, para volver a él; `copia`: era un duplicado, y deshacer lo puede sacar. */
type Editable = Extract<Eleccion, { que: 'edificio' } | { que: 'propia' }>;
let editando: { sel: Editable; copia: boolean } | null = null, parte: string | null = null; const escenario = new Escenario(mundo);
const pedirDibujo = (n = 4) => { sucio = Math.max(sucio, n); };
const DE_CAPA: Record<string, string> = { calle: 'Cosas de la calle', arbolado: 'Al pie de los árboles', puestos: 'Muebles del pueblo' };
const nombreDeArbol = (t: string) => mundo.arboles?.tiposDeArbol.find((q) => q.tipo === t)?.nombre ?? nombreDe(t);

// ---------- el estado
function cambiar(n: Ediciones, clave = '') { historia.hacer(cercar.vecinos(n), clave); refrescar(); }
let mostrando: Promise<void> = Promise.resolve();
/** Lleva lo que se ve a como dice el historial. `campos`: si hay que rehacer el panel (no, mientras se escribe en él). */
function refrescar(campos = true) {
  olvidarPrevia();
  mostrando = mundo.mostrar(historia.actual).then(() => { marcar(); if (campos) pintarPanel(); pedirDibujo(30); }, (e) => { console.error(e); avisar('No se pudo mostrar el cambio. Fijate si el servidor del editor sigue abierto.'); });
  pintarBarra(); pintarLista(); void revisar();
}
let vuelta = 0;
async function revisar() {
  const yo = ++vuelta; try { const s = await mundo.sinDuenio(historia.actual); if (yo === vuelta && [...s].sort().join() !== [...sueltos].sort().join()) { sueltos = s; pintarLista(); } } catch (e) { console.warn(e); }
}
const cosaDe = (id: string) => historia.actual.cosas.find((c) => c.id === id);
/** Dónde está ahora lo elegido, o null si se borró o ya no existe. */
function puestaDe(s: Extract<Eleccion, { que: 'cosa' }>): Puesta | null { const c = cosaDe(s.base.id); return c ? c.a : s.vino ?? null; }
const cercoDe = (id: string): Cerco | undefined => historia.actual.cercos?.find((c) => c.id === id);
const arroyoDe = (id: string): ArroyoPropio | undefined => historia.actual.arroyos?.find((c) => c.id === id);
const regadoDe = (): Regado | null => { if (elegido?.que === 'rio') return { tramo: elegido.t }; const a = elegido?.que === 'arroyo' && arroyoDe(elegido.id); return a ? { arroyo: a } : null; };
const caminoDe = (id: string): CaminoPropio | undefined => historia.actual.caminos?.find((c) => c.id === id);
const propiaDe = (id: string): CasaPropia | undefined => historia.actual.casas?.find((c) => c.id === id), natural = (x: number, z: number) => mundo.relieve.natural(x, z);
const casaDe = (id: string): Casa | undefined => mundo.casas?.todas.find((c) => c.id === id);
function edificioDe(id: string): { e: Edificio; k: string; origen: Lugar } | null { const m = mundo.mudados.de(id); if (m) return { e: m.e, k: '', origen: m.origen }; for (const [k, d] of mundo.chunks.armados) { const e = d.edificios.find((q) => q.id === id); if (e) return { e, k, origen: d.origen }; } return null; }
const esquinaDe = (s: Eleccion | null): CartelEsquina | undefined => (s?.que === 'esquina' ? historia.actual.carteles?.find((c) => c.id === s.id) ?? s.vino : undefined);
const marcaDe = (s: Eleccion | null): Marca | undefined => (s?.que === 'marca' ? historia.actual.marcas?.find((m) => m.id === s.id) ?? s.vino : undefined);
const pegadoDe = (id: string): Pegado | undefined => historia.actual.pegados?.find((p) => p.id === id);
let props: Prop[] = [], sinProps = 0; // el catálogo (texturas/props.json), y cuánto trae que este editor no sabe dibujar
/** Un edificio de cualquier clase que esté a la vista, como lo necesita lo que se pega a sus paredes. */
function obraDe(id: string): Obra | null {
  const h = mundo.propias.de(id); if (h) return { ...deEdificio(h.e, h.c.en), nombres: paredes(h.c) }; const q = edificioDe(id); if (q) return deEdificio(q.e, q.origen); const c = casaDe(id); return c ? deCasa(c) : null;
}
/** Dónde está algo pegado, o null si su edificio no está a la vista. */
const sitioDe = (p: Pegado) => { const o = obraDe(p.casa); return o && dondeVa(o, p); };
const nombreDeObjeto = (tipo: string, datos?: Puesta['datos']) => fichaDe(props, tipo, datos)?.nombre ?? nombreDe(tipo);
const medio = (e: Edificio, [ox, oy]: Lugar): Lugar => { const r = e.anillos[0], xs = r.filter((_, i) => !(i % 2)), ys = r.filter((_, i) => i % 2); return [redondo((Math.min(...xs) + Math.max(...xs)) / 2 + ox), redondo((Math.min(...ys) + Math.max(...ys)) / 2 + oy)]; };

function elegir(b: Blanco | null) { viendoInicio = clavando = false; elegido = b && deBlanco(b); marcar(); pintarPanel(); pedirDibujo(30); }
function deBlanco(b: Blanco): Eleccion | null {
  if (b.que === 'pickup') return { que: 'pickup', id: b.id };
  if (b.que === 'edificio') { const o = edificioDe(b.e.id); return o && { que: 'edificio', id: b.e.id, en: medio(b.e, o.origen) }; }
  if (b.que === 'casa') { const r = b.c.anillo, m = (o: number) => { const l = r.filter((_, i) => i % 2 === o); return redondo((Math.min(...l) + Math.max(...l)) / 2); }; return { que: 'edificio', id: b.c.id, en: [m(0), m(1)] }; }
  if (b.que === 'cerco') return { que: 'cerco', id: b.c.id }; if (b.que === 'propia') return { que: 'propia', id: b.c.id }; if (b.que === 'camino') return { que: 'camino', id: b.c.id }; if (b.que === 'pegado') return { que: 'pegado', id: b.p.id };
  if (b.que === 'esquina') return { que: 'esquina', id: b.c.id, ...(b.c.de ? { vino: b.c } : {}) };
  if (b.que === 'marca') return { que: 'marca', id: b.m.id, ...(b.m.de ? { vino: b.m } : {}) }; if (b.que === 'objeto') return deObjeto(b.o); return deArbol(b.p);
}
const nuevoId = () => crypto.randomUUID().slice(0, 8);
function deObjeto(o: Objeto): Eleccion {
  if (o.cosa) { const { a: _, ...base } = o.cosa; return { que: 'cosa', base }; }
  const [, , giro, escala, datos] = o.puesto; return { que: 'cosa', base: { id: nuevoId(), clase: 'objeto', tipo: o.tipo, capa: o.capa, de: [redondo((o.de ?? o.en)[0]), redondo((o.de ?? o.en)[1])] }, vino: { en: o.en, giro, escala, ...(datos ? { datos } : {}) } };
}
function deArbol(p: ArbolPuesto): Eleccion {
  if (p.cosa) { const { a: _, ...base } = p.cosa; return { que: 'cosa', base }; }
  const { tipo, en, alto, copa, azar, giro, podado } = p; return { que: 'cosa', base: { id: nuevoId(), clase: 'arbol', tipo, de: p.de ?? en }, vino: { en, giro, alto, copa, azar, podado } };
}
function poner(a: Puesta | null, clave = '') {
  if (elegido?.que !== 'cosa') return;
  if (a) a = { ...a, en: [redondo(a.en[0]), redondo(a.en[1])], giro: redondo(Math.atan2(Math.sin(a.giro), Math.cos(a.giro)), 1000), ...(a.azar === undefined ? {} : { azar: redondo(a.azar, 1e6) }) };
  const { base } = elegido, antes = puestaDe(elegido)?.en ?? null, ed = historia.actual; if (!a) elegido = null;
  cambiar(base.clase === 'arbol' ? conArbol(ed, base, a, antes, antes && mundo.pieDe(antes), a && mundo.vereda(a.en)) : conCosa(ed, base, a), clave && `${base.id} ${clave}`); if (a && base.clase === 'objeto') avisarCalle(base.tipo, a);
}
/** Avisa si un objeto quedó en la calle o en el agua. Lo pone igual: a veces es a propósito. */
function avisarCalle(tipo: string, a: Puesta) {
  if (tipo === 'cordon-amarillo' || tipo === 'alcorque') return; const pisa = mundo.pisa(undefined, []), l = huellaDe(a.en, a.giro, a.escala ?? 1, modeloDe(tipo, a.datos).caja).map(([x, y]) => pisa(x, y)); if (l.includes('calle')) avisar('Ojo: está pisando la calle.'); else if (l.includes('agua')) avisar('Ojo: está sobre el agua.');
}
function borrar() {
  if (elegido?.que === 'pickup') return borrarPickup(elegido.id);
  if (elegido?.que === 'varios') { const { l } = elegido; elegido = null; cambiar(borrarVarios(historia.actual, l, conJuntos())); return avisar(`${l.length} cosas borradas. Ctrl+Z las trae de vuelta.`); }
  if (elegido?.que === 'pegado') { const p = pegadoDe(elegido.id); elegido = null; if (!p) return; cambiar(sinPegado(historia.actual, p.id)); return avisar(`${nombreDeObjeto(p.tipo, p.datos)}: borrado. Ctrl+Z lo trae de vuelta.`); }
  if (elegido?.que === 'esquina') { const c = esquinaDe(elegido); elegido = null; if (!c) return; cambiar(c.de ? conCartel(historia.actual, { ...c, a: null }) : sinCartel(historia.actual, c.id)); return avisar('Cartel de esquina: borrado. Ctrl+Z lo trae de vuelta.'); }
  if (elegido?.que === 'marca') { const m = marcaDe(elegido); elegido = null; if (!m) return; cambiar(m.de ? conMarca(historia.actual, { ...m, a: null }) : sinMarca(historia.actual, m.id)); return avisar(`${TIPOS_MARCA[m.tipo].nombre}: borrada. Ctrl+Z la trae de vuelta.`); }
  if (elegido?.que === 'cerco') return sacarCerco(elegido.id);
  if (elegido?.que === 'rio') return regar.nodo === null ? avisar('Los arroyos del mapa no se borran. Con un punto elegido, Supr lo saca.') : regar.sacarNodo();
  if (elegido?.que === 'arroyo') { const a = arroyoDe(elegido.id); if (a && regar.nodo !== null && a.puntos.length > 2) return regar.sacarNodo(); return sacarArroyo(elegido.id); }
  if (elegido?.que === 'camino') { const c = caminoDe(elegido.id); if (c && trazar.nodo !== null && c.puntos.length > 2) return trazar.sacarNodo(c); return sacarCamino(elegido.id); }
  if (elegido?.que === 'propia') { const { id } = elegido; elegido = null; cambiar(sinCasa(historia.actual, id)); return avisar('Casa borrada: el terreno volvió a como estaba. Ctrl+Z la trae de vuelta.'); }
  if (elegido?.que === 'edificio') return borrarEdificio(elegido); if (elegido?.que === 'calle') return anchar.nodo !== null ? anchar.sacarNodo() : avisar('Las calles del mapa no se borran: se les cambia el ancho y el piso.');
  if (elegido?.que !== 'cosa') return;
  const n = elegido.base.clase === 'arbol' ? nombreDeArbol(elegido.base.tipo) : nombreDeObjeto(elegido.base.tipo, puestaDe(elegido)?.datos); poner(null); avisar(`${n}: borrado. Ctrl+Z lo trae de vuelta.`);
}
function duplicar() {
  if (elegido?.que === 'pickup') { const p = pickupDe(elegido.id); if (p) agregarPickup(p.da, [p.en[0] + 2, p.en[1]]); return; }
  if (elegido?.que === 'varios') return duplicarVarios(elegido.l);
  if (elegido?.que === 'pegado') {
    const p = pegadoDe(elegido.id), o = p && obraDe(p.casa); if (!p || !o) return; const n = alLado(o, p, nuevoId(), modeloDe(p.tipo, p.datos).caja); if (!n) return;
    elegido = { que: 'pegado', id: n.id }; return cambiar(conPegado(historia.actual, n));
  }
  if (elegido?.que === 'esquina') { const a = esquinaDe(elegido)?.a; if (!a) return; const g = mundo.rumbo(a.en) ?? 0, id = nuevoId(); elegido = { que: 'esquina', id }; return ponerEsquina({ id, a: { ...a, en: [a.en[0] + Math.cos(g) * 2, a.en[1] + Math.sin(g) * 2] } }); }
  if (elegido?.que === 'marca') { const m = marcaDe(elegido); if (!m?.a) return; const { a } = m, q = medidaDe(a.barras), d = m.tipo === 'senda' ? q.largo + 1 : 1.5, u = m.tipo === 'senda' ? a.giro : a.giro + Math.PI / 2, id = nuevoId(); elegido = { que: 'marca', id }; return ponerMarca({ id, tipo: m.tipo, a: { ...a, en: [a.en[0] + Math.cos(u) * d, a.en[1] + Math.sin(u) * d] } }); }
  const p = elegido?.que === 'propia' && propiaDe(elegido.id); if (p) { const d = p.largo + 6, n: CasaPropia = alNivel({ ...p, id: nuevoId(), en: [redondo(p.en[0] + Math.cos(p.giro) * d), redondo(p.en[1] + Math.sin(p.giro) * d)] }, natural); elegido = { que: 'propia', id: n.id }; return cambiar(copiarPegados(conCasa(historia.actual, n), p.id, n.id, n.en, nuevoId)); }
  if (elegido?.que === 'edificio') {
    const s = elegido, q = mudador.quien; if (q?.id !== s.id) return avisar('Este edificio todavía se está preparando, o es un modelo hecho a mano. Probá de nuevo en un segundo.'); const id = `${historia.actual.edificios[s.id]?.copia ?? s.id}c${nuevoId().slice(0, 4)}`, { ed: n, aviso } = mudador.duplicar(id);
    elegido = { que: 'edificio', id, en: q.en }; mudador.dejar(); cambiar(copiarPegados(n, s.id, id, n.edificios[id].en, nuevoId));
    return avisar(`Duplicado al lado. ${aviso ? `${aviso} ` : ''}Movelo con las flechas.`);
  }
  if (elegido?.que !== 'cosa') return; const a = puestaDe(elegido); if (!a) return;
  const { de: _, sigue: __, ...base } = elegido.base, d = Math.max(1.5, (a.copa ?? 0) * 1.5); elegido = { que: 'cosa', base: { ...base, id: nuevoId() } }; { const g = mundo.rumbo(a.en) ?? 0; poner({ ...a, en: [a.en[0] + Math.cos(g) * d, a.en[1] + Math.sin(g) * d] }); } // al lado, siguiendo la calle
}
/** Saca los cambios de algo: queda como vino del mapa. */
function volver(id: string, edificio: boolean) {
  if (id === 'recogibles') return cambiar(conRecogibles(historia.actual, null));
  if (id === 'inicio') { cambiar(conInicio(historia.actual, null)); return ponerBandera(); }
  if (Object.hasOwn(historia.actual.calles ?? {}, id)) return cambiar(sinCuadras(historia.actual, [id]));
  if (Object.hasOwn(historia.actual.veredas ?? {}, id)) return cambiar(sinVereda(historia.actual, id));
  if (historia.actual.carteles?.some((c) => c.id === id)) { if (elegido?.que === 'esquina' && elegido.id === id) elegido = null; return cambiar(sinCartel(historia.actual, id)); }
  if (historia.actual.marcas?.some((m) => m.id === id)) { if (elegido?.que === 'marca' && elegido.id === id) elegido = null; return cambiar(sinMarca(historia.actual, id)); }
  if (pegadoDe(id)) { if (elegido?.que === 'pegado' && elegido.id === id) elegido = null; return cambiar(sinPegado(historia.actual, id)); }
  if (propiaDe(id)) { if (elegido?.que === 'propia' && elegido.id === id) elegido = null; return cambiar(sinCasa(historia.actual, id)); }
  if (Object.hasOwn(historia.actual.cauces ?? {}, id)) { regar.nodo = null; return cambiar(conTramo(historia.actual, id, null)); }
  if (arroyoDe(id)) return sacarArroyo(id);
  if (caminoDe(id)) return sacarCamino(id);
  if (cercoDe(id)) { if (elegido?.que === 'cerco' && elegido.id === id) elegido = null; return cambiar(sinCerco(historia.actual, id)); }
  const c = cosaDe(id); if (elegido?.que === 'cosa' && elegido.base.id === id && !elegido.vino) elegido = null; // no se sabe dónde quedó: hay que volver a elegirlo
  const { copia, cambios } = historia.actual.edificios[id] ?? {}, era = copia ? undefined : cambios?.lugar?.era; if (copia && elegido?.que === 'edificio' && elegido.id === id) elegido = null; if (edificio) mudador.dejar(); // el cerco vuelve con él
  cambiar(edificio ? sinEdificio(era ? conLugar(historia.actual, id, [0, 0], '', { era }, (q, a) => cercar.rehuecar(q, a)) : historia.actual, id) : sinCosa(historia.actual, id)); if (c && !c.de) avisar('Era algo agregado con el editor: se sacó.');
}

// ---------- la marca de lo elegido y los tiradores
const MARCA = 0xff7a3c, vidrio = new T.MeshBasicMaterial({ color: MARCA, transparent: true, opacity: 0.24, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false }), fuerte = new T.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.2, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false }), linea = new T.LineBasicMaterial({ color: MARCA, toneMapped: false, fog: false });
const marca = new T.Group(), ancla = new T.Object3D(); mundo.encima.add(marca, ancla);
let tirador: Gizmo | undefined, arrastra = false, copia = false, movido = false, aLaCalle = true, desde: Puesta | null = null;
const modelos = new Map<string, { g: T.BufferGeometry[]; caja: T.Box3 }>();
function modeloDe(tipo: string, datos?: Puesta['datos']) {
  const k = tipo + JSON.stringify(datos ?? ''); let m = modelos.get(k);
  if (!m) { const j = juntasDe(tipo, datos).map(([, q]) => q), g = j.length ? j : [new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)], caja = new T.Box3(); /* uno desconocido se marca con un cubo, así se lo puede elegir y borrar */ for (const q of g) { q.computeBoundingBox(); caja.union(q.boundingBox!); } modelos.set(k, (m = { g, caja })); }
  return m;
}
const contorno = (caja: T.Box3) => { const c = caja.getSize(new T.Vector3()), l = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(c.x, c.y, c.z)), linea); caja.getCenter(l.position); return l; };
/** El lado que muestra el panel. */
function marcarPared(e: Edificio, [ox, oy]: Lugar, suma: (o: T.Object3D) => void) {
  if (ladoElegido === null || ladoElegido >= ladosDe(e)) return; const alero = e.piso + e.pisos * e.alto, l = ladoDe(e, ladoElegido), p = (a: number, z: number) => { const r = l.p(a, 0.12, z); return [r[0] + ox, z, -r[1] - oy]; }, [A, B, C, D] = [p(0, e.piso), p(l.largo, e.piso), p(l.largo, alero), p(0, alero)];
  suma(new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([A, B, C, A, C, D].flat(), 3)), fuerte));
}
function marcar(): void {
  marca.traverse((o) => { if (o.userData.propia) (o as T.Mesh).geometry.dispose(); }); marca.clear(); marca.position.set(0, 0, 0); marca.rotation.set(0, 0, 0); marca.scale.setScalar(1);
  const cerco = elegido?.que === 'cerco' ? cercoDe(elegido.id) : undefined; cercar.marcar(cerco ?? null); casar.marcar(null); mudador.marcar(false); trazar.marcar(elegido?.que === 'camino' ? caminoDe(elegido.id) ?? null : null); regar.marcar(regadoDe()); anchar.marcar(cuadraElegida()); ponerPines(); if (elegido?.que === 'cerco' || elegido?.que === 'camino' || elegido?.que === 'rio' || elegido?.que === 'arroyo') { tirador?.detach(); return; }
  if (elegido?.que === 'calle') { tirador?.detach(); const l = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(cuadrasDe(elegido).filter((c, i) => i < 80).flatMap((c) => bordeCalle(c.puntos, historia.actual.calles?.[c.clave] ?? medidas.get(c.clave)?.era ?? c.ancho, (x, z) => mundo.suelo(x, z))), 3)), linea); l.userData.propia = true; marca.add(l); return; }
  ejes();
  if (elegido?.que === 'varios') return marcarVarios(elegido);
  const s = elegido, suma = (o: T.Object3D, propia = true) => { o.userData.propia = propia; marca.add(o); };
  if (s?.que === 'edificio') {
    traerMudador(s); const q = edificioDe(s.id), c = q ? undefined : casaDe(s.id);
    if (c) { const m = mundo.casas!.mallaDe(c); if (!editando) suma(new T.Mesh(m, vidrio)); suma(new T.LineSegments(new T.EdgesGeometry(m, 30), linea)); }
    if (!q) return;
    const { e, origen: [ox, oy] } = q, pos: number[] = []; for (const l of armarCaras({ origen: q.origen, edificios: [e] }).values()) for (const v of l.pos) pos.push(v);
    if (!editando) suma(new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)), vidrio));
    const alero = e.piso + e.pisos * e.alto, v: number[] = []; for (const r of e.anillos) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, a = [r[i] + ox, -r[i + 1] - oy], b = [r[j] + ox, -r[j + 1] - oy]; for (const y of [e.piso, alero]) v.push(a[0], y, a[1], b[0], y, b[1]); v.push(a[0], e.piso, a[1], a[0], alero, a[1]); }
    suma(new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)), linea));
    marcarPared(e, q.origen, suma);
    return;
  }
  if (s?.que === 'propia') {
    const h = mundo.propias.de(s.id); if (!h) { tirador?.detach(); return; } const pos: number[] = []; for (const l of armarCaras({ origen: h.c.en, edificios: [h.e] }).values()) for (const v of l.pos) pos.push(v);
    if (!editando) suma(new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)), vidrio)); marcarPared(h.e, h.c.en, suma);
    ancla.position.set(h.c.en[0], h.c.y, -h.c.en[1]); ancla.rotation.set(0, h.c.giro, 0); ancla.scale.setScalar(1); if (tirador && tirador.object !== ancla) tirador.attach(ancla); casar.marcar(h.c); return;
  }
  if (s?.que === 'pegado') {
    const p = pegadoDe(s.id), d = p && sitioDe(p); if (!p || !d) { tirador?.detach(); return; } const m = modeloDe(p.tipo, p.datos); for (const g of m.g) suma(new T.Mesh(g, vidrio), false); suma(contorno(m.caja.clone().expandByScalar(0.03)));
    ancla.position.set(d.x, d.y, d.z); ancla.rotation.set(0, d.giro, 0); ancla.scale.setScalar(p.escala ?? 1); seguirAncla(); if (tirador && tirador.object !== ancla) tirador.attach(ancla); return;
  }
  if (s?.que === 'esquina') {
    const a = esquinaDe(s)?.a; if (!a) { tirador?.detach(); return; } const base = a.tablas[0].giro;
    for (const { caja, giro: g } of cajasDeEsquina(a)) { const c = caja.expandByScalar(0.02).getSize(new T.Vector3()), m = caja.getCenter(new T.Vector3()), forma = () => new T.BoxGeometry(c.x, c.y, c.z).translate(m.x, m.y, m.z).rotateY(g - base); suma(new T.Mesh(forma(), vidrio)); const f = forma(); suma(new T.LineSegments(new T.EdgesGeometry(f), linea)); f.dispose(); }
    ancla.position.set(a.en[0], mundo.suelo(a.en[0], -a.en[1]), -a.en[1]); ancla.rotation.set(0, base, 0); ancla.scale.setScalar(1); seguirAncla(); if (tirador && tirador.object !== ancla) tirador.attach(ancla); return;
  }
  if (s?.que === 'marca') {
    const m = marcaDe(s); if (!m?.a) { tirador?.detach(); return; } const { en, giro: g } = m.a, y = mundo.suelo(en[0], -en[1]);
    suma(new T.Mesh(formaDeMarca(m.a), fuerte)); suma(new T.LineSegments(new T.EdgesGeometry(formaDeMarca(m.a, true)), linea)); ancla.position.set(en[0], y, -en[1]); ancla.rotation.set(0, g, 0); ancla.scale.setScalar(1); seguirAncla(); if (tirador && tirador.object !== ancla) tirador.attach(ancla); return;
  }
  if (s?.que === 'pickup') {
    const p = pickupDe(s.id); if (!p) { tirador?.detach(); return; }
    suma(new T.LineSegments(new T.EdgesGeometry(new T.CylinderGeometry(1, 1, 3, 24).translate(0, 1.5, 0), 30), linea)); ancla.position.set(p.en[0], mundo.suelo(p.en[0], -p.en[1]), -p.en[1]); ancla.rotation.set(0, 0, 0); ancla.scale.setScalar(1); seguirAncla(); if (tirador && tirador.object !== ancla) tirador.attach(ancla); return;
  }
  const a = s && s.que === 'cosa' && puestaDe(s); if (!s || s.que !== 'cosa' || !a) { tirador?.detach(); return; }
  if (s.base.clase === 'arbol') {
    const h = a.alto!, r = a.copa!; const copa = new T.Mesh(new T.SphereGeometry(1, 16, 10), vidrio); copa.scale.set(r, h * 0.42, r); copa.position.y = h * 0.58; suma(copa);
    suma(new T.Mesh(new T.CylinderGeometry(0.15, 0.2, h * 0.4, 8).translate(0, h * 0.2, 0), vidrio)); suma(contorno(new T.Box3(new T.Vector3(-r, 0, -r), new T.Vector3(r, h, r))));
  } else { const m = modeloDe(s.base.tipo, a.datos); for (const g of m.g) suma(new T.Mesh(g, vidrio), false); if (!m.caja.isEmpty()) suma(contorno(m.caja.clone().expandByScalar(0.03))); }
  ancla.position.set(a.en[0], mundo.suelo(a.en[0], -a.en[1]) + (a.datos?.sube ?? 0), -a.en[1]); ancla.rotation.set(0, a.giro, 0); ancla.scale.setScalar(s.base.clase === 'objeto' ? a.escala ?? 1 : 1); seguirAncla();
  if (tirador && tirador.object !== ancla) tirador.attach(ancla);
}
function seguirAncla() { marca.position.copy(ancla.position); marca.quaternion.copy(ancla.quaternion); marca.scale.copy(ancla.scale); }
/** Qué se puede hacer con lo elegido: lo pegado a una pared se corre por ella; edificios y marcas cambian de medida por otro lado. */
function ejes() { const q = elegido?.que; tirador?.permitir({ pared: q === 'pegado', gira: q !== 'pegado' && q !== 'varios' && q !== 'pickup', escala: q === 'cosa' || q === 'pegado', alza: elegido?.que === 'cosa' && seAlza(elegido.base) }); }
/** Los objetos sueltos pueden quedar en alto. Los árboles no, ni lo que sigue al piso o lleva hojas sembradas aparte. */
const seAlza = (b: Omit<Cosa, 'a'>) => b.clase === 'objeto' && !['arbusto', 'alcorque', 'cordon-amarillo'].includes(b.tipo);
/** Los datos con esa altura; en el piso, sin ella. */
function conAltura(datos: Puesta['datos'], m: number): Puesta['datos'] { const { sube: _, ...d } = datos ?? {}, v = redondo(T.MathUtils.clamp(m, -3, 40)); return v ? { ...d, sube: v } : Object.keys(d).length ? d : undefined; }
// ---------- simular gravedad
/** Lo que se puede dejar caer: los objetos sueltos y las casas. Árboles, pintura y lo que sigue al piso ya están apoyados; lo de las paredes queda donde está. */
const cae = (m: Miembro) => m.que === 'propia' || (m.que === 'cosa' && seAlza(m.base));
/** Apoya cada uno sobre lo que tenga debajo, baje o suba, en un solo paso de deshacer. */
function dejarCaer(l: Miembro[]) {
  let ed = historia.actual, n = 0;
  for (const m of l) {
    if (m.que === 'propia') { const c = propiaDe(m.id); if (!c) continue; const y = redondo(alNivel(c, natural).y); if (Math.abs(y - c.y) < 0.02) continue; ed = ajustarCasa(ed, cambiada(c, { y }, natural), (k, a) => cercar.rehuecar(k, a)); n++; continue; }
    if (m.que !== 'cosa' || !seAlza(m.base)) continue; const a = puestaDe(m); if (!a) continue;
    const m0 = a.datos?.sube ?? 0, datos = conAltura(a.datos, gravedad(modeloDe(m.base.tipo, a.datos).g, a.en[0], -a.en[1], a.giro, a.escala ?? 1, (x, z) => mundo.suelo(x, z), (x, z) => mundo.apoyo(x, z)));
    if (Math.abs((datos?.sube ?? 0) - m0) < 0.005) continue; ed = conCosa(ed, m.base, { ...a, datos }); n++;
  }
  if (!n) return avisar(l.filter(cae).length > 1 ? 'Ya estaban apoyados.' : 'Ya está apoyado.'); cambiar(ed); avisar(n > 1 ? `${n} apoyados. Ctrl+Z los vuelve a como estaban.` : 'Apoyado. Ctrl+Z lo vuelve a como estaba.');
}
const botonGravedad = (l: () => Miembro[]) => hacer('button', { type: 'button', textContent: 'Simular gravedad', title: 'Lo baja (o lo sube, si quedó hundido) hasta que apoye en lo que tiene debajo', onclick: () => dejarCaer(l()) });
/** Las flechas: paralelas a la calle más cercana, o norte-sur. */
function ponerRumbo(si: boolean) { aLaCalle = mundo.aLaCalle = si; recordar(); $('rumbo').setAttribute('aria-pressed', String(si)); tirador?.orientar(); }
/** Lo pegado que está elegido, donde lo dejó el tirador. */
function pegadoEnAncla(): { p: Pegado; entra: boolean } | null {
  const p = elegido?.que === 'pegado' && pegadoDe(elegido.id), o = p && obraDe(p.casa), w = o && panoDe(o, p); if (!p || !o || !w) return null; const { position: q, scale: e } = ancla, { caja } = modeloDe(p.tipo, p.datos);
  if (tirador!.getMode() === 'scale') { const de = p.escala ?? 1, k = redondo(T.MathUtils.clamp([e.x, e.y, e.z].reduce((a, b) => (Math.abs(b - de) > Math.abs(a - de) ? b : a)), 0.2, 8)); return asentar(o, { ...p, escala: k }, caja); }
  const r = asentar(o, { ...p, s: ((q.x - w.a[0]) * w.va[0] + (-q.z - w.a[1]) * w.va[1]) / w.largo }, caja, undefined, q.y - o.piso); return r;
}
function armarTirador(lienzo: HTMLElement) {
  tirador = new Gizmo(mundo.camara, lienzo, (x, z) => mundo.rumbo([x, -z]) ?? 0); mundo.encima.add(tirador.getHelper());
  tirador.addEventListener('change', () => pedirDibujo());
  tirador.addEventListener('mouseDown', (e) => { arrastra = true; movido = false; copia = e.copia; if (elegido?.que === 'edificio') { mudador.empezar(copia); marca.visible = false; } desde = elegido?.que === 'cosa' ? puestaDe(elegido) : null; });
  tirador.addEventListener('objectChange', () => {
    const { position: p, scale: s } = ancla; movido = true; if (tirador!.getMode() === 'rotate' && !suelto && elegido?.que !== 'edificio') ancla.rotation.set(0, aEscuadra(new T.Euler().setFromQuaternion(ancla.quaternion, 'YXZ').y, tirador!.marco), 0); if (elegido?.que === 'propia') { const c = casaEnAncla(); if (c) { casar.marcar(null); marca.visible = false; if (!copia) mundo.propias.de(c.id)!.grupo.visible = false; const t = casar.previa(copia ? { ...c, id: '' } : c); p.y = c.y; if (t) avisar(t, 1500); } return; }
    if (elegido?.que === 'edificio') { let g = new T.Euler().setFromQuaternion(ancla.quaternion, 'YXZ').y; if (tirador!.getMode() === 'rotate' && !suelto) g = dePasos(g + mudador.eje, tirador!.marco) - mudador.eje; const t = mudador.mover([p.x, -p.z], g, suelto || tirador!.getMode() === 'rotate'); if (t) avisar(t, 1500); return; }
    if (elegido?.que === 'pegado') { const r = pegadoEnAncla(), o = r && obraDe(r.p.casa), d = o && dondeVa(o, r!.p); if (d) { p.set(d.x, d.y, d.z); s.setScalar(r!.p.escala ?? 1); seguirAncla(); } return; }
    if (elegido?.que === 'varios') { p.y = mundo.suelo(p.x, p.z); seguirAncla(); return apoyarVarios(); }
    const piso = mundo.suelo(p.x, p.z); p.y = tirador!.axis === 'Y' ? T.MathUtils.clamp(p.y, piso - 3, piso + 40) : piso + (desde?.datos?.sube ?? 0); s.setScalar(Math.min(8, Math.max(0.2, s.x))); seguirAncla();
  });
  tirador.addEventListener('mouseUp', () => {
    const otra = copia; copia = false; if (!movido) { arrastra = false; desde = null; if (elegido?.que === 'edificio') dejarDeMudar(); return; } if (elegido?.que === 'varios') { arrastra = false; return soltarVarios(elegido.l, otra); } if (otra) avisar('Duplicado: el original quedó en su lugar.');
    if (elegido?.que === 'pegado') { arrastra = false; const r = pegadoEnAncla(); if (r) { const n = otra ? { ...r.p, id: nuevoId() } : r.p; elegido = { que: 'pegado', id: n.id }; cambiar(conPegado(historia.actual, n)); if (!r.entra) avisar('Es más ancho que la pared.'); } return; }
    if (elegido?.que === 'pickup') { arrastra = false; return pickupEnAncla(elegido.id, otra); }
    if (elegido?.que === 'marca') { arrastra = false; return marcaEnAncla(otra); }
    if (elegido?.que === 'esquina') { arrastra = false; return esquinaEnAncla(otra); }
    if (elegido?.que === 'propia') { arrastra = false; const c = casaEnAncla(), h = c && mundo.propias.de(c.id); casar.esconder(); marca.visible = true; if (h) h.grupo.visible = true; if (c && otra) { const n = { ...c, id: nuevoId() }; elegido = { que: 'propia', id: n.id }; cambiar(copiarPegados(conCasa(historia.actual, n), c.id, n.id, n.en, nuevoId)); } else if (c) cambiar(llevarCasa(historia.actual, c, (q, a) => cercar.rehuecar(q, a))); return; }
    if (elegido?.que === 'edificio') { arrastra = false; if (!otra) return dejarDeMudar(); return copiarEdificio(elegido); }
    arrastra = false; if (!desde || elegido?.que !== 'cosa') return; const a = desde, { position: p, scale: s } = ancla, modo = tirador!.getMode(); desde = null; if (otra) { const { de: _, sigue: __, ...base } = elegido.base; elegido = { que: 'cosa', base: { ...base, id: nuevoId() } }; }
    const giro = new T.Euler().setFromQuaternion(ancla.quaternion, 'YXZ').y;
    if (modo === 'translate') poner({ ...a, en: [p.x, -p.z], ...(seAlza(elegido.base) ? { datos: conAltura(a.datos, p.y - mundo.suelo(p.x, p.z)) } : {}) }); else if (modo === 'rotate') poner({ ...a, giro });
    else if (elegido.base.clase === 'arbol') poner({ ...a, alto: redondo(T.MathUtils.clamp(a.alto! * s.x, 1, 60)), copa: redondo(T.MathUtils.clamp(a.copa! * s.x, 0.3, 20)) }); else poner({ ...a, escala: redondo(s.x) });
  });
  ejes();
}
// ---------- los pickups
const pines = new Pines(); mundo.encima.add(pines.grupo);
const ponerPines = () => pines.poner(recogiblesDe(historia.actual), (x, z) => mundo.suelo(x, z));
const pickupDe = (id: string): Recogible | undefined => recogiblesDe(historia.actual).find((q) => q.id === id);
/** La lista nueva entera: la primera vez que se toca algo, los de siempre pasan a ser propios. */
const ponerPickups = (l: Recogible[]) => cambiar(conRecogibles(historia.actual, l));
const conPickup = (p: Recogible) => recogiblesDe(historia.actual).map((q) => (q.id === p.id ? p : q));
const lugarDePickup = (e: number, n: number): [number, number] => [redondo(e), redondo(n)];
function agregarPickup(da: Clave, en: [number, number]) {
  if (recogiblesDe(historia.actual).length >= TOPE_RECOGIBLES) return avisar('No entran más pickups.');
  const p: Recogible = { id: nuevoId(), en: lugarDePickup(...en), da }; elegido = { que: 'pickup', id: p.id }; ponerPickups([...recogiblesDe(historia.actual), p]);
}
function borrarPickup(id: string) {
  const p = pickupDe(id); if (!p) return; elegido = { que: 'pickup', id: '' }; ponerPickups(recogiblesDe(historia.actual).filter((q) => q.id !== id)); avisar(`Pickup de ${nombreDeClave(p.da)}: borrado. Ctrl+Z lo trae de vuelta.`);
}
/** Lo deja donde está el tirador. `otra`: queda el que estaba y se pone uno igual. */
function pickupEnAncla(id: string, otra: boolean) { const p = pickupDe(id); if (!p) return; const en = lugarDePickup(ancla.position.x, -ancla.position.z); if (otra) return void agregarPickup(p.da, en); ponerPickups(conPickup({ ...p, en })); }
/** En el medio de lo que se ve. */
function agregarEnLaVista(da: Clave) {
  const b = $('lienzo').getBoundingClientRect(), p = lugarEn(b.left + b.width / 2, b.top + b.height / 2, 600);
  if (!p) return avisar('Mirá hacia el suelo, donde quieras ponerlo, y tocá de nuevo.'); agregarPickup(da, [p.x, -p.z]);
}
const abrirPickups = () => { salir(); if (brocha) dejarMateriales(); if (poniendo) dejarDePoner(); usarHerramienta('elegir'); elegido = { que: 'pickup', id: '' }; viendoInicio = clavando = false; const l = recogiblesDe(historia.actual); if (l.length) enfocar([l.reduce((a, q) => a + q.en[0], 0) / l.length, l.reduce((a, q) => a + q.en[1], 0) / l.length], 1, 45); marcar(); pintarPanel(); pedirDibujo(30); };
const irAPickup = (id: string) => { usarHerramienta('elegir'); elegido = { que: 'pickup', id }; enfocarElegido(); marcar(); pintarPanel(); pedirDibujo(30); };
function selectorDeClave(v: Clave, alCambiar: (c: Clave) => void, nombre: string) { const s = hacer('select', { ariaLabel: nombre, onchange: () => alCambiar(s.value as Clave) }, ...PICKUPS.map((o) => hacer('option', { value: o.id, textContent: o.nombre, selected: o.id === v }))); return s; }
let proximoDa: Clave = 'auto';
function pintarPickup(p: HTMLElement, id: string) {
  const l = recogiblesDe(historia.actual), q = pickupDe(id), faltan = PICKUPS.filter((o) => !l.some((r) => r.da === o.id)).map((o) => o.nombre);
  const boton = (textContent: string, onclick: () => void, className = '') => hacer('button', { type: 'button', textContent, onclick, className });
  const ojo = faltan.length ? [hacer('p', {}, `Ojo: ningún pickup da ${faltan.join(', ')}. El jugador no lo va a poder conseguir.`)] : [];
  if (q) return p.replaceChildren(hacer('h2', {}, `Pickup: ${nombreDeClave(q.da)}`), hacer('p', {}, `E ${q.en[0].toFixed(1)} N ${q.en[1].toFixed(1)}. Movelo con las flechas.`),
    fila('Da', selectorDeClave(q.da, (da) => ponerPickups(conPickup({ ...q, da })), 'Qué da')),
    hacer('div', { className: 'botones' }, boton('Duplicar', duplicar), boton('Borrar', () => borrarPickup(q.id)), boton('Ver todos', () => { elegido = { que: 'pickup', id: '' }; marcar(); pintarPanel(); pedirDibujo(); })), ...ojo);
  p.replaceChildren(hacer('h2', {}, 'Pickups'), hacer('p', {}, 'Lo que el jugador junta caminando. Tocá uno para moverlo o cambiar lo que da.'),
    hacer('div', { className: 'juntos puestas' }, ...l.map((r) => boton(nombreDeClave(r.da), () => irAPickup(r.id)))),
    fila('Nuevo: da', selectorDeClave(proximoDa, (c) => { proximoDa = c; }, 'Qué da el nuevo')),
    hacer('div', { className: 'botones' }, boton('Agregar acá', () => agregarEnLaVista(proximoDa), 'fuerte'), hacer('button', { type: 'button', textContent: 'Volver a los de siempre', disabled: !historia.actual.recogibles, onclick: () => ponerPickups0() })), ...ojo);
}
const ponerPickups0 = () => { cambiar(conRecogibles(historia.actual, null)); avisar(`Quedaron los ${RECOGIBLES.length} de siempre, en la plaza. Ctrl+Z lo deshace.`); };
// ---------- lo pintado en la calle
/** La pintura vista desde su medio, apoyada en el suelo. `entera`: el rectángulo que la contiene. */
function formaDeMarca(a: Pintada, entera = false): T.BufferGeometry {
  const { s0, s1, c0, c1 } = medidaDe(a.barras), l = entera ? [[s0 - 0.1, s1 + 0.1, c0 - 0.1, c1 + 0.1]] : a.barras.map(([c, u, v, w]) => [u, v, c - w / 2, c + w / 2]), C = Math.cos(a.giro), S = Math.sin(a.giro), y = mundo.suelo(a.en[0], -a.en[1]);
  const p = (s: number, c: number) => [s, mundo.suelo(a.en[0] + s * C - c * S, -a.en[1] - s * S - c * C) - y + 0.05, -c]; return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(l.flatMap(([a0, a1, b0, b1]) => [p(a0, b0), p(a1, b0), p(a1, b1), p(a0, b0), p(a1, b1), p(a0, b1)].flat()), 3));
}
function ponerMarca(m: Marca, clave = '') {
  if (m.a) m = { ...m, a: { ...m.a, en: [redondo(m.a.en[0]), redondo(m.a.en[1])], giro: redondo(Math.atan2(Math.sin(m.a.giro), Math.cos(m.a.giro)), 1000) } }; historia.hacer(conMarca(historia.actual, m), clave && `${m.id} ${clave}`); refrescar(!clave);
  if (m.a && mundo.chunks.escalon(m.a.en[0], -m.a.en[1])) avisar('Ahí hay vereda: la pintura se ve solo sobre la calle.');
}
/** La deja donde está el tirador. `otra`: queda la que estaba y se pone una igual. */
function marcaEnAncla(otra = false) { let m = marcaDe(elegido); if (m && otra) { m = { id: nuevoId(), tipo: m.tipo, a: m.a }; elegido = { que: 'marca', id: m.id }; } if (m?.a) ponerMarca({ ...m, a: { ...m.a, en: [ancla.position.x, -ancla.position.z], giro: new T.Euler().setFromQuaternion(ancla.quaternion, 'YXZ').y } }); }
let llevando: { dx: number; dz: number; movio: boolean; otra: boolean } | null = null; // la marca elegida, agarrada directamente
function agarrarMarca(x: number, y: number, otra: boolean): boolean { const m = marcaDe(elegido), p = m?.a && lugarEn(x, y); if (!p || !sobreMarca(m!.a!, [p.x, -p.z])) return false; llevando = { dx: ancla.position.x - p.x, dz: ancla.position.z - p.z, movio: false, otra }; return true; }
function llevarMarca(x: number, y: number) { const p = lugarEn(x, y); if (!p || !llevando) return; llevando.movio = true; const u = p.x + llevando.dx, v = p.z + llevando.dz; ancla.position.set(u, mundo.suelo(u, v), v); seguirAncla(); pedirDibujo(); }
function soltarMarca(cancela = false) { const q = llevando; llevando = null; if (!q?.movio) return; if (cancela) { marcar(); pedirDibujo(); } else marcaEnAncla(q.otra); }
/** Para dónde va una marca nueva: las sendas y las líneas siguen a la calle, y la de frenado la cruza. */
function giroDeMarca(x: number, z: number): number {
  const c = mundo.cuadras.en([x, -z]); let g = giro.y + Math.PI / 2, d = Infinity; for (let i = 1; i < (c?.puntos.length ?? 0); i++) { const [a, b] = c!.puntos[i - 1], u = c!.puntos[i][0] - a, v = c!.puntos[i][1] - b, t = Math.min(1, Math.max(0, ((x - a) * u + (-z - b) * v) / (u * u + v * v || 1))), q = Math.hypot(a + u * t - x, b + v * t + z); if (q < d) { d = q; g = Math.atan2(v, u); } }
  return g + (poniendo?.tipo === 'frenado' ? Math.PI / 2 : 0) + giroPuesto;
}
const largoNuevo: Record<TipoMarca, number> = { senda: 3, frenado: 3.5, linea: 10, cortada: 20 };
function pintarMarca(p: HTMLElement, m: Marca) {
  const a = m.a!, q = TIPOS_MARCA[m.tipo], d = medidaDe(a.barras), cambiada = !!historia.actual.marcas?.some((k) => k.id === m.id), pon = (n: Partial<Pintada>, clave = '') => { const k = marcaDe(elegido); if (k?.a) ponerMarca({ ...k, a: { ...k.a, ...n } }, clave); };
  let espera = 0, largo = d.largo, barras = a.barras.length; const mide = () => { clearTimeout(espera); espera = window.setTimeout(() => pon({ barras: barrasDe(m.tipo, largo, barras) }, 'medidas'), 100); };
  p.replaceChildren(hacer('h2', {}, q.nombre), hacer('p', {}, sueltos.has(m.id) ? 'Sin dueño: la original ya no está en el mapa.' : m.de ? 'Pintada en la calle. Arrastrala, o usá las flechas.' : 'Nueva. Arrastrala, o usá las flechas.'),
    deslizador(T.MathUtils.clamp(d.largo, q.largo[0], q.largo[1]), q.largo[0], q.largo[1], (v) => { largo = redondo(v); mide(); }, 'Largo'), ...(q.ancho ? [fila('Franjas', numero(barras, q.ancho[0], q.ancho[1], 1, (v) => { barras = Math.round(v); mide(); }))] : []),
    fila('Giro (°)', numero(T.MathUtils.radToDeg(a.giro), -360, 360, 5, (v) => pon({ giro: T.MathUtils.degToRad(v) }))),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Duplicar', onclick: duplicar }), hacer('button', { textContent: 'Borrar', onclick: borrar }), ...(cambiada && m.de ? [hacer('button', { textContent: 'Volver a como venía', onclick: () => volver(m.id, false) })] : [])));
}

// ---------- los carteles de esquina, con el nombre de las calles
function ponerEsquina(c: CartelEsquina) { cambiar(conCartel(historia.actual, c.a ? { ...c, a: { ...c.a, en: [redondo(c.a.en[0]), redondo(c.a.en[1])] } } : c)); }
/** Lo deja donde está el tirador. `otra`: queda el que estaba y se pone uno igual. */
function esquinaEnAncla(otra = false) {
  let c = esquinaDe(elegido); if (c && otra) { c = { id: nuevoId(), a: c.a }; elegido = { que: 'esquina', id: c.id }; }
  if (c?.a) ponerEsquina({ ...c, a: girada({ ...c.a, en: [ancla.position.x, -ancla.position.z] }, new T.Euler().setFromQuaternion(ancla.quaternion, 'YXZ').y) });
}
function pintarEsquina(p: HTMLElement, c: CartelEsquina) {
  const cambiado = !!historia.actual.carteles?.some((q) => q.id === c.id), pon = (n: Partial<Esquina>) => { const q = esquinaDe(elegido); if (q?.a) ponerEsquina({ ...q, a: { ...q.a, ...n } }); };
  const nombres = hacer('datalist', { id: 'nombresDeCalle' }, ...mundo.nombresDeCalle.map((n) => hacer('option', { value: n })));
  const calle = (k: 0 | 1): HTMLElement[] => {
    const t = c.a!.tablas[k], tabla = (n: Partial<Tabla>) => { const q = esquinaDe(elegido)?.a; if (q) pon({ tablas: q.tablas.map((v, i) => (i === k ? { ...v, ...n } : v)) as Esquina['tablas'] }); };
    const nombre = hacer('input', { type: 'text', maxLength: LARGO_NOMBRE, value: t.nombre, placeholder: 'Sin tabla', onchange: () => {
      const v = nombre.value.trim(); if (!v && !esquinaDe(elegido)?.a?.tablas[1 - k].nombre) { nombre.value = t.nombre; return avisar('Tiene que quedar al menos una calle. Para sacarlo entero, usá Borrar.'); } tabla({ nombre: v }); } }); nombre.setAttribute('list', nombres.id);
    const altura = hacer('input', { type: 'number', min: '0', max: '99900', step: '100', value: t.altura < 0 ? '' : String(t.altura), placeholder: 'Sin altura', onchange: () => { const n = altura.valueAsNumber; tabla({ altura: Number.isFinite(n) ? T.MathUtils.clamp(Math.round(n), 0, 99900) : -1 }); } });
    const flecha = hacer('select', { onchange: () => tabla({ sentido: Number(flecha.value) as Tabla['sentido'] }) }, ...([[0, 'Doble mano'], [1, 'Hacia el nombre'], [-1, 'Al revés del nombre']] as const).map(([v, n]) => hacer('option', { value: String(v), selected: v === t.sentido }, n)));
    return [hacer('h3', {}, k ? 'Calle de abajo' : 'Calle de arriba'), fila('Nombre', nombre), ...(t.nombre ? [fila('Altura', altura), fila('Flecha', flecha), fila('Apunta (°)', numero(T.MathUtils.radToDeg(t.giro), -360, 360, 5, (v) => tabla({ giro: redondo(T.MathUtils.degToRad(v), 1000) })))] : [])];
  };
  p.replaceChildren(hacer('h2', {}, 'Cartel de esquina'), hacer('p', {}, sueltos.has(c.id) ? 'Sin dueño: el original ya no está en el mapa.' : `${c.de ? '' : 'Nuevo. '}Movelo y giralo con las flechas. Los nombres largos se abrevian solos.`), nombres, ...calle(0), ...calle(1),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Duplicar', onclick: duplicar }), hacer('button', { textContent: 'Borrar', onclick: borrar }), ...(cambiado ? [hacer('button', { textContent: c.de ? 'Volver a como venía' : 'Sacar', onclick: () => volver(c.id, false) })] : [])));
}

// ---------- mover y agrandar edificios
const mudador: Mudador = new Mudador({ mundo, ed: () => historia.actual, cambiar: (n) => cambiar(n), dibujar: () => pedirDibujo(), repasar: (c, a) => cercar.rehuecar(c, a) });
/** Le pone las flechas y las bolitas al edificio elegido, cuando llega como vino del mapa. */
function traerMudador(s: Extract<Eleccion, { que: 'edificio' }>) {
  if (aMano(s.id)) { mudador.dejar(); tirador?.detach(); return; }
  if (mudador.quien?.id !== s.id) tirador?.detach();
  const poner = () => { const a = mudador.ancla; if (elegido !== s || !a) return; ancla.position.set(a.en[0], a.y, -a.en[1]); ancla.rotation.set(0, a.giro, 0); ancla.scale.setScalar(1); if (tirador && tirador.object !== ancla) tirador.attach(ancla); mudador.marcar(true); pedirDibujo(); };
  if (mudador.quien?.id === s.id) return poner(); void mudador.usar(s.id, s.en, edificioDe(s.id)?.e.nombre ?? '').then((si) => { if (si) poner(); }, console.warn);
}
function dejarDeMudar(cancela = false) { const t = mudador.largar(cancela); marca.visible = tirador!.getHelper().visible = tirador!.enabled = true; marcar(); if (t) avisar(t); pedirDibujo(); }
/** Alt y arrastrar: el edificio queda, y donde se soltó va uno igual. */
function copiarEdificio(s: Extract<Eleccion, { que: 'edificio' }>) {
  const id = `${historia.actual.edificios[s.id]?.copia ?? s.id}c${nuevoId().slice(0, 4)}`, r = mudador.largarCopia(id); marca.visible = true; if (!r) { marcar(); return pedirDibujo(); }
  const n = r.ed; if (r.aviso) avisar(r.aviso);
  elegido = { que: 'edificio', id, en: n.edificios[id].en }; mudador.dejar(); cambiar(copiarPegados(n, s.id, id, n.edificios[id].en, nuevoId));
}
function borrarEdificio(s: Extract<Eleccion, { que: 'edificio' }>) {
  const q = mudador.quien; if (q?.id !== s.id) return avisar('Este edificio no se puede borrar.'); const cerco = historia.actual.cercos?.find((c) => c.casa === s.id && c.puntos.length); elegido = null;
  const n = historia.actual.edificios[q.id]?.copia ? sinEdificio(historia.actual, q.id) : conEdificio(historia.actual, q.id, q.en, q.nombre, { lugar: mudador.lugar!, fuera: true }); mudador.dejar(); cambiar(cerco ? sinCerco(n, cerco.id) : n); avisar('Edificio borrado. Ctrl+Z lo trae de vuelta; también está en Cambios.');
}
/** La casa elegida, donde está ahora el tirador y con el suelo a la altura que le toca ahí. */
function casaEnAncla(): CasaPropia | null {
  const c = elegido?.que === 'propia' ? propiaDe(elegido.id) : null; if (!c) return null; const g = new T.Euler().setFromQuaternion(ancla.quaternion, 'YXZ').y;
  return cambiada(c, { en: [redondo(ancla.position.x), redondo(-ancla.position.z)], giro: redondo(g, 1000) }, natural);
}

// ---------- varias cosas juntas
const conJuntos = (): ConJuntos => ({ terreno: { natural, escalon: (x, z) => mundo.chunks.escalon(x, z) }, pisa: mundo.pisa(undefined, []), pie: (en) => mundo.pieDe(en), vereda: (en) => mundo.vereda(en), repasa: (c, a) => cercar.rehuecar(c, a), traia: (c) => mundo.traiaCerco(c), nuevoId });
/** Lo elegido, como parte de un grupo. Null si no se puede juntar: calles, caminos, arroyos y los modelos hechos a mano. */
async function aMiembro(s: Eleccion): Promise<Miembro | null> {
  if (s.que === 'edificio') { const q = await mudador.buscar(s.id, s.en, edificioDe(s.id)?.e.nombre ?? ''); return q && { que: 'edificio', id: s.id, en: q.en, trae: q, ...(historia.actual.edificios[s.id]?.copia ? { copia: true as const } : {}) }; }
  return s.que === 'cosa' || s.que === 'esquina' || s.que === 'marca' || s.que === 'propia' || s.que === 'cerco' || s.que === 'pegado' ? s : null;
}
const elegirVarios = (l: Miembro[]) => { elegido = l.length > 1 ? { que: 'varios', l } : l[0] ?? null; ladoElegido = null; };
let enCola: Promise<void> = Promise.resolve(); // los clics seguidos se suman en orden, aunque un edificio tarde en llegar
/** Mayúsculas + clic: suma lo tocado a lo elegido, o lo saca si ya estaba. */
function sumar(b: Blanco) { enCola = enCola.then(async () => {
  const antes = elegido, s = deBlanco(b), m = s && await aMiembro(s), era = !antes ? [] : antes.que === 'varios' ? antes.l : [await aMiembro(antes)].filter((q) => q !== null); if (elegido !== antes) return;
  if (!m) return avisar('Eso no se puede juntar con otras cosas.'); viendoInicio = clavando = false; elegirVarios(alternar(era, m)); marcar(); pintarPanel(); pedirDibujo(30);
}).catch(console.warn); }
/** La marca de cada uno, con el tirador en el medio de todos. */
function marcarVarios(s: Extract<Eleccion, { que: 'varios' }>): void {
  const l = s.l.filter((m) => vive(historia.actual, m)); if (l.length < s.l.length) { elegirVarios(l); return marcar(); } // deshacer se llevó alguno
  const c = cajaDe(historia.actual, l); if (c) ancla.position.set(c.medio[0], mundo.suelo(c.medio[0], -c.medio[1]), -c.medio[1]); ancla.rotation.set(0, 0, 0); ancla.scale.setScalar(1); seguirAncla(); if (!c) marca.position.set(0, 0, 0);
  for (const m of l) { const g = figuraDe(m); if (!g) continue; const [x, y] = puntosDe(historia.actual, m)[0] ?? [g.position.x, -g.position.z]; g.position.sub(marca.position); g.userData = { x: x - marca.position.x, z: -y - marca.position.z, alto: g.position.y + marca.position.y - mundo.suelo(x, -y) }; marca.add(g); }
  if (!c) tirador?.detach(); else if (tirador && tirador.object !== ancla) tirador.attach(ancla);
}
/** Mientras se arrastran, cada uno sigue la altura del suelo. */
function apoyarVarios() { const { x, y, z } = marca.position; for (const g of marca.children) g.position.y = mundo.suelo(x + g.userData.x, z + g.userData.z) + g.userData.alto - y; }
function figuraDe(m: Miembro): T.Group | null {
  const g = new T.Group(), ed = historia.actual, suma = (o: T.Object3D, propia = true) => { o.userData.propia = propia; g.add(o); }, lineas = (v: number[]) => suma(new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)), linea));
  const obra = (e: Edificio, origen: Lugar) => { const v: number[] = []; for (const q of armarCaras({ origen, edificios: [e] }).values()) for (const n of q.pos) v.push(n); suma(new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)), vidrio)); };
  const en = ([x, y]: Lugar, giro: number, k = 1, alto = mundo.suelo(x, -y)) => { g.position.set(x, alto, -y); g.rotation.set(0, giro, 0); g.scale.setScalar(k); };
  if (m.que === 'edificio') { const q = edificioDe(m.id), c = q ? undefined : casaDe(m.id); if (q) obra(q.e, q.origen); else if (c) suma(new T.Mesh(mundo.casas!.mallaDe(c), vidrio)); else return null; const p = puntosDe(ed, m), y = (q?.e.piso ?? c!.piso) + 0.15; lineas(p.flatMap(([a, b], i) => { const [u, v] = p[(i + 1) % p.length]; return [a, y, -b, u, y, -v]; })); }
  else if (m.que === 'propia') { const h = mundo.propias.de(m.id); if (!h) return null; obra(h.e, h.c.en); }
  else if (m.que === 'cerco') { const c = cercoDe(m.id); if (!c) return null; const p = c.puntos; lineas(p.flatMap(([a, b], i) => { if (i === p.length - 1 && !c.cerrado) return []; const [u, v] = p[(i + 1) % p.length], y = mundo.suelo(a, -b), w = mundo.suelo(u, -v); return [0.05, c.alto].flatMap((h) => [a, y + h, -b, u, w + h, -v]).concat([a, y, -b, a, y + c.alto, -b]); })); }
  else if (m.que === 'pegado') { const p = pegadoDe(m.id), d = p && sitioDe(p); if (!p || !d) return null; const q = modeloDe(p.tipo, p.datos); for (const f of q.g) suma(new T.Mesh(f, vidrio), false); suma(contorno(q.caja.clone().expandByScalar(0.03))); en([d.x, -d.z], d.giro, p.escala ?? 1, d.y); }
  else if (m.que === 'esquina') { const a = esquinaDe(m)?.a; if (!a) return null; suma(contorno(cajasDeEsquina(a).reduce((c, q) => c.union(q.giro === a.tablas[0].giro ? q.caja : new T.Box3()), new T.Box3()))); en(a.en, a.tablas[0].giro); }
  else if (m.que === 'marca') { const a = marcaDe(m)?.a; if (!a) return null; suma(new T.Mesh(formaDeMarca(a), fuerte)); const f = formaDeMarca(a, true); suma(new T.LineSegments(new T.EdgesGeometry(f), linea)); f.dispose(); en(a.en, a.giro); }
  else { const a = puestaDe(m); if (!a) return null; if (m.base.clase === 'arbol') suma(contorno(new T.Box3(new T.Vector3(-a.copa!, 0, -a.copa!), new T.Vector3(a.copa!, a.alto!, a.copa!)))); else { const q = modeloDe(m.base.tipo, a.datos); for (const f of q.g) suma(new T.Mesh(f, vidrio), false); if (!q.caja.isEmpty()) suma(contorno(q.caja.clone().expandByScalar(0.03))); } en(a.en, a.giro, m.base.clase === 'objeto' ? a.escala ?? 1 : 1, mundo.suelo(a.en[0], -a.en[1]) + (a.datos?.sube ?? 0)); }
  return g;
}
function soltarVarios(l: Miembro[], otra: boolean) {
  const c = cajaDe(historia.actual, l); if (!c) return; const { ed, l: van, mal } = correrVarios(historia.actual, l, [ancla.position.x - c.medio[0], -ancla.position.z - c.medio[1]], conJuntos(), otra);
  elegirVarios(van); cambiar(ed); if (otra) avisar(`Duplicados: los originales quedaron en su lugar.${mal ? ` ${mal}` : ''}`); else if (mal) avisar(mal);
}
/** Al lado, siguiendo la calle: del costado que esté libre, y si ninguno lo está, igual, encima de lo que haya. */
function duplicarVarios(l: Miembro[]) {
  const c = cajaDe(historia.actual, l); if (!c) return avisar('Lo que va en las paredes se duplica de a uno, o con su edificio.'); const g = mundo.rumbo(c.medio) ?? 0, u: Lugar = [Math.cos(g), Math.sin(g)], v: Lugar = [-u[1], u[0]], con = conJuntos();
  const al = ([[u, 1], [u, -1], [v, 1], [v, -1]] as const).map(([e, k]) => { const d = (largoEn(historia.actual, l, e) + 1.5) * k; return correrVarios(historia.actual, l, [e[0] * d, e[1] * d], con, true); }), r = al.find((q) => !q.mal) ?? al[0];
  elegirVarios(r.l); cambiar(r.ed); avisar(`Duplicados al lado. ${r.mal ? `${r.mal} ` : ''}Movelos con las flechas.`);
}
function nombreDeMiembro(m: Miembro): string {
  if (m.que === 'cosa') return m.base.clase === 'arbol' ? nombreDeArbol(m.base.tipo) : nombreDeObjeto(m.base.tipo, puestaDe(m)?.datos); if (m.que === 'esquina') return 'Cartel de esquina'; if (m.que === 'marca') return TIPOS_MARCA[marcaDe(m)?.tipo ?? 'senda'].nombre; if (m.que === 'propia') return 'Casa'; if (m.que === 'cerco') { const c = cercoDe(m.id); return c ? CLASES[c.tipo].nombre : 'Cerco'; }
  if (m.que === 'pegado') { const p = pegadoDe(m.id); return p ? nombreDeObjeto(p.tipo, p.datos) : ''; } return m.trae.nombre || (casaDe(m.id) ? 'Casa' : 'Edificio');
}
function pintarVarios(p: HTMLElement, l: Miembro[]) {
  const cuantos = new Map<string, number>(); for (const m of l) { const n = nombreDeMiembro(m); cuantos.set(n, (cuantos.get(n) ?? 0) + 1); } const boton = (textContent: string, onclick: () => void) => hacer('button', { textContent, onclick });
  p.replaceChildren(hacer('h2', {}, `${l.length} elegidos`), hacer('p', {}, 'Las flechas los mueven juntos. Mayúsculas + clic suma otro, o saca uno que ya está.'), hacer('ul', {}, ...[...cuantos].map(([n, k]) => hacer('li', {}, k > 1 ? `${n} × ${k}` : n))),
    ...(l.some((m) => m.que === 'pegado') ? [hacer('p', {}, 'Lo que está en una pared no se corre solo: va con su edificio.')] : []), hacer('div', { className: 'botones' }, boton('Enfocar', enfocarElegido), boton('Duplicar', duplicar), boton('Borrar', borrar)), ...(l.some(cae) ? [hacer('div', { className: 'botones' }, botonGravedad(() => l))] : []));
}

// ---------- editar un edificio
/** Los que tienen un modelo propio: cambiar pisos o colores no los toca. */
const aMano = (id: string) => !dibujado(id) || mundo.indice.hitos.edificios.some((h) => h.id === id);
/** Si es el edificio que se edita, o algo suyo: lo de sus paredes o su cerco. */
function esSuyo(b: Blanco): boolean {
  const id = editando!.sel.id; return b.que === 'edificio' ? b.e.id === id : b.que === 'casa' || b.que === 'propia' ? b.c.id === id : b.que === 'pegado' ? b.p.casa === id : b.que === 'cerco' && b.c.casa === id;
}
const suyos = <Q extends { b: Blanco }>(l: Q[]) => (editando ? l.filter((q) => esSuyo(q.b)) : l);
const nombreDeEditado = () => { const { sel: { id, que } } = editando!; return que === 'propia' || casaDe(id) ? 'Casa' : edificioDe(id)?.e.nombre || historia.actual.edificios[id]?.nombre || 'Edificio sin nombre'; };
function pintarCartelDeModo() {
  $('editando').hidden = !editando; document.body.classList.toggle('editando', !!editando); if (!editando) return;
  const fijo = aMano(editando.sel.id); $('editandoQue').textContent = `Editando: ${nombreDeEditado()}`;
  $('editandoNota').textContent = fijo ? 'Modelo hecho a mano: no se puede cambiar desde acá.' : 'Clic en una pared o en el techo para editar esa parte.'; $('editando').classList.toggle('fijo', fijo);
}
/** La cámara de frente al edificio, un poco de costado, a la distancia en que entra entero. */
function encuadrar() {
  if (!editando) return; const { id } = editando.sel, o = obraDe(id); if (!o) return;
  const a = o.anillos[0], xs = a.filter((_, i) => !(i % 2)), ys = a.filter((_, i) => i % 2), en: Lugar = [(Math.min(...xs) + Math.max(...xs)) / 2 + o.origen[0], (Math.min(...ys) + Math.max(...ys)) / 2 + o.origen[1]];
  const radio = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2, lejos = Math.max(15, radio * 2.2, o.alto * 2.4), y = o.piso + o.alto / 2, h = mundo.propias.de(id), q = h ? { e: h.e, origen: h.c.en } : edificioDe(id), frente = q && mundo.lados(q.e, q.origen)[0];
  if (iso) { iso.foco.set(en[0], mundo.suelo(en[0], -en[1]), -en[1]); iso.lejos = acotar(lejos); return posarIso(); }
  if (frente) giro.y = Math.atan2(frente.afuera[0], -frente.afuera[1]) + 0.5; giro.x = -0.36;
  const c = mundo.camara; c.rotation.set(giro.x, giro.y, 0); c.position.set(en[0], y, -en[1]).addScaledVector(c.getWorldDirection(new T.Vector3()), -lejos); posarCamara();
}
/** Con el botón derecho se gira alrededor de lo que se está mirando. */
function orbitar(dx: number, dy: number) {
  const c = mundo.camara, o = obraDe(editando!.sel.id), mira = c.getWorldDirection(new T.Vector3()); let t = 20;
  if (o) t = Math.max(4, new T.Vector3(o.anillos[0][0] + o.origen[0], o.piso + o.alto / 2, -o.anillos[0][1] - o.origen[1]).sub(c.position).dot(mira));
  const eje = c.position.clone().addScaledVector(mira, t); giro.y -= dx * 0.006; giro.x = T.MathUtils.clamp(giro.x - dy * 0.004, -1.4, 0.3);
  c.rotation.set(giro.x, giro.y, 0); c.position.copy(eje).addScaledVector(c.getWorldDirection(mira), -t); posarCamara();
}
function entrar() {
  const s = elegido; if (s?.que !== 'edificio' && s?.que !== 'propia') return;
  editando = { sel: s, copia: !!historia.actual.edificios[s.id]?.copia }; parte = null; viendoInicio = clavando = false; if (pestania) abrirPestania('');
  mundo.foco = () => { if (!editando) return []; const { id } = editando.sel, q = edificioDe(id); return escenario.partes({ id, obra: obraDe(id), e: q, cercos: (historia.actual.cercos ?? []).filter((c) => c.casa === id && c.puntos.length > 1), previas: [mudador.figura, casar.figura] }); };
  marcar(); pintarPanel(); encuadrar(); pedirDibujo(60);
}
/** `quedarse`: lo elegido sigue elegido (se salió eligiendo otra cosa). */
function salir(quedarse = false) {
  if (!editando) return; editando = null; parte = null; mundo.foco = null; escenario.vaciar(); if (!quedarse) elegido = null; pintarCartelDeModo(); marcar(); pintarPanel(); pedirDibujo(60);
}
/** Esc o la cruz: de una parte se vuelve al edificio, y del edificio se sale. */
function atras() { if (editando && elegido && elegido.que !== 'edificio' && elegido.que !== 'propia') { elegido = editando.sel; marcar(); pintarPanel(); pedirDibujo(30); } else salir(); }
/** Antes de pintar el panel: si el edificio ya no está o se eligió otra cosa, se sale; si se eligió otro edificio, se pasa a ese. */
function vigilarModo(): boolean {
  if (!editando) return true; const { sel, copia: era } = editando, c = historia.actual.edificios[sel.id], s = elegido;
  if (s && (s.que === 'edificio' || s.que === 'propia')) { if (s.id !== sel.id) { editando = { sel: s, copia: !!historia.actual.edificios[s.id]?.copia }; escenario.vaciar(); parte = null; return true; } }
  else if (s && !(s.que === 'pegado' && pegadoDe(s.id)?.casa === sel.id) && !(s.que === 'cerco' && cercoDe(s.id)?.casa === sel.id) && (s.que !== 'pegado' && s.que !== 'cerco' || pegadoDe(s.id) || cercoDe(s.id))) { salir(true); return false; }
  else if (s && !pegadoDe((s as { id: string }).id) && !cercoDe((s as { id: string }).id)) elegido = null;
  if (sel.que === 'propia' ? !propiaDe(sel.id) : c?.cambios.fuera || (era && !c)) { salir(); return false; }
  if (!elegido && !poniendo && !brocha) { elegido = sel; marcar(); }
  return true;
}
/** En el panel: marca la parte donde se hizo clic y la trae a la vista. */
function resaltarParte(p: HTMLElement) {
  if (!parte) return; const h = [...p.querySelectorAll('h3')].find((q) => q.textContent === parte), l: Element[] = [];
  if (h) { l.push(h); for (let q = h.nextElementSibling; q && q.tagName !== 'H3'; q = q.nextElementSibling) l.push(q); }
  else l.push(...[...p.querySelectorAll('.fila')].filter((q) => q.firstElementChild?.textContent?.includes(parte === 'Techo' ? 'echo' : 'Paredes')));
  for (const q of l) q.classList.add('parte'); if (l[0]) p.scrollTop += l[0].getBoundingClientRect().top - p.getBoundingClientRect().top - 46;
}
/** Qué parte del edificio se tocó: techo, planta baja o paredes. */
function parteTocada(b: Blanco, r: T.Ray, t: number): string | null {
  if (b.que === 'casa') return r.at(t, new T.Vector3()).y > b.c.piso + b.c.alto - 0.05 ? 'Techo' : 'Paredes';
  const h = b.que === 'propia' ? mundo.propias.de(b.c.id) : null, q = h ? { e: h.e, origen: h.c.en } : b.que === 'edificio' ? edificioDe(b.e.id) : null, x = q && tocaParte(r, q.e, q.origen); if (!q || !x) return null;
  if (x.en === 'techo') return 'Techo'; return q.e.pisos > 1 && r.at(x.t, new T.Vector3()).y < q.e.piso + q.e.alto ? 'Planta baja' : 'Paredes';
}
/** Lo de las paredes, a mano en el panel. */
function seccionParedes(id: string): HTMLElement[] {
  const boton = (textContent: string, onclick: () => void) => hacer('button', { type: 'button', textContent, onclick }), l = (historia.actual.pegados ?? []).filter((p) => p.casa === id);
  return [hacer('h3', {}, 'Cosas en las paredes'), hacer('div', { className: 'juntos' }, boton('Agregar a una pared', () => { if (catalogo !== 'frentes') abrirCatalogo('frentes'); }), ...(aMano(id) ? [] : [boton('Pintar materiales', () => { if (catalogo !== 'materiales') abrirCatalogo('materiales'); })])),
    ...(l.length ? [hacer('div', { className: 'juntos puestas' }, ...l.map((p) => boton(nombreDeObjeto(p.tipo, p.datos), () => { elegido = { que: 'pegado', id: p.id }; marcar(); pintarPanel(); pedirDibujo(30); })))] : [])];
}

// ---------- qué hay bajo el cursor
const rayo = new T.Raycaster();
function rayoEn(x: number, y: number) { const b = $('lienzo').getBoundingClientRect(); mundo.camara.updateMatrixWorld(); rayo.setFromCamera(new T.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), mundo.camara); return rayo.ray; }
/** Todo lo que toca el rayo antes del suelo, del más cercano al más lejano. */
function blancos(r: T.Ray, soloParedes = false, sinCosas = soloParedes): { t: number; b: Blanco }[] {
  const suelo = tocaSuelo(r, (x, z) => mundo.suelo(x, z)) ?? 1500, l: { t: number; b: Blanco }[] = [], pone = (t: number | null, b: Blanco) => { if (t !== null && t < suelo + 1.2) l.push({ t, b }); };
  const pasa = (x: number, z: number, m: number) => { const d = r.direction, q = Math.max(0, (x - r.origin.x) * d.x + (z - r.origin.z) * d.z) / (d.x * d.x + d.z * d.z || 1); return Math.hypot(r.origin.x + d.x * q - x, r.origin.z + d.z * q - z) < m; };
  for (const [k, d] of mundo.chunks.armados) {
    const [ox, oy] = d.origen;
    for (const e of d.edificios) { const [x, y] = medio(e, d.origen), a = e.anillos[0]; let m = 0; for (let i = 0; i < a.length; i += 2) m = Math.max(m, Math.hypot(a[i] + ox - x, a[i + 1] + oy - y)); if (pasa(x, -y, m + 1)) pone(tocaEdificio(r, e, d.origen), { que: 'edificio', k, e }); }
  }
  if (!sinCosas) for (const [k] of mundo.chunks.armados) for (const o of mundo.objetos(k)) {
    const x = o.en[0], z = -o.en[1]; if (!pasa(x, z, 6)) continue; const { caja, g } = modeloDe(o.tipo, o.puesto[4]); if (caja.isEmpty()) continue;
    const en = new T.Vector3(x, mundo.suelo(x, z) + (o.puesto[4]?.sube ?? 0), z), lejos = en.distanceTo(r.origin); if (lejos < 400) pone(tocaForma(r, g, caja, en, o.puesto[2], o.puesto[3], Math.min(0.5, lejos * 0.004)), { que: 'objeto', k, o });
  }
  if (!sinCosas && eligiendo() && !editando) for (const q of pines.tocados(r)) l.push({ t: q.d * 0.001, b: { que: 'pickup', id: q.id } }); // se dibujan encima: ganan el clic
  if (!sinCosas) for (const c of mundo.esquinasCerca(r.origin.x, r.origin.z)) { const [x, y] = c.a!.en; if (pasa(x, -y, 2.5)) pone(tocaEsquina(r, c.a!, mundo.suelo(x, -y), Math.min(0.3, Math.hypot(x - r.origin.x, -y - r.origin.z) * 0.003)), { que: 'esquina', c }); }
  const c = r.at(Math.min(suelo, 300), new T.Vector3());
  if (!sinCosas) for (const p of historia.actual.pegados ?? []) { const d = sitioDe(p); if (d && pasa(d.x, d.z, 12)) { const { caja, g } = modeloDe(p.tipo, p.datos), en = new T.Vector3(d.x, d.y, d.z), lejos = en.distanceTo(r.origin); if (lejos < 400) pone(tocaForma(r, g, caja, en, d.giro, p.escala ?? 1, Math.min(0.3, lejos * 0.003)), { que: 'pegado', p }); } }
  if (!sinCosas) for (const { p, y } of mundo.arboles?.puestosCerca((r.origin.x + c.x) / 2, (r.origin.z + c.z) / 2, Math.hypot(c.x - r.origin.x, c.z - r.origin.z) / 2 + 15) ?? []) if (pasa(p.en[0], -p.en[1], p.copa + 0.5)) pone(tocaArbol(r, p.en[0], y, -p.en[1], p.alto, p.copa), { que: 'arbol', p });
  if (!soloParedes) for (const q of historia.actual.cercos ?? []) if (q.puntos.length) { let u = 0, v = 0, m = 0; for (const p of q.puntos) { u += p[0] / q.puntos.length; v += p[1] / q.puntos.length; } for (const p of q.puntos) m = Math.max(m, Math.hypot(p[0] - u, p[1] - v)); if (pasa(u, -v, m + 1)) pone(tocaCerco(r, q, (x, z) => mundo.suelo(x, z)), { que: 'cerco', c: q }); }
  for (const h of mundo.mudados.todos) if (pasa(h.centro[0], -h.centro[1], h.radio)) pone(tocaEdificio(r, h.e, h.origen), { que: 'edificio', k: '', e: h.e });
  for (const h of mundo.propias.todas) if (pasa(h.c.en[0], -h.c.en[1], 32)) pone(tocaEdificio(r, h.e, h.c.en), { que: 'propia', c: h.c });
  if (!soloParedes) { const p = r.at(suelo, new T.Vector3()), c = suelo < 1500 && trazar.en(p.x, -p.z, Math.min(1.5, 0.2 + suelo * 0.006)); if (c) l.push({ t: suelo + 1.3, b: { que: 'camino', c } }); } // lo último: está en el piso
  if (!sinCosas && suelo < 1500) { const p = r.at(suelo, new T.Vector3()), m = mundo.marcaEn([p.x, -p.z]); if (m) l.push({ t: suelo + 1.25, b: { que: 'marca', m } }); }
  const { casas } = mundo, casa = casas && tocaCasa(r, (x, z) => casas.en(x, z), Math.min(suelo + 1.2, 1500)); if (casa) l.push({ t: casa.t, b: { que: 'casa', c: casa.c } });
  return l.sort((a, b) => a.t - b.t);
}
let ultimo = { x: 0, y: 0, n: 0 };
const eligiendo = () => !clavando && !brocha && !poniendo && !casar.activa && !trazar.activa && !regar.activa && !cercar.activa;
/** Doble clic: en un edificio, entra a editarlo; en otra cosa, la abre y acerca la cámara. Un árbol adelante no tapa al edificio. */
function dobleClic(x: number, y: number) {
  if (editando) return; const r = rayoEn(x, y).clone(), l = blancos(r), edificio = (h: { b: Blanco }) => h.b.que === 'edificio' || h.b.que === 'casa' || h.b.que === 'propia';
  let q = l.find((h) => h.b.que !== 'arbol' && h.b.que !== 'camino' && h.b.que !== 'marca') ?? l[0]; if (!q) return; if (q.b.que === 'pegado') q = l.find(edificio) ?? q;
  ultimo = { x, y, n: Math.max(0, l.indexOf(q)) }; elegirEn(q, r); if (edificio(q)) entrar(); else enfocarElegido();
}
function clic(x: number, y: number, juntar = false) {
  if (clavando) return clavarInicio(x, y);
  if (brocha) return pintarCon(x, y); if (poniendo) return plantar(x, y); if (casar.activa) return casar.clic(x, y); if (trazar.activa) return trazar.clic(x, y); if (regar.activa) return regar.clic(x, y); if (cercar.activa) return cercar.clic(x, y, juntar);
  if (editando) { // solo el edificio y lo suyo
    if (juntar) return; const r = rayoEn(x, y).clone(), q = suyos(blancos(r))[0]; if (!q) return avisar(`Estás editando ${nombreDeEditado()}. Para elegir otra cosa, salí con Esc.`);
    parte = parteTocada(q.b, r, q.t); elegirEn(q, r); return;
  }
  const r = rayoEn(x, y).clone(), l = blancos(r), mismo = Math.hypot(x - ultimo.x, y - ultimo.y) < 4; ultimo = { x, y, n: mismo ? ultimo.n + 1 : 0 }; // repetir el clic elige lo de atrás
  if (juntar) { if (l[0]) sumar(l[0].b); ultimo.n = -1; return; }
  const q = l[ultimo.n % (l.length || 1)]; ladoElegido = null;
  if (!q) { const t = tocaSuelo(r, (a, b) => mundo.suelo(a, b), 1500), p = t !== null && r.at(t, new T.Vector3()), a = p && regar.en(p.x, -p.z, 0.5), rio = p && mundo.tramos.en([p.x, -p.z], historia.actual.cauces); if (a) { elegido = { que: 'arroyo', id: a.id }; marcar(); return pintarPanel(); } if (rio) return void elegirRio(rio); const c = p && !mundo.chunks.escalon(p.x, p.z) && mundo.cuadras.en([p.x, -p.z]); if (c) return elegirCalle(c); } // en el piso, la calle
  if (q) elegirEn(q, r); else elegir(null);
}
function elegirEn(q: { t: number; b: Blanco }, r: T.Ray) {
  ladoElegido = null;
  if (q.b.que === 'edificio') { const { e } = q.b, d = edificioDe(e.id), p = r.at(q.t, new T.Vector3()); if (d) { const n = ladoCercano(e, d.origen, p.x, -p.z); if (mundo.lados(e, d.origen).some((f) => f.lado === n)) ladoElegido = n; } } // la pared donde se hizo clic
  if (q.b.que === 'propia') { const h = mundo.propias.de(q.b.c.id), p = r.at(q.t, new T.Vector3()); if (h) { const n = ladoCercano(h.e, h.c.en, p.x, -p.z); if (mundo.lados(h.e, h.c.en).some((f) => f.lado === n)) ladoElegido = n; } }
  elegir(q.b);
}

// ---------- la cámara
const teclas = new Set<string>(); let mirando = false, corriendo = false, alt = false, suelto = false, empuje = 24, paso = 0; const giro = { y: 0, x: -0.5 };
// La vista isométrica (iso.ts): `lejos` en metros de la cámara normal. `mouse`: dónde está el cursor en la ventana, o null si salió.
const SIN_MAPA = { left: 1, right: 0, top: 1, bottom: 0 }; // sobre un panel solo empuja el filo de la ventana
let iso: { foco: T.Vector3; lejos: number } | null = null, bordes = true, mouse: { x: number; y: number; enMapa: boolean } | null = null, enBorde = 0;
const recordar = () => { try { localStorage.setItem('sma3d-editor-vista', JSON.stringify({ iso: !!iso, bordes, calle: aLaCalle })); } catch { /* sin memoria, arranca en la normal */ } };
function pintarVista() { $('iso').ariaPressed = String(!!iso); $('bordes').ariaPressed = String(bordes); $('bordes').hidden = $('girarI').hidden = $('girarD').hidden = !iso; $('comoSeMueve').title = $('comoSeMueve').textContent = iso ? `${bordes ? 'W A S D, flechas o cursor al borde' : 'W A S D o flechas'}: correr el mapa · rueda: acercarse · botón derecho: girar · F: enfocar · V: vista normal` : 'Botón derecho: mirar · con W A S D Q E: moverse · rueda: acercarse · F: enfocar · V: vista isométrica'; }
/** Pone la cámara donde dice la vista isométrica. Con `suave`, el punto que se mira sube y baja de a poco con el terreno. */
function posarIso(suave = 1) {
  const { foco, lejos } = iso!, c = mundo.camara, m = mundo.relieve, borde = 200; foco.x = T.MathUtils.clamp(foco.x, m.x0 + borde, m.x0 + m.lado - borde); foco.z = T.MathUtils.clamp(foco.z, m.z0 + borde, m.z0 + m.lado - borde);
  foco.y += (m.altura(foco.x, foco.z) - foco.y) * suave; const d = new T.Vector3(...haciaElSuelo(giro.y, giro.x)); c.rotation.set(giro.x, giro.y, 0); c.position.copy(foco).addScaledVector(d, -lejos / ESTIRA); c.position.y = Math.max(c.position.y, mundo.suelo(c.position.x, c.position.z) + 2);
  mundo.ojo = (mundo.ojo ?? new T.Vector3()).copy(foco).addScaledVector(d, -lejos); mundo.ojo.y = Math.max(mundo.ojo.y, mundo.suelo(mundo.ojo.x, mundo.ojo.z) + 1); pedirDibujo();
}
/** Dónde está la cámara normal que ve esto mismo: para el juego, y para volver al mismo lugar. */
const camaraNormal = () => mundo.ojo ?? mundo.camara.position;
function ponerIso(si: boolean) {
  if (si === !!iso) return; const c = mundo.camara;
  if (si) { // lo que está en el medio de la pantalla queda en el medio
    const r = new T.Ray(c.position.clone(), c.getWorldDirection(new T.Vector3())), t = Math.min(tocaSuelo(r, (a, b) => mundo.suelo(a, b), 1500) ?? 150, 1500); iso = { foco: r.at(t, new T.Vector3()), lejos: acotar(t) }; giro.x = INCLINA; giro.y = cuartoDeVuelta(giro.y, 0); c.fov = LENTE; mundo.estira = ESTIRA;
  } else { const p = mundo.ojo!.clone(); iso = null; mundo.ojo = null; c.fov = NORMAL; mundo.estira = 1; c.position.copy(p); }
  c.updateProjectionMatrix(); enBorde = 0; posarCamara(); pintarVista(); recordar();
}
function girarIso(sentido: number) { if (!iso) return; giro.y = cuartoDeVuelta(giro.y, sentido); posarCamara(); }
/** W A S D, las flechas y el cursor en los bordes corren el mapa; más rápido de lejos y con Mayúsculas. */
function moverIso(dt: number) {
  const va = (...k: string[]) => +k.some((q) => teclas.has(q)); let dx = va('ArrowRight', 'KeyD') - va('ArrowLeft', 'KeyA'), dy = va('ArrowDown', 'KeyS') - va('ArrowUp', 'KeyW'); const { foco } = iso!, zoom = +teclas.has('PageDown') - +teclas.has('PageUp'), libre = bordes && mouse && !apretado && document.hasFocus() && !document.querySelector('dialog[open]');
  const [bx, by] = libre ? empujeDeBorde(mouse!.x, mouse!.y, mouse!.enMapa ? $('lienzo').getBoundingClientRect() : SIN_MAPA, innerWidth, innerHeight) : [0, 0]; enBorde = bx || by ? enBorde + dt : 0; if (enBorde > ESPERA) { dx += bx; dy += by; } // un instante de espera: pasar de largo hacia un panel no mueve nada
  if (zoom) iso!.lejos = acotar(iso!.lejos * Math.exp(zoom * dt * 1.5)); const y = foco.y, quieto = Math.abs(mundo.relieve.altura(foco.x, foco.z) - y) < 0.05; if (!dx && !dy && !zoom && quieto) return;
  const l = Math.max(1, Math.hypot(dx, dy)), v = ((iso!.lejos * 0.75 + 6) * (corriendo ? 2.5 : 1) * dt) / l, [x, z] = correr(dx * v, dy * v, giro.y); foco.x += x; foco.z += z; posarIso(1 - Math.exp(-dt * 7)); if (enBorde > ESPERA && poniendo) seguirFantasma(mouse!.x, mouse!.y);
}
function moverCamara(dt: number) {
  if (iso) return moverIso(dt);
  const c = mundo.camara, v = new T.Vector3(+teclas.has('KeyD') - +teclas.has('KeyA'), 0, +teclas.has('KeyS') - +teclas.has('KeyW')); let sube = +teclas.has('KeyE') - +teclas.has('KeyQ');
  if (!mirando) { v.set(+teclas.has('ArrowRight') - +teclas.has('ArrowLeft'), 0, +teclas.has('ArrowDown') - +teclas.has('ArrowUp')); sube = +teclas.has('PageUp') - +teclas.has('PageDown'); }
  if (!v.lengthSq() && !sube) return; v.normalize().applyQuaternion(c.quaternion); v.y += sube; c.position.addScaledVector(v, empuje * (corriendo ? 3.5 : 1) * dt); posarCamara();
}
function posarCamara() {
  if (iso) return posarIso();
  const c = mundo.camara, m = mundo.relieve, borde = 200; c.position.x = T.MathUtils.clamp(c.position.x, m.x0 + borde, m.x0 + m.lado - borde); c.position.z = T.MathUtils.clamp(c.position.z, m.z0 + borde, m.z0 + m.lado - borde);
  c.position.y = T.MathUtils.clamp(c.position.y, mundo.suelo(c.position.x, c.position.z) + 0.5, 6000); c.rotation.set(giro.x, giro.y, 0); pedirDibujo();
}
/** Lleva la cámara a mirar un lugar, a `lejos` metros. Si en el medio hay un edificio que no sea `salvo`, mira desde otro lado. */
function enfocar(en: Lugar, alto: number, lejos: number, salvo = '') {
  const c = mundo.camara, p = new T.Vector3(en[0], mundo.suelo(en[0], -en[1]) + alto / 2, -en[1]); if (!iso) giro.x = T.MathUtils.clamp(giro.x, -0.9, -0.35);
  if (iso) { iso.foco.copy(p); iso.lejos = acotar(lejos); return posarIso(); } // desde arriba no hay nada que esquivar
  const de = { ...giro }, tapado = () => { const a = new T.Vector3(0, 0, 1).applyEuler(new T.Euler(giro.x, giro.y, 0, 'YXZ')); return blancos(new T.Ray(p.clone(), a)).some((q) => q.t < lejos + 1 && (q.b.que === 'edificio' ? q.b.e.id !== salvo : q.b.que === 'casa' && q.b.c.id !== salvo)); };
  probar: for (const x of [de.x, -1.15]) for (const y of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.5, -2.5, Math.PI]) { giro.x = x; giro.y = de.y + y; if (!tapado()) break probar; if (y === Math.PI) Object.assign(giro, de); }
  c.rotation.set(giro.x, giro.y, 0); c.position.copy(p).addScaledVector(c.getWorldDirection(new T.Vector3()), -lejos); posarCamara();
}
function enfocarElegido() {
  if (!elegido) return; if (elegido.que === 'pickup') { const p = pickupDe(elegido.id); if (p) enfocar(p.en, 2, 14); return; } if (editando && (elegido.que === 'edificio' || elegido.que === 'propia')) return encuadrar(); if (elegido.que === 'varios') { const c = cajaDe(historia.actual, elegido.l); if (c) enfocar(c.medio, 3, Math.max(12, c.ancho * 1.6)); return; } if (elegido.que === 'esquina') { const a = esquinaDe(elegido)?.a; if (a) enfocar(a.en, 4, 6); return; } if (elegido.que === 'marca') { const a = marcaDe(elegido)?.a; if (a) enfocar(a.en, 0.5, Math.max(14, medidaDe(a.barras).ancho * 1.6, medidaDe(a.barras).largo * 1.6)); return; } if (elegido.que === 'pegado') { const p = pegadoDe(elegido.id), d = p && sitioDe(p); if (d) { const [u, v] = d.pano.afuera; giro.y = Math.atan2(u, -v); giro.x = -0.35; enfocar([d.x, -d.z], Math.max(2, (d.y - mundo.suelo(d.x, d.z)) * 2), 9, p!.casa); } return; } if (elegido.que === 'propia') { const c = propiaDe(elegido.id); if (c) enfocar(c.en, c.pisos * 3, 34, c.id); return; } if (elegido.que === 'calle') { const L = largo(elegido.c.puntos); enfocar(tramo(elegido.c.puntos, 0, L / 2).at(-1)!, 1, Math.min(160, Math.max(30, L * 0.7))); return; } if (elegido.que === 'rio') { const { t } = elegido, [x, y] = lugarEnTramo(regar.de(t), t.largo / 2); enfocar([x, y], 1, Math.min(160, Math.max(30, t.largo * 0.7))); return; } if (elegido.que === 'camino' || elegido.que === 'arroyo') { const c = elegido.que === 'camino' ? caminoDe(elegido.id) : arroyoDe(elegido.id); if (c) { const l = curva(c); enfocar([l[l.length >> 1][0], l[l.length >> 1][1]], 1, Math.min(400, Math.max(25, largoDe(l) * 0.8))); } return; } if (elegido.que === 'cerco') { const c = cercoDe(elegido.id); if (c?.puntos.length) enfocar(medioDe(c), 2, 30, c.casa); return; } if (elegido.que === 'edificio') { const q = edificioDe(elegido.id); return enfocar(q ? medio(q.e, q.origen) : elegido.en, q ? q.e.pisos * q.e.alto : casaDe(elegido.id)?.alto ?? 4, 32, elegido.id); }
  const a = puestaDe(elegido), c = elegido.base.clase === 'objeto' && a ? modeloDe(elegido.base.tipo, a.datos).caja : null, alto = a?.alto ?? (c && !c.isEmpty() ? c.max.y * (a?.escala ?? 1) : 1); if (a) enfocar(a.en, alto, Math.max(5, alto * 2.2));
}
let apretado = 0; // los botones del mouse apretados
let dejarDeTirar: (cancela?: boolean) => void = () => {};
function manejar(lienzo: HTMLCanvasElement) {
  let x = 0, y = 0, x0 = 0, y0 = 0, corre = false, conTirador = false;
  lienzo.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const q of ['pointermove', 'pointerdown', 'pointerup'] as const) addEventListener(q, (e) => { mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY, enMapa: e.target === $('lienzo') } : null; apretado = e.buttons; }, true);
  document.documentElement.addEventListener('pointerleave', () => { mouse = null; }); addEventListener('blur', () => { mouse = null; apretado = 0; });
  lienzo.addEventListener('pointerdown', (e) => {
    lienzo.focus(); alt = cercar.alt = e.altKey; x = x0 = e.clientX; y = y0 = e.clientY; conTirador = !!tirador?.axis || arrastra; if (!e.button && e.shiftKey && eligiendo()) { conTirador = false; return; } // Mayúsculas suma: no agarra nada
    if (!e.button && elegido?.que === 'cerco' && !cercar.marcando) { const c = cercoDe(elegido.id); if (c && cercar.agarrar(rayoEn(x, y), c, x, y)) { conTirador = true; lienzo.setPointerCapture(e.pointerId); } }
    if (!e.button && elegido?.que === 'propia' && !arrastra) { const c = propiaDe(elegido.id); if (c && casar.agarrar(rayoEn(x, y), c)) { conTirador = true; tirador!.enabled = false; lienzo.setPointerCapture(e.pointerId); } }
    if (!e.button && elegido?.que === 'edificio' && !arrastra && mudador.quien?.id === elegido.id && mudador.agarrar(rayoEn(x, y))) { conTirador = true; tirador!.enabled = false; lienzo.setPointerCapture(e.pointerId); }
    if (!e.button && elegido?.que === 'marca' && !conTirador && !poniendo && !brocha && agarrarMarca(x, y, e.altKey)) lienzo.setPointerCapture(e.pointerId);
    regar.alt = e.altKey; if (!e.button && regadoDe() && regar.agarrar(rayoEn(x, y), x, y)) { conTirador = true; lienzo.setPointerCapture(e.pointerId); }
    if (!e.button && !conTirador && regar.activa && regar.modo === 'mano') { if (elegido) elegir(null); if (regar.empezar(x, y)) { conTirador = true; lienzo.setPointerCapture(e.pointerId); } }
    if (!e.button && elegido?.que === 'calle' && anchar.agarrar(rayoEn(x, y), x, y)) { conTirador = true; lienzo.setPointerCapture(e.pointerId); }
    trazar.alt = e.altKey; if (!e.button && elegido?.que === 'camino') { const c = caminoDe(elegido.id); if (c && trazar.agarrar(rayoEn(x, y), c, x, y)) { conTirador = true; lienzo.setPointerCapture(e.pointerId); } }
    if (!e.button && !conTirador && trazar.activa && trazar.modo === 'mano') { if (elegido) elegir(null); if (trazar.empezar(x, y)) { conTirador = true; lienzo.setPointerCapture(e.pointerId); } }
    if (e.button === 2) { mirando = true; tirador!.enabled = false; } else if (e.button === 1) { corre = true; e.preventDefault(); } if (e.button) lienzo.setPointerCapture(e.pointerId);
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (!(e.buttons & 1) && (llevando || anchar.arrastra || regar.arrastra || regar.trazando || trazar.arrastra || trazar.trazando || mudador.tira || casar.tira || cercar.arrastra)) lienzo.dispatchEvent(new PointerEvent('pointerup', { button: 0, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId })); // se soltó con otro botón apretado: el navegador no avisa
    const dx = e.clientX - x, dy = e.clientY - y; x = e.clientX; y = e.clientY; if (poniendo && !mirando && !corre) seguirFantasma(x, y); if (brocha && !mirando && !corre) seguirMaterial(x, y);
    if (llevando && (llevando.movio || Math.hypot(x - x0, y - y0) >= 4)) return llevarMarca(x, y); if (anchar.arrastra) return anchar.arrastrar(x, y); regar.alt = e.altKey; if (regar.arrastra) return regar.arrastrar(x, y); if (regar.activa && !mirando && !corre) regar.pasar(x, y);
    trazar.alt = e.altKey; if (trazar.arrastra) return trazar.arrastrar(x, y); if (trazar.activa && !mirando && !corre) trazar.pasar(x, y);
    if (mudador.tira) { const t = mudador.tirar(rayoEn(x, y), suelto); marca.visible = tirador!.getHelper().visible = false; if (t) avisar(t, 1500); return; }
    if (casar.tira) { const t = casar.tirar(rayoEn(x, y)), h = elegido?.que === 'propia' && mundo.propias.de(elegido.id); if (h && t) { marca.visible = h.grupo.visible = tirador!.getHelper().visible = false; avisar(t, 1500); } return; }
    if ((elegido?.que === 'propia' || elegido?.que === 'edificio') && !mirando && !corre && !arrastra) { const o = !!(elegido.que === 'propia' ? casar : mudador).sobre(rayoEn(x, y)); if (tirador!.enabled === o) { tirador!.enabled = !o; if (o) tirador!.axis = null; pedirDibujo(); } lienzo.style.cursor = o ? 'grab' : ''; } else if (lienzo.style.cursor) lienzo.style.cursor = '';
    if (casar.activa && !mirando && !corre) casar.pasar(x, y); if (cercar.arrastra) return cercar.arrastrar(x, y); if (cercar.activa && !mirando && !corre) cercar.pasar(x, y);
    if (iso && mirando) { giro.y -= dx * 0.006; posarIso(); }
    else if (editando && mirando) orbitar(dx, dy);
    else if (iso && corre) { const k = (2 * iso.lejos * Math.tan((NORMAL * Math.PI) / 360)) / lienzo.clientHeight, [a, b] = correr(-dx * k, (-dy * k) / Math.sin(-giro.x), giro.y); iso.foco.x += a; iso.foco.z += b; posarIso(); }
    else if (mirando) { giro.y -= dx * 0.004; giro.x = T.MathUtils.clamp(giro.x - dy * 0.004, -1.55, 1.4); posarCamara(); }
    else if (corre) { const c = mundo.camara, k = Math.max(4, c.position.y - mundo.suelo(c.position.x, c.position.z)) * 0.0022; c.position.add(new T.Vector3(-dx * k, dy * k, 0).applyQuaternion(c.quaternion)); posarCamara(); }
  });
  /** Termina de tirar de una manija; `cancela` la deja como estaba. */
  dejarDeTirar = (cancela = false) => { const c = casar.largar(cancela), h = elegido?.que === 'propia' && mundo.propias.de(elegido.id); if (h) h.grupo.visible = true; marca.visible = tirador!.getHelper().visible = tirador!.enabled = true; if (c) cambiar(ajustarCasa(historia.actual, c, (q, a) => cercar.rehuecar(q, a))); pedirDibujo(); };
  const soltar = (e: PointerEvent) => { if (e.button === 2 || e.type !== 'pointerup') { mirando = false; tirador!.enabled = true; teclas.clear(); } corre = false; };
  lienzo.addEventListener('pointerup', (e) => { soltar(e); if (!e.button && llevando) { const { movio } = llevando; soltarMarca(); if (movio) return; } if (anchar.arrastra) return anchar.soltar(); if (regar.arrastra) return regar.soltar(); if (regar.trazando) return regar.soltarTrazo(); if (trazar.arrastra) return trazar.soltar(); if (trazar.trazando) return trazar.soltarTrazo(); if (mudador.tira) return dejarDeMudar(); if (casar.tira) return dejarDeTirar(); if (cercar.arrastra) return cercar.soltar(); if (!e.button && !conTirador && Math.hypot(e.clientX - x0, e.clientY - y0) < 4) clic(e.clientX, e.clientY, e.shiftKey); });
  lienzo.addEventListener('dblclick', (e) => { if (!e.button && !e.shiftKey && Math.hypot(e.clientX - x0, e.clientY - y0) < 4 && eligiendo()) dobleClic(e.clientX, e.clientY); });
  lienzo.addEventListener('pointercancel', (e) => { soltar(e); soltarMarca(true); anchar.soltar(true); regar.soltar(true); regar.soltarTrazo(true); trazar.soltar(true); trazar.soltarTrazo(true); if (mudador.tira) dejarDeMudar(true); if (casar.tira) dejarDeTirar(true); }); addEventListener('blur', () => { tirador?.soltar(); soltarMarca(true); anchar.soltar(true); regar.soltar(true); regar.soltarTrazo(true); trazar.soltar(true); trazar.soltarTrazo(true); if (mudador.tira) dejarDeMudar(true); if (casar.tira) dejarDeTirar(true); teclas.clear(); mirando = corre = corriendo = false; if (tirador) tirador.enabled = true; });
  lienzo.addEventListener('pointerleave', () => { if (brocha) sinPrevia(); });
  lienzo.addEventListener('wheel', (e) => {
    e.preventDefault(); if (iso) { // se acerca a lo que está bajo el cursor
      const r = rayoEn(e.clientX, e.clientY), t = tocaSuelo(r, (a, b) => mundo.suelo(a, b), 6000), de = iso.lejos; iso.lejos = acotar(de * (e.deltaY < 0 ? 0.85 : 1 / 0.85)); if (t !== null) { const p = r.at(t, new T.Vector3()), k = 1 - iso.lejos / de; iso.foco.x += (p.x - iso.foco.x) * k; iso.foco.z += (p.z - iso.foco.z) * k; } return posarIso();
    }
    if (mirando) { empuje = T.MathUtils.clamp(empuje * (e.deltaY < 0 ? 1.25 : 0.8), 2, 400); avisar(`Velocidad: ${Math.round(empuje)} m/s`, 900); return; }
    const r = rayoEn(e.clientX, e.clientY), t = Math.min(blancos(r)[0]?.t ?? Infinity, tocaSuelo(r, (a, b) => mundo.suelo(a, b)) ?? 400); mundo.camara.position.addScaledVector(r.direction, e.deltaY < 0 ? Math.max(0.3, t * 0.16) : -Math.max(0.6, t * 0.2)); posarCamara();
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.key === 'F1') { e.preventDefault(); if (!document.querySelector('dialog[open]')) ayudar(); return; }
    suelto = e.ctrlKey; alt = cercar.alt = trazar.alt = regar.alt = e.altKey; if (e.key === 'Alt') e.preventDefault(); if (llevando?.movio) { e.preventDefault(); if (e.code === 'Escape') soltarMarca(true); return; } if (anchar.arrastra) { e.preventDefault(); if (e.code === 'Escape') anchar.soltar(true); return; } if (regar.arrastra) { e.preventDefault(); if (e.code === 'Escape') regar.soltar(true); return; } if (trazar.arrastra) { e.preventDefault(); if (e.code === 'Escape') trazar.soltar(true); return; } if (mudador.tira) { e.preventDefault(); if (e.code === 'Escape') dejarDeMudar(true); return; } if (casar.tira) { e.preventDefault(); if (e.code === 'Escape') dejarDeTirar(true); return; } corriendo = e.shiftKey; const campo = (e.target as HTMLElement).closest?.('input,select,dialog'), k = e.code;
    if (e.ctrlKey || e.metaKey) {
      if (k === 'KeyS') { e.preventDefault(); void guardar(); return; } if (campo) return;
      if (k === 'KeyZ') { e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); } else if (k === 'KeyY') { e.preventDefault(); rehacer(); } else if (k === 'KeyD') { e.preventDefault(); duplicar(); } return;
    }
    if (clavando && k === 'Escape') { clavando = false; pintarPanel(); return; }
    if (campo) { if (k === 'Escape' && editando && !(e.target as HTMLElement).closest('dialog')) { (e.target as HTMLElement).blur(); atras(); } return; } if (/^(Arrow|Page)/.test(k)) e.preventDefault(); teclas.add(k); if (mirando || arrastra) return;
    const habia = cercar.marcando; if (cercar.activa && (cercar.tecla(k) || k === 'Escape' && !elegido)) { if (k === 'Escape' && !elegido && !habia) usarHerramienta('elegir'); return; }
    if (regar.activa && (regar.tecla(k) || k === 'Escape' && !elegido)) { e.preventDefault(); if (k === 'Escape' && !elegido && !regar.fantasma.children.length) usarHerramienta('elegir'); return; }
    if (trazar.activa && (trazar.tecla(k) || k === 'Escape' && !elegido)) { e.preventDefault(); if (k === 'Escape' && !elegido && !trazar.fantasma.children.length) usarHerramienta('elegir'); return; }
    if (casar.activa && (casar.tecla(k) || k === 'Escape')) { if (k === 'Escape') usarHerramienta('elegir'); return; }
    if (brocha && k === 'Escape') { dejarMateriales(); return; }
    if (poniendo && (k === 'Escape' || k === 'KeyR')) { k === 'KeyR' ? girarFantasma() : dejarDePoner(); return; }
    if (k === 'KeyV') ponerIso(!iso); else if (iso && (k === 'Comma' || k === 'Period')) girarIso(k === 'Comma' ? -1 : 1); else if (k === 'KeyF') enfocarElegido(); else if (k === 'KeyC') ponerRumbo(!aLaCalle);
    else if (k === 'Delete' || k === 'Backspace') borrar(); else if (k === 'Escape') { if (editando) { if (catalogo) abrirCatalogo(''); else atras(); } else if (elegido || viendoInicio) cerrarPanel(); else if (catalogo) abrirCatalogo(''); else if (pestania) abrirPestania(''); }
  });
  addEventListener('keyup', (e) => { teclas.delete(e.code); corriendo = e.shiftKey; suelto = e.ctrlKey; alt = cercar.alt = trazar.alt = regar.alt = e.altKey; });
}

// ---------- paneles
function deshacer() { if (historia.deshacer()) refrescar(); } function rehacer() { if (historia.rehacer()) refrescar(); }
function pintarBarra() {
  const { deshacer: d, rehacer: r } = historia.puede; $<HTMLButtonElement>('deshacer').disabled = !d; $<HTMLButtonElement>('rehacer').disabled = !r; $<HTMLButtonElement>('guardar').disabled = !historia.sucio || guardando;
  $('guardar').textContent = guardando ? 'Guardando…' : historia.sucio ? 'Guardar' : 'Guardado'; document.title = `${historia.sucio ? '• ' : ''}SMA 3D Editor`;
}
function pintarLista() {
  const { edificios } = historia.actual, cosas = historia.actual.cosas.filter((c) => !c.sigue || sueltos.has(c.id)), cercos = historia.actual.cercos ?? [], casas = historia.actual.casas ?? [], caminos = historia.actual.caminos ?? [], pegados = historia.actual.pegados ?? [], veredas = Object.entries(historia.actual.veredas ?? {}), calles = Object.entries(historia.actual.calles ?? {}), cauces = Object.entries(historia.actual.cauces ?? {}), arroyos = historia.actual.arroyos ?? [], marcas = historia.actual.marcas ?? [], carteles = historia.actual.carteles ?? [], n = +!!historia.actual.recogibles + carteles.length + marcas.length + +!!historia.actual.inicio + cauces.length + arroyos.length + calles.length + veredas.length + pegados.length + caminos.length + Object.keys(edificios).length + cosas.length + cercos.length + casas.length; $('cuantos').textContent = n ? String(n) : '';
  const fila = (id: string, titulo: string, que: string, ir: () => void, edificio: boolean) => { const falta = sueltos.has(id), b = hacer('button', { onclick: ir, className: falta ? 'falta' : '' }, titulo, hacer('small', {}, falta ? 'Sin dueño: ya no está en el mapa, o cambió su contorno' : que)); return hacer('li', {}, b, hacer('button', { textContent: '↺', title: 'Volver a como venía', ariaLabel: `Volver ${titulo} a como venía`, onclick: () => volver(id, edificio) })); };
  $('lista').replaceChildren(...(historia.actual.recogibles ? [fila('recogibles', 'Pickups', `${historia.actual.recogibles.length} en el mapa`, abrirPickups, false)] : []), ...(historia.actual.inicio ? [fila('inicio', 'Punto de inicio', 'donde aparece el jugador', abrirInicio, false)] : []), ...Object.entries(edificios).map(([id, { en, nombre, cambios }]) => fila(id, nombre || (casaDe(id) ? 'Casa' : 'Edificio'), Object.keys(cambios).map((k) => ETIQUETAS[k as keyof CambioEdificio]).join(', '), () => { ladoElegido = null; elegido = { que: 'edificio', id, en }; enfocar(en, 5, 32, id); marcar(); pintarPanel(); }, true)),
    ...casas.map((c) => fila(c.id, 'Casa nueva', `${c.pisos === 1 ? '1 piso' : `${c.pisos} pisos`}, ${Math.round(c.largo)} × ${Math.round(c.fondo)} m`, () => { usarHerramienta('elegir'); elegido = { que: 'propia', id: c.id }; enfocarElegido(); marcar(); pintarPanel(); }, false)),
    ...caminos.map((c) => fila(c.id, TIPOS_CAMINO[c.tipo].nombre, `camino nuevo, ${Math.round(largoDe(curva(c)))} m`, () => { usarHerramienta('elegir'); elegido = { que: 'camino', id: c.id }; enfocarElegido(); marcar(); pintarPanel(); }, false)),
    ...arroyos.map((c) => fila(c.id, 'Arroyo nuevo', `${Math.round(largoDe(curva(c)))} m`, () => { usarHerramienta('elegir'); elegido = { que: 'arroyo', id: c.id }; enfocarElegido(); marcar(); pintarPanel(); }, false)),
    ...cauces.map(([id, c]) => fila(id, c.nombre, [c.nodos.some((n) => Math.hypot(...n.mueve) > 0.05) ? 'movido' : '', c.nodos.some((n) => Math.abs(n.k - 1) > 0.01) ? 'otro ancho' : '', c.nodos.some((n) => n.lados) ? 'un lado corrido' : ''].filter(Boolean).join(', '), () => { usarHerramienta('elegir'); const t = mundo.tramos.de(id); if (t) { void elegirRio(t); enfocarElegido(); } else { elegido = null; enfocar(medioCauce(c.eje[c.eje.length >> 1]), 1, 40); marcar(); pintarPanel(); } }, false)),
    ...calles.map(([id, c]) => fila(id, c.nombre || 'Calle sin nombre', [c.nodos ? `de ${metros(Math.min(...c.nodos.map((n) => n.ancho)))} a ${metros(Math.max(...c.nodos.map((n) => n.ancho)))} de ancho` : Math.abs(c.ancho - c.era.ancho) > 0.05 ? `${metros(c.ancho)} de ancho` : '', c.vereda === undefined ? '' : `vereda de ${metros(c.vereda)}`, c.veredaIzq !== undefined || c.veredaDer !== undefined ? 'veredas distintas' : '', c.corre || c.nodos?.some((n) => n.corre) ? 'un lado corrido' : '', c.tipo === c.era.tipo ? '' : TIPOS_CALLE[c.tipo].toLowerCase()].filter(Boolean).join(', '), () => { usarHerramienta('elegir'); const q = mundo.cuadras.en(tramo(c.puntos, 0, largo(c.puntos) / 2).at(-1)!); if (q) { elegirCalle(q); enfocarElegido(); } }, false)),
    ...carteles.map((c) => fila(c.id, mundo.cartelDe(c), `cartel de esquina ${!c.a ? 'borrado' : c.de ? 'cambiado' : 'nuevo'}`, () => { usarHerramienta('elegir'); elegido = c.a ? { que: 'esquina', id: c.id } : null; if (c.a) enfocarElegido(); else enfocar(c.de!, 3, 12); marcar(); pintarPanel(); }, false)),
    ...marcas.map((m) => fila(m.id, TIPOS_MARCA[m.tipo].nombre, !m.a ? 'borrada' : m.de ? 'cambiada' : 'nueva', () => { usarHerramienta('elegir'); elegido = m.a ? { que: 'marca', id: m.id } : null; if (m.a) enfocarElegido(); else enfocar(m.de!.en, 0.5, 18); marcar(); pintarPanel(); }, false)),
    ...veredas.map(([id, v]) => fila(id, nombreDeVereda(id), 'baldosa de la vereda', () => { elegido = null; enfocar(mundo.lugarDeVereda(id) ?? v.en, 1, 25); marcar(); pintarPanel(); }, false)),
    ...pegados.map((c) => fila(c.id, nombreDeObjeto(c.tipo, c.datos), historia.actual.edificios[c.casa]?.cambios.fuera ? 'en una pared; su edificio está borrado' : 'en una pared', () => { usarHerramienta('elegir'); elegido = { que: 'pegado', id: c.id }; if (sitioDe(c)) enfocarElegido(); else enfocar(c.en, 4, 25, c.casa); marcar(); pintarPanel(); }, false)),
    ...cosas.map((c) => fila(c.id, c.clase === 'arbol' ? nombreDeArbol(c.tipo) : nombreDeObjeto(c.tipo, c.a?.datos), !c.a ? 'borrado' : c.de ? 'cambiado' : 'agregado', () => { const { a, ...base } = c; elegido = a ? { que: 'cosa', base } : null; enfocar((a?.en ?? c.de)!, a?.alto ?? 1, a?.alto ? a.alto * 2.2 : 10); marcar(); pintarPanel(); }, false)),
    ...cercos.map((c) => fila(c.id, c.puntos.length ? CLASES[c.tipo].nombre : 'Cerco', c.puntos.length ? c.casa ? 'cerco de un edificio' : 'cerco a mano' : 'sacado', () => { if (poniendo) dejarDePoner(); elegido = c.puntos.length ? { que: 'cerco', id: c.id } : null; enfocar(c.puntos.length ? medioDe(c) : c.en!, 2, 30, c.casa); marcar(); pintarPanel(); }, false)),
    ...(n ? [] : [hacer('p', {}, 'Todavía no cambiaste nada. Hacé clic en un edificio, un árbol, un banco o una calle para empezar.')]));
}

// ---------- agregar
let poniendo: Planta | null = null, giroPuesto = 0, plantado: Eleccion | null = null, raton = { x: 0, y: 0 }, pendiente = false; const fantasma = new T.Group(); fantasma.visible = false; mundo.encima.add(fantasma);
let mueve: string | null = null, apuntado: ReturnType<typeof apuntarPared> = null; // lo pegado que se pasa a otra pared, y dónde caería ahora
function empezarAPoner(p: Planta) {
  mueve = null; apuntado = null; if (brocha) dejarMateriales();
  if (cercar.activa || casar.activa || trazar.activa || regar.activa) usarHerramienta('elegir');
  if (poniendo === p) return dejarDePoner(); elegir(null); plantado = null; poniendo = p; if (editando) { elegido = null; marcar(); } giroPuesto = 0; for (const o of fantasma.children) if (o.userData.propia) (o as T.Mesh).geometry.dispose(); fantasma.clear(); fantasma.visible = false;
  const suma = (g: T.BufferGeometry, propia: boolean) => { const m = new T.Mesh(g, vidrio); m.userData.propia = propia; fantasma.add(m); return m; };
  if (p.clase === 'marca') { const t = p.tipo as TipoMarca; for (const [c, a, b, w] of barrasDe(t, largoNuevo[t])) suma(new T.PlaneGeometry(b - a, w).rotateX(-Math.PI / 2).translate((a + b) / 2, 0.06, -c), true); } else if (p.clase === 'arbol') { const h = p.alto!, r = p.copa!; suma(new T.SphereGeometry(1, 16, 10).scale(r, h * 0.42, r).translate(0, h * 0.58, 0), true); suma(new T.CylinderGeometry(0.15, 0.2, h * 0.4, 8).translate(0, h * 0.2, 0), true); } else for (const g of modeloDe(p.tipo, p.datos).g) suma(g, false);
  $('centro').classList.add('poniendo'); pintarPaleta(); pintarPanel(); pedirDibujo();
}
function dejarDePoner() { poniendo = null; mueve = null; fantasma.visible = false; $('centro').classList.remove('poniendo'); if (plantado?.que === 'cosa' && cosaDe(plantado.base.id) || plantado?.que === 'pegado' && pegadoDe(plantado.id) || marcaDe(plantado)) elegido = plantado; plantado = null; pintarPaleta(); marcar(); pintarPanel(); pedirDibujo(); }
/** Hacia la cámara; en una vereda, además, derecho con ella. */
function giroEn(x: number, z: number, vereda: number | null) {
  const c = mundo.camara.position, frente = Math.atan2(x - c.x, z - c.z), paso = Math.PI / 2, eje = vereda ?? mundo.rumbo([x, -z]); return (eje === null ? frente : eje + Math.round((frente - eje) / paso) * paso) + giroPuesto; // sobre la vereda, como sus baldosas; afuera, como la calle
}
function lugarEn(x: number, y: number, lejos = 600): T.Vector3 | null { const r = rayoEn(x, y), t = tocaSuelo(r, (a, b) => mundo.suelo(a, b), lejos); return t === null ? null : r.at(t, new T.Vector3()); }
/** La pared que hay bajo el cursor y dónde quedaría lo que se está poniendo. */
function apuntarPared(x: number, y: number): { o: Obra; casa: string; en: Lugar; sitio: Pick<Pegado, 'lado' | 'lados' | 's' | 'alto'>; entra: boolean } | null {
  const r = rayoEn(x, y).clone(), q = suyos(blancos(r, true))[0]; if (!q || !poniendo) return null; const { b } = q, casa = b.que === 'edificio' ? b.e.id : b.que === 'casa' || b.que === 'propia' ? b.c.id : '', o = casa && obraDe(casa); if (!o) return null;
  const p = r.at(q.t, new T.Vector3()), ya = mueve ? pegadoDe(mueve) : undefined, l = o.anillos[0], centro = (k: number) => { const v = l.filter((_, i) => i % 2 === k); return redondo((Math.min(...v) + Math.max(...v)) / 2 + o.origen[k]); }, a = apuntar(o, [p.x, -p.z], p.y - o.piso, modeloDe(poniendo.tipo, poniendo.datos).caja, ya?.escala, alt);
  return a && { o, casa, en: historia.actual.edificios[casa]?.en ?? [centro(0), centro(1)], ...a };
}
function plantarEnPared(x: number, y: number) {
  const p = poniendo!, q = apuntarPared(x, y); if (!q) return avisar('Esto va en una pared: hacé clic en la de un edificio.'); const ya = mueve ? pegadoDe(mueve) : undefined, id = ya?.id ?? nuevoId(); plantado = { que: 'pegado', id };
  const { lado, lados, s, alto } = q.sitio; cambiar(conPegado(historia.actual, { id, tipo: p.tipo, casa: q.casa, en: q.en, lado, ...(lados === undefined ? {} : { lados }), s, alto, ...(ya?.escala ? { escala: ya.escala } : {}), ...(p.datos ? { datos: p.datos } : {}) })); if (!q.entra) avisar('Es más ancho que la pared: achicalo en Propiedades.'); if (ya) dejarDePoner();
}
/** Dónde cae lo que se pone. Apuntando a un edificio va ahí mismo, aunque se superponga: pegado al piso, o a la altura que se señala si es alta. */
function dondePoner(x: number, y: number): { en: T.Vector3; sube: number } | null {
  const r = rayoEn(x, y).clone(), suelo = lugarEn(x, y), t = suelo ? suelo.distanceTo(r.origin) : Infinity, q = blancos(r).find((b) => (b.b.que === 'edificio' || b.b.que === 'casa' || b.b.que === 'propia') && b.t < t - 0.3);
  if (!q) return suelo && { en: suelo, sube: 0 }; const en = r.at(q.t, new T.Vector3()), sube = en.y - mundo.suelo(en.x, en.z); return { en, sube: sube < 1.5 ? 0 : redondo(sube) };
}
function seguirFantasma(x: number, y: number) {
  raton = { x, y }; if (pendiente) return; pendiente = true;
  requestAnimationFrame(() => { pendiente = false; if (!poniendo) return; if (poniendo.clase === 'pared') { apuntado = apuntarPared(raton.x, raton.y); const d = apuntado && dondeVa(apuntado.o, { id: '', tipo: '', casa: '', en: [0, 0], ...apuntado.sitio }); fantasma.visible = !!d; if (d) { fantasma.position.set(d.x, d.y, d.z); fantasma.rotation.y = d.giro; fantasma.scale.setScalar((mueve && pegadoDe(mueve)?.escala) || 1); } return pedirDibujo(); } fantasma.scale.setScalar(1); const q = dondePoner(raton.x, raton.y), p = q?.en; fantasma.visible = !!p; if (p) { fantasma.position.set(p.x, mundo.suelo(p.x, p.z) + (poniendo.clase === 'objeto' ? q!.sube : 0), p.z); fantasma.rotation.y = poniendo.clase === 'marca' ? giroDeMarca(p.x, p.z) : giroEn(p.x, p.z, mundo.vereda([p.x, -p.z])); } pedirDibujo(); });
}
function girarFantasma() { giroPuesto += Math.PI / 4; seguirFantasma(raton.x, raton.y); }
function plantar(x: number, y: number) {
  if (poniendo!.clase === 'pared') return plantarEnPared(x, y);
  const p = poniendo!, q = dondePoner(x, y); if (!q) { avisar('Ahí no hay suelo cerca. Acercate un poco y hacé clic en el piso.'); return; } const { en, sube } = q;
  if (p.clase === 'marca') { const id = nuevoId(), tipo = p.tipo as TipoMarca; plantado = { que: 'marca', id }; return ponerMarca({ id, tipo, a: { en: [en.x, -en.z], giro: giroDeMarca(en.x, en.z), barras: barrasDe(tipo, largoNuevo[tipo]) } }); }
  const lugar: Lugar = [redondo(en.x), redondo(-en.z)], vereda = mundo.vereda(lugar), giro = redondo(Math.atan2(Math.sin(giroEn(en.x, en.z, vereda)), Math.cos(giroEn(en.x, en.z, vereda))), 1000), id = nuevoId(), ed = historia.actual;
  if (p.clase === 'arbol') { const k = 0.88 + Math.random() * 0.24, base = { id, clase: 'arbol' as const, tipo: p.tipo }; plantado = { que: 'cosa', base }; cambiar(conArbol(ed, base, { en: lugar, giro, alto: redondo(p.alto! * k), copa: redondo(p.copa! * k), azar: redondo(Math.random(), 1e6), podado: vereda !== null }, null, null, vereda)); }
  else { const base = { id, clase: 'objeto' as const, tipo: p.tipo, capa: p.capa }, datos = sube && p.clase === 'objeto' ? conAltura(p.datos, sube) : p.datos, a: Puesta = { en: lugar, giro, escala: 1, ...(datos ? { datos } : {}) }; plantado = { que: 'cosa', base }; cambiar(conCosa(ed, base, a)); avisarCalle(p.tipo, a); }
}
let grupos = OBJETOS, fotos: Map<Planta, string> | null = null, arbolado: (Planta & { color: string })[] = [];
/** Las miniaturas, una sola vez. */
function retratarTodo() { if (!fotos) try { fotos = retratar(grupos.flatMap(([, l]) => l)); } catch (e) { console.warn('miniaturas', e); fotos = new Map(); } } // sin miniaturas quedan los nombres
type Catalogo = '' | 'arboles' | 'objetos' | 'frentes' | 'marcas' | 'materiales';
let catalogo: Catalogo = '', herramienta = 'elegir'; const grupoDe: Partial<Record<Catalogo, string>> = {}; // la pestaña abierta de cada catálogo
/** Las pestañas de la bandeja. Devuelve la que está abierta. */
function pintarGrupos(l: string[], buscando = false): string {
  const hoy = l.includes(grupoDe[catalogo] ?? '') ? grupoDe[catalogo]! : l[0] ?? '';
  $('grupos').replaceChildren(...l.map((g) => { const b = hacer('button', { type: 'button', textContent: g, onclick: () => { grupoDe[catalogo] = g; $<HTMLInputElement>('buscaCosa').value = ''; pintarPaleta(); $('paleta').scrollLeft = 0; } }); b.setAttribute('aria-pressed', String(!buscando && g === hoy)); return b; })); return hoy;
}
function marcarHerramientas() { document.querySelectorAll<HTMLElement>('[data-herramienta],[data-catalogo]').forEach((b) => b.setAttribute('aria-pressed', String(catalogo ? b.dataset.catalogo === catalogo : b.dataset.herramienta === herramienta))); }
/** Abre una categoría de la barra de abajo; la misma otra vez, o vacío, la cierra. */
function abrirCatalogo(q: Catalogo) {
  if (q === catalogo) q = ''; if (herramienta !== 'elegir') usarHerramienta('elegir'); if (brocha) dejarMateriales(); if (poniendo) dejarDePoner();
  catalogo = q; $('catalogo').hidden = !q; $<HTMLInputElement>('buscaCosa').value = ''; marcarHerramientas(); pintarPaleta(); $('paleta').scrollLeft = 0;
}
function pintarPaleta() {
  if (!catalogo) return; if (catalogo === 'materiales') return pintarMateriales(); const caja = $('paleta'); $('colorMaterial').hidden = true; if (!mundo.arboles) { $('grupos').replaceChildren(); caja.replaceChildren(hacer('p', {}, 'Cargando las especies…')); return; }
  if (!arbolado.length) { const l = mundo.arboles.tiposDeArbol; arbolado = deArbolado(l).map((p, i) => ({ ...p, color: l[i].color })); }
  retratarTodo(); const dibujado = (svg: string) => { const i = hacer('i'); i.innerHTML = svg; return i; };
  const boton = (p: Planta, foto: Node | null) => { const b = hacer('button', { type: 'button', title: p.nombre, onclick: () => empezarAPoner(p) }, ...(foto ? [foto] : []), hacer('span', {}, p.nombre)); b.setAttribute('aria-pressed', String(p === poniendo)); return b; }, foto = (p: Planta) => { const src = fotos!.get(p); return src ? hacer('img', { src, alt: '' }) : null; };
  type Boton = { nombre: string; hacer: () => HTMLElement }; const conFoto = ([g, l]: [string, Planta[]]): [string, Boton[]] => [g, l.map((p) => ({ nombre: p.nombre, hacer: () => boton(p, foto(p)) }))], reparte = (frente: boolean) => grupos.map(([g, l]): [string, Planta[]] => [g, l.filter((p) => (g === 'Partes de frente' || p.clase === 'pared') === frente)]).filter(([, l]) => l.length).map(conFoto);
  const todo: Record<'arboles' | 'objetos' | 'frentes' | 'marcas', [string, Boton[]][]> = { arboles: [['Árboles', arbolado.map((p) => ({ nombre: p.nombre, hacer: () => boton(p, dibujado(silueta(p.tipo, p.color))) }))]], objetos: reparte(false), frentes: reparte(true).sort(([a], [b]) => +(b === 'Partes de frente') - +(a === 'Partes de frente')), marcas: [['Marcas de la calle', MARCAS.map((p) => ({ nombre: p.nombre, hacer: () => boton(p, dibujado(p.dibujo)) }))]] };
  const texto = $<HTMLInputElement>('buscaCosa').value.trim(), l = texto ? filtrar(Object.values(todo).flat(), texto) : filtrar(todo[catalogo], '', pintarGrupos(todo[catalogo].map(([g]) => g))); if (texto) pintarGrupos(todo[catalogo].map(([g]) => g), true); // al buscar se mira en todo el catálogo
  const corrido = caja.scrollLeft; caja.className = 'muestras'; caja.replaceChildren(...(l.length ? l.flatMap(([, q]) => q.map((b) => b.hacer())) : [hacer('p', {}, texto ? 'No hay nada con ese nombre. Probá con otra palabra.' : 'Este mapa no trae nada de esto todavía.')]),
    ...(sinProps ? [hacer('p', {}, `El mapa trae ${sinProps === 1 ? 'un objeto' : `${sinProps} objetos`} que este editor todavía no conoce. Actualizalo para usarlos.`)] : [])); caja.scrollLeft = corrido;
}

// ---------- materiales
let brocha: Brocha | null = null, colorMaterial = '', previa: { clave: string; ed: Ediciones | null } = { clave: '', ed: null }, demora = 0, turnoMaterial = false;
const filo = new T.LineSegments(new T.BufferGeometry(), linea); filo.frustumCulled = false; filo.visible = false; mundo.encima.add(filo);
/** Lo que se ve ya no es la vista previa: cambió el historial. */
function olvidarPrevia() { clearTimeout(demora); previa = { clave: '', ed: null }; filo.visible = false; }
/** Saca la vista previa y deja el mapa como está de verdad. */
function sinPrevia() { const habia = previa.ed; olvidarPrevia(); if (habia) mostrarPrevia(historia.actual); pedirDibujo(); }
function mostrarPrevia(ed: Ediciones) { mundo.mostrar(ed).then(() => pedirDibujo(30), (e) => console.warn('vista previa', e)); }
/** Qué cambiaría el material en ese punto de la pantalla. */
function efectoEn(q: Brocha, x: number, y: number): { clave: string; efecto: Efecto; filo: number[] } | null {
  const r = rayoEn(x, y).clone(), suelo = (a: number, b: number) => mundo.suelo(a, b), l = suyos(blancos(r, false, true)).filter(({ b }) => b.que !== 'camino' || q.m.donde === 'camino'), h = l[0], lejos = tocaSuelo(r, suelo, 1500);
  let s: Apuntado | null = null, clave = '', marca: (e: Efecto) => number[] = () => [];
  const zona = (e: Edificio, o: Lugar) => (f: Efecto) => ('zona' in f && f.zona ? borde(e, o, f.zona) : []);
  if (h && (h.b.que === 'camino' || lejos === null || h.t <= lejos + 0.3)) {
    const { b } = h;
    if (b.que === 'edificio' || b.que === 'propia') {
      const id = b.que === 'propia' ? b.c.id : b.e.id, d = b.que === 'propia' ? mundo.propias.de(id) && { e: mundo.propias.de(id)!.e, origen: mundo.propias.de(id)!.c.en } : edificioDe(id), p = d && tocaParte(r, d.e, d.origen); if (!d || !p) return null;
      const parte = parteDe(d.e, p.en, r.at(p.t, new T.Vector3()).y); clave = `${id} ${parte}`; marca = zona(d.e, d.origen);
      if (b.que === 'propia') { const c = propiaDe(id); if (!c) return null; s = { b: { que: 'propia', c }, parte }; }
      else s = { b, parte, e: mundo.segun(historia.actual, id) ?? d.e, en: medio(d.e, d.origen), aMano: mundo.indice.hitos.edificios.some((k) => k.id === id) };
    } else if (b.que === 'casa') { s = { b }; clave = b.c.id; marca = () => bordeCasa(b.c); }
    else if (b.que === 'cerco') { s = { b }; clave = b.c.id; marca = () => bordeCerco(b.c, suelo); }
    else if (b.que === 'camino') { s = { b }; clave = b.c.id; marca = () => bordeCamino(b.c, suelo); }
  } else if (editando) { /* editando un edificio no se pinta el piso */
  } else if (lejos !== null && q.m.donde === 'camino') { const p = r.at(lejos, new T.Vector3()), c = !mundo.chunks.escalon(p.x, p.z) && mundo.cuadras.en([p.x, -p.z]); if (c) { const m = mundo.medirCuadra(c); s = { calle: { c, m } }; clave = c.clave; marca = () => bordeCalle(c.puntos, historia.actual.calles?.[c.clave] ?? m.era, suelo); }
  } else if (lejos !== null) { const p = r.at(lejos, new T.Vector3()), v = mundo.veredaEn([p.x, -p.z]); if (v) { s = { vereda: v }; clave = v.id; marca = () => bordeVereda(v.v, v.origen); } }
  if (!s) return null; const efecto = aplicar(historia.actual, q, s, visto, (m) => mundo.catalogo.fotos?.[m]?.medio ?? MEDIOS[m] ?? '#ffffff'); return { clave: `${q.m.donde} ${q.m.clave} ${q.color} ${clave}`, efecto, filo: 'ed' in efecto ? marca(efecto) : [] };
}
function marcarFilo(v: number[]) { filo.geometry.dispose(); filo.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)); filo.visible = v.length > 0; }
/** Resalta lo que va a cambiar y, si el cursor se queda un instante, lo muestra cambiado. */
function seguirMaterial(x: number, y: number) {
  raton = { x, y }; if (turnoMaterial) return; turnoMaterial = true;
  requestAnimationFrame(() => {
    turnoMaterial = false; if (!brocha) return; const a = efectoEn(brocha, raton.x, raton.y); if (!a) { if (previa.clave) sinPrevia(); return; } if (a.clave === previa.clave) return;
    sinPrevia(); previa.clave = a.clave; marcarFilo(a.filo); const { efecto } = a; if ('ed' in efecto) { avisar(efecto.dice, 2500); demora = window.setTimeout(() => { previa.ed = efecto.ed; mostrarPrevia(efecto.ed); }, 110); } else if (efecto.no) avisar(efecto.no, 2500); pedirDibujo();
  });
}
/** Lo deja puesto. Devuelve si cambió algo. */
function pintarCon(x: number, y: number): boolean {
  const a = brocha && efectoEn(brocha, x, y); if (!a) { avisar(brocha?.m.donde === 'vereda' ? 'Ahí no hay una vereda con baldosas.' : brocha?.m.donde === 'camino' ? 'Ahí no hay una calle ni un camino.' : 'Ahí no hay nada para pintar. Probá en una pared o un techo.'); return false; }
  const { efecto } = a; if (!('ed' in efecto)) { if (efecto.no) avisar(efecto.no); return false; }
  const ed = previa.clave === a.clave && previa.ed ? previa.ed : efecto.ed; cambiar(ed); previa.clave = a.clave; marcarFilo(a.filo); avisar(`${efecto.dice}. Ctrl+Z lo deshace.`); return true;
}
function tomarMaterial(m: Material) {
  if (brocha?.m === m) return dejarMateriales(); if (poniendo) dejarDePoner(); usarHerramienta('elegir'); if (elegido) elegir(null);
  brocha = { m, color: colorMaterial }; if (editando) { elegido = null; marcar(); } $('centro').classList.add('poniendo'); marcarTelas(); pintarPanel(); pedirDibujo();
}
function dejarMateriales() { if (!brocha) return; brocha = null; sinPrevia(); $('centro').classList.remove('poniendo'); marcarTelas(); pintarPanel(); }
let telas: { m: Material; boton: HTMLElement; tela: HTMLElement }[] = [];
function vestir(t: HTMLElement, m: Material) { if (m.foto) { t.style.backgroundImage = `url("${m.foto}?v=${__VERSION__}")`; t.style.backgroundSize = `${Math.round((m.metros ?? 2) * 60)}%`; t.style.backgroundColor = tinteDe({ m, color: colorMaterial }); } else if (m.dibujo) t.innerHTML = `<svg viewBox="8 0 44 40" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${m.dibujo}</svg>`; }
function marcarTelas() { for (const { m, boton, tela } of telas) { boton.setAttribute('aria-pressed', String(m === brocha?.m)); if (m.foto) vestir(tela, m); } }
let materiales: [string, Material[]][] | null = null;
function pintarMateriales() {
  telas = []; const elige = (c: string) => { colorMaterial = c; if (brocha) { brocha = { ...brocha, color: c }; sinPrevia(); } marcarColor(); marcarTelas(); };
  const puntos = COLORES.map((c) => { const b = hacer('button', { type: 'button', className: c ? '' : 'natural', title: c ? c : 'Natural', ariaLabel: c ? `Color ${c}` : 'Color natural', onclick: () => elige(c) }); if (c) b.style.background = c; return b; });
  const otro = hacer('input', { type: 'color', value: '#a68260', ariaLabel: 'Otro color', oninput: () => elige(otro.value) }), rueda = hacer('label', { className: 'otro', title: 'Otro color' }, otro), marcarColor = () => { puntos.forEach((b, i) => b.setAttribute('aria-pressed', String(COLORES[i] === colorMaterial))); rueda.classList.toggle('puesto', !COLORES.includes(colorMaterial)); }; marcarColor();
  $('colorMaterial').hidden = false; $('colorMaterial').replaceChildren(hacer('div', { className: 'colores', role: 'group', ariaLabel: 'Color' }, ...puntos, rueda), hacer('span', {}, 'Arrastrá una muestra al mapa, o tocala y después cada edificio.'));
  materiales ??= gruposDeMaterial(mundo.catalogo, mundo.catVeredas, MUROS, TECHOS); const texto = $<HTMLInputElement>('buscaCosa').value.trim(), hoy = pintarGrupos(materiales.map(([g]) => g), !!texto), l = filtrar(materiales, texto, texto ? '' : hoy).flatMap(([, q]) => q), caja = $('paleta'), corrido = caja.scrollLeft;
  caja.className = 'muestras telas'; caja.replaceChildren(...(l.length ? l.map((m) => { const tela = hacer('span', { className: 'tela' }), boton = hacer('button', { type: 'button', title: 'Arrastrala al mapa', onpointerdown: (e: PointerEvent) => traerMaterial(e, m), onclick: () => { if (soltada) soltada = false; else tomarMaterial(m); } }, tela, hacer('span', {}, m.nombre)); vestir(tela, m); boton.setAttribute('aria-pressed', String(m === brocha?.m)); telas.push({ m, boton, tela }); return boton; }) : [hacer('p', {}, 'No hay ningún material con ese nombre.')])); caja.scrollLeft = corrido;
}
let soltada = false; // el clic que llega después de arrastrar y volver a la misma muestra
/** Traer una muestra con el botón apretado y soltarla en el mapa. */
function traerMaterial(e: PointerEvent, m: Material) {
  if (e.button) return; e.preventDefault(); soltada = false; const x0 = e.clientX, y0 = e.clientY, sobre = (q: PointerEvent) => document.elementFromPoint(q.clientX, q.clientY) === $('lienzo'); let mano: HTMLElement | null = null;
  const pasa = (q: PointerEvent) => {
    if (!mano) { if (Math.hypot(q.clientX - x0, q.clientY - y0) < 6) return; if (brocha?.m !== m) tomarMaterial(m); mano = hacer('span', { id: 'enMano', className: 'tela' }); vestir(mano, m); document.body.append(mano); }
    mano.style.left = `${q.clientX}px`; mano.style.top = `${q.clientY}px`; if (sobre(q)) seguirMaterial(q.clientX, q.clientY); else if (previa.clave) sinPrevia();
  };
  const termina = () => { removeEventListener('pointermove', pasa); removeEventListener('pointerup', suelta); removeEventListener('pointercancel', cancela); removeEventListener('keydown', escapa, true); mano?.remove(); }, cancela = () => { termina(); if (mano) dejarMateriales(); };
  const suelta = (q: PointerEvent) => { termina(); if (!mano) return; soltada = true; setTimeout(() => { soltada = false; }); if (sobre(q)) pintarCon(q.clientX, q.clientY); dejarMateriales(); }, escapa = (k: KeyboardEvent) => { if (k.code === 'Escape') { k.stopPropagation(); cancela(); } };
  addEventListener('pointermove', pasa); addEventListener('pointerup', suelta); addEventListener('pointercancel', cancela); addEventListener('keydown', escapa, true);
}

// ---------- buscar
let indice: { de: Ediciones; l: Sitio[] } | null = null, armando: Promise<void> | null = null;
async function indexar() {
  if (indice?.de === historia.actual) return; const de = historia.actual, { calles } = mundo, l: Sitio[] = [], yo: Lugar = [camaraNormal().x, -camaraNormal().z];
  for (const nombre of calles.nombres.keys()) l.push({ grupo: 'Calle', titulo: nombre, detalle: '', clave: llano(`${nombre} calle`), en: yo, alto: 2, lejos: 45, peso: 0 });
  for (const [clase, nombre, x, y] of mundo.lugares) l.push({ grupo: clase === 'cerro' ? 'Cerro' : 'Barrio', titulo: nombre, detalle: '', clave: llano(`${nombre} ${clase}`), en: [x, y], alto: 5, lejos: clase === 'cerro' ? 700 : 260, peso: 0 });
  for (const { k, d, objetos } of await mundo.todo()) {
    for (const e of d.edificios) {
      const en = medio(e, d.origen), calle = calles.de(en), cartel = [e.detalle?.cartel?.[1], ...(e.detalle?.carteles ?? []).map((q) => q[2]), ...Object.values(de.edificios[e.id]?.cambios.frentes?.de ?? {}).map((f) => f.cartel)].filter(Boolean).join(' '), nombre = e.nombre || e.detalle?.cartel?.[1] || '';
      l.push({ grupo: 'Edificio', titulo: nombre || 'Edificio sin nombre', detalle: calle, clave: llano(`${nombre} ${cartel} ${calle} edificio casa ${e.id}`), en, alto: e.pisos * e.alto, lejos: 32, peso: nombre ? 0 : 3, ir: () => { ladoElegido = null; elegido = { que: 'edificio', id: e.id, en }; } });
    }
    for (const o of objetos) { const calle = calles.de(o.en), texto = o.puesto[4]?.texto ?? '', n = nombreDe(o.tipo); l.push({ grupo: 'Objeto', titulo: texto ? `${n}: ${texto}` : n, detalle: calle, clave: llano(`${n} ${o.tipo} ${texto} ${calle}`), en: o.en, alto: 1.5, lejos: 9, peso: 1, ir: () => { elegido = deObjeto(o); } }); void k; }
  }
  if (historia.actual === de) indice = { de, l };
}
/** Las especies salen de lo que está cargado alrededor: en todo el mapa hay tres millones. */
function* arbolesCerca(): Generator<Sitio> {
  const c = camaraNormal(); for (const { p } of mundo.arboles?.puestosCerca(c.x, c.z, 700) ?? []) { const n = nombreDeArbol(p.tipo); yield { grupo: 'Árbol', titulo: n, detalle: '', clave: llano(`${n} arbol`), en: p.en, alto: p.alto, lejos: p.alto * 2.2, peso: 1, ir: () => { elegido = deArbol(p); } }; }
}
const TOPE = 40; let pedido = 0;
async function pintarBusqueda() {
  const t = $<HTMLInputElement>('busca').value, caja = $('hallados'), yo = ++pedido, pocos = llano(t).length < 2;
  if (pocos) { caja.replaceChildren(hacer('p', {}, 'Escribí un nombre, una calle o un tipo de cosa. También juntos: «banco san martín», «farmacia», «araucaria».')); if (!t) return; }
  if (indice?.de !== historia.actual) { if (!indice) caja.replaceChildren(hacer('p', {}, 'Juntando lo que hay en el pueblo…')); try { await (armando ??= indexar().finally(() => { armando = null; })); } catch (e) { console.error(e); if (yo === pedido) caja.replaceChildren(hacer('p', {}, 'No se pudo leer el mapa. Fijate si el editor sigue abierto y volvé a escribir.')); return; } }
  if (yo !== pedido || pocos || !indice) return;
  const c = camaraNormal(), desde: Lugar = [c.x, -c.z], { calles } = mundo, especies = new Set((mundo.arboles?.tiposDeArbol ?? []).map((q) => llano(q.nombre))), palabra = llano(t), conArboles = palabra.length > 2 && ['arbol', ...especies].some((e) => ` ${e}`.includes(` ${palabra}`) || palabra.startsWith(e));
  const l = buscar(conArboles ? [...indice.l, ...arbolesCerca()] : indice.l, t, desde);
  const ir = (s: Sitio) => { if (poniendo) dejarDePoner(); elegido = null; const en = s.grupo === 'Calle' ? calles.punto(s.titulo, desde) : s.en; s.ir?.(); enfocar(en, s.alto, Math.max(7, s.lejos), elegido && (elegido as Eleccion).que === 'edificio' ? (elegido as { id: string }).id : ''); marcar(); pintarPanel(); pedirDibujo(30); };
  const metros = (s: Sitio) => { const en = s.grupo === 'Calle' ? calles.punto(s.titulo, desde) : s.en, d = Math.hypot(en[0] - desde[0], en[1] - desde[1]); return d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`; };
  caja.replaceChildren(...(l.length ? [hacer('ul', { className: 'sitios' }, ...l.slice(0, TOPE).map((s) => hacer('li', {}, hacer('button', { onclick: () => ir(s) }, s.titulo, hacer('small', {}, [s.grupo, s.detalle || (s.grupo === 'Árbol' ? calles.de(s.en) : ''), metros(s)].filter(Boolean).join(' · ')))))), ...(l.length > TOPE ? [hacer('p', {}, `Hay ${l.length - TOPE} más. Sumá una calle o un nombre para achicar la lista.`)] : [])] : [hacer('p', {}, 'No encontré nada con eso. Probá con menos palabras.')]));
}
let pestania: '' | 'buscar' | 'cambios' = '';
/** La ventana de la izquierda; la misma otra vez, o vacío, la cierra. */
function abrirPestania(p: typeof pestania) {
  pestania = p === pestania ? '' : p; $('izquierda').hidden = !pestania; document.querySelectorAll<HTMLElement>('[data-ficha]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ficha === pestania))); for (const q of ['buscar', 'cambios']) $(`f-${q}`).hidden = q !== pestania;
  if (pestania === 'buscar') { $('busca').focus(); void pintarBusqueda(); }
}
/** La cruz de la ventana de propiedades: termina lo que se esté haciendo ahí. */
function cerrarPanel() { if (brocha) dejarMateriales(); else if (poniendo) dejarDePoner(); else if (editando) atras(); else { viendoInicio = clavando = false; elegir(null); pintarPanel(); pedirDibujo(); } }

const MUDANZA = 'Las flechas lo mueven, el aro lo gira y las bolitas amarillas agrandan cada pared. Se pega solo a la vereda y al vecino; con Ctrl, no. Alt y arrastrar deja una copia. En naranja pisa algo, y queda igual.';
const ETIQUETAS: Record<keyof CambioEdificio, string> = { pisos: 'pisos', forma: 'forma del techo', techo: 'techo', color_techo: 'color del techo', muro: 'paredes', color: 'color', planta_baja: 'planta baja', color_bajo: 'color de planta baja', vidriera: 'vidriera', balcon: 'balcones', cartel: 'cartel', frentes: 'frentes', lugar: 'lugar y tamaño', fuera: 'borrado' };
/** El color que se ve: en los que no salen de una ficha, lo guardado es un tinte sobre la foto del material. */
function visto(color: string, material: string, finales: string[] | undefined) { const m = MEDIOS[material]; return !m || finales?.includes(color) ? color : `#${new T.Color(color).multiply(new T.Color(m)).getHexString()}`; }
const fila = (t: string, c: HTMLElement, tocada = false) => hacer(c instanceof HTMLDivElement ? 'div' : 'label', { className: `fila${tocada ? ' tocada' : ''}` }, hacer('span', {}, t), c);
const lista = (v: string, l: readonly string[], nombres: Record<string, string>, alCambiar: (v: string) => void) => { const s = hacer('select', { onchange: () => alCambiar(s.value) }, ...[...new Set([...l, v])].map((q) => hacer('option', { value: q, textContent: nombres[q] ?? nombreDe(q), selected: q === v }))); return s; };
const numero = (v: number, min: number, max: number, step: number, alCambiar: (v: number) => void) => { const i = hacer('input', { type: 'number', min: String(min), max: String(max), step: String(step), value: String(redondo(v)), onchange: () => { const n = i.valueAsNumber; if (Number.isFinite(n)) alCambiar(T.MathUtils.clamp(n, min, max)); } }); return i; };

// ---------- dónde empieza el jugador
let viendoInicio = false, clavando = false; const inicioDe = () => historia.actual.inicio ?? INICIO;
/** Un muñeco con una flecha, en el lugar y mirando para donde va a mirar. */
const bandera = (() => {
  const g = new T.Group(), m = new T.MeshBasicMaterial({ color: 0xff7a3c }), pieza = (q: T.BufferGeometry, x: number, y: number, z: number) => { const o = new T.Mesh(q, m); o.position.set(x, y, z); g.add(o); };
  pieza(new T.CapsuleGeometry(0.26, 0.85, 4, 10), 0, 0.72, 0); pieza(new T.SphereGeometry(0.2, 12, 10), 0, 1.58, 0); pieza(new T.BoxGeometry(0.14, 0.06, 1.5), 0, 0.12, -1.1); pieza(new T.ConeGeometry(0.34, 0.8, 4).rotateX(-Math.PI / 2), 0, 0.12, -2.2); mundo.encima.add(g); return g;
})();
function ponerBandera() { const i = inicioDe(); bandera.visible = viendoInicio; bandera.position.set(i.en[0], mundo.suelo(i.en[0], -i.en[1]), -i.en[1]); bandera.rotation.y = i.giro; pedirDibujo(); }
function guardarInicio(q: Partial<Inicio>, clave = '') { const i = { ...inicioDe(), ...q }; historia.hacer(conInicio(historia.actual, { ...i, en: [redondo(i.en[0]), redondo(i.en[1])], giro: redondo(Math.atan2(Math.sin(i.giro), Math.cos(i.giro)), 1000), cabeceo: redondo(i.cabeceo, 1000), alto: redondo(i.alto) }), clave && `inicio ${clave}`); refrescar(!clave); ponerBandera(); }
/** Lo que se está viendo pasa a ser el comienzo. En la isométrica, el lugar del medio de la pantalla y hacia donde se mira. */
function inicioDeAca() {
  const c = mundo.camara.position, alto = c.y - mundo.suelo(c.x, c.z); if (iso) guardarInicio({ en: [iso.foco.x, -iso.foco.z], giro: giro.y }); else guardarInicio({ en: [c.x, -c.z], giro: giro.y, cabeceo: T.MathUtils.clamp(giro.x, -1.5, 1.4), alto: T.MathUtils.clamp(alto, INICIO.alto, 3000) });
  avisar('Listo: el juego va a empezar acá. Falta guardar, y publicar para que se vea en la web.', 5000);
}
/** Pone la cámara como la va a tener el jugador. */
function verInicio() { const i = inicioDe(), c = mundo.camara; ponerIso(false); giro.y = i.giro; giro.x = i.cabeceo; c.position.set(i.en[0], mundo.suelo(i.en[0], -i.en[1]) + (i.modo === 'caminar' || i.modo === 'bici' ? 1.7 : i.alto), -i.en[1]); posarCamara(); }
function clavarInicio(x: number, y: number) { const p = lugarEn(x, y, 6000); if (!p) return; clavando = false; guardarInicio({ en: [p.x, -p.z] }); }
function abrirInicio() { salir(); if (brocha) dejarMateriales(); if (poniendo) dejarDePoner(); usarHerramienta('elegir'); elegir(null); viendoInicio = true; const { en } = inicioDe(); enfocar(en, 1.8, 24); pintarPanel(); ponerBandera(); }
function pintarInicio(p: HTMLElement) {
  const i = inicioDe(), rumbo = (g: number) => ((((-g * 180) / Math.PI) % 360) + 360) % 360, grados = (v: number) => `${Math.round(v)}°`, metros = (v: number) => `${Math.round(v)} m`;
  const barra = (nombre: string, v: number, min: number, max: number, paso: number, decir: (v: number) => string, alCambiar: (v: number) => void) => { const n = hacer('output', {}, decir(v)), e = hacer('input', { type: 'range', min: String(min), max: String(max), step: String(paso), value: String(v), ariaLabel: nombre, oninput: () => { n.textContent = decir(e.valueAsNumber); alCambiar(e.valueAsNumber); } }); return fila(nombre, hacer('div', {}, e, n)); };
  const modo = hacer('select', { ariaLabel: 'Modo que propone', onchange: () => { const { modo: _, ...q } = inicioDe(); historia.hacer(conInicio(historia.actual, modo.value ? { ...q, modo: modo.value as Inicio['modo'] } : q)); refrescar(); } }, ...[['', 'Ninguno'], ['caminar', 'Caminar'], ['bici', 'Bici'], ['volar', 'Volar']].map(([v, t]) => hacer('option', { value: v, selected: v === (i.modo ?? '') }, t)));
  p.replaceChildren(hacer('h2', {}, 'Punto de inicio'), hacer('p', {}, `Donde aparece el jugador al empezar. E ${i.en[0].toFixed(0)} N ${i.en[1].toFixed(0)}`),
    hacer('div', { className: 'botones' }, hacer('button', { className: 'fuerte', textContent: 'Usar lo que veo ahora', title: 'El lugar, el ángulo y la altura de esta vista', onclick: inicioDeAca }), hacer('button', { textContent: clavando ? 'Hacé clic en el suelo…' : 'Elegir con un clic', onclick: () => { clavando = !clavando; pintarPanel(); } }), hacer('button', { textContent: 'Ver como el jugador', onclick: verInicio })),
    barra('Mira hacia', rumbo(i.giro), 0, 360, 1, grados, (v) => guardarInicio({ giro: (-v * Math.PI) / 180 }, 'giro')), barra('Inclinación', (i.cabeceo * 180) / Math.PI, -80, 60, 1, grados, (v) => guardarInicio({ cabeceo: (v * Math.PI) / 180 }, 'cabeceo')), barra('Altura al volar', Math.min(500, i.alto), 3, 500, 1, metros, (v) => guardarInicio({ alto: Math.max(INICIO.alto, v) }, 'alto')),
    fila('Modo propuesto', modo), hacer('p', {}, 'La portada deja marcado ese modo, y con Enter se entra. El jugador igual puede elegir otro.'), hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Volver al de siempre', disabled: !historia.actual.inicio, onclick: () => { cambiar(conInicio(historia.actual, null)); ponerBandera(); } })));
}
function pintarPanel() {
  if (!vigilarModo()) return; pintarCartelDeModo(); pintarPropiedades();
  const p = $('panel'), s = elegido;
  if (editando) { resaltarParte(p); if (s && s.que !== 'edificio' && s.que !== 'propia') p.querySelector('h2')?.after(hacer('button', { type: 'button', className: 'volver', textContent: '← Volver al edificio', onclick: atras })); }
  else if ((s?.que === 'edificio' || s?.que === 'propia') && !poniendo && !brocha) p.querySelector('h2')?.after(hacer('button', { type: 'button', className: 'volver fuerte', textContent: 'Editar este edificio', title: 'También con doble clic', onclick: entrar }));
}
function pintarPropiedades() {
  const p = $('panel'), s = elegido; $('ventana').hidden = !s && !poniendo && !brocha && !viendoInicio; if (s || poniendo || brocha) viendoInicio = clavando = false; bandera.visible = viendoInicio; if (viendoInicio) return pintarInicio(p);
  if (brocha) { p.replaceChildren(hacer('h2', {}, `Pintar: ${brocha.m.nombre}`), hacer('p', {}, 'Cada clic en el mapa pinta uno. El borde naranja marca qué va a cambiar.'), hacer('p', {}, brocha.m.donde === 'vereda' ? 'Va en las veredas, de a una cuadra.' : brocha.m.donde === 'camino' ? 'Va en las calles del mapa, de a una cuadra, y en los caminos dibujados. Tierra y tablones, solo en los dibujados.' : 'Abajo cambia solo la planta baja. También va en cercos y en casas hechas con el editor; las casas simples toman el color.'), hacer('p', {}, 'Esc termina.'), hacer('div', { className: 'botones' }, hacer('button', { className: 'fuerte', textContent: 'Terminar', onclick: dejarMateriales }))); return; }
  if (poniendo?.clase === 'pared') { p.replaceChildren(hacer('h2', {}, `${mueve ? 'Pasar a otra pared' : 'Agregar'}: ${poniendo.nombre}`), hacer('p', {}, 'Hacé clic en la pared donde lo quieras. Se acomoda a su altura de siempre; con Alt queda justo donde apuntás.'), hacer('p', {}, 'Va a acompañar al edificio si lo movés o lo agrandás. Esc termina.'), hacer('div', { className: 'botones' }, hacer('button', { className: 'fuerte', textContent: 'Terminar', onclick: dejarDePoner }))); return; }
  if (poniendo) { p.replaceChildren(hacer('h2', {}, `Agregar: ${poniendo.nombre}`), hacer('p', {}, 'Hacé clic en el suelo donde lo quieras. Podés poner varios seguidos.'), hacer('p', {}, 'R lo gira. Esc termina.'), hacer('div', { className: 'botones' }, hacer('button', { className: 'fuerte', textContent: 'Terminar', onclick: dejarDePoner }))); return; }
  if (!s) { p.replaceChildren(); return; }
  if (s.que === 'varios') return pintarVarios(p, s.l);
  if (s.que === 'pickup') return pintarPickup(p, s.id);
  if (s.que === 'cerco') { const c = cercoDe(s.id); if (c) return pintarCerco(p, c); elegido = null; marcar(); return pintarPanel(); }
  if (s.que === 'esquina') { const c = esquinaDe(s); if (c?.a) return pintarEsquina(p, c); elegido = null; marcar(); return pintarPanel(); }
  if (s.que === 'marca') { const m = marcaDe(s); if (m?.a) return pintarMarca(p, m); elegido = null; marcar(); return pintarPanel(); }
  if (s.que === 'pegado') { const c = pegadoDe(s.id); if (c) return pintarPegado(p, c); elegido = null; marcar(); return pintarPanel(); }
  if (s.que === 'rio') return pintarRio(p, s.t);
  if (s.que === 'arroyo') { const a = arroyoDe(s.id); if (a) return pintarArroyo(p, a); elegido = null; marcar(); return pintarPanel(); }
  if (s.que === 'camino') { const c = caminoDe(s.id); if (c) return pintarCamino(p, c); elegido = null; marcar(); return pintarPanel(); }
  if (s.que === 'calle') return pintarCalle(p, s);
  if (s.que === 'propia') { const c = propiaDe(s.id); if (c) return pintarPropia(p, c); elegido = null; marcar(); return pintarPanel(); }
  if (s.que === 'edificio') return pintarEdificio(p, s);
  const a = puestaDe(s); if (!a) { elegido = null; marcar(); return pintarPanel(); }
  const { base } = s, arbol = base.clase === 'arbol', cambiado = !!cosaDe(base.id), ficha = arbol ? undefined : fichaDe(props, base.tipo, a.datos), suyos = ficha?.parametros.length ? ficha : undefined;
  p.replaceChildren(hacer('h2', {}, arbol ? nombreDeArbol(base.tipo) : nombreDeObjeto(base.tipo, a.datos)), hacer('p', {}, `${!arbol && !hayModelo(base.tipo) ? 'Este editor no sabe dibujarlo: buscá una versión más nueva · ' : ''}${arbol ? 'Árbol' : DE_CAPA[base.capa!]}${sueltos.has(base.id) ? ' · sin dueño: el original ya no está en el mapa' : base.de ? '' : ' · agregado con el editor'}`),
    fila('Este (m)', numero(a.en[0], -12000, 12000, 0.1, (v) => poner({ ...a, en: [v, a.en[1]] }))), fila('Norte (m)', numero(a.en[1], -12000, 12000, 0.1, (v) => poner({ ...a, en: [a.en[0], v] }))),
    fila('Giro (°)', numero(T.MathUtils.radToDeg(a.giro), -360, 360, 5, (v) => poner({ ...a, giro: T.MathUtils.degToRad(v) }))),
    ...(seAlza(base) ? [fila('Altura (m)', numero(a.datos?.sube ?? 0, -3, 40, 0.1, (v) => poner({ ...a, datos: conAltura(a.datos, v) }))), hacer('div', { className: 'botones' }, botonGravedad(() => [s]))] : []),
    ...(arbol ? [fila('Alto (m)', numero(a.alto!, 1, 60, 0.5, (v) => poner({ ...a, alto: v }))), fila('Copa (m)', numero(a.copa!, 0.3, 20, 0.25, (v) => poner({ ...a, copa: v })))] : [fila('Tamaño', numero(a.escala ?? 1, 0.2, 8, 0.1, (v) => poner({ ...a, escala: v })))]),
    ...(suyos ? parametrosDe(suyos, a.datos, (datos) => poner({ ...a, datos })) : []),
    ...(suyos || arbol || (a.datos?.texto === undefined && !base.tipo.startsWith('cartel-')) || base.tipo === 'cartel-parque' ? [] : [(() => { const i = hacer('input', { type: 'text', maxLength: 40, value: a.datos?.texto ?? '', placeholder: 'Sin texto', onchange: () => { const { texto: _, ...d } = a.datos ?? {}, t = i.value.trim(); poner({ ...a, datos: t ? { ...d, texto: t } : d }); } }); return fila('Texto', i); })()]),
    ...(!suyos && a.datos?.color ? [(() => { const i = hacer('input', { type: 'color', value: a.datos!.color!, onchange: () => poner({ ...a, datos: { ...a.datos, color: i.value } }) }); return fila('Color', i); })()] : []),
    ...(base.tipo === 'poste' ? [hacer('p', {}, 'Los cables no lo siguen: quedan donde estaban.')] : arbol && mundo.pieDe(a.en) ? [hacer('p', {}, 'El cuadrado de tierra de la vereda se mueve con él.')] : []),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Duplicar', onclick: duplicar }), hacer('button', { textContent: 'Borrar', onclick: borrar }), ...(cambiado ? [hacer('button', { textContent: base.de ? 'Volver a como venía' : 'Sacar', onclick: () => volver(base.id, false) })] : [])));
}
/** Una fila por parámetro de la ficha del catálogo. */
function parametrosDe(f: Prop, datos: Puesta['datos'], pon: (d: NonNullable<Puesta['datos']>) => void): HTMLElement[] {
  return f.parametros.map((q) => {
    const v = valorDe(q, datos), cambia = (n: unknown) => pon({ ...datos, [q.clave]: n } as NonNullable<Puesta['datos']>), tocada = v !== q.inicial, sinEl = () => { const { [q.clave as 'color']: _, ...d } = datos ?? {}; pon(d); };
    if (q.tipo === 'color' && q.inicial === null && v === null) return fila(q.nombre, hacer('button', { type: 'button', textContent: 'Elegir', onclick: () => cambia('#e8e2d2') }));
    if (q.tipo === 'numero') return fila(q.nombre, numero(v as number, q.min, q.max, q.paso, cambia), tocada); if (q.tipo === 'opcion') return fila(q.nombre, lista(v as string, q.opciones.map(([o]) => o), Object.fromEntries(q.opciones), cambia), tocada);
    const i: HTMLInputElement = q.tipo === 'color' ? hacer('input', { type: 'color', value: v, onchange: () => { if (esColor(i.value)) cambia(i.value); } }) : hacer('input', { type: 'text', maxLength: q.largo, value: v, placeholder: 'Sin texto', title: 'Letras y espacios. Con | se corta el renglón', onchange: () => cambia(i.value.trim()) });
    return fila(q.nombre, q.tipo === 'color' && q.inicial === null ? hacer('div', { className: 'juntos' }, i, hacer('button', { type: 'button', textContent: 'Sacar', onclick: sinEl })) : i, tocada);
  });
}
function pintarPegado(p: HTMLElement, c: Pegado) {
  // `base`: la altura de fábrica del modelo; el panel la suma a lo que se lo corrió, en un solo número
  const f = fichaDe(props, c.tipo, c.datos), base = Number(c.datos?.base ?? f?.parametros.find((q) => q.clave === 'base')?.inicial ?? 0), o = obraDe(c.casa), { cambios, nombre } = historia.actual.edificios[c.casa] ?? {}, de = edificioDe(c.casa)?.e.nombre || nombre, boton = (textContent: string, onclick: () => void) => hacer('button', { textContent, onclick });
  /** Cambia algo y lo vuelve a acomodar en la pared. */
  const pon = (n: Partial<Pegado>) => { const q = { ...c, ...n }, r = o && asentar(o, q, modeloDe(q.tipo, q.datos).caja); cambiar(conPegado(historia.actual, r ? r.p : q)); if (r && !r.entra) avisar('Es más ancho que la pared.'); };
  p.replaceChildren(hacer('h2', {}, f?.nombre ?? nombreDe(c.tipo)), hacer('p', {}, !hayModelo(c.tipo) ? 'Este editor no sabe dibujarlo: buscá una versión más nueva. No molesta en el mapa.' : cambios?.fuera ? 'Su edificio está borrado: vuelve a verse si lo recuperás.' : sueltos.has(c.id) ? 'Sin dueño: su pared ya no está en el mapa.' : `Pegado a ${de ? `${de}` : 'una pared'}. Las flechas lo corren por ella.`),
    ...(f ? parametrosDe({ ...f, parametros: f.parametros.filter((q) => q.clave !== 'base') }, c.datos, (datos) => pon({ datos })) : []), fila('Altura (m)', numero(c.alto + base, 0, 40, 0.1, (v) => pon({ alto: v - base }))), fila('Tamaño', numero(c.escala ?? 1, 0.2, 8, 0.1, (escala) => pon({ escala }))),
    hacer('div', { className: 'botones' }, ...(hayModelo(c.tipo) ? [boton('Pasar a otra pared', () => { empezarAPoner({ nombre: f?.nombre ?? nombreDe(c.tipo), tipo: c.tipo, clase: 'pared', ...(c.datos ? { datos: c.datos } : {}) }); mueve = c.id; pintarPanel(); })] : []), boton('Enfocar', enfocarElegido), boton('Duplicar', duplicar), boton('Borrar', borrar)));
}
function pintarEdificio(p: HTMLElement, s: Extract<Eleccion, { que: 'edificio' }>) {
  const q = edificioDe(s.id), ficha = historia.actual.edificios[s.id], c = ficha?.cambios ?? {}, titulo = q?.e.nombre || ficha?.nombre || 'Edificio sin nombre', boton = hacer('button', { textContent: 'Volver a como venía', onclick: () => volver(s.id, true) });
  const casa = q ? undefined : casaDe(s.id); if (casa) return pintarCasa(p, s, casa, ficha ? boton : null);
  if (!q) { p.replaceChildren(hacer('h2', {}, titulo), hacer('p', {}, sueltos.has(s.id) ? 'Este edificio ya no está en el mapa. El cambio quedó guardado, pero no se aplica.' : 'Cargando…'), ...(ficha ? [hacer('div', { className: 'botones' }, boton)] : [])); if (!sueltos.has(s.id)) setTimeout(() => { if (elegido === s && edificioDe(s.id)) { marcar(); pintarPanel(); } else if (elegido === s) pintarPanel(); }, 500); return; }
  const { e } = q, cambia = (n: CambioEdificio, seguido = false) => { historia.hacer(conEdificio(historia.actual, s.id, s.en, e.nombre, n), seguido ? `${s.id} ${Object.keys(n)}` : ''); refrescar(!seguido); };
  if (aMano(s.id)) { p.replaceChildren(hacer('h2', {}, titulo), hacer('p', { className: 'ojo' }, 'Este edificio es un modelo hecho a mano, pieza por pieza: sus pisos, techo, paredes, colores y tamaño no se pueden cambiar desde acá.'), hacer('p', {}, 'Sí podés sumarle cosas en las paredes y cambiarle el cerco.'), ...seccionParedes(s.id), ...seccionCerco(s.id), hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }))); return; }
  let espera = 0; const color = (clave: 'color' | 'color_techo' | 'color_bajo', v: string) => { const i = hacer('input', { type: 'color', value: v, oninput: () => { clearTimeout(espera); espera = window.setTimeout(() => cambia({ [clave]: i.value }, true), 90); }, onchange: () => { clearTimeout(espera); cambia({ [clave]: i.value }, true); } }); return i; };
  const bajo = e.bajo === 'vidriera' ? 'piedra' : e.bajo, hay = (...k: (keyof CambioEdificio)[]) => k.some((x) => c[x] !== undefined);
  const vidriera = hacer('input', { type: 'checkbox', checked: e.caras.includes(2), onchange: () => cambia({ vidriera: vidriera.checked }) });
  p.replaceChildren(hacer('h2', {}, titulo), hacer('p', {}, `Edificio ${s.id} · E ${Math.round(s.en[0])} N ${Math.round(s.en[1])}`),
    fila('Pisos', numero(e.pisos, 1, 12, 1, (v) => cambia({ pisos: Math.round(v) })), hay('pisos')),
    hacer('h3', {}, 'Techo'), fila('Forma', lista(e.forma ?? 'plano', FORMAS, FORMA, (v) => cambia({ forma: v as CambioEdificio['forma'] })), hay('forma')), fila('Material', lista(e.techo, TECHOS, MATERIALES, (v) => cambia({ techo: v })), hay('techo')), fila('Color', color('color_techo', visto(e.tinte, e.techo, e.finales)), hay('color_techo')),
    hacer('h3', {}, 'Paredes'), fila('Material', lista(e.muro, MUROS, MATERIALES, (v) => cambia({ muro: v })), hay('muro')), fila('Color', color('color', visto(e.color, e.muro, e.finales)), hay('color')),
    hacer('h3', {}, 'Planta baja'), fila('Material', lista(bajo, MUROS, MATERIALES, (v) => cambia({ planta_baja: v })), hay('planta_baja')), fila('Color', color('color_bajo', visto(e.color_bajo ?? (bajo === e.muro ? e.color : '#ffffff'), bajo, e.finales)), hay('color_bajo')), fila('Vidriera', vidriera, hay('vidriera')),
    ...pintarFrentes(e, q.origen, c, cambia), ...seccionParedes(s.id), ...seccionCerco(s.id), hacer('h3', {}, 'Mover y tamaño'), hacer('p', {}, MUDANZA),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Duplicar', onclick: duplicar }), hacer('button', { textContent: 'Borrar', onclick: borrar }), ...(ficha ? [boton] : [])));
}

const RUMBOS = ['este', 'noreste', 'norte', 'noroeste', 'oeste', 'suroeste', 'sur', 'sureste'];
/** Cartel, galería y balcones, de a un frente por vez: se elige en la lista o haciendo clic en la pared. */
function pintarFrentes(e: Edificio, origen: Lugar, c: CambioEdificio, cambia: (n: CambioEdificio) => void): HTMLElement[] {
  const l = mundo.lados(e, origen); if (!l.length) return []; const total = ladosDe(e), f = l.find((q) => q.lado === ladoElegido) ?? l[0], k = f.lado; if (ladoElegido !== k) { ladoElegido = k; marcar(); }
  const nombre = (q: typeof f) => { const calle = q.calle ? mundo.calles.de([q.en[0] + q.afuera[0] * 7, q.en[1] + q.afuera[1] * 7], 25) : ''; return `${calle || `Al ${RUMBOS[(Math.round(Math.atan2(q.afuera[1], q.afuera[0]) / (Math.PI / 4)) + 8) % 8]}`} · ${q.largo.toFixed(0)} m`; };
  const cual = hacer('select', { onchange: () => { ladoElegido = +cual.value; marcar(); pintarPanel(); pedirDibujo(); } }, ...l.map((q) => hacer('option', { value: String(q.lado), textContent: nombre(q), selected: q === f })));
  const d = e.detalle, tocado = c.frentes?.lados === total ? c.frentes.de[k] : undefined, pon = (n: Parameters<typeof conFrente>[3]) => cambia(conFrente(c, total, k, n));
  const texto = d?.cartel?.[0] === k ? d.cartel[1] : d?.carteles?.find((q) => q[0] === k)?.[2] ?? '', sale = d?.galeria?.find((q) => q[0] === k)?.[1] ?? 0, balcones = new Set((d?.balcon ?? []).filter((q) => q[0] === k).map((q) => q[1]));
  const cartel = hacer('input', { type: 'text', maxLength: 60, value: texto, placeholder: 'Sin cartel', onchange: () => pon({ cartel: cartel.value.trim() }) }), galeria = hacer('input', { type: 'checkbox', checked: sale > 0, onchange: () => pon({ galeria: galeria.checked ? 2.2 : 0 }) });
  return [hacer('h3', {}, 'Frentes'), fila('Frente', cual), fila('Cartel', cartel, tocado?.cartel !== undefined || c.cartel !== undefined), fila('Galería', galeria, tocado?.galeria !== undefined), ...(sale ? [fila('Sale (m)', numero(sale, 0.6, 5, 0.1, (v) => pon({ galeria: redondo(v) })))] : []),
    fila('Balcones', e.pisos < 2 ? hacer('div', {}, 'Hacen falta dos pisos') : hacer('div', { className: 'pisos' }, ...Array.from({ length: e.pisos - 1 }, (_, i) => { const b = hacer('input', { type: 'checkbox', checked: balcones.has(i + 1), onchange: () => { b.checked ? balcones.add(i + 1) : balcones.delete(i + 1); pon({ balcon: [...balcones].sort((a, b) => a - b) }); } }); return hacer('label', {}, b, `${i + 1}.º piso`); })), tocado?.balcon !== undefined || c.balcon !== undefined)];
}
/** Las de las afueras son un volumen con techo: se cambia lo poco que tienen. */
function pintarCasa(p: HTMLElement, s: Extract<Eleccion, { que: 'edificio' }>, casa: Casa, volverla: HTMLElement | null) {
  const c = historia.actual.edificios[s.id]?.cambios ?? {}, colores = mundo.casas!.coloresDe(casa), calle = mundo.calles.de(s.en), cambia = (n: CambioEdificio, seguido = false) => { historia.hacer(conEdificio(historia.actual, s.id, s.en, '', n), seguido ? `${s.id} ${Object.keys(n)}` : ''); refrescar(!seguido); };
  let espera = 0; const color = (clave: 'color' | 'color_techo', v: string) => { const i = hacer('input', { type: 'color', value: v, oninput: () => { clearTimeout(espera); espera = window.setTimeout(() => cambia({ [clave]: i.value }, true), 90); }, onchange: () => { clearTimeout(espera); cambia({ [clave]: i.value }, true); } }); return i; };
  p.replaceChildren(hacer('h2', {}, 'Casa'), hacer('p', {}, `${calle ? `${calle} · ` : ''}E ${Math.round(s.en[0])} N ${Math.round(s.en[1])}`), fila('Pisos', numero(Math.max(1, Math.round(casa.alto / PISO_CASA)), 1, 12, 1, (v) => cambia({ pisos: Math.round(v) })), c.pisos !== undefined),
    fila('Paredes', color('color', colores.muro), c.color !== undefined), fila('Techo', lista(casa.dosAguas ? 'dos-aguas' : 'plano', ['dos-aguas', 'plano'], FORMA, (v) => cambia({ forma: v as CambioEdificio['forma'] })), c.forma !== undefined), fila('Color techo', color('color_techo', colores.techo), c.color_techo !== undefined),
    ...seccionParedes(s.id), ...seccionCerco(s.id), hacer('p', {}, 'Es una casa simple, de las de fuera del centro: no tiene materiales, balcones ni carteles.'), hacer('h3', {}, 'Mover y tamaño'), hacer('p', {}, MUDANZA), hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Duplicar', onclick: duplicar }), hacer('button', { textContent: 'Borrar', onclick: borrar }), ...(volverla ? [volverla] : [])));
}

// ---------- casas propias
const casar: Casar = new Casar({ mundo, avisar, dibujar: () => pedirDibujo(), nuevoId, suelo: (x, y) => dondePoner(x, y)?.en ?? lugarEn(x, y, 4000), salir: () => usarHerramienta('elegir'), poner: (c) => { elegido = { que: 'propia', id: c.id }; cambiar(conCasa(historia.actual, c)); const t = queEncima(c, mundo); avisar(t ? `${t} Si no es lo que querías, movela o tocá Ctrl+Z.` : 'Casa puesta. Con las bolitas amarillas la estirás y con las flechas la movés.'); } }, $('bandeja'));
/** Traerla con el botón apretado, desde la barra o la paleta, y soltarla en el mapa. */
function traerCasa(e: PointerEvent) {
  if (e.button) return; const x0 = e.clientX, y0 = e.clientY; let trae = false;
  const pasa = (q: PointerEvent) => { if (!trae && Math.hypot(q.clientX - x0, q.clientY - y0) > 6) { trae = true; usarHerramienta('casa'); } if (trae) casar.pasar(q.clientX, q.clientY); };
  const suelta = (q: PointerEvent) => { removeEventListener('pointermove', pasa); removeEventListener('pointerup', suelta); removeEventListener('pointercancel', suelta); if (!trae) return; if (q.type === 'pointerup' && document.elementFromPoint(q.clientX, q.clientY) === $('lienzo')) casar.clic(q.clientX, q.clientY); else usarHerramienta('elegir'); };
  addEventListener('pointermove', pasa); addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta);
}
function pintarPropia(p: HTMLElement, c: CasaPropia) {
  let espera = 0; const abierto = !!editando || !!p.querySelector<HTMLDetailsElement>('details.casa')?.open, arriba = p.scrollTop, cambia = (n: Partial<CasaPropia>, seguido = '') => {
    const hace = () => { const q = propiaDe(c.id); if (!q) return; historia.hacer(ajustarCasa(historia.actual, cambiada(q, n, natural), (k, a) => cercar.rehuecar(k, a)), seguido ? `${c.id} ${seguido}` : ''); refrescar(!seguido); }; clearTimeout(espera); if (seguido) espera = window.setTimeout(hace, 90); else hace();
  };
  const sitio = alNivel(c, natural).y, aviso = queEncima(c, mundo), mas = hacer('details', { className: 'casa', open: abierto }, hacer('summary', {}, 'Más opciones'), ...detalles(c, cambia), hacer('h3', {}, 'Suelo'), deslizador(redondo(c.y - sitio), -3, 3, (v) => cambia({ y: redondo(sitio + v) }, 'suelo'), 'Subir o bajar'), hacer('div', { className: 'botones' }, botonGravedad(() => [{ que: 'propia', id: c.id }])));
  const h = mundo.propias.de(c.id), nombres = paredes(c), puesto: CambioEdificio = { frentes: { lados: nombres.length, de: Object.fromEntries(nombres.map((n, i) => [i, c.frentes?.[n] ?? {}])) } };
  const frentes = h ? pintarFrentes(h.e, h.c.en, puesto, (n) => { const k = ladoElegido!, f = n.frentes?.de[k]; if (f) cambia({ frentes: { ...propiaDe(c.id)!.frentes, [nombres[k]]: f } }); }) : [];
  p.replaceChildren(hacer('h2', {}, 'Casa'), ...(aviso ? [hacer('p', { className: 'ojo' }, aviso)] : []), hacer('div', { className: 'casa' }, ...principales(c, cambia)), ...frentes, ...seccionParedes(c.id), ...seccionCerco(c.id), mas,
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Duplicar', onclick: duplicar }), hacer('button', { textContent: 'Borrar', onclick: borrar }))); p.scrollTop = arriba;
}

// ---------- un solo lado
/** Los deslizadores que corren un borde sin tocar el otro, con el nombre de cada lado. */
function unSoloLado(que: 'Borde' | 'Orilla', izq: Lugar, donde: string, valor: (l: Lado) => number, poner: (l: Lado, v: number) => void, tope: (l: Lado) => number = () => 4): HTMLElement[] {
  const nombres = nombresDeLado(izq), esperas = [0, 0];
  return [hacer('h3', {}, 'Un solo lado'), ...LADOS.map((l) => { const v = valor(l); return deslizadorLado(l, `${que} ${nombres[l]}`, v, Math.min(v, -4), Math.max(v, tope(l)), (n) => { clearTimeout(esperas[l]); esperas[l] = window.setTimeout(() => poner(l, redondo(n)), 120); }); }),
    hacer('p', {}, `Corre solo ese ${que.toLowerCase()} ${donde}; el otro queda donde está. También podés tirar de la bolita de su color.`)];
}

// ---------- caminos
const trazar: Trazar = new Trazar({ mundo, ed: () => historia.actual, cambiar, avisar, dibujar: () => pedirDibujo(), nuevoId, vidrio, suelo: (x, y) => lugarEn(x, y, 4000), pintar: () => pintarPanel(), elegir: (id) => { elegido = id ? { que: 'camino', id } : null; marcar(); pintarPanel(); pedirDibujo(30); } }, $('bandeja'));
function sacarCamino(id: string) { if (elegido?.que === 'camino' && elegido.id === id) elegido = null; cambiar(sinCamino(historia.actual, id)); avisar('Camino borrado: el terreno volvió a como estaba. Ctrl+Z lo trae de vuelta.'); }
function pintarCamino(p: HTMLElement, c: CaminoPropio) {
  const q = TIPOS_CAMINO[c.tipo], aviso = reparos(c, mundo), n = trazar.nodo; let espera = 0;
  p.replaceChildren(hacer('h2', {}, q.nombre), hacer('p', {}, `Camino nuevo · ${Math.round(largoDe(curva(c)))} m`), ...(aviso ? [hacer('p', { className: 'ojo' }, aviso)] : []), tiposDeCamino(c.tipo, (t) => trazar.guardar(conTipo(caminoDe(c.id)!, t))),
    deslizador(c.ancho, q.min, q.max, (v) => { clearTimeout(espera); espera = window.setTimeout(() => { const k = caminoDe(c.id); if (!k) return; historia.hacer({ ...historia.actual, caminos: historia.actual.caminos!.map((o) => (o === k ? { ...conAncho(k, redondo(v)) } : o)) }, `${c.id} ancho`); refrescar(false); }, 120); }, 'Ancho'),
    ...unSoloLado('Borde', izquierda(c.puntos[0], c.puntos[c.puntos.length - 1]), n === null ? 'en todo el camino' : 'en este punto', (l) => bordeDe(caminoDe(c.id) ?? c, n, l), (l, v) => { const k = caminoDe(c.id); if (!k) return; historia.hacer({ ...historia.actual, caminos: historia.actual.caminos!.map((o) => (o === k ? conBorde(k, n, l, v, [q.min, q.max]) : o)) }, `${c.id} borde ${l} ${n}`); refrescar(false); marcar(); }),
    hacer('p', {}, n === null ? 'Las bolitas naranjas mueven el recorrido y las grises suman una curva. Un clic en una naranja la elige, para cambiar solo ese lugar.' : 'Supr saca el punto.'),
    ...(n === null ? [] : [hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Sacar este punto', disabled: c.puntos.length < 3, onclick: () => trazar.sacarNodo(caminoDe(c.id)!) }), ...(c.puntos[n]?.[2] === undefined ? [] : [hacer('button', { textContent: 'Ancho normal', onclick: () => trazar.guardar({ ...c, puntos: c.puntos.map((o, i) => (i === n ? (o.length > 3 ? [o[0], o[1], c.ancho, o[3], o[4]] : o.slice(0, 2)) : o)) }) })]))]),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Borrar el camino', onclick: () => sacarCamino(c.id) })));
}

// ---------- arroyos
const regar: Regar = new Regar({ mundo, ed: () => historia.actual, cambiar, avisar, dibujar: () => pedirDibujo(), nuevoId, vidrio, suelo: (x, y) => lugarEn(x, y, 4000), pintar: () => pintarPanel(), elegir: (id) => { elegido = id ? { que: 'arroyo', id } : null; marcar(); pintarPanel(); pedirDibujo(30); } }, $('bandeja'));
/** Un tramo de un arroyo del mapa. Las bolitas aparecen cuando se sabe hasta dónde se puede mover. */
async function elegirRio(t: TramoCauce) {
  const s: Eleccion = { que: 'rio', t }; regar.nodo = null; elegido = s; marcar(); pintarPanel(); pedirDibujo();
  try { await regar.medirTramo(t); } catch (e) { console.warn(e); return avisar('No se pudo medir este tramo. Probá de nuevo.'); } if (elegido === s) { marcar(); pintarPanel(); pedirDibujo(30); }
}
function sacarArroyo(id: string) { if (elegido?.que === 'arroyo' && elegido.id === id) elegido = null; cambiar(sinArroyo(historia.actual, id)); avisar('Arroyo borrado: el terreno volvió a como estaba. Ctrl+Z lo trae de vuelta.'); }
const BOLITAS = 'Las bolitas celestes mueven el arroyo y las grises suman una curva. Un clic en una celeste la elige, para cambiar solo ese lugar.', ELEGIDA = 'Supr saca el punto.';
function pintarRio(p: HTMLElement, t: TramoCauce) {
  const c = regar.de(t), n = regar.nodo, m = n === null ? undefined : c.nodos[n], listo = regar.listo, era = m ? lugarEnTramo({ ...c, nodos: [] }, m.s)[2] : t.eje.reduce((s, q) => s + Math.hypot(q[0] - q[2], q[1] - q[3]), 0) / t.eje.length, k = m ? m.k : c.nodos.reduce((s, q) => s + q.k, 0) / c.nodos.length, sumado = (m ? [m] : c.nodos).reduce((s, q) => s + (q.lados?.[0] ?? 0) + (q.lados?.[1] ?? 0), 0) / (m ? 1 : c.nodos.length || 1); let espera = 0;
  p.replaceChildren(hacer('h2', {}, t.nombre), hacer('p', {}, `Tramo de ${Math.round(t.largo)} m, entre puentes`), ...(listo ? [
    deslizador(redondo(era * k + sumado), redondo(Math.max(1, era * ANCHO_K[0] + sumado)), redondo(era * ANCHO_K[1] + sumado), (v) => { clearTimeout(espera); espera = window.setTimeout(() => { const r = regar.ensanchar(t, (v - sumado) / era); if (r.porque) avisar(r.porque, 2500); historia.hacer(conTramo(historia.actual, t.clave, r.c), `${t.clave} ancho`); refrescar(false); marcar(); }, 150); }, m ? 'Ancho acá' : 'Ancho'), ...unSoloLado('Orilla', bordeTramo(c, m ? m.s : t.largo / 2, 0).fuera, m ? 'en este punto' : 'en todo el tramo', (l) => corridoTramo(regar.de(t), n, l), (l, v) => { const ya = regar.de(t), r = regar.limitar(t, ya, conBordeTramo(ya, n, l, v)); if (r.porque) avisar(r.porque, 2500); historia.hacer(conTramo(historia.actual, t.clave, r.c), `${t.clave} orilla ${l} ${n}`); refrescar(false); marcar(); })] : [hacer('p', {}, 'Midiendo hasta dónde se puede mover…')]),
    hacer('p', {}, m ? ELEGIDA : BOLITAS), hacer('p', {}, 'Los puentes y las puntas quedan donde están.'),
    ...(m ? [hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Sacar este punto', onclick: () => regar.sacarNodo() }))] : []),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Volver a como venía', disabled: quieto(c), onclick: () => volver(t.clave, false) })));
}
function pintarArroyo(p: HTMLElement, a: ArroyoPropio) {
  const n = regar.nodo, w = n === null ? undefined : a.puntos[n]?.[2]; let espera = 0;
  p.replaceChildren(hacer('h2', {}, 'Arroyo'), hacer('p', {}, `Arroyo nuevo · ${Math.round(largoDe(curva(a)))} m`),
    deslizador(a.ancho, ...ANCHOS_ARROYO, (v) => { clearTimeout(espera); espera = window.setTimeout(() => { const ya = arroyoDe(a.id); if (!ya) return; const q = { ...ya, ancho: redondo(v) }, f = mundo.fallaArroyo(q); if (f) return avisar(f, 3000); historia.hacer(conArroyo(historia.actual, q), `${a.id} ancho`); refrescar(false); marcar(); }, 150); }, 'Ancho'),
    ...unSoloLado('Orilla', izquierda(a.puntos[0], a.puntos[a.puntos.length - 1]), n === null ? 'en todo el arroyo' : 'en este punto', (l) => bordeDe(arroyoDe(a.id) ?? a, n, l), (l, v) => { const ya = arroyoDe(a.id); if (!ya) return; const q = conBorde(ya, n, l, v, ANCHOS_ARROYO), f = mundo.fallaArroyo(q); if (f) return avisar(f, 3000); historia.hacer(conArroyo(historia.actual, q), `${a.id} orilla ${l} ${n}`); refrescar(false); marcar(); }),
    hacer('p', {}, n === null ? BOLITAS : ELEGIDA),
    ...(n === null ? [] : [hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Sacar este punto', disabled: a.puntos.length < 3, onclick: () => regar.sacarNodo() }), ...(w === undefined ? [] : [hacer('button', { textContent: 'Ancho normal', onclick: () => cambiar(conArroyo(historia.actual, { ...a, puntos: a.puntos.map((o, i) => (i === n ? (o.length > 3 ? [o[0], o[1], a.ancho, o[3], o[4]] : o.slice(0, 2)) : o)) })) })]))]),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Borrar el arroyo', onclick: () => sacarArroyo(a.id) })));
}

// ---------- calles del mapa
type CalleElegida = Extract<Eleccion, { que: 'calle' }>;
const anchar: Anchar = new Anchar({ mundo, ed: () => historia.actual, cambiar, avisar, dibujar: () => pedirDibujo(), vidrio, suelo: (x, y) => lugarEn(x, y, 4000), pintar: () => pintarPanel() });
/** La cuadra elegida ya medida, si se eligió una sola. */
function cuadraElegida() { const m = elegido?.que === 'calle' && !elegido.toda && medidas.get(elegido.c.clave); return m && elegido?.que === 'calle' ? { c: elegido.c, m } : null; }
const medidas = new Map<string, Medida>(), metros = (v: number) => `${String(redondo(v, 10)).replace('.', ',')} m`;
const cuadrasDe = (s: CalleElegida): Cuadra[] => (s.toda && s.c.nombre ? mundo.cuadras.de(s.c.nombre) : [s.c]);
function elegirCalle(c: Cuadra, toda = false) {
  const s: CalleElegida = { que: 'calle', c, toda }; elegido = s; medidas.clear(); marcar(); pintarPanel(); pedirDibujo(30);
  const l = cuadrasDe(s); void Promise.all(l.map((q) => mundo.traerCuadra(q))).then(() => { if (elegido !== s) return; for (const q of l) medidas.set(q.clave, mundo.medirCuadra(q)); marcar(); pintarPanel(); pedirDibujo(30); }, (e) => { console.warn(e); avisar('No se pudo medir la calle. Probá de nuevo.'); });
}
const VEREDAS: [string, number][] = [['Angosta', 2], ['Media', 4], ['Ancha', 6], ['Muy ancha', 8]]; let saleDe: 'calle' | 'terreno' = 'calle';
/** El tamaño de la vereda de toda la cuadra, a los dos lados: uno de los hechos, o a medida. */
function pintarVereda(s: CalleElegida, l: { c: Cuadra; m: Medida }[], mia: { c: Cuadra; m: Medida }): HTMLElement[] {
  const con = l.filter((q) => q.m.vereda !== undefined && !q.m.ruta && !q.m.puente), q = con.find((o) => o === mia) ?? con[0]; if (!q) return []; const ya = historia.actual.calles?.[q.c.clave], puesta = (c = ya) => !!c && (veredaPuesta(c, 0) !== undefined || veredaPuesta(c, 1) !== undefined); if (puesta()) saleDe = 'terreno';
  const izq = izquierda(mia.c.puntos[0], mia.c.puntos[mia.c.puntos.length - 1]), nombres = nombresDeLado(izq), esperas = [0, 0];
  const deLado = LADOS.map((lado) => { const hacia: Lugar = lado ? [-izq[0], -izq[1]] : izq, el = ladoHacia(q.c.puntos[0], q.c.puntos[q.c.puntos.length - 1], hacia), [lo, hi] = limitesDeLado(q.m, saleDe, el, ya), v = veredaDe(q.m, ya, el)!; return deslizadorLado(lado, `Vereda ${nombres[lado]}`, v, Math.min(lo, v), Math.max(hi, v), (n) => { clearTimeout(esperas[lado]); esperas[lado] = window.setTimeout(() => { historia.hacer(conVeredaDeLado(historia.actual, con, hacia, redondo(n), saleDe), `${s.c.clave} ${s.toda} vereda ${lado}`); refrescar(false); marcar(); }, 120); }); });
  const hoy = veredaDe(q.m, ya)!, lim = con.map((o) => limitesVereda(o.m, saleDe, historia.actual.calles?.[o.c.clave])), min = Math.min(...lim.map((o) => o[0])), max = Math.max(...lim.map((o) => o[1])); let espera = 0;
  const pon = (v: number, seguido = false) => { historia.hacer(conVereda(historia.actual, con, v, saleDe), seguido ? `${s.c.clave} ${s.toda} vereda` : ''); refrescar(!seguido); };
  const de = (t: string, k: typeof saleDe) => { const b = hacer('button', { type: 'button', textContent: t, onclick: () => { if (saleDe === k) return; saleDe = k; if (puesta(historia.actual.calles?.[q.c.clave])) pon(hoy); else pintarPanel(); } }); b.setAttribute('aria-pressed', String(saleDe === k)); return b; };
  return [hacer('h3', {}, 'Vereda'), hacer('div', { className: 'tres', role: 'group', ariaLabel: 'De dónde sale el lugar' }, de('Sale de la calle', 'calle'), de('Sale del terreno', 'terreno')),
    hacer('div', { className: 'tarjetas veredas', role: 'group', ariaLabel: 'Tamaño de la vereda' }, ...VEREDAS.map(([n, v]) => { const b = hacer('button', { type: 'button', disabled: v < min - 0.05 || v > max + 0.05, onclick: () => pon(v) }, hacer('span', {}, n), hacer('small', {}, `${v} m`)); b.setAttribute('aria-pressed', String(Math.abs(hoy - v) < 0.15)); return b; })),
    ...(max > min + 0.1 ? [deslizador(Math.min(max, Math.max(min, hoy)), min, max, (v) => { clearTimeout(espera); espera = window.setTimeout(() => pon(redondo(v), true), 120); }, 'Cada vereda')] : []),
    ...deLado,
    hacer('p', {}, saleDe === 'calle' ? 'La calzada cede o gana lo que cambian las dos veredas.' : max < 6.1 ? 'La calzada no cambia. Acá las paredes están sobre la vereda: para hacerla más ancha, sacale lugar a la calle.' : 'La calzada no cambia: crece o se achica sobre los terrenos, hasta la primera pared.')];
}
function pintarCalle(p: HTMLElement, s: CalleElegida) {
  const l = cuadrasDe(s).flatMap((c) => { const m = medidas.get(c.clave); return m ? [{ c, m }] : []; }), titulo = hacer('h2', {}, s.c.nombre || 'Calle sin nombre'), donde = hacer('p', {}, s.toda ? `Toda la calle · ${cuadrasDe(s).length} cuadras` : nombreDeCuadra('Cuadra', s.c.entre));
  const boton = (t: string, toda: boolean) => { const b = hacer('button', { type: 'button', textContent: t, onclick: () => { if (s.toda !== toda) elegirCalle(s.c, toda); } }); b.setAttribute('aria-pressed', String(s.toda === toda)); return b; }, cual = s.c.nombre ? [hacer('div', { className: 'tres', role: 'group', ariaLabel: 'Qué parte cambia' }, boton('Esta cuadra', false), boton('Toda la calle', true))] : [];
  if (!l.length) { p.replaceChildren(titulo, donde, ...cual, hacer('p', {}, 'Midiendo…')); return; }
  const de = (q: { c: Cuadra; m: Medida }) => historia.actual.calles?.[q.c.clave] ?? q.m.era, mia = l.find((q) => q.c.clave === s.c.clave) ?? l[0], hoy = de(mia), rutas = l.filter((q) => q.m.ruta).length, libres = l.filter((q) => !q.m.puente && !q.m.ruta), tope = Math.max(...l.map((q) => topeEntero(q.m))), cambiadas = () => l.filter((q) => historia.actual.calles?.[q.c.clave]).map((q) => q.c.clave), volver = hacer('button', { textContent: 'Volver a como venía', hidden: !cambiadas().length, onclick: () => cambiar(sinCuadras(historia.actual, cambiadas())) }), nota = hacer('p', { className: 'ojo' }); let espera = 0;
  const anotar = (v: number) => { const n = libres.filter((q) => q.m.topes.some((t) => v > t.roce + 0.01)).length; nota.textContent = s.toda ? [n ? `En ${n === 1 ? 'una cuadra' : `${n} cuadras`} la calle pisa un edificio.` : '', libres.length + rutas < l.length ? 'Las cuadras con puente quedan como están.' : '', rutas ? 'Las que son ruta no se cambian desde acá.' : ''].filter(Boolean).join(' ') : mia.m.puente || mia.m.ruta ? mia.m.porque : n ? 'Donde un edificio no la deja, se angosta sola y después se vuelve a abrir.' : v >= tope - 0.1 ? mia.m.porque : ''; nota.hidden = !nota.textContent; };
  const guardar = (c: { ancho?: number; tipo?: TipoCalle }, clave = '') => { historia.hacer(conCuadras(historia.actual, l, c), clave); refrescar(!clave); volver.hidden = !cambiadas().length; };
  const tipos = hacer('div', { className: 'tarjetas caminos piso', role: 'group', ariaLabel: 'Piso de la calle' }, ...(Object.keys(TIPOS_CALLE) as TipoCalle[]).map((t) => { const b = hacer('button', { type: 'button', onclick: () => guardar({ tipo: t }) }); b.innerHTML = `<svg viewBox="0 0 60 40" aria-hidden="true">${FOTO[t]}</svg>`; b.append(hacer('span', {}, TIPOS_CALLE[t])); b.setAttribute('aria-pressed', String(hoy.tipo === t)); return b; }));
  if (rutas === l.length) { p.replaceChildren(titulo, donde, ...cual, hacer('p', { className: 'ojo' }, l[0].m.porque), hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }))); return; }
  const suya = historia.actual.calles?.[mia.c.clave], variable = !s.toda && !!suya?.nodos, k = s.toda ? null : anchar.nodo; if (k !== null) {
    const n = nodosDe(mia, historia.actual), { tope: t, porque } = topeDe(mia.m, n, k), ojo = hacer('p', { className: 'ojo', textContent: porque, hidden: !porque || n[k].ancho < t - 0.1 });
    p.replaceChildren(titulo, donde, tipos, deslizador(n[k].ancho, minimoDe(mia.m), t, (v) => { ojo.hidden = !porque || v < t - 0.1; clearTimeout(espera); espera = window.setTimeout(() => { historia.hacer(conAnchos(historia.actual, mia, conNodo(mia, nodosDe(mia, historia.actual), k, redondo(v)).nodos), `${s.c.clave} nodo ${k}`); refrescar(false); }, 120); }, 'Ancho acá'), ojo,
      ...unSoloLado('Borde', izquierda(mia.c.puntos[0], mia.c.puntos[mia.c.puntos.length - 1]), 'en este punto', (l) => corridoCalle(historia.actual.calles?.[mia.c.clave], mia.m, l, n[k].s, k, nodosDe(mia, historia.actual)), (l, v) => { const r = conBordeCalle(mia.m, nodosDe(mia, historia.actual), k, l, v); if (r.porque) avisar(r.porque, 2500); historia.hacer(conAnchos(historia.actual, mia, r.nodos), `${s.c.clave} borde ${l} ${k}`); refrescar(false); marcar(); }, () => mia.m.tope / 2 - mia.m.era.ancho / 2),
      hacer('p', {}, 'Arrastrando la bolita elegida, el cambio se corre a lo largo de la calle.'),
      hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Sacar este punto', disabled: n.length < 3, onclick: () => anchar.sacarNodo() }), hacer('button', { textContent: 'Ver toda la cuadra', onclick: () => { anchar.nodo = null; marcar(); pintarPanel(); pedirDibujo(); } })), hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), volver)); return;
  }
  const min = Math.min(mia.m.era.cordon ? 4 : 3, hoy.ancho), entero = suya?.nodos ? Math.max(...suya.nodos.map((n) => n.ancho)) : hoy.ancho; anotar(entero);
  p.replaceChildren(titulo, donde, ...cual, tipos, ...(libres.length && tope > min ? [deslizador(Math.min(tope, entero), min, tope, (v) => { anotar(v); clearTimeout(espera); espera = window.setTimeout(() => guardar({ ancho: redondo(v) }, `${s.c.clave} ${s.toda} ancho`), 120); }, s.toda ? 'Toda la calle' : 'Toda la cuadra')] : []), nota,
    ...(variable ? [hacer('p', {}, 'Ahora cambia de ancho a lo largo. El deslizador la pone toda igual, menos donde no entra.')] : []),
    ...(libres.length ? (() => { const izq = izquierda(mia.c.puntos[0], mia.c.puntos[mia.c.puntos.length - 1]), hacia = (lado: Lado): Lugar => (lado ? [-izq[0], -izq[1]] : izq), suya = libres.includes(mia) ? mia : libres[0], en = (lado: Lado) => ladoHacia(suya.c.puntos[0], suya.c.puntos[suya.c.puntos.length - 1], hacia(lado));
      return unSoloLado('Borde', izq, s.toda ? 'en toda la calle' : 'en toda la cuadra', (lado) => corridoCalle(historia.actual.calles?.[suya.c.clave], suya.m, en(lado), largo(suya.c.puntos) / 2), (lado, v) => { historia.hacer(conBordes(historia.actual, libres, hacia(lado), v), `${s.c.clave} ${s.toda} borde ${lado}`); refrescar(false); volver.hidden = !cambiadas().length; marcar(); }, () => suya.m.tope / 2 - suya.m.era.ancho / 2); })() : []),
    ...pintarVereda(s, l, mia), ...(s.toda || mia.m.puente || mia.m.ruta ? [] : [hacer('p', {}, 'Para angostar o ensanchar una parte, hacé clic en una bolita naranja. Las grises suman un punto más.')]),
    hacer('p', {}, mia.m.era.cordon ? `Venía de ${metros(mia.m.era.ancho)}. Los postes y los árboles acompañan; las casas no se mueven.` : `Venía de ${metros(mia.m.era.ancho)}.`),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), volver));
}

// ---------- cercos
const medioDe = (c: Cerco): Lugar => { const n = c.puntos.length; return [c.puntos.reduce((s, p) => s + p[0], 0) / n, c.puntos.reduce((s, p) => s + p[1], 0) / n]; };
const cercable = (e: Edificio, o: Lugar): Cercable => ({ id: e.id, en: medio(e, o), anillo: e.anillos[0].map((v, i) => v + o[i % 2]), comercio: e.caras.includes(2) });
const cercableCasa = (c: Casa): Cercable => { const xs = c.anillo.filter((_, i) => !(i % 2)), ys = c.anillo.filter((_, i) => i % 2); return { id: c.id, en: [redondo((Math.min(...xs) + Math.max(...xs)) / 2), redondo((Math.min(...ys) + Math.max(...ys)) / 2)], anillo: c.anillo }; };
function cercableDe(id: string): Cercable | null { const h = mundo.propias.de(id); if (h) return cercable(h.e, h.c.en); const q = edificioDe(id); if (q) return cercable(q.e, q.origen); const c = casaDe(id); return c ? cercableCasa(c) : null; }
const cercar: Cercar = new Cercar({
  mundo, ed: () => historia.actual, cambiar, avisar, dibujar: () => pedirDibujo(), nuevoId, vidrio, rayo: (x, y) => rayoEn(x, y).clone(), lejos: (x, y) => blancos(rayoEn(x, y).clone(), true)[0]?.t ?? Infinity, suelo: (x, y) => lugarEn(x, y), todos: () => [...[...mundo.propias.todas].map((h) => cercable(h.e, h.c.en)), ...[...mundo.mudados.todos].map((h) => cercable(h.e, h.origen)), ...mundo.chunks.armados.flatMap(([, d]) => d.edificios.map((e) => cercable(e, d.origen))), ...(mundo.casas?.todas ?? []).map(cercableCasa)],
  bajo: (x, y) => { const b = blancos(rayoEn(x, y).clone()).find((q) => q.b.que === 'edificio' || q.b.que === 'casa' || q.b.que === 'propia')?.b; if (b?.que === 'propia') return cercableDe(b.c.id); if (b?.que === 'edificio') return cercableDe(b.e.id); return b?.que === 'casa' ? cercableCasa(b.c) : null; },
  elegir: (id) => { elegido = id ? { que: 'cerco', id } : null; marcar(); pintarPanel(); pedirDibujo(30); },
}, $('bandeja'));
function usarHerramienta(h: string) { if (h !== 'elegir') salir(); if (h !== 'elegir' && catalogo) abrirCatalogo(''); if (brocha) dejarMateriales(); if (h === 'cercos' && poniendo) dejarDePoner(); if (h === 'cercos' && elegido && elegido.que !== 'cerco') elegir(null); if (h === 'casa') { if (poniendo) dejarDePoner(); if (elegido) elegir(null); } if (h === 'caminos' || h === 'arroyos') { if (poniendo) dejarDePoner(); if (elegido) elegir(null); } if (h !== 'cercos' && cercar.activa) cercar.usar(false); if (h !== 'caminos' && trazar.activa) trazar.usar(false); if (h !== 'arroyos' && regar.activa) regar.usar(false); casar.usar(h === 'casa'); if (h === 'caminos') trazar.usar(true); if (h === 'arroyos') regar.usar(true); $('centro').classList.toggle('trazando', h === 'caminos' || h === 'arroyos'); if (h === 'cercos') cercar.usar(true); $('centro').classList.toggle('casando', h === 'casa'); $('centro').classList.toggle('cercando', h === 'cercos'); herramienta = h; marcarHerramientas(); }
/** Lo saca. Si el edificio venía con uno del mapa, ese tampoco vuelve: para eso está «Volver a como venía». */
function sacarCerco(id: string) {
  const c = cercoDe(id); if (!c) return; elegido = null;
  if (c.casa && mundo.traiaCerco(c.casa)) { const { porton: _, sin: __, huecos: ___, ...n } = c; cambiar(conCercos(historia.actual, [{ ...n, puntos: [] }])); } else cambiar(sinCerco(historia.actual, id)); avisar('Cerco sacado. Ctrl+Z lo trae de vuelta.');
}
function pintarCerco(p: HTMLElement, c: Cerco) {
  const q = CLASES[c.tipo], casa = c.casa ? cercableDe(c.casa) : null, nombre = c.casa && edificioDe(c.casa)?.e.nombre, como = !c.porton ? 'no' : c.porton.hoja ? 'cerrado' : 'abierto', pon = (n: Partial<Cerco>, clave = '') => { if (clave) { historia.hacer(conCercos(historia.actual, [{ ...cercoDe(c.id)!, ...n }]), `${c.id} ${clave}`); refrescar(false); } else cercar.guardar({ ...cercoDe(c.id)!, ...n }); };
  p.replaceChildren(hacer('h2', {}, q.nombre), hacer('p', {}, sueltos.has(c.id) ? 'El edificio que rodeaba ya no está en el mapa.' : c.casa ? `Cerco de ${nombre || (casaDe(c.casa) || propiaDe(c.casa) ? 'una casa' : 'un edificio')}` : 'Cerco hecho a mano'), tarjetas(c.tipo, (t) => pon(estiloDe(t))),
    deslizador(c.alto, q.min, q.max, (alto) => pon({ alto }, 'alto')), muestras(q.colores, c.color, (color, seguido) => pon({ color }, seguido ? 'color' : '')),
    hacer('h3', {}, 'Lados'), hacer('p', {}, `Un clic saca o pone el lado. En el mapa, las bolitas naranjas corren un lado y las blancas, un punto${c.casa ? '' : '; la verde lleva el cerco entero'}. Esc cancela.`), plano(c, casa?.anillo ?? null, (k) => cercar.alternar(cercoDe(c.id)!, k)),
    hacer('h3', {}, 'Entrada'), hacer('div', { className: 'tres', role: 'group', ariaLabel: 'Entrada' }, ...([['no', 'Sin entrada'], ['abierto', 'Abierta'], ['cerrado', 'Con portón']] as const).map(([k, t]) => { const b = hacer('button', { type: 'button', textContent: t, onclick: () => cercar.porton(cercoDe(c.id)!, k) }); b.setAttribute('aria-pressed', String(k === como)); return b; })),
    ...(c.porton ? [hacer('details', {}, hacer('summary', {}, 'Más opciones'), fila('Ancho (m)', numero(c.porton.ancho, 0.7, 12, 0.1, (ancho) => pon({ porton: { ...c.porton!, ancho } }))))] : []),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Sacar el cerco', onclick: () => sacarCerco(c.id) }), ...(c.casa && mundo.traiaCerco(c.casa) ? [hacer('button', { textContent: 'Volver a como venía', onclick: () => volver(c.id, false) })] : [])));
}
/** En el panel de un edificio: cercarlo, o ir a su cerco. */
function seccionCerco(id: string): HTMLElement[] {
  const c = historia.actual.cercos?.find((q) => q.casa === id), b = cercableDe(id); if (!b) return []; const boton = (t: string, onclick: () => void, className = '') => hacer('button', { type: 'button', textContent: t, className, onclick });
  return [hacer('h3', {}, 'Cerco'), hacer('div', { className: 'juntos' }, ...(c?.puntos.length ? [boton('Cambiar el cerco', () => { elegido = { que: 'cerco', id: c.id }; marcar(); pintarPanel(); pedirDibujo(30); })] : [boton('Cercar', () => cercar.uno(b), 'fuerte'),
    ...(!c && mundo.traiaCerco(id) ? [boton('Sacar el que tiene', () => cambiar(conCercos(historia.actual, [{ id: nuevoId(), casa: id, en: b.en, puntos: [], ...estiloDe('tablas') }])))] : c ? [boton('Volver al que tenía', () => volver(c.id, false))] : [])]))];
}

// ---------- guardar
async function guardar(): Promise<boolean> {
  if (guardando) return false; if (!historia.sucio) return true; const ediciones = historia.actual; guardando = true; pintarBarra();
  try {
    const r = await fetch('./api/ediciones', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ base: huella, ediciones }) }), x = await r.json();
    if (r.status === 409) { avisar('No se guardó: el archivo de cambios se modificó desde que abriste el editor. Recargá la página para traer lo nuevo; lo que hiciste recién hay que repetirlo.', 12000); return false; }
    if (!r.ok) throw new Error(x.error); huella = x.huella; historia.anotarGuardado(ediciones); avisar('Guardado en esta compu. Para que se vea en la web, tocá Publicar.'); return true;
  } catch (e) { console.error(e); avisar(`No se pudo guardar: ${e instanceof TypeError ? 'el servidor del editor está cerrado. Abrilo de nuevo con el ícono, sin cerrar esta ventana, y volvé a guardar' : (e as Error).message}.`, 12000); return false; } finally { guardando = false; pintarBarra(); }
}
async function verEnElJuego() {
  const v = window.open('', 'sma3d-juego'); if (!(await guardar())) { v?.close(); return; } // la ventana se pide antes de esperar, o el navegador la bloquea
  const { x, y, z } = camaraNormal(), u = `./?${Date.now()}#ver=${[x, -z, y - mundo.suelo(x, z), giro.y, giro.x].map((q) => redondo(q)).join()}`; if (v) v.location.href = new URL(u, location.href).href; else avisar('El navegador bloqueó la ventana del juego. Permitila y probá de nuevo.');
}

/** La Ayuda, en el tema de lo que se está haciendo. */
function ayudar() { const h = { '': herramienta, arboles: 'objetos', objetos: 'objetos', frentes: 'pared', marcas: 'marcas', materiales: 'materiales' }[catalogo]; abrirAyuda($<HTMLDialogElement>('dAyuda'), temaDe(brocha ? 'materiales' : poniendo ? (poniendo.clase === 'pared' ? 'pared' : poniendo.clase === 'marca' ? 'marcas' : 'objetos') : elegido?.que ?? h)); }
/** La primera vez, cómo se usa. Después queda en el botón Ayuda. */
function presentar() { try { if (localStorage.getItem('sma3d-editor-ayuda')) return; localStorage.setItem('sma3d-editor-ayuda', '1'); } catch { /* sin memoria, se muestra siempre */ } abrirAyuda($<HTMLDialogElement>('dAyuda')); }

async function iniciar() {
  const q = await (await fetch('./api/quien')).json(); if (q.mapa) throw new Error(q.mapa);
  const r = await fetch('./api/ediciones'), x = await r.json().catch(() => ({ error: 'el servidor del editor no contesta' })); if (!r.ok) throw new Error(x.error);
  historia = new Historia(x.ediciones); huella = x.huella; const lienzo = $<HTMLCanvasElement>('lienzo'), centro = $('centro');
  await fetch(`./texturas/props.json?v=${Date.now()}`).then(async (r) => { if (!r.ok) return; const x = JSON.parse(await r.text()), l = leerCatalogo(x, hayModelo); usarCatalogo(x); props = l.props; sinProps = l.sin.length; grupos = juntar(OBJETOS, deProps(props)); }).catch(() => {}); // sin catálogo queda lo de siempre
  await mundo.abrir(lienzo, historia.actual, (t) => { $('estado').textContent = t; });
  casar.armar(); armarTirador(lienzo); manejar(lienzo); const medir = () => { mundo.medir(centro.clientWidth, centro.clientHeight); pedirDibujo(); }; new ResizeObserver(medir).observe(centro); medir();
  giro.y = -0.6; enfocar([60, 40], 4, 95); const vuelta = lugarGuardado(); if (vuelta) { mundo.camara.position.set(vuelta[0], vuelta[1], vuelta[2]); [, , , giro.y, giro.x] = vuelta; } /* después de actualizar, el mismo lugar */ pintarBarra(); pintarLista(); pintarPanel(); void revisar();
  $('pickups').onclick = abrirPickups; $('inicio').onclick = abrirInicio; $('iso').onclick = () => ponerIso(!iso); $('bordes').onclick = () => { bordes = !bordes; pintarVista(); recordar(); }; $('girarI').onclick = () => girarIso(-1); $('girarD').onclick = () => girarIso(1);
  try { const v = JSON.parse(localStorage.getItem('sma3d-editor-vista') ?? '{}'); bordes = v.bordes !== false; aLaCalle = v.calle !== false; if (v.iso) ponerIso(true); } catch { /* sin memoria */ } pintarVista();
  $('rumbo').onclick = () => ponerRumbo(!aLaCalle); ponerRumbo(aLaCalle);
  $('deshacer').onclick = deshacer; $('rehacer').onclick = rehacer; $('guardar').onclick = () => void guardar(); $('juego').onclick = () => void verEnElJuego(); $('acerca').onclick = () => $<HTMLDialogElement>('dAcerca').showModal(); $('ayuda').onclick = ayudar;
  document.querySelector<HTMLElement>('[data-herramienta=casa]')!.onpointerdown = traerCasa;
  document.querySelectorAll<HTMLElement>('[data-herramienta]').forEach((b) => (b.onclick = () => { if (catalogo) abrirCatalogo(''); usarHerramienta(b.dataset.herramienta === herramienta ? 'elegir' : b.dataset.herramienta!); }));
  document.querySelectorAll<HTMLElement>('[data-ficha]').forEach((b) => (b.onclick = () => abrirPestania(b.dataset.ficha as typeof pestania))); let tecleo = 0; $('busca').oninput = () => { clearTimeout(tecleo); tecleo = window.setTimeout(() => void pintarBusqueda(), 150); };
  $('busca').onkeydown = (e) => { if (e.key === 'Enter') $('hallados').querySelector('button')?.click(); };
  document.querySelectorAll<HTMLElement>('[data-catalogo]').forEach((b) => (b.onclick = () => abrirCatalogo(b.dataset.catalogo as Catalogo))); $('buscaCosa').oninput = () => { pintarPaleta(); $('paleta').scrollLeft = 0; };
  $('cerrarCatalogo').onclick = () => abrirCatalogo(''); $('cerrarIzquierda').onclick = () => abrirPestania(''); $('cerrarPanel').onclick = cerrarPanel; $('salirEdicion').onclick = () => salir();
  for (const q of ['paleta', 'grupos']) $(q).addEventListener('wheel', (e) => { if (!e.deltaX && !e.ctrlKey) { e.preventDefault(); $(q).scrollLeft += e.deltaY; } }, { passive: false }); // la tira corre de costado con la rueda
  $('izquierda').addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('#lista button,#hallados button')) return; if (poniendo) dejarDePoner(); if (brocha) dejarMateriales(); }, true);
  let suelto = false; addEventListener('beforeunload', (e) => { if (historia.sucio && !suelto) e.preventDefault(); });
  conectarPublicar({ sucio: () => historia.sucio, guardar, avisar, poner: (e) => { elegir(null); cambiar(e); } }); conectar({ sucio: () => historia.sucio, guardar, avisar, soltar: () => { suelto = true; }, lugar: () => { const { x, y, z } = camaraNormal(); return [x, y, z, giro.y, giro.x]; } }); setInterval(() => void fetch('./api/quien').catch(() => {}), 60000);
  let antes = performance.now(), tapado = true, conArboles = false, conCasas = false; const inicio = antes;
  const cuadro = (ahora: number) => {
    const dt = Math.min(0.1, (ahora - antes) / 1000); antes = ahora; moverCamara(dt); const faltan = mundo.faltan; if (!conCasas && mundo.casas) { conCasas = true; pintarLista(); } if (!conArboles && mundo.arboles) { conArboles = true; pintarLista(); retratarTodo(); pintarPaleta(); } // recién ahí se sabe cómo se llama cada árbol
    if (tapado) { $('estado').textContent = 'Armando el pueblo…'; if ((!mundo.chunks.faltan && mundo.arboles && ahora - inicio > 1500) || ahora - inicio > 25000) { tapado = false; $('carga').hidden = true; presentar(); } }
    if (!sucio && !faltan) return; cercar.medir(); casar.medir(); mudador.medir(); trazar.medir(); regar.medir(); anchar.medir(); if (sucio) sucio--; if (faltan) pedirDibujo(3); // quieto y con todo listo no se dibuja: la placa descansa
    mundo.pegados.oculto = (elegido?.que === 'edificio' || elegido?.que === 'propia') && (arrastra || mudador.tira || casar.tira) ? elegido.id : null; mundo.dibujar(); if (!(paso++ % 6)) { const c = camaraNormal(); $('donde').textContent = `E ${c.x.toFixed(0)} · N ${(-c.z).toFixed(0)} · ${(c.y - mundo.suelo(c.x, c.z)).toFixed(0)} m de alto`; }
  };
  mundo.render.setAnimationLoop(cuadro);
  Object.assign(window, { editor: { mundo, ponerIso, get iso() { return iso; }, cercar, casar, trazar, regar, anchar, usarHerramienta, get historia() { return historia; }, get elegido() { return elegido; }, get editando() { return editando; }, get sueltos() { return sueltos; }, get mostrando() { return mostrando; }, blancos, rayoEn, enfocar, cuadro, elegir } });
}
$('version').textContent = `Versión ${novedades[0].version} · con SMA 3D ${__VERSION__}`;
for (const v of novedades) $('novedades').append(hacer('p', {}, hacer('b', {}, `${v.version} · ${v.titulo}`), ` ${v.fecha.split('-').reverse().join('/')}`), hacer('ul', {}, ...v.cambios.map((c) => hacer('li', {}, c))));
iniciar().catch((e) => { console.error(e); $('estado').textContent = `No se pudo abrir: ${e.message}`; void ofrecerVolver($('carga')); });
