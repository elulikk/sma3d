import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** `formato`: el del mapa que hay en esa carpeta, o el que entiende este programa. `piezas`: lo que el editor lee sí o sí, y sus claves. */
export interface FormatoMapa { formato: number; piezas: Record<string, string[]> }
/** De dónde se lee el mapa: la copia que preparó el lanzador, o la carpeta del proyecto si no hay o si este programa no la entiende. */
export function carpetaDelMapa(proyecto: string, copia: string | undefined, mio: FormatoMapa): string {
  if (!copia || copia === 'proyecto') return proyecto; try { return JSON.parse(readFileSync(join(copia, 'editor/mapa.json'), 'utf-8')).formato === mio.formato && existsSync(join(copia, 'app/public/datos/mundo.json')) ? copia : proyecto; } catch { return proyecto; }
}
/** Si el editor quedó mirando la carpeta del proyecto sin que nadie lo pidiera. `icono`: lo abrió el lanzador, y no alguien con Vite directo. */
export const sinCopia = (deMapa: string, proyecto: string, pedido: string | undefined, icono: boolean) => icono && deMapa === proyecto && pedido !== 'proyecto';
/**
 * Dice si este programa puede abrir el mapa del proyecto. Van por separado: el programa se actualiza solo y el mapa sale de la carpeta donde se
 * trabaja. Vacío si está todo bien; si no, qué pasa y qué hacer.
 */
export function revisarMapa(proyecto: string, mio: FormatoMapa): string {
  let hay = mio.formato; const suyo = join(proyecto, 'editor/mapa.json');
  if (existsSync(suyo)) try { hay = JSON.parse(readFileSync(suyo, 'utf-8')).formato; } catch { return `No se pudo leer ${suyo}.`; }
  if (hay > mio.formato) return 'El mapa de la carpeta del proyecto es más nuevo que este editor. Actualizá el editor para abrirlo.';
  if (hay < mio.formato) return 'El mapa de la carpeta del proyecto es más viejo que este editor. Hay que traer los últimos cambios a esa carpeta.';
  for (const [f, claves] of Object.entries(mio.piezas)) {
    const ruta = join(proyecto, 'app/public', f); if (!existsSync(ruta)) return `Falta ${f} en el mapa de ${proyecto}.`; if (!claves.length) continue;
    let d: Record<string, unknown>; try { d = JSON.parse(readFileSync(ruta, 'utf-8')); } catch { return `${f} está incompleto o roto en ${proyecto}.`; }
    const falta = claves.filter((c) => !(c in d)); if (falta.length) return `Este editor no entiende ${f}: le falta ${falta.join(', ')}.`;
  }
  return '';
}
