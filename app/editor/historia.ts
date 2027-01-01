import type { CambioEdificio, Capa, Cerco, Cosa, Ediciones, Lugar, Puesta } from '../src/ediciones';
import { TIPOS_CAMINO, curva, type CaminoPropio } from '../src/caminoPropio';
import { largo, tramo } from '../src/callesCambiadas';
import { campoDe, medioDe } from '../src/campoCauce';
import type { CasaPropia } from '../src/casaPropia';
import { lado } from '../src/cercos';
import { contornoMudado, marco } from '../src/mudanza';
import { aCasa, aMundo, contorno } from '../src/propias';
import { TOLERANCIA, type Frente, type Inicio } from '../src/ediciones';
import type { Recogible } from '../src/recogibles';
import type { Pegado } from '../src/pegado';
import type { CartelEsquina } from '../src/esquinas';
import type { Marca } from '../src/marcas';

/** Los cambios de la sesión, para deshacer y rehacer. Cada estado es un objeto que no se modifica. */
export class Historia {
  private pasado: Ediciones[] = []; private futuro: Ediciones[] = []; private guardado: Ediciones; private clave = ''; private cuando = 0;
  constructor(public actual: Ediciones, private ahora = Date.now) { this.guardado = actual; }
  /** `clave`: los cambios seguidos de lo mismo (arrastrar un color) cuentan como uno. */
  hacer(n: Ediciones, clave = '') {
    if (n === this.actual) return;
    const sigue = clave && clave === this.clave && this.ahora() - this.cuando < 1200;
    if (!sigue) this.pasado.push(this.actual);
    this.actual = n; this.futuro = []; this.clave = clave; this.cuando = this.ahora();
  }
  deshacer() { const e = this.pasado.pop(); if (!e) return false; this.futuro.push(this.actual); this.actual = e; this.clave = ''; return true; }
  rehacer() { const e = this.futuro.pop(); if (!e) return false; this.pasado.push(this.actual); this.actual = e; this.clave = ''; return true; }
  get puede() { return { deshacer: this.pasado.length > 0, rehacer: this.futuro.length > 0 }; }
  get sucio() { return this.actual !== this.guardado; }
  anotarGuardado(e: Ediciones) { this.guardado = e; }
}

/** Suma cambios a un edificio; `undefined` saca ese cambio. */
export function conEdificio(ed: Ediciones, id: string, en: Lugar, nombre: string, c: CambioEdificio): Ediciones {
  const copia = ed.edificios[id]?.copia, cambios = Object.fromEntries(Object.entries({ ...ed.edificios[id]?.cambios, ...c }).filter(([, v]) => v !== undefined)) as CambioEdificio, { [id]: _, ...otros } = ed.edificios;
  return { ...ed, edificios: Object.keys(cambios).length ? { ...otros, [id]: { en: ed.edificios[id]?.en ?? en, ...(nombre ? { nombre } : {}), ...(copia ? { copia } : {}), cambios } } : otros };
}
export const sinEdificio = (ed: Ediciones, id: string): Ediciones => { const { [id]: q, ...otros } = ed.edificios, n = { ...ed, edificios: otros }; return q?.copia ? sinPegadosDe(n, id) : n; };

/** Pone o cambia un cartel de esquina. */
export const conCartel = (ed: Ediciones, c: CartelEsquina): Ediciones => ({ ...ed, carteles: (ed.carteles ?? []).some((q) => q.id === c.id) ? ed.carteles!.map((q) => (q.id === c.id ? c : q)) : [...(ed.carteles ?? []), c] });
/** Lo deja como venía; si era nuevo, lo saca. */
export function sinCartel(ed: Ediciones, id: string): Ediciones { const { carteles = [], ...n } = ed, l = carteles.filter((c) => c.id !== id); return l.length ? { ...n, carteles: l } : n; }

/** Pone o cambia algo pintado en la calle. */
export const conMarca = (ed: Ediciones, m: Marca): Ediciones => ({ ...ed, marcas: (ed.marcas ?? []).some((q) => q.id === m.id) ? ed.marcas!.map((q) => (q.id === m.id ? m : q)) : [...(ed.marcas ?? []), m] });
/** La deja como venía; si era nueva, la saca. */
export function sinMarca(ed: Ediciones, id: string): Ediciones { const { marcas = [], ...n } = ed, l = marcas.filter((m) => m.id !== id); return l.length ? { ...n, marcas: l } : n; }

