// Hace app/public/datos/terreno.z, lo que baja la app, a partir de terreno.bin, que es lo que leen las herramientas y las pruebas.
// Las mismas alturas, exactas, en menos de la mitad: en vez de cada altura va la diferencia con lo que anuncian las tres vecinas (ver abrirAlturas en relieve.ts).
// Correrlo cada vez que cambie terreno.bin. Uso: node herramientas/comprimir-terreno.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const datos = new URL('../app/public/datos/', import.meta.url), b = readFileSync(new URL('terreno.bin', datos));
const u = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), m = u.length, n = Math.sqrt(m), sale = new Uint8Array(m * 2);
for (let k = 0; k < m; k++) {
  const izq = k % n ? u[k - 1] : 0, arr = k >= n ? u[k - n] : 0, dia = k % n && k >= n ? u[k - n - 1] : 0;
  const d = ((u[k] - izq - arr + dia) << 16) >> 16, z = ((d << 1) ^ (d >> 31)) & 0xffff; // con signo -> 0, 1, 2…: los chicos quedan con el byte alto en cero
  sale[k] = z & 255; sale[k + m] = z >> 8;
}
const z = deflateSync(sale, { level: 9 }); writeFileSync(new URL('terreno.z', datos), z);
console.log(`terreno.z: ${n} x ${n}, ${(b.length / 1e6).toFixed(2)} -> ${(z.length / 1e6).toFixed(2)} MB`);
