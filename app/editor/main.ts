import * as T from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import novedades from '../../editor/cambios.json';
import { MUROS, TECHOS, type ArbolPuesto, type CambioEdificio, type Cosa, type Ediciones, type Lugar, type Objeto, type Puesta } from '../src/ediciones';
import { MEDIOS, armarCaras, type Edificio } from '../src/edificios';
import { MUEBLES } from '../src/muebles';
import { FORMAS } from '../src/techos';
import { tocaArbol, tocaEdificio, tocaForma, tocaSuelo, type Blanco } from './elegir';
import { Historia, conCosa, conEdificio, sinCosa, sinEdificio } from './historia';
import { Mundo } from './mundo';
import { FORMA, MATERIALES, nombreDe } from './nombres';
import './estilo.css';

declare const __VERSION__: string;
const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const hacer = <K extends keyof HTMLElementTagNameMap>(que: K, props: Record<string, unknown> = {}, ...hijos: (Node | string)[]) => { const e = Object.assign(document.createElement(que), props); e.append(...hijos); return e; };
let reloj = 0; const avisar = (t: string, ms = 4000) => { const a = $('aviso'); a.textContent = t; a.hidden = false; clearTimeout(reloj); reloj = window.setTimeout(() => { a.hidden = true; }, ms); };
const redondo = (v: number, n = 100) => Math.round(v * n) / n;

/** Lo elegido. En árboles y objetos, `base` es su identidad y `vino`, cómo estaba en el mapa (sin él, no se sabe o es agregado). */
type Eleccion = { que: 'edificio'; id: string; en: Lugar } | { que: 'cosa'; base: Omit<Cosa, 'a'>; vino?: Puesta };
const mundo = new Mundo(); let historia: Historia, huella = '', elegido: Eleccion | null = null, sueltos = new Set<string>(), sucio = 60, guardando = false;
const pedirDibujo = (n = 4) => { sucio = Math.max(sucio, n); };
const DE_CAPA: Record<string, string> = { calle: 'Cosas de la calle', arbolado: 'Al pie de los árboles', puestos: 'Muebles del pueblo' };
const nombreDeArbol = (t: string) => mundo.arboles?.tiposDeArbol.find((q) => q.tipo === t)?.nombre ?? nombreDe(t);

