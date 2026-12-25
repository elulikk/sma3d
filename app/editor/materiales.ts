import * as T from 'three';
import { PISO_CASA, type Cerco, type CambioEdificio, type Ediciones, type Lugar } from '../src/ediciones';
import { MEDIOS, aTinte, type CatalogoEdificios, type Edificio } from '../src/edificios';
import { CLASES, type TipoCerco } from '../src/cercos';
import { curva, type CaminoPropio, type TipoCamino } from '../src/caminoPropio';
import type { Casa } from '../src/casas';
import type { CatalogoVeredas } from '../src/centro';
import type { Blanco } from './elegir';
import { conCamino, conCasa, conCercos, conEdificio, conVereda } from './historia';
import { MATERIALES } from './nombres';
import { FOTO, conTipo } from './trazar';
import { TIPOS_CALLE, conCuadras, type Cuadra, type Medida } from './cuadras';
import type { TipoCalle } from '../src/callesCambiadas';

/*
 * Materiales para arrastrar al mapa: qué hay, a qué le cambia algo cada uno según dónde se suelta, y cómo se ve antes de soltarlo.
 * `aplicar` hace las cuentas sin tocar nada; la vista previa es el mapa mostrando ese resultado.
 */
export type Donde = 'pared' | 'techo' | 'vereda' | 'camino';
export interface Material { clave: string; nombre: string; donde: Donde; /** La foto, y cuántos metros abarca. */ foto?: string; metros?: number; dibujo?: string }
/** Lo que se está por poner. `color` vacío: el natural del material. */
export interface Brocha { m: Material; color: string }
export const COLORES = ['', '#f1eee6', '#d8c49a', '#c9a878', '#a68260', '#7a5236', '#5a3f2c', '#9c4a3a', '#5f7462', '#2f4a3a', '#3c4650', '#8d9296', '#2b2b2d'];
const BALDOSAS: Record<string, string> = { comun: 'Baldosa común', laja: 'Laja de piedra' }, PISOS: [TipoCamino, string][] = [['asfalto', 'Asfalto'], ['hormigon', 'Hormigón'], ['ripio', 'Ripio'], ['tierra', 'Tierra'], ['tablones', 'Tablones']];
const titulo = (s: string) => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Los grupos de muestras. Una baldosa nueva en veredas.json aparece sola. */
export function grupos(e: Pick<CatalogoEdificios, 'fotos'>, v: Pick<CatalogoVeredas, 'texturas'>, muros: readonly string[], techos: readonly string[]): [string, Material[]][] {
  const de = (l: readonly string[], donde: Donde) => l.map((clave): Material => { const f = e.fotos?.[clave]; return { clave, nombre: MATERIALES[clave] ?? titulo(clave), donde, ...(f ? { foto: `./texturas/edificios/${f.archivo}`, metros: f.metros[0] } : {}) }; });
  return [['Paredes', de(muros, 'pared')], ['Techos', de(techos, 'techo')], ['Veredas', Object.entries(v.texturas).map(([clave, t]) => ({ clave, nombre: BALDOSAS[clave] ?? titulo(clave), donde: 'vereda', foto: `./texturas/veredas/${t.archivo}`, metros: t.metros }))],
    ['Calles y caminos', PISOS.map(([clave, nombre]) => ({ clave, nombre, donde: 'camino', dibujo: FOTO[clave] }))]];
}
/** El color que hay que guardar para que se vea el pedido, o el natural del material. */
export const colorPara = ({ m, color }: Brocha) => color || (MEDIOS[m.clave] ?? '#ffffff');
/** El tinte de la muestra: lo que multiplica a la foto, como en el mapa. */
export function tinteDe({ m, color }: Brocha): string { if (!color || m.donde === 'vereda' || m.donde === 'camino') return '#ffffff'; const c = aTinte(new T.Color(color), m.clave); return `#${c.setRGB(Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b)).getHexString()}`; }

export type Parte = 'techo' | 'bajo' | 'arriba';
/** Lo que hay bajo el cursor. En un edificio, `e` es como está guardado (no la vista previa) y `parte`, dónde se apunta. */
export type Sitio = { b: Exclude<Blanco, { que: 'edificio' | 'propia' }> } | { b: Extract<Blanco, { que: 'propia' }>; parte: Parte } | { b: Extract<Blanco, { que: 'edificio' }>; parte: Parte; e: Edificio; en: Lugar; aMano: boolean } | { vereda: { id: string; en: Lugar } } | { calle: { c: Cuadra; m: Medida } };
export type Efecto = { ed: Ediciones; dice: string; /** Qué parte del edificio cambia: el techo, o las paredes de tal a cuál altura. */ zona?: 'techo' | [number, number] } | { no: string };
const CERCOS: Record<string, TipoCerco> = { madera: 'testeros', tablas: 'tablas', piedra: 'piedra', bola: 'piedra', revoque: 'revoque', chapa: 'chapa' };
const mide = (e: Edificio) => e.pisos * e.alto;

