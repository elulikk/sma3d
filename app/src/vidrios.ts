import type { Material } from 'three';

/** Materiales con ventanas o vidrieras. El reflejo se compila con el material (ver VIDRIO en render.ts): apagado no deja ni una cuenta. */
const vidrios = new Set<Material>(); let reflejan = false;
const poner = (m: Material) => { m.defines ??= {}; if (reflejan) m.defines.VIDRIO = ''; else delete m.defines.VIDRIO; m.needsUpdate = true; };
export function darVidrio(m: Material) { vidrios.add(m); poner(m); }
export function usarVidrios(si: boolean) { if (si !== reflejan) { reflejan = si; vidrios.forEach(poner); } }
/** Para la copia de un material: si el original tiene vidrios, ella también. */
export function copiarVidrio(de: Material, a: Material) { if (vidrios.has(de)) darVidrio(a); }
