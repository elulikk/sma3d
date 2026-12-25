import type { Datos } from './sueltos';

/*
 * El catálogo de props (texturas/props.json): todo objeto suelto que se puede poner en el pueblo. Lo leen el juego, el editor y los scripts
 * (herramientas/props.py). Un prop es un modelo (`tipo`, en MUEBLES) con sus datos de fábrica: dos props pueden compartir modelo.
 */

export type Clave = keyof Datos;
export type Parametro = { nombre: string } & (
  | { tipo: 'color'; inicial: string | null }        // null: no va, salvo que se elija uno (el segundo color de un toldo)
  | { tipo: 'numero'; inicial: number; min: number; max: number; paso: number }        // metros, salvo que el nombre diga otra cosa
  | { tipo: 'texto'; inicial: string; largo: number }        // `|` corta el renglón; solo letras y espacios
  | { tipo: 'opcion'; inicial: string; opciones: [valor: string, nombre: string][] });
export interface Prop {
  clave: string; nombre: string; categoria: string;
  /** El modelo, en MUEBLES, y los datos con los que sale. */
  tipo: string; datos?: Datos;
  /** `pared`: va contra una pared, que queda en su espalda. */
  va: 'suelo' | 'pared';
  /** Metros, tal como sale. */
  medidas: { ancho: number; alto: number; hondo: number };
  parametros: Partial<Record<Clave, Parametro>>;
  origen: { autor: string; licencia: string; url?: string; nota?: string };
  /** El primer edificio que lo usó. */
  primero: string;
}
export interface Catalogo { version: 1; categorias: string[]; props: Prop[] }

let por = new Map<string, Prop>();
export function usarCatalogo(c: Catalogo) { por = new Map(c.props.map((p) => [p.clave, p])); }
/** De lo que dice un puesto (la clave de un prop o, como hasta ahora, un modelo) al modelo y sus datos. */
export function resolver(que: string, datos?: Datos): { tipo: string; datos?: Datos } {
  const p = por.get(que); if (!p) return { tipo: que, datos };
  return { tipo: p.tipo, datos: p.datos || datos ? { ...p.datos, ...datos } : undefined };
}