/** El color de una pared como se guarda: si era un tinte del catálogo, el que se ve. */
type Visto = (color: string, material: string, finales: string[] | undefined) => string;
/** Pone el material donde se apunta. Devuelve el estado nuevo y qué cambia, o por qué no se puede. */
export function aplicar(ed: Ediciones, q: Brocha, s: Sitio, visto: Visto, medios: (material: string) => string): Efecto {
  const { m } = q, color = colorPara(q), nombre = m.nombre.toLowerCase();
  if ('vereda' in s) return m.donde === 'vereda' ? { ed: conVereda(ed, s.vereda.id, s.vereda.en, m.clave), dice: `Vereda: ${nombre}` } : { no: 'Esto no va en una vereda.' };
  if ('calle' in s) { const { c, m: hoy } = s.calle; if (hoy.ruta) return { no: hoy.porque }; return Object.hasOwn(TIPOS_CALLE, m.clave) ? { ed: conCuadras(ed, [s.calle], { tipo: m.clave as TipoCalle }), dice: `${c.nombre || 'Calle'}: ${nombre}` } : { no: 'Las calles del mapa pueden ser de asfalto, hormigón o ripio.' }; }
  const { b } = s; if (m.donde === 'vereda') return { no: 'Las baldosas van en una vereda.' };
  if (b.que === 'camino') return m.donde === 'camino' ? { ed: conCamino(ed, conTipo(b.c, m.clave as TipoCamino)), dice: `Camino: ${nombre}` } : { no: 'Esto va en paredes y techos.' };
  if (m.donde === 'camino') return { no: 'Esto va en una calle o en un camino.' };
  if (b.que === 'cerco') {
    const tipo = CERCOS[m.clave]; if (!tipo) return { no: `No hay cercos de ${nombre}.` }; const k = CLASES[tipo], { alto } = b.c;
    return { ed: conCercos(ed, [{ ...b.c, tipo, alto: tipo === b.c.tipo || alto >= k.min && alto <= k.max ? alto : k.alto, color: q.color || k.colores[0] }]), dice: `Cerco: ${k.nombre.toLowerCase()}` };
  }
  if (b.que === 'casa') { // casi sin materiales: toma el color que tendría
    const c = q.color || medios(m.clave), techo = m.donde === 'techo'; return { ed: conEdificio(ed, b.c.id, enDeCasa(b.c), '', techo ? { color_techo: c } : { color: c }), dice: `Casa simple: el ${techo ? 'techo' : 'color de las paredes'} toma el tono, sin la textura` };
  }
  if (b.que !== 'propia' && b.que !== 'edificio' || !('parte' in s)) return { no: '' };
  // Un material que no va en esa parte cambia la otra: una tejuela soltada en la pared es para el techo
  const techo = m.clave === 'chapa' ? s.parte === 'techo' : m.donde === 'techo';
  if (b.que === 'propia') return { ed: conCasa(ed, { ...b.c, ...(techo ? { cubierta: m.clave, color_cubierta: color } : { muro: m.clave, color }) }), dice: `${techo ? 'Techo' : 'Paredes'}: ${nombre}`, zona: techo ? 'techo' : [0, Infinity] };
  if (!('e' in s)) return { no: '' }; const { e } = s; if (s.aMano || e.obra) return { no: 'Este edificio es un modelo hecho a mano: todavía no se le cambian los materiales.' };
  const pone = (c: CambioEdificio, dice: string, zona: 'techo' | [number, number]): Efecto => ({ ed: conEdificio(ed, e.id, s.en, e.nombre, c), dice: `${dice}: ${nombre}`, zona });
  if (techo) return pone({ techo: m.clave, color_techo: color }, 'Techo', 'techo');
  const suBajo = e.color_bajo ?? (e.bajo === e.muro ? e.color : '#ffffff'), igual = e.bajo === e.muro && suBajo === e.color, bajo: CambioEdificio = { planta_baja: m.clave, color_bajo: color };
  const vidrio = e.caras.includes(2) || e.bajo === 'vidriera' ? ' (la vidriera queda)' : '';
  if (e.pisos === 1) return pone({ muro: m.clave, color, ...bajo }, `Paredes${vidrio}`, [0, mide(e)]);
  if (s.parte === 'bajo') return pone(bajo, `Planta baja${vidrio}`, [0, e.alto]);
  const tope = mide(e) - (e.ultimo ? e.alto : 0); if (e.pisos === 2 && e.ultimo && !igual) return { no: 'El piso de arriba de este edificio tiene un material fijo. Probá en la planta baja.' };
  // La planta baja acompaña si se veía igual; si solo compartía el material, se la deja como estaba
  return pone({ muro: m.clave, color, ...(igual ? bajo : e.bajo === e.muro ? { planta_baja: e.bajo, color_bajo: visto(suBajo, e.bajo, e.finales) } : {}) }, igual ? 'Paredes' : 'Pisos de arriba', [igual ? 0 : e.alto, tope]);
}
export function enDeCasa(c: Casa): Lugar { const m = (o: number) => { const l = c.anillo.filter((_, i) => i % 2 === o); return Math.round((Math.min(...l) + Math.max(...l)) * 50) / 100; }; return [m(0), m(1)]; }
/** En qué parte pega el cursor. `toca`: pared o techo; `y`: altura del mundo. */
export const parteDe = (e: Pick<Edificio, 'piso' | 'alto'>, toca: 'pared' | 'techo', y: number): Parte => (toca === 'techo' ? 'techo' : y < e.piso + e.alto ? 'bajo' : 'arriba');

