import * as T from 'three';
import type { Capa3 } from '../src/ediciones';
import { juntasDe } from '../src/muebles';
import { DE_PATIO } from '../src/patio';
import { deFabrica, type Prop } from './catalogo';
import { llano } from './buscar';
import { conColor, materialDe } from '../src/piezas';
import type { Datos } from '../src/sueltos';
import { TIPOS_MARCA, type TipoMarca } from '../src/marcas';

/** Algo que se puede agregar. Los objetos llevan `capa`; los árboles, alto y copa de ejemplar corriente. */
export interface Planta { nombre: string; tipo: string; clase: 'objeto' | 'arbol' | 'pared' | 'marca'; capa?: Capa3; datos?: Datos; alto?: number; copa?: number }
const o = (nombre: string, tipo: string, datos?: Datos, capa: Capa3 = 'puestos'): Planta => ({ nombre, tipo, clase: 'objeto', capa, ...(datos ? { datos } : {}) });

export const OBJETOS: [grupo: string, cosas: Planta[]][] = [
  ['Para sentarse y tirar', [o('Banco', 'banco'), o('Banco de tronco', 'tronco-banco', { largo: 2.4 }), o('Cesto de plaza', 'cesto'), o('Tacho negro', 'tacho', { color: '#1b1d1f' }), o('Tacho de tablas', 'tacho', { tablas: true, color: '#9a6a3c', alto: 0.55, ancho: 0.4 }), o('Tacho verde grande', 'tacho', { color: '#2f5a34', alto: 1.05, ancho: 0.72 })]],
  ['Luces', [o('Farol', 'farol'), o('Farola alta', 'farola'), o('Poste de madera', 'poste', { madera: true }, 'calle'), o('Poste de hormigón', 'poste', { madera: false }, 'calle')]],
  ['Carteles', [o('Cartel de madera', 'cartel-madera', { color: '#8a5a33', texto: 'Cartel', ancho: 1.9, alto: 0.72, base: 0.55 }), o('Cartel de madera bajo', 'cartel-madera', { color: '#4a2f1e', ancho: 1.3, alto: 0.5, base: 0.25 }), o('Cartel con poste', 'cartel-poste', { color: '#2f5d8f', marco: '#c57f36', fondo: '#eef0ec', banda: '#2f5d8f' }),
    o('Cartel con poste azul', 'cartel-poste', { color: '#8a9096', fondo: '#245a96', banda: '#1b477a', letra: '#eef0ec' }), o('Señal baja amarilla', 'poste-bajo', { color: '#dcab1f', fondo: '#eef0ec', banda: '#2f7a46' }), o('Señal baja roja', 'poste-bajo', { color: '#b3261c', alto: 0.62 }), o('Parada de colectivo', 'parada'), o('Panel', 'panel'), o('Cartel de Parques', 'cartel-parque')]],
  ['Plantas y canteros', [o('Cantero con arbustos', 'cantero-calle', { con: 'arbustos' }), o('Cantero con rosas', 'cantero-calle', { con: 'rosas' }), o('Cantero con pasto', 'cantero-calle', { con: 'pasto' }), o('Cantero redondo', 'cantero'), o('Macetón', 'maceton', { color: '#a8603a', ancho: 0.6 }), o('Arbusto', 'arbusto'), o('Piedra', 'piedra'), o('Murete', 'murete', { color: '#968d80', largo: 2 })]],
  ['Plaza y feria', [o('Puesto de feria rojo', 'puesto-feria'), o('Puesto de feria azul', 'puesto-feria-2'), o('Fuente', 'fuente'), o('Monolito', 'monolito'), o('Monumento', 'monumento'), o('Monumento de la esquina', 'monumento-esquina'), o('Gabinete', 'gabinete', { color: '#e2e1db' }), o('Cordón amarillo', 'cordon-amarillo', { color: '#d9b02a', largo: 0.38 }, 'calle')]],
];
type Grupo = [grupo: string, cosas: Planta[]];
/** Lo del catálogo, por categoría. */
export function deProps(props: readonly Prop[]): Grupo[] {
  const g = new Map<string, Planta[]>(); for (const p of props) { const datos = deFabrica(p), q: Planta = { nombre: p.nombre, tipo: p.tipo, ...(p.enPared ? { clase: 'pared' } : { clase: 'objeto', capa: DE_PATIO.has(p.tipo) ? 'calle' : 'puestos' }), ...(datos ? { datos } : {}) }, l = g.get(p.categoria); l ? l.push(q) : g.set(p.categoria, [q]); }
  return [...g];
}
/** Suma lo del catálogo a lo de siempre: en su grupo si ya existe. Lo que ya está en el catálogo, con el mismo nombre o el mismo modelo, no se repite. */
export function juntar(fijos: readonly Grupo[], nuevos: readonly Grupo[]): Grupo[] {
  const modelo = (p: Planta) => `${p.tipo} ${p.datos?.con ?? ''}`, ya = new Set(nuevos.flatMap(([, l]) => l.flatMap((p) => [llano(p.nombre), modelo(p)]))), r: Grupo[] = fijos.map(([g, l]) => [g, l.filter((p) => !ya.has(llano(p.nombre)) && !ya.has(modelo(p)))]);
  for (const [g, l] of nuevos) { const q = r.find(([n]) => llano(n) === llano(g)); if (q) q[1].push(...l); else r.push([g, [...l]]); } return r.filter(([, l]) => l.length);
}
/** Los grupos con lo que tiene todas las palabras, en su nombre o en el del grupo. */
export function filtrar<P extends { nombre: string }>(grupos: readonly [string, P[]][], texto: string, solo = ''): [string, P[]][] {
  const t = llano(texto).split(' ').filter(Boolean); return grupos.filter(([g]) => !solo || g === solo).map(([g, l]): [string, P[]] => [g, l.filter((p) => { const c = llano(`${p.nombre} ${g}`); return t.every((q) => c.includes(q)); })]).filter(([, l]) => l.length);
}
/** Lo que se pinta en la calle, con su dibujito. */
export const MARCAS: (Planta & { tipo: TipoMarca; dibujo: string })[] = (Object.keys(TIPOS_MARCA) as TipoMarca[]).map((tipo) => ({ tipo, nombre: TIPOS_MARCA[tipo].nombre, clase: 'marca', dibujo: `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M2 4h44v40H2z" fill="#4c5356"/><path d="${{ senda: 'M6 12h4v24H6zM14 12h4v24h-4zM22 12h4v24h-4zM30 12h4v24h-4zM38 12h4v24h-4z', frenado: 'M6 21h36v6H6z', linea: 'M22.5 4h3v40h-3z', cortada: 'M22.5 6h3v9h-3zM22.5 20h3v9h-3zM22.5 34h3v9h-3z' }[tipo]}" fill="#e2e1da"/></svg>` }));
/** Alto y radio de copa, en metros, de un ejemplar corriente del pueblo. */
const PORTE: Record<string, [number, number]> = { lenga: [14, 3.5], coihue: [16, 4.5], nire: [5, 2], pino: [15, 3], ornamental: [8, 2.75], alamo: [16, 1.75], conifera: [10, 2.5], araucaria: [14, 3.5], maiten: [8, 3], ciruelo: [7, 2.25], abedul: [11, 2.75] };
export const deArbolado = (l: { tipo: string; nombre: string }[]): Planta[] => l.map(({ tipo, nombre }) => { const [alto, copa] = PORTE[tipo] ?? [9, 2.5]; return { nombre, tipo, clase: 'arbol', alto, copa }; });