/** Cambia dónde empieza el jugador; con null vuelve al de siempre. */
/** La lista entera de pickups; null, los de siempre. */
export function conRecogibles(ed: Ediciones, l: Recogible[] | null): Ediciones { const { recogibles: _, ...n } = ed; return l ? { ...n, recogibles: l } : n; }
export function conInicio(ed: Ediciones, inicio: Inicio | null): Ediciones { const { inicio: _, ...n } = ed; return inicio ? { ...n, inicio } : n; }

/** Pone o cambia algo pegado a una pared. */
export const conPegado = (ed: Ediciones, p: Pegado): Ediciones => ({ ...ed, pegados: (ed.pegados ?? []).some((q) => q.id === p.id) ? ed.pegados!.map((q) => (q.id === p.id ? p : q)) : [...(ed.pegados ?? []), p] });
const solo = (ed: Ediciones, si: (p: Pegado) => boolean): Ediciones => { if (!ed.pegados?.some((p) => !si(p))) return ed; const { pegados, ...n } = ed, l = pegados!.filter(si); return l.length ? { ...n, pegados: l } : n; };
export const sinPegado = (ed: Ediciones, id: string) => solo(ed, (p) => p.id !== id);
const sinPegadosDe = (ed: Ediciones, casa: string) => solo(ed, (p) => p.casa !== casa);
/** Lo pegado a un edificio, también en su duplicado. */
export function copiarPegados(ed: Ediciones, de: string, a: string, en: Lugar, nuevoId: () => string): Ediciones { const l = (ed.pegados ?? []).filter((p) => p.casa === de).map((p) => ({ ...p, id: nuevoId(), casa: a, en })); return l.length ? { ...ed, pegados: [...ed.pegados!, ...l] } : ed; }
/** Pone, cambia o (con `a` null) borra una cosa. Lo agregado que se borra no deja rastro. */
export function conCosa(ed: Ediciones, base: Omit<Cosa, 'a'>, a: Puesta | null): Ediciones {
  const resto = ed.cosas.filter((c) => c.id !== base.id); if (!a && !base.de) return { ...ed, cosas: resto };
  const { id, clase, tipo, capa, de, sigue } = base, nueva: Cosa = { id, clase, tipo, ...(capa ? { capa } : {}), ...(de ? { de } : {}), ...(sigue ? { sigue } : {}), a }, i = ed.cosas.findIndex((c) => c.id === id);
  return { ...ed, cosas: i < 0 ? [...ed.cosas, nueva] : ed.cosas.map((c) => (c.id === id ? nueva : c)) };
}
/** Vuelve algo a como venía; con un árbol, también su cuadrado de tierra. */
export const sinCosa = (ed: Ediciones, id: string): Ediciones => ({ ...ed, cosas: ed.cosas.filter((c) => c.id !== id && c.sigue !== id) });

/** Un cuadrado de tierra que ya está al pie del árbol: quién es y cómo está puesto. */
export interface PieHallado { base: Omit<Cosa, 'a'>; a: Puesta }
/**
 * Pone, cambia o borra un árbol, y lleva con él su cuadrado de tierra. `antes`: dónde estaba el árbol. `pie`: el cuadrado que tiene ahora.
 * `vereda`: el rumbo de la vereda donde queda, o null si no queda en una: ahí el cuadrado desaparece.
 */
export function conArbol(ed: Ediciones, base: Omit<Cosa, 'a'>, a: Puesta | null, antes: Lugar | null, pie: PieHallado | null, vereda: number | null): Ediciones {
  const n = conCosa(ed, base, a), propio = ed.cosas.find((c) => c.sigue === base.id), corrido = a && antes ? Math.hypot(a.en[0] - antes[0], a.en[1] - antes[1]) : Infinity;
  if (corrido < 0.005) return n; // solo cambió de alto, de copa o de giro
  const quien: Omit<Cosa, 'a'> = propio ?? pie?.base ?? { id: `${base.id}-pie`, clase: 'objeto', tipo: 'alcorque', capa: 'arbolado' };
  if (!a || vereda === null) return propio || pie ? conCosa(n, { ...quien, sigue: base.id }, null) : n;
  const { escala = 1.3, datos, giro } = pie?.a ?? { giro: vereda };
  return conCosa(n, { ...quien, sigue: base.id }, { en: a.en, giro: corrido < 6 ? giro : vereda, escala, ...(datos ? { datos } : {}) });
}

