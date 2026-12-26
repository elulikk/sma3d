import { contorno, aMundo, type CasaPropia } from '../src/propias';
import type { Cerco, Cosa, Ediciones, Lugar, Puesta } from '../src/ediciones';
import type { CartelEsquina } from '../src/esquinas';
import type { Marca } from '../src/marcas';
import { contornoMudado, type Traslado } from '../src/mudanza';
import { cambiada } from './casar';
import { conArbol, conCartel, conCasa, conCercos, conCosa, conEdificio, conMarca, copiarPegados, llevarCasa, sinCartel, sinCasa, sinCerco, sinEdificio, sinMarca, sinPegado, type PieHallado } from './historia';
import type { Pisa } from './lote';
import { asentar, conLugar, debajo, decir, type Terreno } from './mudar';

/*
 * Varias cosas elegidas a la vez (Mayúsculas + clic): se mueven, se duplican y se borran juntas, en un solo paso del historial.
 * Lo que va con otra cosa del grupo (el cerco de una casa, lo pegado a su pared, la tierra de un árbol) no se corre dos veces.
 */
/** Un edificio como vino del mapa: lo que hace falta para apoyarlo en otro lado. */
export interface Vino { nombre: string; era: number[]; piso: number; fondo: number }
export type Miembro = { que: 'cosa'; base: Omit<Cosa, 'a'>; vino?: Puesta } | { que: 'esquina'; id: string; vino?: CartelEsquina } | { que: 'marca'; id: string; vino?: Marca } | { que: 'propia'; id: string } | { que: 'cerco'; id: string } | { que: 'pegado'; id: string } | { que: 'edificio'; id: string; en: Lugar; trae: Vino; copia?: true };
export interface Con { terreno: Terreno; pisa: Pisa; pie(en: Lugar): PieHallado | null; vereda(en: Lugar): number | null; repasa(c: Cerco, contorno?: number[]): Cerco; traia(casa: string): boolean; nuevoId(): string }
const r2 = (v: number) => Math.round(v * 100) / 100, corrido = ([x, y]: Lugar, [u, v]: Lugar): Lugar => [r2(x + u), r2(y + v)];

/** Quién es, para saber si ya está elegido. Lo que vino del mapa y no se tocó estrena id en cada clic: vale de dónde es. */
export function claveDe(m: Miembro): string {
  if (m.que === 'cosa') return m.base.de ? `cosa ${m.base.tipo} ${m.base.de}` : `cosa ${m.base.id}`; const de = m.que === 'esquina' ? m.vino?.de : m.que === 'marca' ? m.vino?.de?.en : undefined; return `${m.que} ${de ?? m.id}`;
}
/** Suma uno a los elegidos; si ya estaba, lo saca. */
export function alternar(l: readonly Miembro[], m: Miembro): Miembro[] { const k = claveDe(m), n = l.filter((q) => claveDe(q) !== k); return n.length < l.length ? n : [...l, m]; }

const puesta = (ed: Ediciones, m: Extract<Miembro, { que: 'cosa' }>): Puesta | null => { const c = ed.cosas.find((q) => q.id === m.base.id); return c ? c.a : m.vino ?? null; };
const cartel = (ed: Ediciones, m: Extract<Miembro, { que: 'esquina' }>) => ed.carteles?.find((q) => q.id === m.id) ?? m.vino, pintada = (ed: Ediciones, m: Extract<Miembro, { que: 'marca' }>) => ed.marcas?.find((q) => q.id === m.id) ?? m.vino;
const casa = (ed: Ediciones, id: string) => ed.casas?.find((q) => q.id === id), cerco = (ed: Ediciones, id: string) => ed.cercos?.find((q) => q.id === id && q.puntos.length), lugar = (ed: Ediciones, m: Extract<Miembro, { que: 'edificio' }>): Traslado => ed.edificios[m.id]?.cambios.lugar ?? { era: m.trae.era };
const enPares = (a: readonly number[]) => Array.from({ length: a.length / 2 }, (_, i): Lugar => [a[i * 2], a[i * 2 + 1]]), planta = (c: CasaPropia) => contorno(c).map((p) => aMundo(c, ...p) as Lugar);
/** Los puntos que ocupa ahora en el plano. Vacío si ya no está; lo pegado a una pared no tiene lugar propio. */
export function puntosDe(ed: Ediciones, m: Miembro): Lugar[] {
  if (m.que === 'cosa') { const a = puesta(ed, m); return a ? [a.en] : []; } if (m.que === 'esquina') { const a = cartel(ed, m)?.a; return a ? [a.en] : []; } if (m.que === 'marca') { const a = pintada(ed, m)?.a; return a ? [a.en] : []; }
  if (m.que === 'propia') { const c = casa(ed, m.id); return c ? planta(c) : []; } if (m.que === 'cerco') return cerco(ed, m.id)?.puntos ?? []; if (m.que === 'pegado') return [];
  return vive(ed, m) ? enPares(contornoMudado(lugar(ed, m))) : [];
}
/** Si sigue en el mapa: deshacer puede habérselo llevado. */
export function vive(ed: Ediciones, m: Miembro): boolean {
  if (m.que === 'edificio') { const q = ed.edificios[m.id]; return !q?.cambios.fuera && !(m.copia && !q); } return m.que === 'pegado' ? !!ed.pegados?.some((p) => p.id === m.id) : puntosDe(ed, m).length > 0;
}
/** El rectángulo que los contiene. */
export function cajaDe(ed: Ediciones, l: readonly Miembro[]): { medio: Lugar; ancho: number } | null {
  const p = l.flatMap((m) => puntosDe(ed, m)); if (!p.length) return null; const [a, b, c, d] = [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))]; return { medio: [r2((a + b) / 2), r2((c + d) / 2)], ancho: Math.hypot(b - a, d - c) };
}
/** Cuánto ocupan a lo largo de una dirección. */
export function largoEn(ed: Ediciones, l: readonly Miembro[], [u, v]: Lugar): number { const t = l.flatMap((m) => puntosDe(ed, m)).map(([x, y]) => x * u + y * v); return t.length ? Math.max(...t) - Math.min(...t) : 0; }