// ---------- el estado
function cambiar(n: Ediciones, clave = '') { historia.hacer(n, clave); refrescar(); }
let mostrando: Promise<void> = Promise.resolve();
/** Lleva lo que se ve a como dice el historial. `campos`: si hay que rehacer el panel (no, mientras se escribe en él). */
function refrescar(campos = true) {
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
function edificioDe(id: string): { e: Edificio; k: string; origen: Lugar } | null { for (const [k, d] of mundo.chunks.armados) { const e = d.edificios.find((q) => q.id === id); if (e) return { e, k, origen: d.origen }; } return null; }
const medio = (e: Edificio, [ox, oy]: Lugar): Lugar => { const r = e.anillos[0], xs = r.filter((_, i) => !(i % 2)), ys = r.filter((_, i) => i % 2); return [redondo((Math.min(...xs) + Math.max(...xs)) / 2 + ox), redondo((Math.min(...ys) + Math.max(...ys)) / 2 + oy)]; };

function elegir(b: Blanco | null) {
  if (!b) elegido = null;
  else if (b.que === 'edificio') { const o = edificioDe(b.e.id); elegido = o && { que: 'edificio', id: b.e.id, en: medio(b.e, o.origen) }; }
  else if (b.que === 'objeto') elegido = deObjeto(b.o); else elegido = deArbol(b.p);
  marcar(); pintarPanel(); pedirDibujo(30);
}
const nuevoId = () => crypto.randomUUID().slice(0, 8);
function deObjeto(o: Objeto): Eleccion {
  if (o.cosa) { const { a: _, ...base } = o.cosa; return { que: 'cosa', base }; }
  const [, , giro, escala, datos] = o.puesto; return { que: 'cosa', base: { id: nuevoId(), clase: 'objeto', tipo: o.tipo, capa: o.capa, de: [redondo(o.en[0]), redondo(o.en[1])] }, vino: { en: o.en, giro, escala, ...(datos ? { datos } : {}) } };
}
function deArbol(p: ArbolPuesto): Eleccion {
  if (p.cosa) { const { a: _, ...base } = p.cosa; return { que: 'cosa', base }; }
  const { tipo, en, alto, copa, azar, giro, podado } = p; return { que: 'cosa', base: { id: nuevoId(), clase: 'arbol', tipo, de: en }, vino: { en, giro, alto, copa, azar, podado } };
}
function poner(a: Puesta | null, clave = '') {
  if (elegido?.que !== 'cosa') return;
  if (a) a = { ...a, en: [redondo(a.en[0]), redondo(a.en[1])], giro: redondo(Math.atan2(Math.sin(a.giro), Math.cos(a.giro)), 1000), ...(a.azar === undefined ? {} : { azar: redondo(a.azar, 1e6) }) };
  const { base } = elegido; if (!a) elegido = null; cambiar(conCosa(historia.actual, base, a), clave && `${base.id} ${clave}`);
}
function borrar() {
  if (elegido?.que !== 'cosa') { if (elegido) avisar('Los edificios todavía no se pueden borrar desde el editor.'); return; }
  const n = elegido.base.clase === 'arbol' ? nombreDeArbol(elegido.base.tipo) : nombreDe(elegido.base.tipo); poner(null); avisar(`${n}: borrado. Ctrl+Z lo trae de vuelta.`);
}
function duplicar() {
  if (elegido?.que !== 'cosa') return; const a = puestaDe(elegido); if (!a) return;
  const { de: _, ...base } = elegido.base, d = Math.max(1.5, (a.copa ?? 0) * 1.5); elegido = { que: 'cosa', base: { ...base, id: nuevoId() } }; poner({ ...a, en: [a.en[0] + d, a.en[1]] });
}
/** Saca los cambios de algo: queda como vino del mapa. */
function volver(id: string, edificio: boolean) {
  const c = cosaDe(id); if (elegido?.que === 'cosa' && elegido.base.id === id && !elegido.vino) elegido = null; // no se sabe dónde quedó: hay que volver a elegirlo
  cambiar(edificio ? sinEdificio(historia.actual, id) : sinCosa(historia.actual, id)); if (c && !c.de) avisar('Era algo agregado con el editor: se sacó.');
}

// ---------- la marca de lo elegido y los tiradores
const MARCA = 0xff7a3c, vidrio = new T.MeshBasicMaterial({ color: MARCA, transparent: true, opacity: 0.24, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false }), linea = new T.LineBasicMaterial({ color: MARCA, toneMapped: false, fog: false });
const marca = new T.Group(), ancla = new T.Object3D(); mundo.encima.add(marca, ancla);
let tirador: TransformControls | undefined, arrastra = false, desde: Puesta | null = null;
const modelos = new Map<string, { g: T.BufferGeometry[]; caja: T.Box3 }>();
function modeloDe(tipo: string, datos?: Puesta['datos']) {
  const k = tipo + JSON.stringify(datos ?? ''); let m = modelos.get(k);
  if (!m) { const g = MUEBLES[tipo]?.modelo(datos).juntas().map(([, q]) => q) ?? [], caja = new T.Box3(); for (const q of g) { q.computeBoundingBox(); caja.union(q.boundingBox!); } modelos.set(k, (m = { g, caja })); }
  return m;
}
const contorno = (caja: T.Box3) => { const c = caja.getSize(new T.Vector3()), l = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(c.x, c.y, c.z)), linea); caja.getCenter(l.position); return l; };
function marcar() {
  for (const o of marca.children) (o as T.Mesh).userData.propia && (o as T.Mesh).geometry.dispose(); marca.clear(); marca.position.set(0, 0, 0); marca.rotation.set(0, 0, 0); marca.scale.setScalar(1);
  const s = elegido, suma = (o: T.Object3D, propia = true) => { o.userData.propia = propia; marca.add(o); };
  if (s?.que === 'edificio') {
    tirador?.detach(); const q = edificioDe(s.id); if (!q) return;
    const { e, origen: [ox, oy] } = q, pos: number[] = []; for (const l of armarCaras({ origen: q.origen, edificios: [e] }).values()) for (const v of l.pos) pos.push(v);
    suma(new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)), vidrio));
    const alero = e.piso + e.pisos * e.alto, v: number[] = []; for (const r of e.anillos) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, a = [r[i] + ox, -r[i + 1] - oy], b = [r[j] + ox, -r[j + 1] - oy]; for (const y of [e.piso, alero]) v.push(a[0], y, a[1], b[0], y, b[1]); v.push(a[0], e.piso, a[1], a[0], alero, a[1]); }
    suma(new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)), linea)); return;
  }
  const a = s && puestaDe(s); if (!s || !a) { tirador?.detach(); return; }
  if (s.base.clase === 'arbol') {
    const h = a.alto!, r = a.copa!; const copa = new T.Mesh(new T.SphereGeometry(1, 16, 10), vidrio); copa.scale.set(r, h * 0.42, r); copa.position.y = h * 0.58; suma(copa);
    suma(new T.Mesh(new T.CylinderGeometry(0.15, 0.2, h * 0.4, 8).translate(0, h * 0.2, 0), vidrio)); suma(contorno(new T.Box3(new T.Vector3(-r, 0, -r), new T.Vector3(r, h, r))));
  } else { const m = modeloDe(s.base.tipo, a.datos); for (const g of m.g) suma(new T.Mesh(g, vidrio), false); if (!m.caja.isEmpty()) suma(contorno(m.caja.clone().expandByScalar(0.03))); }
  ancla.position.set(a.en[0], mundo.suelo(a.en[0], -a.en[1]), -a.en[1]); ancla.rotation.set(0, a.giro, 0); ancla.scale.setScalar(s.base.clase === 'objeto' ? a.escala ?? 1 : 1); seguirAncla();
  if (tirador && tirador.object !== ancla) tirador.attach(ancla);
}
function seguirAncla() { marca.position.copy(ancla.position); marca.quaternion.copy(ancla.quaternion); marca.scale.copy(ancla.scale); }
function ponerModo(m: 'translate' | 'rotate' | 'scale') {
  if (!tirador) return; tirador.setMode(m); tirador.showY = m !== 'translate'; tirador.showX = tirador.showZ = m !== 'rotate'; tirador.space = m === 'translate' ? 'world' : 'local';
  document.querySelectorAll<HTMLElement>('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === m))); pedirDibujo();
}
function armarTirador(lienzo: HTMLElement) {
  tirador = new TransformControls(mundo.camara, lienzo); tirador.setSize(0.8); mundo.encima.add(tirador.getHelper());
  tirador.addEventListener('change', () => pedirDibujo());
  tirador.addEventListener('mouseDown', () => { arrastra = true; desde = elegido?.que === 'cosa' ? puestaDe(elegido) : null; });
  tirador.addEventListener('objectChange', () => {
    const { position: p, scale: s } = ancla; p.y = mundo.suelo(p.x, p.z);
    const k = [s.x, s.y, s.z].reduce((a, b) => (Math.abs(b - escalaDe(desde)) > Math.abs(a - escalaDe(desde)) ? b : a)); s.setScalar(Math.min(8, Math.max(0.2, k))); seguirAncla(); // siempre parejo
  });
  tirador.addEventListener('mouseUp', () => {
    arrastra = false; if (!desde || elegido?.que !== 'cosa') return; const a = desde, { position: p, scale: s } = ancla, modo = tirador!.getMode(); desde = null;
    const giro = new T.Euler().setFromQuaternion(ancla.quaternion, 'YXZ').y;
    if (modo === 'translate') poner({ ...a, en: [p.x, -p.z] }); else if (modo === 'rotate') poner({ ...a, giro });
    else if (elegido.base.clase === 'arbol') poner({ ...a, alto: redondo(T.MathUtils.clamp(a.alto! * s.x, 1, 60)), copa: redondo(T.MathUtils.clamp(a.copa! * s.x, 0.3, 20)) }); else poner({ ...a, escala: redondo(s.x) });
  });
  ponerModo('translate');
}
const escalaDe = (a: Puesta | null) => (elegido?.que === 'cosa' && elegido.base.clase === 'objeto' ? a?.escala ?? 1 : 1);

// ---------- qué hay bajo el cursor
const rayo = new T.Raycaster();
function rayoEn(x: number, y: number) { const b = $('lienzo').getBoundingClientRect(); mundo.camara.updateMatrixWorld(); rayo.setFromCamera(new T.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), mundo.camara); return rayo.ray; }
/** Todo lo que toca el rayo antes del suelo, del más cercano al más lejano. */
function blancos(r: T.Ray): { t: number; b: Blanco | null; casa?: string }[] {
  const suelo = tocaSuelo(r, (x, z) => mundo.suelo(x, z)) ?? 1500, l: { t: number; b: Blanco | null; casa?: string }[] = [], pone = (t: number | null, b: Blanco) => { if (t !== null && t < suelo + 1.2) l.push({ t, b }); };
  const pasa = (x: number, z: number, m: number) => { const d = r.direction, q = Math.max(0, (x - r.origin.x) * d.x + (z - r.origin.z) * d.z) / (d.x * d.x + d.z * d.z || 1); return Math.hypot(r.origin.x + d.x * q - x, r.origin.z + d.z * q - z) < m; };
  for (const [k, d] of mundo.chunks.armados) {
    const [ox, oy] = d.origen;
    for (const e of d.edificios) { const [x, y] = medio(e, d.origen), a = e.anillos[0]; let m = 0; for (let i = 0; i < a.length; i += 2) m = Math.max(m, Math.hypot(a[i] + ox - x, a[i + 1] + oy - y)); if (pasa(x, -y, m + 1)) pone(tocaEdificio(r, e, d.origen), { que: 'edificio', k, e }); }
  }
  for (const [k] of mundo.chunks.armados) for (const o of mundo.objetos(k)) {
    const x = o.en[0], z = -o.en[1]; if (!pasa(x, z, 6)) continue; const { caja, g } = modeloDe(o.tipo, o.puesto[4]); if (caja.isEmpty()) continue;
    const en = new T.Vector3(x, mundo.suelo(x, z), z), lejos = en.distanceTo(r.origin); if (lejos < 400) pone(tocaForma(r, g, caja, en, o.puesto[2], o.puesto[3], Math.min(0.5, lejos * 0.004)), { que: 'objeto', k, o });
  }
  const c = r.at(Math.min(suelo, 300), new T.Vector3());
  for (const { p, y } of mundo.arboles?.puestosCerca((r.origin.x + c.x) / 2, (r.origin.z + c.z) / 2, Math.hypot(c.x - r.origin.x, c.z - r.origin.z) / 2 + 15) ?? []) if (pasa(p.en[0], -p.en[1], p.copa + 0.5)) pone(tocaArbol(r, p.en[0], y, -p.en[1], p.alto, p.copa), { que: 'arbol', p });
  l.sort((a, b) => a.t - b.t);
  if (!l.length) { const p = r.at(suelo, new T.Vector3()); for (let t = 1; t < Math.min(suelo, 900); t += 0.7) { r.at(t, p); const e = mundo.casas?.en(p.x, p.z); if (e && p.y > e.fondo && p.y < e.piso + e.pisos * e.alto + 2) { l.push({ t, b: null, casa: e.id }); break; } } }
  return l;
}
let ultimo = { x: 0, y: 0, n: 0 };
function clic(x: number, y: number) {
  const l = blancos(rayoEn(x, y)), mismo = Math.hypot(x - ultimo.x, y - ultimo.y) < 4; ultimo = { x, y, n: mismo ? ultimo.n + 1 : 0 }; // repetir el clic elige lo de atrás
  const q = l[ultimo.n % (l.length || 1)]; elegir(q?.b ?? null); if (q?.casa) avisar('Es una casa simple, de fuera de la zona con detalle: todavía no se puede editar.');
}

