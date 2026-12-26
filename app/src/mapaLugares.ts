/** Los marcadores del mapa 3D: lo que ya está modelado en el juego. Al hacer un lugar nuevo, se suma acá. En (este, norte) y, si se sabe, hacia qué rumbo mira el frente. Las posiciones son las de cada archivo de app/src. */
export type Tipo = 'publico' | 'plaza' | 'iglesia' | 'cultura' | 'agua' | 'comida' | 'comercio' | 'hotel' | 'salud' | 'nafta' | 'natural';
export const TIPOS: Record<Tipo, [nombre: string, icono: string]> = {
  publico: ['Edificio público', 'M11 15 18 11l7 4zM13 17v6M18 17v6M23 17v6M11 25h14'],
  plaza: ['Plaza', 'M18 26v-6M18 20c-5 0-6-3-5-5 0-3 3-5 5-5s5 2 5 5c1 2 0 5-5 5zM13 26h10'],
  iglesia: ['Iglesia', 'M18 9v7M15.5 11.5h5M12 26v-6l6-4 6 4v6zM18 26v-3'],
  cultura: ['Cultura', 'M12 12c4 1.500 8 1.500 12 0v6c0 4-3 7-6 8-3-1-6-4-6-8zM15 17h1.500M19.500 17H21M15.500 21c1.500 1.300 3.500 1.300 5 0'],
  agua: ['Costa del Lácar', 'M18 13v13M15 16h6M11 20c0 4 3 6 7 6s7-2 7-6M18 13a1.800 1.800 0 1 1 .01 0'],
  comida: ['Para comer', 'M12 14h10v6c0 3-2 5-5 5s-5-2-5-5zM22 16h2a2 2 0 0 1 0 5h-2M15 11V9M19 11V9'],
  comercio: ['Comercio', 'M12 15h12l1 11H11zM15 15c0-6 6-6 6 0'],
  hotel: ['Hotel', 'M11 12v14M11 22h14v4M25 22v-3l-9-2v5M13.500 18h.01'],
  salud: ['Hospital', 'M16 11h4v5h5v4h-5v5h-4v-5h-5v-4h5z'],
  nafta: ['Estación de servicio', 'M13 26V11h7v15M12 26h9M15 14h3M20 17h2v6c0 2 3 2 3 0v-8l-2-2'],
  natural: ['Naturaleza', 'M10 25l6-12 4 7 2-3 4 8z'],
};
type L = [nombre: string, tipo: Tipo, este: number, norte: number, frente?: number];
/** De más a menos importante: cuando no entran, queda el primero. */
export const LUGARES: L[] = [
  ['Plaza San Martín', 'plaza', 81, 70], ['La Islita', 'natural', -3866, 350], ['Muelle del Lácar', 'agua', -446, -457, 220], ['Hospital Ramón Carrillo', 'salud', 2108, 1025, 145.1],
  ['Arroyo Calbuco', 'natural', 1575, 550, 180], ['YPF del ACA', 'nafta', 909, 344, 349.6], ['Parroquia San José', 'iglesia', 181, 168, 336.6], ['La Anónima', 'comercio', -220, 60, 156.1],
  ['Municipalidad', 'publico', 150, 95], ['Costanera del Lácar', 'agua', -540, -285, 180], ['Teatro San José', 'cultura', 176.6, 112.6, 68.7], ['Gendarmería Nacional', 'publico', 294, 218, 337],
  ['Bomberos Voluntarios', 'publico', 632, 367], ['Club Lácar', 'publico', -292, 122], ['Parques Nacionales', 'publico', 353.5, 402.5, 155.1], ['Banco Provincia (BPN)', 'publico', 423.7, -102, 157],
  ['Comisaría 23', 'publico', 223.6, 309.4, 66.4], ['Escuela 134', 'publico', 28, 359], ['Letras de San Martín de los Andes', 'agua', -480, -388, 40], ['Eco Aventura', 'natural', -483, -342, 235],
  ['Terminal de Ómnibus', 'publico', -345, -350, 336], ['Vieja Deli', 'comida', -444, -376, 4.4], ['Intendencia del Parque Lanín', 'publico', 18, 29], ['Museo Primeros Pobladores', 'cultura', 142, 88], ['Cooperativa Telefónica', 'publico', 190.6, 83.6],
  ['Dublin', 'comida', -14, -48], ['Bunker', 'comida', 565.7, 201.2, 337.3], ['Mamuschka', 'comida', 316, 114, 157], ['Hotel Caupolicán', 'hotel', 393, 128, 337], ['Banco Nación', 'publico', 57, -28], ['Mamusia', 'comida', 13, -34], ['Artesanías Neuquinas', 'comercio', 143, 68],
  ['Cardón', 'comercio', 453, 153.5, 246.4], ['El Regional', 'comercio', 334, 121, 157], ['Paseo de Compras', 'comercio', 385, 144, 157], ['La Vieja Aldea', 'comida', 296, 87], ['Spirit Patagonia', 'comercio', 438, 158, 157],
  ['Pampero', 'comercio', 414, 197, 67], ['Deco Store', 'comercio', 330, 395, 156.5], ['Jumbo Express', 'comercio', 381, 276, 157], ['Caso Comercial', 'comercio', 372, 298, 67], ['Tienda Elordi', 'comercio', 399, 284, 157], ['Vía Bon', 'comercio', 425, 296, 157],
];
