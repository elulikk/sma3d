import { COSAS, esDeObra } from './costaneraCosas';
import { COSAS_PLAZA } from './plazaSanMartin';
import type { Datos } from './sueltos';
import type { DatosChunk } from './chunks';
import type { Puesto } from './muebles';

/*
 * Lo suelto que acompaña a los edificios modelados a mano, a la plaza San Martín y a la Costanera: tachos, contenedores, bancos, macetas, faroles…
 * Antes iba dibujado dentro de cada obra (o lo agregaba solo el juego) y el editor no lo podía tocar. Acá son objetos como los de cualquier cuadrado:
 * se suman al bajarlo, en el juego y en el editor, y desde ahí se eligen, se mueven, se borran y se duplican.
 */
/** `h`: metros sobre el terreno, para lo que va sobre la vereda propia de su obra. */
interface Suelto { tipo: string; en: [number, number]; giro: number; datos?: Datos; h?: number }

/** Lugar de una obra: el mismo `en` y `frente` de su archivo (ver singulares.ts). Lo de adentro va en sus metros: x, z y el giro. */
function obra(este: number, norte: number, frente: number, h: number, lista: [tipo: string, x: number, z: number, giro?: number, datos?: Datos, h?: number][]): Suelto[] {
  const g = Math.PI - (frente * Math.PI) / 180, c = Math.cos(g), s = Math.sin(g);
  return lista.map(([tipo, x, z, giro = 0, datos, alto = h]) => ({ tipo, en: [este + x * c + z * s, norte + x * s - z * c], giro: g + giro, datos, h: alto }));
}
const CUARTO = Math.PI / 2, seto = (largo: number): Datos => ({ largo, ancho: 0.75, alto: 0.6, color: '#3f4e24' });
const OBRAS: Suelto[] = [
  ...obra(385, 144, 157, 0.17, [ // la galería
    ['pizarra', -7.4, -0.7, Math.PI], ['cantero-calle', -2.8, -10.5, 0, { con: 'arbustos', largo: 3 }], ['maceton', -0.9, -13.7], ['maceton', 8.4, -13.7],
    ['banco', -2.6, 0, Math.PI], ['banco', -2.6, -6.5, Math.PI], ['bolardo', 4.6, 4.2, 0, { color: '#2b2d2f' }], ['contenedor', 6.4, 5.15, 0, { color: '#2f9a48' }, 0.12],
  ]),
  ...obra(490.74, 51.86, 157.3, 0, [['contenedor', -1.3, -12.5, CUARTO, { color: '#3a4440' }]]), // Elordi
  ...obra(425.13, 295.77, 157, 0, [['contenedor', 13.4, 3.15, 0, { color: '#3f7a4a' }]]), // Vía Bon
  ...obra(423.71, -102.02, 157, 0.17, [ // el BPN
    ['camion-blindado', 20.6, -2.6, CUARTO, { texto: 'BPN' }], ['camioneta', 23.55, -2.9, CUARTO, { texto: 'BPN' }],
    ['ligustro', 12, 2.95, 0, seto(4.2)], ['ligustro', -4.2, -9.4, CUARTO, seto(4)], ['ligustro', -4.2, -16.4, CUARTO, seto(3.4)], ['ligustro', -4.2, -23.4, CUARTO, seto(3)],
    ['tacho', -4, -12.2, 0, { color: '#222426' }],
  ]),
  ...obra(223.6, 309.4, 66.4, 0.17, [ // la comisaría
    ['abeto', -21.6, 2.3, 0, { alto: 10.5 }], ['mastil', 5.2, 2.2, 0, { alto: 11 }], ['ermita', -6.3, 2.4],
    ...[[0.9, 2.9], [-10.3, 2.6], [-16.2, 2.6], [3.2, -6], [3.4, -12.5], [3.6, -21]].map(([x, z]): [string, number, number] => ['farol-jardin', x, z]),
  ]),
  ...obra(294.24, 218.46, 337, 0.15, [['tacho', -8.4, 4.5, 0, { color: '#2b2e31' }]]), // Gendarmería
  ...obra(305.5, -163.4, 157.7, 0, [['tacho', -29, -7, 0, { color: '#222426' }]]), // la escuela
  ...obra(371.96, 297.99, 67, 0.17, [['bicicleta', 19.15, 4.3]]), // Caso
  ...obra(438, 158, 157, 0.17, [[-5.7, -15.2, 4.2], [-5.8, -17.3, 3.4], [-5.6, -13.9, 2.6]].map(([x, z, alto]): [string, number, number, number, Datos] => ['cordilina', x, z, z, { alto }])), // Spirit
  ...obra(565.68, 201.23, 337.3, 0.17, [['maceta-pastos', -0.25, 2.25], ['maceta-pastos', 5, -4.3]]), // el Bunker
  ...obra(-444.2, -375.8, 4.4, 0.17, [['poste-reflector', -3, 20.14], ['poste-reflector', 12, 12.7], ['poste-reflector', 17, -12.33, Math.PI]]), // La Vieja Deli
];

/** La Costanera y la plaza San Martín ya vienen en metros del mundo. */
const TODOS: Suelto[] = [
  ...OBRAS,
  ...COSAS.filter((c) => !esDeObra(c)).map((c): Suelto => ({ tipo: c.tipo, en: c.en, giro: (-c.rumbo * Math.PI) / 180, datos: c.datos as Datos | undefined, h: 0.06 })),
  ...COSAS_PLAZA.filter((c) => c.clase === 'objeto').map((c): Suelto => ({ tipo: c.tipo, en: c.a!.en, giro: c.a!.giro, datos: c.a!.datos })),
];

const redondo = (v: number) => Math.round(v * 100) / 100;
/** El cuadrado con lo suyo sumado a los muebles. `escalon`: cuánto sube la vereda del mapa en un punto (x, z). Los demás vuelven como vinieron. */
/** Los tipos de pieza de los lugares hechos a mano. */
export const DE_OBRA: ReadonlySet<string> = new Set(TODOS.map((p) => p.tipo));
export function conObra(d: DatosChunk, lado: number, escalon: (x: number, z: number) => number): DatosChunk {
  const [ox, oy] = d.origen, suyos = TODOS.filter(({ en: [e, n] }) => e >= ox && e < ox + lado && n <= oy && n > oy - lado); if (!suyos.length) return d;
  const puestos: Record<string, Puesto[]> = { ...d.puestos };
  for (const { tipo, en: [e, n], giro, datos, h } of suyos) {
    const sube = h === undefined ? 0 : redondo(h - escalon(e, -n)), todos = Math.abs(sube) > 0.03 ? { ...datos, sube } : datos;
    puestos[tipo] = [...(puestos[tipo] ?? []), [redondo(e - ox), redondo(n - oy), Math.round(giro * 1000) / 1000, 1, ...(todos ? [todos] : [])] as unknown as Puesto];
  }
  return { ...d, puestos };
}
