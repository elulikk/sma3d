import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { CLASES, tramos } from '../app/src/cercos';
import { Manzanas, } from '../app/src/centro';
import { dentroDe } from '../app/src/relieve';
import { cercar } from '../app/editor/lote';
import { Suelos } from '../app/editor/pisar';
import type { Cerco } from '../app/src/ediciones';

const leer = (n: string) => JSON.parse(readFileSync(new URL(`../app/public/datos/${n}`, import.meta.url), 'utf8'));
it('en cuatro cuadrados de verdad, casi todas las casas se pueden cercar y ningún tramo pisa nada', () => {
  const i = leer('chunks/indice.json'), mundo = leer('mundo.json'), arroyos = leer('arroyos.json'), claves = Object.keys(i.chunks).sort((a, b) => i.chunks[b].casas[0] - i.chunks[a].casas[0]).slice(0, 4), m = new Manzanas(i.manzanas, i.alto, i.tierra, i.borde, i.rampas);
  const casas = claves.flatMap((k) => { const d = leer(`chunks/${k}.json`), o = d.origen; return d.edificios.map((e: any) => ({ id: e.id, k, comercio: e.caras.includes(2), anillo: e.anillos[0].map((v: number, n: number) => v + o[n % 2]) })); });
  const caja = casas.map((c: any) => { const xs = c.anillo.filter((_: number, n: number) => !(n % 2)), ys = c.anillo.filter((_: number, n: number) => n % 2); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; });
  const edificio = (x: number, z: number) => { for (let n = 0; n < casas.length; n++) { const [a, b, c, d] = caja[n]; if (x > a - 0.15 && x < c + 0.15 && -z > b - 0.15 && -z < d + 0.15 && [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]].some(([u, v]) => dentroDe([casas[n].anillo], x + u, -z + v))) return casas[n].id; } return null; };
  const s = new Suelos(mundo, (x, z) => m.escalon(x, z) > 0, (x, z) => arroyos.huecos.some((h: number[][]) => dentroDe(h, x, -z)), edificio); for (const k of claves) s.sumar(k, leer(`chunks/${k}.json`));
  const hechos: Cerco[] = []; let sin = 0, metros = 0, peor = 0; const antes = performance.now(), probadas = casas.slice(0, 160);
  for (const c of probadas) {
    const t = performance.now(), pisa = s.para(c.id, hechos), q = cercar(`c${c.id}`, { ...c, en: [caja[casas.indexOf(c)][0], caja[casas.indexOf(c)][1]] }, { tipo: 'tablas', alto: 1.8, color: CLASES.tablas.colores[0] }, pisa, [], true); peor = Math.max(peor, performance.now() - t); if (!q) { sin++; continue; }
    for (const t of tramos(q)) for (let d = 0.4; d < t.hasta - t.desde - 0.4; d += 0.5) { const f = d / (t.hasta - t.desde), que = pisa(t.a[0] + (t.b[0] - t.a[0]) * f, t.a[1] + (t.b[1] - t.a[1]) * f); if (que && que !== 'cerco') throw new Error(`${c.id}: pisa ${que}`); }
    hechos.push(q); metros += tramos(q).reduce((a, t) => a + t.hasta - t.desde, 0);
  }
  console.log({ casas: casas.length, probadas: probadas.length, sin, metros: Math.round(metros / hechos.length), conEntrada: hechos.filter((c) => c.porton).length, ms: Math.round((performance.now() - antes) / probadas.length), peor: Math.round(peor) });
  expect(sin).toBeLessThan(probadas.length * 0.35); expect(hechos.length).toBeGreaterThan(50);
}, 60000);