// ---------- la cámara
const teclas = new Set<string>(); let mirando = false, corriendo = false, empuje = 24, paso = 0; const giro = { y: 0, x: -0.5 };
function moverCamara(dt: number) {
  const c = mundo.camara, v = new T.Vector3(+teclas.has('KeyD') - +teclas.has('KeyA'), 0, +teclas.has('KeyS') - +teclas.has('KeyW')); let sube = +teclas.has('KeyE') - +teclas.has('KeyQ');
  if (!mirando) { v.set(+teclas.has('ArrowRight') - +teclas.has('ArrowLeft'), 0, +teclas.has('ArrowDown') - +teclas.has('ArrowUp')); sube = +teclas.has('PageUp') - +teclas.has('PageDown'); }
  if (!v.lengthSq() && !sube) return; v.normalize().applyQuaternion(c.quaternion); v.y += sube; c.position.addScaledVector(v, empuje * (corriendo ? 3.5 : 1) * dt); posarCamara();
}
function posarCamara() {
  const c = mundo.camara, m = mundo.relieve, borde = 200; c.position.x = T.MathUtils.clamp(c.position.x, m.x0 + borde, m.x0 + m.lado - borde); c.position.z = T.MathUtils.clamp(c.position.z, m.z0 + borde, m.z0 + m.lado - borde);
  c.position.y = T.MathUtils.clamp(c.position.y, mundo.suelo(c.position.x, c.position.z) + 0.5, 6000); c.rotation.set(giro.x, giro.y, 0); pedirDibujo();
}
/** Lleva la cámara a mirar un lugar, a `lejos` metros. Si en el medio hay un edificio que no sea `salvo`, mira desde otro lado. */
function enfocar(en: Lugar, alto: number, lejos: number, salvo = '') {
  const c = mundo.camara, p = new T.Vector3(en[0], mundo.suelo(en[0], -en[1]) + alto / 2, -en[1]); giro.x = T.MathUtils.clamp(giro.x, -0.9, -0.35);
  const de = { ...giro }, tapado = () => { const a = new T.Vector3(0, 0, 1).applyEuler(new T.Euler(giro.x, giro.y, 0, 'YXZ')); return blancos(new T.Ray(p.clone(), a)).some((q) => q.b?.que === 'edificio' && q.b.e.id !== salvo && q.t < lejos + 1); };
  probar: for (const x of [de.x, -1.15]) for (const y of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.5, -2.5, Math.PI]) { giro.x = x; giro.y = de.y + y; if (!tapado()) break probar; if (y === Math.PI) Object.assign(giro, de); }
  c.rotation.set(giro.x, giro.y, 0); c.position.copy(p).addScaledVector(c.getWorldDirection(new T.Vector3()), -lejos); posarCamara();
}
function enfocarElegido() {
  if (!elegido) return; if (elegido.que === 'edificio') { const q = edificioDe(elegido.id); return enfocar(elegido.en, q ? q.e.pisos * q.e.alto : 4, 32, elegido.id); }
  const a = puestaDe(elegido), c = elegido.base.clase === 'objeto' && a ? modeloDe(elegido.base.tipo, a.datos).caja : null, alto = a?.alto ?? (c && !c.isEmpty() ? c.max.y * (a?.escala ?? 1) : 1); if (a) enfocar(a.en, alto, Math.max(5, alto * 2.2));
}
function manejar(lienzo: HTMLCanvasElement) {
  let x = 0, y = 0, x0 = 0, y0 = 0, corre = false, conTirador = false;
  lienzo.addEventListener('contextmenu', (e) => e.preventDefault());
  lienzo.addEventListener('pointerdown', (e) => {
    lienzo.focus(); x = x0 = e.clientX; y = y0 = e.clientY; conTirador = !!tirador?.axis || arrastra;
    if (e.button === 2) { mirando = true; tirador!.enabled = false; } else if (e.button === 1) { corre = true; e.preventDefault(); } if (e.button) lienzo.setPointerCapture(e.pointerId);
  });
  lienzo.addEventListener('pointermove', (e) => {
    const dx = e.clientX - x, dy = e.clientY - y; x = e.clientX; y = e.clientY;
    if (mirando) { giro.y -= dx * 0.004; giro.x = T.MathUtils.clamp(giro.x - dy * 0.004, -1.55, 1.4); posarCamara(); }
    else if (corre) { const c = mundo.camara, k = Math.max(4, c.position.y - mundo.suelo(c.position.x, c.position.z)) * 0.0022; c.position.add(new T.Vector3(-dx * k, dy * k, 0).applyQuaternion(c.quaternion)); posarCamara(); }
  });
  const soltar = (e: PointerEvent) => { if (e.button === 2 || e.type !== 'pointerup') { mirando = false; tirador!.enabled = true; teclas.clear(); } corre = false; };
  lienzo.addEventListener('pointerup', (e) => { soltar(e); if (!e.button && !conTirador && Math.hypot(e.clientX - x0, e.clientY - y0) < 4) clic(e.clientX, e.clientY); });
  lienzo.addEventListener('pointercancel', soltar); addEventListener('blur', () => { teclas.clear(); mirando = corre = corriendo = false; if (tirador) tirador.enabled = true; });
  lienzo.addEventListener('wheel', (e) => {
    e.preventDefault(); if (mirando) { empuje = T.MathUtils.clamp(empuje * (e.deltaY < 0 ? 1.25 : 0.8), 2, 400); avisar(`Velocidad: ${Math.round(empuje)} m/s`, 900); return; }
    const r = rayoEn(e.clientX, e.clientY), t = Math.min(blancos(r)[0]?.t ?? Infinity, tocaSuelo(r, (a, b) => mundo.suelo(a, b)) ?? 400); mundo.camara.position.addScaledVector(r.direction, e.deltaY < 0 ? Math.max(0.3, t * 0.16) : -Math.max(0.6, t * 0.2)); posarCamara();
  }, { passive: false });
  addEventListener('keydown', (e) => {
    corriendo = e.shiftKey; const campo = (e.target as HTMLElement).closest?.('input,select,dialog'), k = e.code;
    if (e.ctrlKey || e.metaKey) {
      if (k === 'KeyS') { e.preventDefault(); void guardar(); return; } if (campo) return;
      if (k === 'KeyZ') { e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); } else if (k === 'KeyY') { e.preventDefault(); rehacer(); } else if (k === 'KeyD') { e.preventDefault(); duplicar(); } return;
    }
    if (campo) return; if (/^(Arrow|Page)/.test(k)) e.preventDefault(); teclas.add(k); if (mirando || arrastra) return;
    if (k === 'KeyF') enfocarElegido(); else if (k === 'KeyW') ponerModo('translate'); else if (k === 'KeyE') ponerModo('rotate'); else if (k === 'KeyR') ponerModo('scale'); else if (k === 'Delete' || k === 'Backspace') borrar(); else if (k === 'Escape') elegir(null);
  });
  addEventListener('keyup', (e) => { teclas.delete(e.code); corriendo = e.shiftKey; });
}

