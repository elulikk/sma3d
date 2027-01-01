import type { Superficie } from './calzada';

/*
 * Los vehículos, uno por ficha. Para sumar otro: se agrega su ficha acá y su modelo en texturas/auto; la física (auto.ts), el dibujo y la cámara (autoVista.ts),
 * el sonido y el tablero leen todo de la ficha. Sirve para lo que apoya en cuatro puntos; algo que flote o vuele necesita su propia física.
 */
export interface Vehiculo {
  id: string; nombre: string;
  /** Metros: ejes delante y detrás del centro, media trocha, radio de rueda, medio ancho y puntas. */
  medidas: { delante: number; detras: number; trocha: number; rueda: number; ancho: number; punta: number; cola: number };
  /** Kilos, y cuánto cuesta hacerlo girar, cabecear y rolar. `alto`: del centro de masa, en metros. */ masa: number; gira: number; cabecea: number; rola: number; alto: number;
  /** `tope`: cuánto se aprieta antes de tocar fondo, en metros. */ suspension: { resorte: number; amortigua: number; tope: number };
  /** Solo lo que se aparte de lo común (AGARRE, en auto.ts). */ agarre?: Partial<Record<Superficie, number>>;
  /** `cambios`: relación total de cada uno. `adelante`: qué parte de la fuerza va a las ruedas de adelante (0 trasera, 1 delantera). `reversa`: tope en m/s. */
  motor: { par: number; corte: number; ralenti: number; cambios: number[]; adelante: number; reversa: number };
  /** `tono`: 1 es un cuatro cilindros; menos, más grave. */ sonido: { tono: number; fuerza: number };
  /** Cuánto clava los frenos además de lo que hacen las cubiertas, en m/s²; si no está, CLAVA de auto.ts. */ clava?: number;
  /** `archivo`, en texturas/auto, trae `carroceria`, `vidrios` y `rueda`. `alReves`: mira hacia +z. `stop`: centro (de costado, alto y atrás) y tamaño de cada luz de freno; se repite del otro lado. */
  modelo: { archivo: string; alReves: boolean; stop: [number, number, number, number, number] };
  /** De dos ruedas, sin motor: empuja hasta `tope` m/s (`rapido` apurando), con `fuerza` en newtons. El dibujo es biciVista.ts. */ pedales?: { fuerza: number; tope: number; rapido: number };
  /** Cuánto dobla a lo sumo, en g, si no es como un auto. */ dobla?: number;
  /** No rompe ni tira nada de lo que pesa: choca contra eso. */ liviano?: boolean;
  /** Distancia de la cámara de atrás, alto al que mira, y dónde va la del capot (adelante, alto). */ camara: { distancia: number; mira: number; capot: [number, number] };
}

export const VEHICULOS = {
  rally: {
    id: 'rally', nombre: 'Auto de rally', medidas: { delante: 1.27, detras: 1.25, trocha: 0.76, rueda: 0.34, ancho: 0.9, punta: 2.16, cola: 2.12 },
    masa: 1250, gira: 1900, cabecea: 1700, rola: 520, alto: 0.5, suspension: { resorte: 46000, amortigua: 3300, tope: 0.17 },
    motor: { par: 430, corte: 7200, ralenti: 950, cambios: [13.4, 8.7, 6.2, 4.7, 3.75, 3.1], adelante: 0.42, reversa: 13 }, sonido: { tono: 1, fuerza: 1 }, clava: 50,
    modelo: { archivo: 'rally.glb', alReves: true, stop: [0.6, 0.865, 2.13, 0.2, 0.1] }, camara: { distancia: 5.8, mira: 1.12, capot: [0.62, 1.17] },
  },
  // Los cuatro apoyos van casi en fila: la inclinación al doblar es solo dibujo (biciVista.ts)
  bici: {
    id: 'bici', nombre: 'Bicicleta', medidas: { delante: 0.54, detras: 0.53, trocha: 0.2, rueda: 0.34, ancho: 0.32, punta: 0.9, cola: 0.88 },
    masa: 90, gira: 40, cabecea: 28, rola: 10, alto: 0.12, suspension: { resorte: 5500, amortigua: 520, tope: 0.1 },
    motor: { par: 0, corte: 7200, ralenti: 0, cambios: [1], adelante: 0.5, reversa: 1.8 }, sonido: { tono: 1, fuerza: 0 },
    pedales: { fuerza: 380, tope: 7.5, rapido: 13 }, dobla: 0.9, liviano: true,
    modelo: { archivo: 'bici.glb', alReves: false, stop: [0, 0, 0, 0, 0] }, camara: { distancia: 3.4, mira: 1.25, capot: [0.02, 1.62] },
  },
} satisfies Record<string, Vehiculo>;
export type IdVehiculo = keyof typeof VEHICULOS;
