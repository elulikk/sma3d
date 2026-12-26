import type { Ediciones } from './ediciones';
import { mudanzas } from './ediciones';
import { aMundo, contorno } from './propias';

/** Lo que el editor cambió y se nota en el mapa. `era`: el lugar que quedó vacío. `es`: el que se ocupó; con `color`, si se sabe el del techo. */
export interface Mancha { era: number[] | null; es: number[] | null; color?: string }
export function manchas(ed: Ediciones): Mancha[] { return [...mudanzas(ed), ...(ed.casas ?? []).map((c) => ({ era: null, es: contorno(c).flatMap(([u, v]) => aMundo(c, u, v)), color: c.color_cubierta }))]; }
