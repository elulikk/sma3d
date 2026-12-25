export type Lugar = [number, number];
export type FormaBase = 'rect' | 'L' | 'T';
export type FormaTecho = 'plano' | 'dos-aguas' | 'faldones';
/**
 * Una casa armada con el editor. Se guardan las medidas y no el dibujo: paredes, ventanas, puerta y techo salen de acá, y el suelo se pone a nivel solo.
 * `en`: el centro del cuerpo. `giro`: hacia dónde corre el largo, en radianes de este a norte. El ala sale del frente; `corre` es cuánto se aparta del centro.
 * `y`: altura del suelo, en metros sobre el mar.
 */
/** Las paredes, por su nombre: así un cartel sigue en la suya aunque cambien las medidas. */
export const PAREDES = ['frente', 'frente-izquierda', 'frente-derecha', 'izquierda', 'derecha', 'atras', 'ala', 'ala-izquierda', 'ala-derecha'] as const;
export type Pared = (typeof PAREDES)[number];
export interface CasaPropia { id: string; en: Lugar; giro: number; base: FormaBase; largo: number; fondo: number; ala?: { ancho: number; largo: number; corre: number }; pisos: number; techo: FormaTecho; muro: string; color: string; cubierta: string; color_cubierta: string; y: number; /** Cartel, galería y balcones de cada pared, como en los edificios (ediciones.ts). */ frentes?: Partial<Record<Pared, { cartel?: string; galeria?: number; balcon?: number[] }>> }

export const LIMITES = { largo: [5, 30], fondo: [4.5, 16], ala: [3.5, 16], sale: [2, 16], pisos: [1, 3] } as const;