/** El borde de lo que va a cambiar, en pares de puntos. */
export function borde(e: Edificio, [ox, oy]: Lugar, zona: 'techo' | [number, number]): number[] {
  const v: number[] = [], alero = e.piso + mide(e);
  if (zona === 'techo') { // las aristas que tiene un solo triángulo: el contorno de cada agua entera
    const cuantas = new Map<string, [number, number[]]>(), r = (n: number) => Math.round(n * 50);
    for (let i = 0; i + 8 < e.tejado.length; i += 9) for (let k = 0; k < 3; k++) { const a = e.tejado.slice(i + k * 3, i + k * 3 + 3), j = (k + 1) % 3, b = e.tejado.slice(i + j * 3, i + j * 3 + 3), c = [a, b].map((p) => p.map(r).join()).sort().join(' '), y = cuantas.get(c); if (y) y[0]++; else cuantas.set(c, [1, [...a, ...b]]); }
    for (const [n, [a, b, c, d, f, g]] of cuantas.values()) if (n === 1) v.push(a + ox, c + alero + 0.12, -b - oy, d + ox, g + alero + 0.12, -f - oy); return v;
  }
  const y0 = e.piso + zona[0] + 0.05, y1 = Math.min(alero, e.piso + zona[1]) - 0.05;
  for (const r of e.anillos) for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, a = [r[i] + ox, -r[i + 1] - oy], b = [r[j] + ox, -r[j + 1] - oy]; for (const y of [y0, y1]) v.push(a[0], y, a[1], b[0], y, b[1]); v.push(a[0], y0, a[1], a[0], y1, a[1]); }
  return v;
}
export function bordeCasa(c: Casa): number[] { const v: number[] = [], a = c.anillo; for (let i = 0; i < a.length; i += 2) { const j = (i + 2) % a.length; for (const y of [c.piso, c.piso + Math.max(c.alto, PISO_CASA / 2)]) v.push(a[i], y, -a[i + 1], a[j], y, -a[j + 1]); v.push(a[i], c.piso, -a[i + 1], a[i], c.piso + c.alto, -a[i + 1]); } return v; }
type Suelo = (x: number, z: number) => number;
export function bordeCerco(c: Cerco, suelo: Suelo): number[] { const v: number[] = [], l = c.cerrado ? [...c.puntos, c.puntos[0]] : c.puntos; for (let i = 0; i + 1 < l.length; i++) for (const h of [0.05, c.alto]) for (const [x, y] of [l[i], l[i + 1]]) v.push(x, suelo(x, -y) + h, -y); return v; }
export function bordeCamino(c: CaminoPropio, suelo: Suelo): number[] {
  const l = curva(c), v: number[] = []; for (const s of [-1, 1]) { const p = l.map(([x, y, w], i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, X = x - ((b[1] - a[1]) / d) * s * w / 2, Y = y + ((b[0] - a[0]) / d) * s * w / 2; return [X, suelo(X, -Y) + 0.12, -Y]; }); for (let i = 0; i + 1 < p.length; i++) v.push(...p[i], ...p[i + 1]); } return v;
}
/** El contorno de unos triángulos (este, norte, altura), corridos al mundo. */
export function bordeVereda(t: readonly number[], [ox, oy]: Lugar): number[] {
  const cuantas = new Map<string, [number, number[]]>(), r = (n: number) => Math.round(n * 50);
  for (let i = 0; i + 8 < t.length; i += 9) for (let k = 0; k < 3; k++) { const a = t.slice(i + k * 3, i + k * 3 + 3), j = (k + 1) % 3, b = t.slice(i + j * 3, i + j * 3 + 3), c = [a, b].map((p) => p.map(r).join()).sort().join(' '), y = cuantas.get(c); if (y) y[0]++; else cuantas.set(c, [1, [...a, ...b]]); }
  return [...cuantas.values()].flatMap(([n, [a, b, c, d, f, g]]) => (n === 1 ? [a + ox, c + 0.06, -b - oy, d + ox, g + 0.06, -f - oy] : []));
}
/** «belgrano-entre-perito-moreno-y-roca-oeste» como se dice. */
export function nombreDeVereda(id: string): string {
  const m = /^(.+)-entre-(.+)-y-(.+)-(norte|sur|este|oeste|noreste|noroeste|sudeste|sudoeste|sureste|suroeste)$/.exec(id), lindo = (s: string) => s.split('-').map((p) => (/^(de|del|la|las|los|y)$/.test(p) ? p : p.replace(/^./, (c) => c.toUpperCase()))).join(' ');
  return m ? `${lindo(m[1])} entre ${lindo(m[2])} y ${lindo(m[3])}` : 'Vereda';
}