/** Los que se tratan aparte: sin los que ya van con otro del grupo. */
function propios(ed: Ediciones, l: readonly Miembro[]): Miembro[] {
  const casas = new Set(l.filter((m) => m.que === 'edificio' || m.que === 'propia').map((m) => (m as { id: string }).id)), arboles = l.flatMap((m) => (m.que === 'cosa' && m.base.clase === 'arbol' ? puntosDe(ed, m) : []));
  return l.filter((m) => {
    if (!vive(ed, m)) return false; if (m.que === 'cerco') return !casas.has(cerco(ed, m.id)?.casa ?? ''); if (m.que === 'pegado') return !casas.has(ed.pegados!.find((p) => p.id === m.id)!.casa);
    if (m.que === 'cosa' && m.base.tipo === 'alcorque') { const [x, y] = puntosDe(ed, m)[0]; return !arboles.some(([u, v]) => Math.hypot(u - x, v - y) < 0.6); } return true;
  });
}
const adentro = (a: readonly Lugar[], x: number, y: number) => { let si = false; for (let i = 0, j = a.length - 1; i < a.length; j = i++) if (a[i][1] > y !== a[j][1] > y && x < ((a[j][0] - a[i][0]) * (y - a[i][1])) / (a[j][1] - a[i][1]) + a[i][0]) si = !si; return si; };

