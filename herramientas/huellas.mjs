import { readFileSync, readdirSync } from 'node:fs';

/** Contornos de los edificios con detalle, para que el modo dios los borre enteros aunque su cuadrado no esté cargado: por edificio, x e y en decímetros, y el resto como diferencia. */
export function huellas(carpeta) {
  const l = [];
  for (const f of readdirSync(carpeta).filter((f) => /^-?\d+_-?\d+\.json$/.test(f)).sort()) {
    const { origen: [ox, oy], edificios } = JSON.parse(readFileSync(new URL(f, carpeta), 'utf-8'));
    for (const { anillos: [a] } of edificios) { let x = 0, y = 0; const e = []; for (let i = 0; i < a.length; i += 2) { const u = Math.round((a[i] + ox) * 10), v = Math.round((a[i + 1] + oy) * 10); e.push(u - x, v - y); x = u; y = v; } l.push(e); }
  }
  return JSON.stringify(l);
}