// ---------- paneles
function deshacer() { if (historia.deshacer()) refrescar(); } function rehacer() { if (historia.rehacer()) refrescar(); }
function pintarBarra() {
  const { deshacer: d, rehacer: r } = historia.puede; $<HTMLButtonElement>('deshacer').disabled = !d; $<HTMLButtonElement>('rehacer').disabled = !r; $<HTMLButtonElement>('guardar').disabled = !historia.sucio || guardando;
  $('guardar').textContent = guardando ? 'Guardando…' : historia.sucio ? 'Guardar' : 'Guardado'; document.title = `${historia.sucio ? '• ' : ''}SMA 3D Editor`;
}
function pintarLista() {
  const { edificios, cosas } = historia.actual, n = Object.keys(edificios).length + cosas.length; $('cuantos').textContent = n ? String(n) : '';
  const fila = (id: string, titulo: string, que: string, ir: () => void, edificio: boolean) => { const falta = sueltos.has(id), b = hacer('button', { onclick: ir, className: falta ? 'falta' : '' }, titulo, hacer('small', {}, falta ? 'Sin dueño: ya no está en el mapa' : que)); return hacer('li', {}, b, hacer('button', { textContent: '↺', title: 'Volver a como venía', ariaLabel: `Volver ${titulo} a como venía`, onclick: () => volver(id, edificio) })); };
  $('lista').replaceChildren(...Object.entries(edificios).map(([id, { en, nombre, cambios }]) => fila(id, nombre || 'Edificio', Object.keys(cambios).map((k) => ETIQUETAS[k as keyof CambioEdificio]).join(', '), () => { elegido = { que: 'edificio', id, en }; enfocar(en, 5, 32); marcar(); pintarPanel(); }, true)),
    ...cosas.map((c) => fila(c.id, c.clase === 'arbol' ? nombreDeArbol(c.tipo) : nombreDe(c.tipo), !c.a ? 'borrado' : c.de ? 'cambiado' : 'agregado', () => { const { a, ...base } = c; elegido = a ? { que: 'cosa', base } : null; enfocar((a?.en ?? c.de)!, a?.alto ?? 1, a?.alto ? a.alto * 2.2 : 10); marcar(); pintarPanel(); }, false)),
    ...(n ? [] : [hacer('p', {}, 'Todavía no cambiaste nada. Hacé clic en un edificio, un árbol o un banco para empezar.')]));
}
const ETIQUETAS: Record<keyof CambioEdificio, string> = { pisos: 'pisos', forma: 'forma del techo', techo: 'techo', color_techo: 'color del techo', muro: 'paredes', color: 'color', planta_baja: 'planta baja', color_bajo: 'color de planta baja', vidriera: 'vidriera', balcon: 'balcones', cartel: 'cartel', frentes: 'frentes' };
/** El color que se ve: en los que no salen de una ficha, lo guardado es un tinte sobre la foto del material. */
function visto(color: string, material: string, finales: string[] | undefined) { const m = MEDIOS[material]; return !m || finales?.includes(color) ? color : `#${new T.Color(color).multiply(new T.Color(m)).getHexString()}`; }
const fila = (t: string, c: HTMLElement, tocada = false) => hacer(c instanceof HTMLDivElement ? 'div' : 'label', { className: `fila${tocada ? ' tocada' : ''}` }, hacer('span', {}, t), c);
const lista = (v: string, l: readonly string[], nombres: Record<string, string>, alCambiar: (v: string) => void) => { const s = hacer('select', { onchange: () => alCambiar(s.value) }, ...[...new Set([...l, v])].map((q) => hacer('option', { value: q, textContent: nombres[q] ?? nombreDe(q), selected: q === v }))); return s; };
const numero = (v: number, min: number, max: number, step: number, alCambiar: (v: number) => void) => { const i = hacer('input', { type: 'number', min: String(min), max: String(max), step: String(step), value: String(redondo(v)), onchange: () => { const n = i.valueAsNumber; if (Number.isFinite(n)) alCambiar(T.MathUtils.clamp(n, min, max)); } }); return i; };

