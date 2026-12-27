import { enFrenteDeLaPlaza } from './plazaSanMartin';
import { ARBOLES as COSTANERA } from './costaneraTraza';
import { ISLA, pelada } from './isla';

type P = [este: number, norte: number];

/** La isleta del cruce: centro, medio largo, medio ancho y rumbo. */
export const ISLETA = { en: [1584.6, 530.6] as P, a: 3.6, b: 1.6, rumbo: 157 };

/** Árboles de las fotos, a mano. Los planta ribera.ts, junto con los de la orilla. */
export const PLANTADOS: { en: P; alto: number; copa: number; tipo: string }[] = [
  { en: ISLETA.en, alto: 5.8, copa: 2, tipo: 'maiten' },
  { en: [1600.2, 532.4], alto: 15, copa: 4.4, tipo: 'coihue' }, { en: [1601.8, 544], alto: 13, copa: 4, tipo: 'coihue' }, { en: [1602.2, 521.5], alto: 16, copa: 4.2, tipo: 'coihue' },
  { en: [1588.2, 594], alto: 14, copa: 4.2, tipo: 'coihue' }, { en: [1602, 578.6], alto: 18.5, copa: 4.6, tipo: 'alamo' },
  { en: [1617, 588.5], alto: 14, copa: 4.8, tipo: 'coihue' }, { en: [1622, 584.5], alto: 15, copa: 5, tipo: 'coihue' }, { en: [1629, 590], alto: 14, copa: 4.6, tipo: 'lenga' }, { en: [1613.5, 582], alto: 12, copa: 4.4, tipo: 'coihue' },
  { en: [1529, 581], alto: 9, copa: 4.2, tipo: 'maiten' }, { en: [1524.8, 581.1], alto: 8.5, copa: 4.4, tipo: 'maiten' }, { en: [1514, 577], alto: 11, copa: 4.6, tipo: 'maiten' }, { en: [1536, 574], alto: 12, copa: 4.6, tipo: 'coihue' }, { en: [1522, 573], alto: 12, copa: 4.8, tipo: 'coihue' },
  // los dos caducos del frente de la galería del 970 de San Martín (galeria.ts) y el que asoma por Ohana
  { en: [394.5, 146.19], alto: 6.5, copa: 1.9, tipo: 'ornamental' }, { en: [372.44, 135.19], alto: 6, copa: 1.9, tipo: 'ornamental' }, { en: [413.94, 152.59], alto: 6, copa: 1.8, tipo: 'ornamental' },
  // los dos caducos de las veredas del BPN (bpn.ts): el de Obeid y el de Belgrano
  { en: [435.55, -99.71], alto: 8, copa: 2.6, tipo: 'ornamental' }, { en: [415.64, -93.5], alto: 8.5, copa: 2.7, tipo: 'ornamental' },
  // el cedro azulado de la esquina de la parroquia (los del costado van en drury.ts)
  { en: [183.14, 166.27], alto: 16, copa: 6.2, tipo: 'conifera' },
  // el segundo de los de copa liviana frente a Jumbo, sobre Elordi (jumbo.ts, TRONCOS)
  { en: [377.68, 294.12], alto: 9, copa: 2.9, tipo: 'ornamental' },
  // la costanera del Lácar: álamos, la playa de tierra y los cipreses de los ciervos (costaneraTraza.ts)
  ...COSTANERA,
  // las islas de la playa de La Anónima (anonima.ts, ISLAS)
  { en: [-280.85, 31.94], alto: 7, copa: 2.6, tipo: 'maiten' }, { en: [-274.68, 10.61], alto: 6, copa: 2.2, tipo: 'ciruelo' }, { en: [-262.79, 15.88], alto: 9, copa: 3, tipo: 'ornamental' }, { en: [-234.45, 28.44], alto: 5.5, copa: 1.9, tipo: 'maiten' }, { en: [-216.17, 36.54], alto: 6, copa: 2, tipo: 'ciruelo' },
  { en: [1573.4, 516], alto: 15, copa: 5.6, tipo: 'maiten' }, { en: [1567, 512], alto: 13, copa: 5, tipo: 'maiten' },
];

/** Orillas sin árboles, como se ven en las fotos: centro y radio. Ahí hay pasto alto y varas. */
export const CLAROS: [este: number, norte: number, radio: number][] = [[1467, 597, 15]];
export const enClaro = (x: number, y: number) => pelada(x, y) || enFrenteDeLaPlaza(x, y) || CLAROS.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r);

/**
 * Arboledas tupidas de las mismas fotos, que el mapa de copas no trae: el contorno, cada cuántos metros va un árbol, de qué alto a qué alto y las especies.
 * Dónde cae cada tronco lo sortea ribera.ts, lejos de casas, calles y agua.
 */
export const ARBOLEDAS: { borde: P[]; cada: number; alto: [number, number]; tipos: string[] }[] = [
  // La Islita: tupida hasta el canto; y el bosque que baja hasta su playa
  { borde: ISLA, cada: 4.6, alto: [8, 15], tipos: ['coihue', 'conifera', 'coihue', 'maiten', 'conifera', 'nire'] },
  { borde: [[-3775, 455], [-3768, 379], [-3748, 357], [-3690, 337], [-3668, 292], [-3640, 285], [-3600, 250], [-3570, 215], [-3570, 330], [-3660, 420], [-3700, 455]], cada: 7, alto: [10, 18], tipos: ['coihue', 'conifera', 'coihue', 'lenga', 'maiten'] },
  // detrás de la lona verde, hasta el arroyo Trabunco y el paseo
  { borde: [[1604, 565], [1609, 541], [1610, 528], [1607, 512], [1625, 503], [1662, 516], [1668, 575], [1640, 584], [1612, 574]], cada: 6, alto: [11, 18], tipos: ['coihue', 'coihue', 'maiten', 'lenga', 'maiten'] },
  // entre la bifurcación y el paseo: coihues de copa baja, con aire
  { borde: [[1611, 580], [1645, 586], [1660, 625], [1640, 606], [1615, 594]], cada: 7, alto: [11, 16], tipos: ['coihue', 'coihue', 'lenga', 'maiten'] },
  // la otra orilla, a lo largo de todo el arroyo: el muro verde que tapa la montaña
  { borde: [[1240, 645], [1300, 662], [1345, 640], [1375, 632], [1440, 624], [1520, 612], [1580, 617], [1625, 640], [1665, 690], [1640, 700], [1600, 660], [1520, 642], [1440, 652], [1375, 662], [1300, 690], [1240, 672]], cada: 6, alto: [12, 19], tipos: ['coihue', 'maiten', 'coihue', 'lenga', 'maiten', 'coihue'] },
  // el jardín al sur de Calbuco
  { borde: [[1456, 578], [1456, 566], [1578, 574], [1578, 579], [1500, 578]], cada: 6.5, alto: [9, 14], tipos: ['maiten', 'maiten', 'coihue', 'ciruelo'] },
  // el costado oeste de El Bosque
  { borde: [[1574, 580], [1576, 550], [1581, 550], [1582, 580]], cada: 5, alto: [7, 11], tipos: ['maiten', 'nire', 'ornamental'] },
  // al sur de la esquina, camino al puente de El Bosque
  { borde: [[1540, 517], [1569, 517], [1577, 517], [1580, 497], [1560, 494], [1535, 500]], cada: 7, alto: [11, 16], tipos: ['maiten', 'coihue', 'maiten'] },
];
