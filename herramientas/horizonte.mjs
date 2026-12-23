// Horizonte real visto desde la plaza San Martín, a partir del relieve: la silueta de la portada y de la brújula.
// Empieza y termina en el norte. Uso: node herramientas/horizonte.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const app = new URL('../app/', import.meta.url);
const m = JSON.parse(readFileSync(new URL('public/datos/mundo.json', app), 'utf-8')), b = readFileSync(new URL('public/datos/terreno.bin', app));
const h = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
const altura = (x, z) => {
  const c = Math.round((x - m.x0) / m.paso), f = Math.round((z + m.y1) / m.paso);
  return c < 0 || f < 0 || c >= m.n || f >= m.n ? -Infinity : h[f * m.n + c] / 20;
};
const X = 80, Z = -72, ojo = altura(X, Z) + 2, PASOS = 240, ALTO = 100;
const angulos = Array.from({ length: PASOS }, (_, i) => {
  const a = (i / PASOS) * 2 * Math.PI; let alto = 0;
  for (let d = 150; d < 17000; d += 30) alto = Math.max(alto, Math.atan2(altura(X + Math.sin(a) * d, Z - Math.cos(a) * d) - ojo, d));
  return alto;
});
const max = Math.max(...angulos), y = (i) => (ALTO - 3 - (angulos[i % PASOS] / max) * (ALTO - 12)).toFixed(1);
const linea = Array.from({ length: PASOS + 1 }, (_, i) => `${i ? 'L' : 'M'}${i * 5} ${y(i)}`).join('');
const svg = (dentro) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PASOS * 5} ${ALTO}" width="${PASOS * 5}" height="${ALTO}" preserveAspectRatio="none">${dentro}</svg>\n`;
writeFileSync(new URL('src/horizonte.svg', app), svg(`<path d="${linea}V${ALTO}H0Z"/>`));
writeFileSync(new URL('src/horizonte-linea.svg', app), svg(`<path d="${linea}" fill="none" stroke="#000" stroke-width="3" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`));
console.log(`más alto: ${((max * 180) / Math.PI).toFixed(1)}° hacia ${(angulos.indexOf(max) * 360) / PASOS}°`);