/** Cambia un lado de un edificio. */
export function conFrente(c: CambioEdificio, lados: number, k: number, f: Frente): CambioEdificio {
  const de = c.frentes?.lados === lados ? c.frentes.de : {}; return { frentes: { lados, de: { ...de, [k]: { ...de[k], ...f } } } };
}

/** Pone cercos: cada uno reemplaza al que tenía su mismo id o rodeaba el mismo edificio. */
export function conCercos(ed: Ediciones, l: readonly Cerco[]): Ediciones {
  if (!l.length) return ed; const ids = new Set(l.map((c) => c.id)), casas = new Set(l.map((c) => c.casa).filter(Boolean)); return { ...ed, cercos: [...(ed.cercos ?? []).filter((c) => !ids.has(c.id) && !(c.casa && casas.has(c.casa))), ...l] };
}
/** Saca un cerco. Si venía uno del mapa en ese edificio, vuelve. */
export function sinCerco(ed: Ediciones, id: string): Ediciones { const { cercos = [], ...n } = ed, l = cercos.filter((c) => c.id !== id); return l.length ? { ...n, cercos: l } : n; }

/** El cerco con otros puntos, y el portón a la misma altura de su lado. */
export function conPuntos(c: Cerco, puntos: Lugar[]): Cerco { const n = { ...c, puntos }, p = c.porton; return p && p.lado < puntos.length ? { ...n, porton: { ...p, en: Math.round((p.en / lado(c, p.lado).largo) * lado(n, p.lado).largo * 100) / 100 } } : n; }

/** Pone o cambia una casa propia. */
export const conCasa = (ed: Ediciones, c: CasaPropia): Ediciones => ({ ...ed, casas: (ed.casas ?? []).some((q) => q.id === c.id) ? ed.casas!.map((q) => (q.id === c.id ? c : q)) : [...(ed.casas ?? []), c] });
/** Vuelve a buscar qué pisa un cerco. `contorno`: dónde quedó su edificio. */
type Repasa = (q: Cerco, contorno: number[]) => Cerco;
/**
 * Cambia las medidas de una casa propia, y su cerco acompaña: cada lado queda a la misma distancia de la pared que tenía cerca, con sus lados apagados y su
 * portón. `repasa`: vuelve a buscar qué pisa el cerco en su lugar nuevo.
 */
export function ajustarCasa(ed: Ediciones, c: CasaPropia, repasa: Repasa = (q) => q): Ediciones {
  const de = ed.casas?.find((q) => q.id === c.id), n = conCasa(ed, c); if (!de || !ed.cercos?.some((q) => q.casa === c.id && q.puntos.length)) return n;
  if (c.giro !== de.giro) return ajustarCasa(llevarCasa(ed, { ...de, giro: c.giro }, repasa), c, repasa);
  const caja = (q: CasaPropia) => { const l = contorno(q).map((p) => aCasa(de, ...aMundo(q, ...p))); return [0, 1].map((i) => [Math.min(...l.map((p) => p[i])), Math.max(...l.map((p) => p[i]))]); }, A = caja(de), B = caja(c);
  if (c.en[0] === de.en[0] && c.en[1] === de.en[1] && A.every((a, i) => a.every((v, j) => Math.abs(v - B[i][j]) < 0.005))) return n;
  const corre = (v: number, [a, b]: number[], [p, q]: number[]) => (v <= a ? v + p - a : v >= b ? v + q - b : p + ((v - a) / (b - a)) * (q - p)), r = (v: number) => Math.round(v * 100) / 100;
  const va = (p: Lugar): Lugar => { const [u, v] = aCasa(de, ...p), [x, y] = aMundo(de, corre(u, A[0], B[0]), corre(v, A[1], B[1])); return [r(x), r(y)]; };
  return { ...n, cercos: ed.cercos!.map((q) => {
    if (q.casa !== c.id || !q.puntos.length) return q; return repasa({ ...conPuntos(q, q.puntos.map(va)), en: c.en }, contorno(c).flat());
  }) };
}
/** Mueve o gira una casa propia, y con ella su cerco. */
export function llevarCasa(ed: Ediciones, c: CasaPropia, repasa: Repasa = (q) => q): Ediciones {
  const de = ed.casas?.find((q) => q.id === c.id), n = conCasa(ed, c); if (!de || !ed.cercos?.some((q) => q.casa === c.id)) return n;
  const g = c.giro - de.giro, k = Math.cos(g), s = Math.sin(g), r = (v: number) => Math.round(v * 100) / 100, va = ([x, y]: Lugar): Lugar => { const u = x - de.en[0], v = y - de.en[1]; return [r(c.en[0] + u * k - v * s), r(c.en[1] + u * s + v * k)]; };
  return { ...n, cercos: ed.cercos.map((q) => { if (q.casa !== c.id) return q; const m: Cerco = { ...q, puntos: q.puntos.map(va), ...(q.en ? { en: va(q.en) } : {}) }; return m.puntos.length ? repasa(m, contorno(c).flat()) : m; }) };
}
/** Saca una casa propia, y el cerco que la rodeaba. */
export function sinCasa(ed: Ediciones, id: string): Ediciones { const { casas = [], cercos = [], ...n } = sinPegadosDe(ed, id), l = casas.filter((c) => c.id !== id), q = cercos.filter((c) => c.casa !== id); return { ...n, ...(q.length ? { cercos: q } : {}), ...(l.length ? { casas: l } : {}) }; }