function pintarPanel() {
  const p = $('panel'), s = elegido;
  if (!s) { p.replaceChildren(hacer('h2', {}, 'Propiedades'), hacer('p', {}, 'Hacé clic en algo del mapa para ver y cambiar sus propiedades. Si hay varias cosas una detrás de otra, repetí el clic.')); return; }
  if (s.que === 'edificio') return pintarEdificio(p, s);
  const a = puestaDe(s); if (!a) { elegido = null; marcar(); return pintarPanel(); }
  const { base } = s, arbol = base.clase === 'arbol', cambiado = !!cosaDe(base.id);
  p.replaceChildren(hacer('h2', {}, arbol ? nombreDeArbol(base.tipo) : nombreDe(base.tipo)), hacer('p', {}, `${arbol ? 'Árbol' : DE_CAPA[base.capa!]}${sueltos.has(base.id) ? ' · sin dueño: el original ya no está en el mapa' : base.de ? '' : ' · agregado con el editor'}`),
    fila('Este (m)', numero(a.en[0], -12000, 12000, 0.1, (v) => poner({ ...a, en: [v, a.en[1]] }))), fila('Norte (m)', numero(a.en[1], -12000, 12000, 0.1, (v) => poner({ ...a, en: [a.en[0], v] }))),
    fila('Giro (°)', numero(T.MathUtils.radToDeg(a.giro), -360, 360, 5, (v) => poner({ ...a, giro: T.MathUtils.degToRad(v) }))),
    ...(arbol ? [fila('Alto (m)', numero(a.alto!, 1, 60, 0.5, (v) => poner({ ...a, alto: v }))), fila('Copa (m)', numero(a.copa!, 0.3, 20, 0.25, (v) => poner({ ...a, copa: v })))] : [fila('Tamaño', numero(a.escala ?? 1, 0.2, 8, 0.1, (v) => poner({ ...a, escala: v })))]),
    ...(base.tipo === 'poste' ? [hacer('p', {}, 'Los cables no lo siguen: quedan donde estaban.')] : arbol && a.podado && base.de ? [hacer('p', {}, 'Si está en una vereda, el cuadrado de tierra es otro objeto: se elige y se mueve aparte. El hueco de la baldosa queda.')] : []),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), hacer('button', { textContent: 'Duplicar', onclick: duplicar }), hacer('button', { textContent: 'Borrar', onclick: borrar }), ...(cambiado ? [hacer('button', { textContent: base.de ? 'Volver a como venía' : 'Sacar', onclick: () => volver(base.id, false) })] : [])));
}
function pintarEdificio(p: HTMLElement, s: Extract<Eleccion, { que: 'edificio' }>) {
  const q = edificioDe(s.id), ficha = historia.actual.edificios[s.id], c = ficha?.cambios ?? {}, titulo = q?.e.nombre || ficha?.nombre || 'Edificio sin nombre', boton = hacer('button', { textContent: 'Volver a como venía', onclick: () => volver(s.id, true) });
  if (!q) { p.replaceChildren(hacer('h2', {}, titulo), hacer('p', {}, sueltos.has(s.id) ? 'Este edificio ya no está en el mapa. El cambio quedó guardado, pero no se aplica.' : 'Cargando…'), ...(ficha ? [hacer('div', { className: 'botones' }, boton)] : [])); if (!sueltos.has(s.id)) setTimeout(() => { if (elegido === s && edificioDe(s.id)) { marcar(); pintarPanel(); } else if (elegido === s) pintarPanel(); }, 500); return; }
  const { e } = q, cambia = (n: CambioEdificio, seguido = false) => { historia.hacer(conEdificio(historia.actual, s.id, s.en, e.nombre, n), seguido ? `${s.id} ${Object.keys(n)}` : ''); refrescar(!seguido); };
  if (mundo.indice.hitos.edificios.some((h) => h.id === s.id)) { p.replaceChildren(hacer('h2', {}, titulo), hacer('p', {}, 'Este edificio es un modelo hecho a mano, pieza por pieza: todavía no se edita desde acá.')); return; }
  let espera = 0; const color = (clave: 'color' | 'color_techo' | 'color_bajo', v: string) => { const i = hacer('input', { type: 'color', value: v, oninput: () => { clearTimeout(espera); espera = window.setTimeout(() => cambia({ [clave]: i.value }, true), 90); }, onchange: () => { clearTimeout(espera); cambia({ [clave]: i.value }, true); } }); return i; };
  const bajo = e.bajo === 'vidriera' ? 'piedra' : e.bajo, hay = (...k: (keyof CambioEdificio)[]) => k.some((x) => c[x] !== undefined), balcones = new Set(c.balcon ?? e.detalle?.balcon?.map((b) => b[1]) ?? []);
  const cartel = hacer('input', { type: 'text', maxLength: 60, value: c.cartel ?? e.detalle?.cartel?.[1] ?? '', placeholder: 'Sin cartel', onchange: () => cambia({ cartel: cartel.value.trim() }) }), vidriera = hacer('input', { type: 'checkbox', checked: e.caras.includes(2), onchange: () => cambia({ vidriera: vidriera.checked }) });
  p.replaceChildren(hacer('h2', {}, titulo), hacer('p', {}, `Edificio ${s.id} · E ${Math.round(s.en[0])} N ${Math.round(s.en[1])}`),
    fila('Pisos', numero(e.pisos, 1, 12, 1, (v) => cambia({ pisos: Math.round(v) })), hay('pisos')),
    hacer('h3', {}, 'Techo'), fila('Forma', lista(e.forma ?? 'plano', FORMAS, FORMA, (v) => cambia({ forma: v as CambioEdificio['forma'] })), hay('forma')), fila('Material', lista(e.techo, TECHOS, MATERIALES, (v) => cambia({ techo: v })), hay('techo')), fila('Color', color('color_techo', visto(e.tinte, e.techo, e.finales)), hay('color_techo')),
    hacer('h3', {}, 'Paredes'), fila('Material', lista(e.muro, MUROS, MATERIALES, (v) => cambia({ muro: v })), hay('muro')), fila('Color', color('color', visto(e.color, e.muro, e.finales)), hay('color')),
    hacer('h3', {}, 'Planta baja'), fila('Material', lista(bajo, MUROS, MATERIALES, (v) => cambia({ planta_baja: v })), hay('planta_baja')), fila('Color', color('color_bajo', visto(e.color_bajo ?? (bajo === e.muro ? e.color : '#ffffff'), bajo, e.finales)), hay('color_bajo')), fila('Vidriera', vidriera, hay('vidriera')),
    hacer('h3', {}, 'Frente'), fila('Cartel', cartel, hay('cartel')),
    fila('Balcones', e.pisos < 2 ? hacer('div', {}, 'Hacen falta dos pisos') : hacer('div', { className: 'pisos' }, ...Array.from({ length: e.pisos - 1 }, (_, i) => { const b = hacer('input', { type: 'checkbox', checked: balcones.has(i + 1), onchange: () => { b.checked ? balcones.add(i + 1) : balcones.delete(i + 1); cambia({ balcon: [...balcones].sort() }); } }); return hacer('label', {}, b, `${i + 1}.º piso`); })), hay('balcon')),
    hacer('div', { className: 'botones' }, hacer('button', { textContent: 'Enfocar', onclick: enfocarElegido }), ...(ficha ? [boton] : [])));
}