/** Los corre a todos por igual. `copia`: los que estaban quedan y se pone uno igual de cada uno. `mal`: qué pisa algún edificio que antes no pisaba; ahí no conviene dejarlos. */
export function correrVarios(ed: Ediciones, l: readonly Miembro[], d: Lugar, con: Con, copia = false): { ed: Ediciones; l: Miembro[]; mal: string } {
  const suyos = propios(ed, l), huellas = suyos.flatMap((m) => (m.que === 'edificio' || m.que === 'propia' ? [puntosDe(ed, m)] : [])), sale: Miembro[] = [], mal = new Set<string>(), nuevas = new Map<string, string>(); let n = ed;
  const pisa: Pisa = copia ? con.pisa : (x, y) => { const q = con.pisa(x, y); return q === 'vecino' && huellas.some((h) => adentro(h, x, y)) ? '' : q; }; // entre ellos no se estorban
  const revisar = (antes: Lugar[], ahora: Lugar[]) => { const era = copia ? new Set<string>() : debajo(antes.flat(), pisa); for (const q of debajo(ahora.flat(), pisa)) if (!era.has(q)) mal.add(q); }, solo = suyos.length === 1;
  for (const m of suyos) {
    if (m.que === 'cosa') {
      const a = puesta(ed, m)!, en = corrido(a.en, d), { de: _, sigue: __, ...limpia } = m.base, base = copia ? { ...limpia, id: con.nuevoId() } : m.base, v = { ...a, en };
      n = base.clase === 'arbol' ? conArbol(n, base, v, copia ? null : a.en, copia ? null : con.pie(a.en), con.vereda(en)) : conCosa(n, base, v); sale.push(copia ? { que: 'cosa', base } : m);
    } else if (m.que === 'esquina') { const c = cartel(ed, m)!, a = { ...c.a!, en: corrido(c.a!.en, d) }, id = copia ? con.nuevoId() : c.id; n = conCartel(n, copia ? { id, a } : { ...c, a }); sale.push(copia ? { que: 'esquina', id } : m); }
    else if (m.que === 'marca') { const c = pintada(ed, m)!, a = { ...c.a!, en: corrido(c.a!.en, d) }, id = copia ? con.nuevoId() : c.id; n = conMarca(n, copia ? { id, tipo: c.tipo, a } : { ...c, a }); sale.push(copia ? { que: 'marca', id } : m); }
    else if (m.que === 'propia') {
      const c = casa(ed, m.id)!, q = cambiada(c, { en: corrido(c.en, d) }, con.terreno.natural); revisar(planta(c), planta(q)); if (!copia) { n = llevarCasa(n, q, solo ? con.repasa : undefined); sale.push(m); continue; }
      const id = con.nuevoId(); nuevas.set(c.id, id); n = copiarPegados(conCasa(n, { ...q, id }), c.id, id, q.en, con.nuevoId); sale.push({ que: 'propia', id });
    } else if (m.que === 'edificio') {
      const t = lugar(ed, m), [x, y] = t.corre ?? [0, 0], q = asentar({ ...t, corre: [x + d[0], y + d[1]] }, m.trae, con.terreno); revisar(enPares(contornoMudado(t)), enPares(contornoMudado(q))); if (!copia) { n = conLugar(n, m.id, m.en, m.trae.nombre, q, solo ? con.repasa : undefined); sale.push(m); continue; }
      const ficha = ed.edificios[m.id], de = ficha?.copia ?? m.id, id = `${de}c${con.nuevoId().slice(0, 4)}`, en = ficha?.en ?? m.en; nuevas.set(m.id, id); n = copiarPegados({ ...n, edificios: { ...n.edificios, [id]: { en, ...(m.trae.nombre ? { nombre: m.trae.nombre } : {}), copia: de, cambios: { ...ficha?.cambios, lugar: q } } } }, m.id, id, en, con.nuevoId); sale.push({ que: 'edificio', id, en, trae: m.trae, copia: true });
    } else if (m.que === 'cerco') { const c = cerco(ed, m.id)!, puntos = c.puntos.map((p) => corrido(p, d)), { casa: _, en: __, ...libre } = c, q: Cerco = copia ? { ...libre, id: con.nuevoId(), puntos } : { ...c, puntos }; n = conCercos(n, [solo ? con.repasa(q) : q]); sale.push({ que: 'cerco', id: q.id }); }
    else if (!copia) sale.push(m); // lo pegado a una pared no se corre: va con su edificio
  }
  for (const m of l) { // lo que va con otro sigue elegido
    if (!copia) { if (!suyos.includes(m) && vive(n, m)) sale.push(m); continue; } const c = m.que === 'cerco' && cerco(ed, m.id), id = c && c.casa ? nuevas.get(c.casa) : undefined; if (!c || !id) continue;
    const q: Cerco = { ...c, id: con.nuevoId(), casa: id, puntos: c.puntos.map((p) => corrido(p, d)), ...(c.en ? { en: corrido(c.en, d) } : {}) }; n = conCercos(n, [q]); sale.push({ que: 'cerco', id: q.id });
  }
  return { ed: n, l: sale, mal: decir(mal) };
}

/** Los borra a todos. Lo que vino del mapa queda anotado como borrado, y se puede traer de vuelta desde Cambios. */
export function borrarVarios(ed: Ediciones, l: readonly Miembro[], con: Con): Ediciones {
  let n = ed;
  for (const m of propios(ed, l)) {
    if (m.que === 'cosa') { const { en } = puesta(ed, m)!; n = m.base.clase === 'arbol' ? conArbol(n, m.base, null, en, con.pie(en), null) : conCosa(n, m.base, null); }
    else if (m.que === 'esquina') { const c = cartel(ed, m)!; n = c.de ? conCartel(n, { ...c, a: null }) : sinCartel(n, c.id); } else if (m.que === 'marca') { const c = pintada(ed, m)!; n = c.de ? conMarca(n, { ...c, a: null }) : sinMarca(n, c.id); }
    else if (m.que === 'propia') n = sinCasa(n, m.id); else if (m.que === 'pegado') n = sinPegado(n, m.id);
    else if (m.que === 'cerco') { const c = cerco(ed, m.id)!; if (c.casa && con.traia(c.casa)) { const { porton: _, sin: __, huecos: ___, ...q } = c; n = conCercos(n, [{ ...q, puntos: [] }]); } else n = sinCerco(n, m.id); }
    else { const suyo = ed.cercos?.find((c) => c.casa === m.id && c.puntos.length); n = ed.edificios[m.id]?.copia ? sinEdificio(n, m.id) : conEdificio(n, m.id, m.en, m.trae.nombre, { lugar: lugar(ed, m), fuera: true }); if (suyo) n = sinCerco(n, suyo.id); }
  }
  return n;
}
