import type { EstadoActualizacion } from '../../editor/actualizaciones';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E, NOMBRE = 'SMA 3D Editor', LUGAR = 'sma3d-editor-lugar';
const hacer = <K extends keyof HTMLElementTagNameMap>(que: K, texto = '', ...hijos: Node[]) => { const e = document.createElement(que); e.textContent = texto; e.append(...hijos); return e; };
const boton = (texto: string, alTocar: () => void, fuerte = false) => { const b = hacer('button', texto); b.type = 'button'; b.onclick = alTocar; if (fuerte) b.className = 'fuerte'; return b; };
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Lo que el actualizador necesita saber de la página. `soltar`: que cerrar no vuelva a preguntar por los cambios. */
export interface Pagina { sucio(): boolean; guardar(): Promise<boolean>; lugar(): number[]; soltar(): void; avisar(t: string, ms?: number): void }
let estado: EstadoActualizacion | null = null, pagina: Pagina | null = null, preguntando = false, mudando = '', reloj = 0, dicho = false, despues = '';

async function pedir(que = ''): Promise<EstadoActualizacion | null> {
  try { const r = await fetch(`./api/actualizar${que && `/${que}`}`, que ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' } : {}); if (r.status === 404) return null; const x = await r.json(); return x.pasos ? x : estado; } catch { return estado; } // sin servidor no hay nada que contar
}
async function mirar(que = '') {
  clearTimeout(reloj); estado = await pedir(que); pintar(); reloj = window.setTimeout(() => void mirar(), estado?.fase === 'trabajando' || estado?.mapa === 'copiando' ? 500 : 30000);
}
/** Lo que dice la franja de arriba cuando no hay copia del mapa, y qué ofrece. */
export const AVISO_MAPA: Record<Exclude<EstadoActualizacion['mapa'], ''>, [texto: string, boton?: string]> = {
  falta: ['Estás viendo el mapa de la carpeta del proyecto, sin copia estable. Si justo se está rehaciendo, puede verse mezclado o incompleto. Tus cambios se guardan igual.', 'Preparar la copia'],
  copiando: ['Preparando la copia estable del mapa. Podés seguir editando.'],
  lista: ['La copia estable del mapa está lista. Al reiniciar el editor volvés a este mismo lugar, ya con ella.', 'Reiniciar'],
  fallo: ['No se pudo preparar la copia estable del mapa. Fijate que haya internet y unos 100 MB libres en el disco, y probá de nuevo. Mientras tanto podés seguir: tus cambios se guardan igual.', 'Probar de nuevo'],
};
function pintarMapa(que: EstadoActualizacion['mapa']) {
  const c = $('sinCopia'), clave = !que || que === despues ? '' : que; if (c.dataset.que === clave) return; c.dataset.que = clave; c.hidden = !clave; if (!que || !clave) return; const [texto, t] = AVISO_MAPA[que];
  c.replaceChildren(hacer('p', texto), ...(t ? [boton(t, () => { if (que !== 'lista') return void mirar('copiar'); preguntando = false; $<HTMLDialogElement>('dActualizar').showModal(); void reiniciar(); }, true)] : []), ...(que === 'copiando' ? [] : [boton('Ahora no', () => { despues = que; pintarMapa(que); })]));
}
function pintar() {
  const e = estado; $('actualizar').hidden = !e || e.fase === 'nada'; if (!e) return; pintarMapa(e.mapa); $('actualizar').textContent = e.fase === 'trabajando' ? `Actualizando ${Math.round(e.avance * 100)} %` : e.fase === 'lista' ? `Reiniciar para usar la ${e.nueva}` : `Actualizar ${NOMBRE}`;
  const caida = e.fallida ? `La versión ${e.fallida.version} no abrió y seguís con la ${e.instalada}. ${e.fallida.motivo}` : ''; $('caida').textContent = caida; $('caida').hidden = !caida; if (caida && pagina && !dicho) { dicho = true; pagina.avisar(`La versión ${e.fallida!.version} no abrió. Seguís con la ${e.instalada}, y tus cambios están igual.`, 9000); }
  if (!$<HTMLDialogElement>('dActualizar').open) return; const caja = $('cuerpoActualizar'), l: Node[] = [], cerrar = () => { preguntando = false; $<HTMLDialogElement>('dActualizar').close(); };
  const botones = (...b: Node[]) => { const d = hacer('div', '', ...b); d.className = 'botones'; l.push(d); };
  if (mudando) l.push(hacer('p', mudando));
  else if (preguntando) { l.push(hacer('p', 'Tenés cambios sin guardar.')); botones(boton('Guardar y reiniciar', () => void reiniciar('guardar'), true), boton('Reiniciar sin guardar', () => void reiniciar('perder')), boton('Seguir editando', cerrar)); }
  else {
    if (e.error) { const p = hacer('p', `${e.error} Seguís con la versión ${e.instalada}, sin cambios.`); p.className = 'mal'; p.setAttribute('role', 'alert'); l.push(p); }
    if (e.fase === 'trabajando') {
      const barra = hacer('progress'); barra.max = 1; barra.value = e.avance; barra.setAttribute('aria-label', 'Avance'); const ol = hacer('ol', '', ...e.pasos.map((t, i) => { const li = hacer('li', i === e.paso && e.detalle ? `${t}: ${e.detalle}` : t); li.className = i < e.paso ? 'hecho' : i === e.paso ? 'ahora' : ''; return li; })); ol.className = 'pasos';
      l.push(barra, ol, hacer('p', 'Podés seguir editando mientras tanto.')); botones(boton('Cancelar', () => void mirar('cancelar')), boton('Seguir editando', cerrar));
    } else if (e.fase === 'nada') { l.push(hacer('p', e.sinRespuesta ? `No se pudo buscar. Fijate si hay internet y probá de nuevo. Seguís con la ${e.instalada}.` : `Ya tenés la última versión, la ${e.instalada}.`)); botones(boton('Cerrar', cerrar, true)); }
    else {
      l.push(hacer('p', e.fase === 'lista' ? `La versión ${e.nueva} está lista. Al reiniciar volvés a este mismo lugar del mapa.` : `Está la versión ${e.nueva}. Tenés la ${e.instalada}.`));
      for (const n of e.novedades) l.push(hacer('h3', `${n.version} · ${n.titulo}`), hacer('ul', '', ...n.cambios.map((c) => hacer('li', c))));
      botones(e.fase === 'lista' ? boton('Reiniciar', () => void reiniciar(), true) : boton(e.error ? 'Probar de nuevo' : 'Actualizar ahora', () => void mirar('empezar'), true), boton('Después', cerrar));
    }
  }
  if (caja.dataset.antes !== String(l.map((n) => (n as HTMLElement).outerHTML))) { caja.dataset.antes = String(l.map((n) => (n as HTMLElement).outerHTML)); caja.replaceChildren(...l); }
}
async function reiniciar(que: '' | 'guardar' | 'perder' = '') {
  const p = pagina; if (p?.sucio() && que !== 'perder') { if (que !== 'guardar') { preguntando = true; pintar(); return; } if (!(await p.guardar())) { preguntando = false; $<HTMLDialogElement>('dActualizar').close(); return; } } // guardar() ya dijo por qué no pudo
  preguntando = false; await relevar('reiniciar');
}
/** Le pide al servidor que se cambie por el instalado, espera a que conteste el nuevo y vuelve a cargar la página. */
async function relevar(que: 'reiniciar' | 'volver') {
  const quien = async () => { try { return (await (await fetch('./api/quien', { signal: AbortSignal.timeout(2000) })).json()) as { arranque: string }; } catch { return null; } }, antes = (await quien())?.arranque;
  if (pagina) try { sessionStorage.setItem(LUGAR, JSON.stringify(pagina.lugar())); } catch { /* se abre en el lugar de siempre */ }
  const decir = (t: string) => { mudando = t; clearTimeout(reloj); if (!$<HTMLDialogElement>('dActualizar').open) $<HTMLDialogElement>('dActualizar').showModal(); pintar(); };
  const r = await fetch(`./api/actualizar/${que}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }).catch(() => null); if (!r?.ok) { pagina?.avisar('No se pudo reiniciar. Cerrá esta ventana y abrí el editor desde el ícono.', 9000); return; }
  decir('Reiniciando…'); for (const fin = Date.now() + 160000; Date.now() < fin; ) { await esperar(500); const q = await quien(); if (q && q.arranque !== antes) { pagina?.soltar(); location.reload(); return; } }
  decir('El editor no volvió a abrir. Cerrá esta ventana y abrilo desde el ícono: tus cambios guardados están intactos.');
}
/** Dónde estaba la cámara antes de reiniciar, una sola vez. */
export function lugarGuardado(): number[] | null { try { const l = JSON.parse(sessionStorage.getItem(LUGAR) ?? 'null'); sessionStorage.removeItem(LUGAR); return Array.isArray(l) && l.length === 5 && l.every(Number.isFinite) ? l : null; } catch { return null; } }

function mostrar() { preguntando = false; $<HTMLDialogElement>('dActualizar').showModal(); pintar(); void mirar(); }
$('actualizar').onclick = mostrar;
$('buscarVersion').onclick = async () => { const b = $<HTMLButtonElement>('buscarVersion'); b.disabled = true; b.textContent = 'Buscando…'; await mirar('buscar'); b.disabled = false; b.textContent = 'Buscar actualizaciones'; $<HTMLDialogElement>('dAcerca').close(); mostrar(); };
void mirar();
/** Con el mapa ya abierto. Antes de eso el botón anda igual: si el mapa pide un editor más nuevo, se puede actualizar. */
export function conectar(p: Pagina) { pagina = p; pintar(); }
/** El editor no abrió: si hay una versión anterior, ofrece volver a ella. */
export async function ofrecerVolver(donde: HTMLElement) { estado = await pedir(); if (estado?.puedeVolver) donde.append(boton('Usar la versión anterior', () => void relevar('volver'), true)); }
