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
  { en: [1573.4, 516], alto: 15, copa: 5.6, tipo: 'maiten' }, { en: [1567, 512], alto: 13, copa: 5, tipo: 'maiten' },
];

/** Orillas sin árboles, como se ven en las fotos: centro y radio. Ahí hay pasto alto y varas. */
export const CLAROS: [este: number, norte: number, radio: number][] = [[1467, 597, 15]];
export const enClaro = (x: number, y: number) => CLAROS.some(([cx, cy, r]) => Math.hypot(x - cx, y - cy) < r);