// ---------- guardar
async function guardar(): Promise<boolean> {
  if (guardando) return false; if (!historia.sucio) return true; const ediciones = historia.actual; guardando = true; pintarBarra();
  try {
    const r = await fetch('./api/ediciones', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ base: huella, ediciones }) }), x = await r.json();
    if (r.status === 409) { avisar('No se guardó: el archivo de cambios se modificó desde que abriste el editor. Recargá la página para traer lo nuevo; lo que hiciste recién hay que repetirlo.', 12000); return false; }
    if (!r.ok) throw new Error(x.error); huella = x.huella; historia.anotarGuardado(ediciones); avisar('Guardado. En internet se ve cuando se publique una versión nueva.'); return true;
  } catch (e) { console.error(e); avisar(`No se pudo guardar: ${e instanceof TypeError ? 'el servidor del editor está cerrado. Abrilo de nuevo con el ícono, sin cerrar esta ventana, y volvé a guardar' : (e as Error).message}.`, 12000); return false; } finally { guardando = false; pintarBarra(); }
}
async function verEnElJuego() {
  const v = window.open('', 'sma3d-juego'); if (!(await guardar())) { v?.close(); return; } // la ventana se pide antes de esperar, o el navegador la bloquea
  const { x, y, z } = mundo.camara.position, u = `./?${Date.now()}#ver=${[x, -z, y - mundo.suelo(x, z), giro.y, giro.x].map((q) => redondo(q)).join()}`; if (v) v.location.href = new URL(u, location.href).href; else avisar('El navegador bloqueó la ventana del juego. Permitila y probá de nuevo.');
}