/** Dibujito de un árbol: la silueta de su especie con su verde. */
export function silueta(tipo: string, color: string): string {
  const copa: Record<string, string> = { pino: '<path d="M24 4 38 36H10z"/>', conifera: '<path d="M24 6C31 14 35 26 34 37H14C13 26 17 14 24 6z"/>', alamo: '<ellipse cx="24" cy="21" rx="7" ry="17"/>', abedul: '<ellipse cx="24" cy="19" rx="11" ry="15"/>', araucaria: '<path d="M5 17C12 5 36 5 43 17 36 21 12 21 5 17z"/><path d="M13 25C18 20 30 20 35 25 30 28 18 28 13 25z"/>', nire: '<circle cx="17" cy="25" r="9"/><circle cx="30" cy="22" r="11"/>', coihue: '<ellipse cx="24" cy="12" rx="13" ry="7"/><ellipse cx="17" cy="21" rx="11" ry="6"/><ellipse cx="31" cy="27" rx="11" ry="6"/>' };
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M22.5 18h3v27h-3z" fill="#7a5a44"/><g fill="${/^#[0-9a-f]{6}$/i.test(color) ? color : '#667a3e'}">${copa[tipo] ?? '<circle cx="24" cy="19" r="14"/>'}</g></svg>`;
}

/** Una foto chica de cada objeto. La placa de más se devuelve al terminar. El que no se puede dibujar queda sin foto. */
export function retratar(cosas: Planta[], lado = 96): Map<Planta, string> {
  const fotos = new Map<Planta, string>(), render = new T.WebGLRenderer({ antialias: true, alpha: true }), escena = new T.Scene(), camara = new T.PerspectiveCamera(24, 1, 0.05, 200), sol = new T.DirectionalLight(0xfff2dc, 2.6), nada = new T.Texture();
  render.setSize(lado, lado, false); sol.position.set(-3, 5, -4); escena.add(sol, new T.HemisphereLight(0xdfeaf2, 0x6b6250, 1.9));
  try {
    for (const c of cosas) {
      const g = new T.Group(), sueltos: { dispose(): void }[] = [];
      const juntas = juntasDe(c.tipo, c.datos); if (!juntas.length) continue;
      for (const [m, forma] of juntas) {
        const pinta = new T.MeshLambertMaterial({ color: m === 'granito' ? 0x8f8c86 : (materialDe(m, nada) as T.MeshLambertMaterial).color, vertexColors: conColor(m), flatShading: true, side: T.DoubleSide }); g.add(new T.Mesh(forma, pinta)); sueltos.push(pinta);
      }
      const e = new T.Box3().setFromObject(g).getBoundingSphere(new T.Sphere()), lejos = (e.radius * 1.02) / Math.sin(T.MathUtils.degToRad(12));
      camara.position.copy(e.center).add(new T.Vector3(-0.55, 0.42, -0.85).normalize().multiplyScalar(lejos)); camara.near = lejos / 50; camara.far = lejos * 3; camara.updateProjectionMatrix(); camara.lookAt(e.center);
      escena.add(g); render.render(escena, camara); fotos.set(c, render.domElement.toDataURL('image/png')); escena.remove(g); for (const s of sueltos) s.dispose();
    }
  } finally { render.dispose(); render.forceContextLoss(); }
  return fotos;
}
