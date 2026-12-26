/** Cómo se llama cada cosa en el editor. Lo que no está se muestra con su nombre de los datos. */
export const NOMBRES: Record<string, string> = {
  banco: 'Banco', cesto: 'Cesto', farol: 'Farol', farola: 'Farola alta', parada: 'Parada de colectivo', fuente: 'Fuente', monolito: 'Monolito', monumento: 'Monumento', 'cartel-parque': 'Cartel de Parques Nacionales',
  panel: 'Panel', arbusto: 'Arbusto', cantero: 'Cantero', alcorque: 'Cuadrado de tierra', piedra: 'Piedra', penasco: 'Peñasco', paredon: 'Paredón de roca', 'monumento-esquina': 'Monumento de la esquina', 'puesto-feria': 'Puesto de feria', 'puesto-feria-2': 'Puesto de feria',
  tacho: 'Tacho', 'cartel-poste': 'Cartel con poste', 'cartel-madera': 'Cartel de madera', 'poste-bajo': 'Cartel bajo', maceton: 'Macetón', 'tronco-banco': 'Banco de tronco', gabinete: 'Gabinete', murete: 'Murete', poste: 'Poste de luz',
  'cantero-calle': 'Cantero de vereda', 'cordon-amarillo': 'Cordón amarillo',
};
export const MATERIALES: Record<string, string> = { madera: 'Madera', tablas: 'Tablas verticales', revoque: 'Revoque', piedra: 'Piedra', bola: 'Piedra irregular', ladrillo: 'Ladrillo', chapa: 'Chapa', tejuela: 'Tejuela' };
export const FORMA: Record<string, string> = { 'dos-aguas': 'Dos aguas', faldones: 'Faldones', plano: 'Plano' };
export const nombreDe = (t: string) => NOMBRES[t] ?? t.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