async function iniciar() {
  const r = await fetch('./api/ediciones'), x = await r.json().catch(() => ({ error: 'el servidor del editor no contesta' })); if (!r.ok) throw new Error(x.error);
  historia = new Historia(x.ediciones); huella = x.huella; const lienzo = $<HTMLCanvasElement>('lienzo'), centro = $('centro');
  await mundo.abrir(lienzo, historia.actual, (t) => { $('estado').textContent = t; });
  armarTirador(lienzo); manejar(lienzo); const medir = () => { mundo.medir(centro.clientWidth, centro.clientHeight); pedirDibujo(); }; new ResizeObserver(medir).observe(centro); medir();
  giro.y = -0.6; enfocar([60, 40], 4, 95); pintarBarra(); pintarLista(); pintarPanel(); void revisar();
  document.querySelectorAll<HTMLElement>('[data-modo]').forEach((b) => (b.onclick = () => ponerModo(b.dataset.modo as 'translate')));
  $('deshacer').onclick = deshacer; $('rehacer').onclick = rehacer; $('guardar').onclick = () => void guardar(); $('juego').onclick = () => void verEnElJuego(); $('acerca').onclick = () => $<HTMLDialogElement>('dAcerca').showModal();
  addEventListener('beforeunload', (e) => { if (historia.sucio) e.preventDefault(); }); setInterval(() => void fetch('./api/quien').catch(() => {}), 60000);
  let antes = performance.now(), tapado = true, conArboles = false; const inicio = antes;
  const cuadro = (ahora: number) => {
    const dt = Math.min(0.1, (ahora - antes) / 1000); antes = ahora; moverCamara(dt); const faltan = mundo.faltan; if (!conArboles && mundo.arboles) { conArboles = true; pintarLista(); } // recién ahí se sabe cómo se llama cada árbol
    if (tapado) { $('estado').textContent = 'Armando el pueblo…'; if ((!mundo.chunks.faltan && mundo.arboles && ahora - inicio > 1500) || ahora - inicio > 25000) { tapado = false; $('carga').hidden = true; } }
    if (!sucio && !faltan) return; if (sucio) sucio--; if (faltan) pedirDibujo(3); // quieto y con todo listo no se dibuja: la placa descansa
    mundo.dibujar(); if (!(paso++ % 6)) { const c = mundo.camara.position; $('donde').textContent = `E ${c.x.toFixed(0)} · N ${(-c.z).toFixed(0)} · ${(c.y - mundo.suelo(c.x, c.z)).toFixed(0)} m de alto`; }
  };
  mundo.render.setAnimationLoop(cuadro);
  Object.assign(window, { editor: { mundo, get historia() { return historia; }, get elegido() { return elegido; }, get sueltos() { return sueltos; }, get mostrando() { return mostrando; }, blancos, rayoEn, enfocar, cuadro, elegir } });
}
$('version').textContent = `Versión ${novedades[0].version} · con SMA 3D ${__VERSION__}`;
for (const v of novedades) $('novedades').append(hacer('p', {}, hacer('b', {}, `${v.version} · ${v.titulo}`), ` ${v.fecha.split('-').reverse().join('/')}`), hacer('ul', {}, ...v.cambios.map((c) => hacer('li', {}, c))));
iniciar().catch((e) => { console.error(e); $('estado').textContent = `No se pudo abrir: ${e.message}`; });
