import type { EstadoPublicar } from '../../editor/publicar';
import type { Ediciones } from '../src/ediciones';

const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E;
const hacer = <K extends keyof HTMLElementTagNameMap>(que: K, texto = '', ...hijos: Node[]) => { const e = document.createElement(que); e.textContent = texto; e.append(...hijos); return e; };
const boton = (texto: string, alTocar: () => void, fuerte = false) => { const b = hacer('button', texto); b.type = 'button'; b.onclick = alTocar; if (fuerte) b.className = 'fuerte'; return b; };
const lista = (l: string[]) => hacer('ul', '', ...l.map((t) => hacer('li', t)));
/** Lo que hace falta de la página. `poner`: cambia todo por esas ediciones, y se puede deshacer. */
export interface PaginaPublicar { sucio(): boolean; guardar(): Promise<boolean>; poner(e: Ediciones): void; avisar(t: string, ms?: number): void }
let pagina: PaginaPublicar, estado: EstadoPublicar | null = null, reloj = 0, caido = false;

async function mirar(que = '', cuerpo: unknown = {}) {
  clearTimeout(reloj); const antes = estado?.fase;
  try { const r = await fetch(`./api/publicar${que && `/${que}`}`, que ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) } : {}), x = await r.json(); if (!x.pasos) throw new Error(x.error); estado = x; caido = false; } catch { caido = true; }
  pintar(); if (antes === 'trabajando' && estado?.fase === 'publicado' && !$<HTMLDialogElement>('dPublicar').open) pagina.avisar('Tus cambios ya están en la web.', 6000);
  if (estado?.fase === 'mirando' || estado?.fase === 'trabajando') reloj = window.setTimeout(() => void mirar(), caido ? 3000 : 700);
}
function pintar() {
  const e = estado; $('publicar').textContent = e?.fase === 'trabajando' ? 'Publicando…' : 'Publicar'; if (!$<HTMLDialogElement>('dPublicar').open) return;
  const l: Node[] = [], cerrar = () => $<HTMLDialogElement>('dPublicar').close(), botones = (...b: Node[]) => { const d = hacer('div', '', ...b); d.className = 'botones'; l.push(d); };
  const mal = (t: string) => { const p = hacer('p', t); p.className = 'mal'; p.setAttribute('role', 'alert'); l.push(p); }, enlace = () => { if (!e?.web) return []; const a = hacer('a', 'Ver la web'); a.href = e.web; a.target = '_blank'; a.rel = 'noopener'; return [hacer('p', '', a)]; };
  if (caido) { mal('El editor no contesta. Cerrá esta ventana y abrilo desde el ícono: lo guardado está intacto.'); botones(boton('Cerrar', cerrar, true)); }
  else if (pagina.sucio() && e?.fase !== 'trabajando') { l.push(hacer('p', 'Tenés cambios sin guardar. Para publicarlos hay que guardarlos primero.')); botones(boton('Guardar y seguir', () => void pagina.guardar().then((si) => { if (si) void mirar('mirar'); else cerrar(); }), true), boton('Cancelar', cerrar)); }
  else if (!e || e.fase === 'mirando') l.push(hacer('p', 'Comparando con lo que hay en la web…'));
  else if (e.fase === 'lista') { l.push(hacer('p', 'Esto va a cambiar en la web, para todos los que la abran:'), lista(e.resumen), hacer('p', 'Tarda unos minutos y podés seguir editando.')); botones(boton('Publicar', () => void mirar('empezar', { sello: e.sello }), true), boton('Cancelar', cerrar)); }
  else if (e.fase === 'trabajando') { const barra = hacer('progress'); barra.setAttribute('aria-label', 'Avance'); const ol = hacer('ol', '', ...e.pasos.map((t, i) => { const li = hacer('li', t); li.className = i < e.paso ? 'hecho' : i === e.paso ? 'ahora' : ''; return li; })); ol.className = 'pasos'; l.push(barra, ol, hacer('p', 'La web tarda unos minutos en mostrarlos.')); botones(boton('Seguir editando', cerrar, true)); }
  else if (e.fase === 'igual') { l.push(hacer('p', 'No hay nada nuevo para publicar.'), ...enlace()); botones(boton('Cerrar', cerrar, true)); }
  else if (e.fase === 'publicado') { l.push(hacer('p', 'Listo: tus cambios ya están en la web.'), ...enlace()); botones(boton('Cerrar', cerrar, true)); }
  else { mal(e.error || 'No se pudo publicar.'); if (e.fase === 'demora') l.push(...enlace()); botones(boton('Probar de nuevo', () => void mirar('mirar'), true), boton('Cerrar', cerrar)); }
  const caja = $('cuerpoPublicar'), t = String(l.map((n) => (n as HTMLElement).outerHTML)); if (caja.dataset.antes !== t) { caja.dataset.antes = t; caja.replaceChildren(...l); }
}

/** Los guardados anteriores. Elegir uno lo pone en el mapa; recién queda al guardar, y se puede deshacer. */
async function verRespaldos() {
  const d = $<HTMLDialogElement>('dRespaldos'), caja = $('cuerpoRespaldos'); caja.replaceChildren(hacer('p', 'Buscando…')); d.showModal();
  try {
    const l = (await (await fetch('./api/respaldos')).json()) as { nombre: string; cuando: string; tiene: string[] }[]; if (!Array.isArray(l)) throw new Error();
    if (!l.length) return caja.replaceChildren(hacer('p', 'Todavía no hay ninguno. Se guarda uno cada vez que tocás Guardar.'));
    caja.replaceChildren(hacer('p', 'Elegí uno y mirá el mapa. Si no era, Ctrl+Z vuelve; si era, tocá Guardar.'), ...l.map((r) => { const b = boton(new Date(r.cuando).toLocaleString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }), () => void elegir(r.nombre)); b.append(hacer('small', r.tiene.join(', ') || 'El mapa sin cambios')); return b; }));
  } catch { caja.replaceChildren(hacer('p', 'No se pudieron leer.')); }
  async function elegir(nombre: string) { try { const r = await fetch(`./api/respaldos/${nombre}`), x = await r.json(); if (!r.ok) throw new Error(); d.close(); pagina.poner(x); pagina.avisar('Este es el guardado que elegiste. Tocá Guardar para quedártelo, o Ctrl+Z para volver.', 8000); } catch { caja.prepend(hacer('p', 'Ese no se pudo leer. Probá con otro.')); } }
}

export function conectarPublicar(p: PaginaPublicar) {
  pagina = p; $('respaldos').onclick = () => void verRespaldos();
  $('publicar').onclick = () => { $<HTMLDialogElement>('dPublicar').showModal(); if (estado?.fase === 'trabajando' || p.sucio()) pintar(); else void mirar('mirar'); };
  void mirar(); // quizá se recargó la página mientras subía
}
