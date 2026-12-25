import type { Datos } from '../src/sueltos';

/*
 * El catálogo de objetos (texturas/props.json, contado en app/src/props.ts), leído para el editor: qué hay para poner y qué se le puede cambiar a cada
 * uno. Lo puesto se guarda con su modelo y todos sus datos, así que cambiar el catálogo no cambia lo que ya está en el mapa.
 */
export type Valor = string | number;
export type Parametro = { clave: string; nombre: string } & (
  | { tipo: 'numero'; min: number; max: number; paso: number; inicial: number } | { tipo: 'color'; /** null: no lleva, salvo que se elija uno. */ inicial: string | null }
  | { tipo: 'texto'; largo: number; inicial: string } | { tipo: 'opcion'; opciones: [valor: string, nombre: string][]; inicial: string });
/** `tipo`: el modelo, en MUEBLES. `datos`: los fijos, que lo distinguen de otros con el mismo modelo. */
export interface Prop { clave: string; tipo: string; nombre: string; categoria: string; enPared: boolean; datos: Datos; parametros: Parametro[] }

const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v), esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const esColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const titulo = (s: string) => s.replace(/[-_]/g, ' ').replace(/^./, (c) => c.toUpperCase()), palabra = (v: unknown, si: string) => (typeof v === 'string' && v.trim() ? v.trim() : si);

function parametro(clave: string, q: unknown): Parametro | null {
  if (!objeto(q)) return null; const base = { clave, nombre: palabra(q.nombre, titulo(clave)) }, i = q.inicial;
  switch (q.tipo) {
    case 'numero': { const { min, max } = q; if (!esNumero(min) || !esNumero(max) || !(max > min)) return null; return { ...base, tipo: 'numero', min, max, paso: esNumero(q.paso) && q.paso > 0 ? q.paso : 0.1, inicial: Math.min(max, Math.max(min, esNumero(i) ? i : min)) }; }
    case 'color': return { ...base, tipo: 'color', inicial: esColor(i) ? i : null };
    case 'texto': { const largo = esNumero(q.largo) ? Math.min(60, Math.max(1, Math.round(q.largo))) : 40; return { ...base, tipo: 'texto', largo, inicial: (typeof i === 'string' ? i : '').slice(0, largo) }; }
    case 'opcion': { const l = (Array.isArray(q.opciones) ? q.opciones : []).filter((o): o is [string, string] => Array.isArray(o) && typeof o[0] === 'string').map(([v, n]): [string, string] => [v, palabra(n, titulo(v))]); return l.length ? { ...base, tipo: 'opcion', opciones: l, inicial: l.some(([v]) => v === i) ? (i as string) : l[0][0] } : null; }
    default: return null;
  }
}

/** Lee el catálogo, por orden de categoría. Lo que está mal se saltea y se cuenta en `sin`, y lo demás sigue andando. `hay`: si este programa sabe dibujar ese modelo. */
export function leerCatalogo(x: unknown, hay: (tipo: string) => boolean): { props: Prop[]; sin: string[] } {
  const props: Prop[] = [], sin: string[] = []; if (!objeto(x) || !Array.isArray(x.props)) return { props, sin }; const orden = Array.isArray(x.categorias) ? x.categorias : [], vistos = new Set<string>();
  for (const q of x.props) {
    const clave = objeto(q) ? palabra(q.clave, '?') : '?'; if (!objeto(q) || typeof q.tipo !== 'string' || !hay(q.tipo) || vistos.has(clave)) { sin.push(clave); continue; } vistos.add(clave);
    props.push({ clave, tipo: q.tipo, nombre: palabra(q.nombre, titulo(clave)), categoria: palabra(q.categoria, 'Otros'), enPared: q.va === 'pared', datos: objeto(q.datos) ? (q.datos as Datos) : {}, parametros: objeto(q.parametros) ? Object.entries(q.parametros).map(([k, v]) => parametro(k, v)).filter((p): p is Parametro => !!p) : [] });
  }
  const puesto = (p: Prop) => { const i = orden.indexOf(p.categoria); return i < 0 ? orden.length : i; }; return { props: props.map((p, i) => [p, i] as const).sort(([a, i], [b, j]) => puesto(a) - puesto(b) || i - j).map(([p]) => p), sin };
}

/** Los datos con los que se pone: los fijos y todos sus parámetros con el valor de fábrica. */
export function deFabrica(p: Prop): Datos | undefined { const d = { ...p.datos, ...Object.fromEntries(p.parametros.filter((q) => q.inicial !== null).map((q) => [q.clave, q.inicial])) } as Datos; return Object.keys(d).length ? d : undefined; }
const de = (datos: Datos | undefined, k: string) => (datos as Record<string, unknown> | undefined)?.[k];
/** El valor de un parámetro en algo ya puesto; si no está o no sirve, el de fábrica. */
export function valorDe(q: Parametro, datos?: Datos): Valor | null { const v = de(datos, q.clave); return (q.tipo === 'color' ? esColor(v) : typeof v === typeof q.inicial) ? (v as Valor) : q.inicial; }
/** De qué ficha es algo ya puesto. Si varias comparten el modelo, la que tiene sus mismos datos fijos. */
export function fichaDe(props: readonly Prop[], tipo: string, datos?: Datos): Prop | undefined {
  const fijos = (p: Prop) => Object.entries(p.datos), l = props.filter((p) => p.tipo === tipo); return l.filter((p) => fijos(p).every(([k, v]) => de(datos, k) === v)).sort((a, b) => fijos(b).length - fijos(a).length)[0] ?? l[0];
}