/** Pone o cambia un camino. */
export const conCamino = (ed: Ediciones, c: CaminoPropio): Ediciones => ({ ...ed, caminos: (ed.caminos ?? []).some((q) => q.id === c.id) ? ed.caminos!.map((q) => (q.id === c.id ? c : q)) : [...(ed.caminos ?? []), c] });
export function sinCamino(ed: Ediciones, id: string): Ediciones { const { caminos = [], ...n } = ed, l = caminos.filter((c) => c.id !== id); return l.length ? { ...n, caminos: l } : n; }

/** Le pone una baldosa a una vereda. `en`: el medio de su cuadrado. */
export const conVereda = (ed: Ediciones, id: string, en: Lugar, baldosa: string): Ediciones => ({ ...ed, veredas: { ...ed.veredas, [id]: { en, baldosa } } });
export function sinVereda(ed: Ediciones, id: string): Ediciones { const { veredas = {}, ...n } = ed, { [id]: _, ...l } = veredas; return Object.keys(l).length ? { ...n, veredas: l } : n; }

/** Qué cuadrados hay que rearmar y en qué lugares hay que replantar para pasar de un estado a otro. */
export function diferencias(a: Ediciones, b: Ediciones, capa: Pick<Capa, 'cuadradoDe'>): { cuadrados: Set<string>; arboles: Lugar[] } {
  const cuadrados = new Set<string>(), arboles: Lugar[] = [], cosas = (e: Ediciones) => new Map(e.cosas.map((c) => [c.id, c])), A = cosas(a), B = cosas(b);
  for (const id of new Set([...Object.keys(a.edificios), ...Object.keys(b.edificios)])) if (a.edificios[id] !== b.edificios[id]) cuadrados.add(capa.cuadradoDe((b.edificios[id] ?? a.edificios[id]).en));
  for (const id of new Set([...Object.keys(a.veredas ?? {}), ...Object.keys(b.veredas ?? {})])) if (a.veredas?.[id] !== b.veredas?.[id]) cuadrados.add(capa.cuadradoDe((b.veredas?.[id] ?? a.veredas![id]).en));
  const mudas = new Set([...Object.keys(a.edificios), ...Object.keys(b.edificios)].filter((id) => a.edificios[id]?.cambios.lugar !== b.edificios[id]?.cambios.lugar)); // dejan libre un lugar y tapan otro
  for (const id of mudas) for (const l of [a, b].map((e) => e.edificios[id]?.cambios.lugar)) if (l) for (const c of [marco(l.era).centro, marco(contornoMudado(l)).centro]) { arboles.push(c); if (l.plano !== undefined) for (const u of [-45, 0, 45]) for (const v of [-45, 0, 45]) cuadrados.add(capa.cuadradoDe([c[0] + u, c[1] + v])); }
  const cercadas = (e: Ediciones) => new Map((e.cercos ?? []).filter((c) => c.casa).map((c) => [c.casa!, c.en!])), CA = cercadas(a), CB = cercadas(b);
  for (const [x, y] of [[CA, CB], [CB, CA]]) for (const [id, en] of x) if (!y.has(id)) cuadrados.add(capa.cuadradoDe(en)); // aparece o desaparece el que venía del mapa
  for (const id of new Set([...A.keys(), ...B.keys()])) if (A.get(id) !== B.get(id)) for (const c of [A.get(id), B.get(id)]) {
    if (!c) continue;
    if (c.clase === 'arbol') { arboles.push(...[c.de, c.a?.en].filter((q): q is Lugar => !!q)); continue; }
    if (c.tipo === 'alcorque') for (const q of [c.de, c.a?.en]) if (q) for (const u of [-250, 0, 250]) for (const v of [-250, 0, 250]) cuadrados.add(capa.cuadradoDe([q[0] + u, q[1] + v])); // la vereda que corta puede ser del cuadrado de al lado
    if (c.a) cuadrados.add(capa.cuadradoDe(c.a.en));
    if (c.de) for (const u of [-TOLERANCIA, TOLERANCIA]) for (const v of [-TOLERANCIA, TOLERANCIA]) cuadrados.add(capa.cuadradoDe([c.de[0] + u, c.de[1] + v]));
  }
  const MA = new Set(a.marcas), MB = new Set(b.marcas); for (const m of [...MA, ...MB]) if (MA.has(m) !== MB.has(m)) { if (m.a) cuadrados.add(capa.cuadradoDe(m.a.en)); if (m.de) for (const u of [-40, 0, 40]) for (const v of [-40, 0, 40]) cuadrados.add(capa.cuadradoDe([m.de.en[0] + u, m.de.en[1] + v])); }
  const CP = new Set(a.casas), CQ = new Set(b.casas); // el suelo a nivel mueve lo que estaba apoyado
  for (const c of [...CP, ...CQ]) if (CP.has(c) !== CQ.has(c)) { arboles.push(c.en); for (const u of [-45, 0, 45]) for (const v of [-45, 0, 45]) cuadrados.add(capa.cuadradoDe([c.en[0] + u, c.en[1] + v])); }
  const VA = new Set(a.caminos), VB = new Set(b.caminos); // sobre un camino no hay árboles, y si corta la ladera se mueve lo que estaba apoyado
  for (const c of [...VA, ...VB]) if (VA.has(c) !== VB.has(c)) for (const [x, y] of curva(c, 30)) { arboles.push([x, y]); if (TIPOS_CAMINO[c.tipo].auto) for (const u of [-25, 25]) for (const v of [-25, 25]) cuadrados.add(capa.cuadradoDe([x + u, y + v])); }
  for (const id of new Set([...Object.keys(a.calles ?? {}), ...Object.keys(b.calles ?? {})])) { // la vereda y lo que tiene encima acompañan al cordón
    const [p, q] = [a.calles?.[id], b.calles?.[id]], c = (q ?? p)!; if (p === q || !p?.nodos && !q?.nodos && p?.vereda === q?.vereda && p?.veredaIzq === q?.veredaIzq && p?.veredaDer === q?.veredaDer && p?.corre === q?.corre && (p?.ancho ?? c.era.ancho) === (q?.ancho ?? c.era.ancho)) continue; const L = largo(c.puntos), n = Math.max(1, Math.ceil(L / 30));
    for (let i = 0; i <= n; i++) { const [x, y] = tramo(c.puntos, 0, Math.max(0.01, (L * i) / n)).at(-1)!; arboles.push([x, y]); for (const u of [-26, 26]) for (const v of [-26, 26]) for (const s of [0, 250]) for (const t of s ? [[-s, 0], [s, 0], [0, -s], [0, s]] : [[0, 0]]) cuadrados.add(capa.cuadradoDe([x + u + t[0], y + v + t[1]])); } // una vereda puede ser del cuadrado de al lado
  }
  for (const id of new Set([...Object.keys(a.cauces ?? {}), ...Object.keys(b.cauces ?? {})])) if (a.cauces?.[id] !== b.cauces?.[id]) for (const c of [a.cauces?.[id], b.cauces?.[id]]) if (c) campoDe(c).es.forEach((q, i, l) => { // el pasto y los árboles de la orilla
    if (i % 12 && i !== l.length - 1) return; const [x, y] = medioDe(q); arboles.push([x, y]); for (const u of [-30, 30]) for (const v of [-30, 30]) for (const [s, t] of [[0, 0], [-250, 0], [250, 0], [0, -250], [0, 250]]) cuadrados.add(capa.cuadradoDe([x + u + s, y + v + t]));
  });
  const RA = new Set(a.arroyos), RB = new Set(b.arroyos); for (const c of [...RA, ...RB]) if (RA.has(c) !== RB.has(c)) for (const [x, y] of curva(c, 25)) arboles.push([x, y]);
  return { cuadrados, arboles };
}
