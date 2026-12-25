import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Arroyos, conRampa, type DatosArroyos } from '../app/src/arroyo';
import { leerCasas } from '../app/src/casas';
import { leerLejos, type DatosChunk } from '../app/src/chunks';
import { Jugador } from '../app/src/jugador';
import { alzada, type Rampa } from '../app/src/rampas';
import { Relieve, dentroDe } from '../app/src/relieve';
import { escalon, indice, json, mundo, r as comun, ruta } from './suelo';

const d: DatosArroyos = json('arroyos.json'), puentes = conRampa(d), r = new Relieve(comun.h, mundo.n, mundo.paso, mundo.x0, mundo.y1); r.levantar(puentes.map((p) => p.rampa));
const arroyos = new Arroyos(d), nombre = (q: Rampa) => { const m = Math.floor(q.eje.length / 6) * 3; return `puente en E ${q.eje[m]}, N ${q.eje[m + 1]}`; };
/** El eje cada 25 cm, con `antes` metros de más en cada punta: [este, norte, metros desde el arranque de la rampa]. */
function eje({ eje: e }: Rampa, antes = 3) {
  const p: number[][] = [], n = e.length / 3; let s = -antes;
  const tramo = (ax: number, ay: number, bx: number, by: number, l: number) => { for (let q = 0; q < l; q += 0.25) p.push([ax + (bx - ax) * q / l, ay + (by - ay) * q / l, s + q]); s += l; };
  const u = (i: number, j: number) => { const dx = e[j * 3] - e[i * 3], dy = e[j * 3 + 1] - e[i * 3 + 1], l = Math.hypot(dx, dy); return [dx / l * antes, dy / l * antes]; }, a = u(0, 1), b = u(n - 2, n - 1);
  tramo(e[0] - a[0], e[1] - a[1], e[0], e[1], antes);
  for (let i = 1; i < n; i++) tramo(e[i * 3 - 3], e[i * 3 - 2], e[i * 3], e[i * 3 + 1], Math.hypot(e[i * 3] - e[i * 3 - 3], e[i * 3 + 1] - e[i * 3 - 2]));
  tramo(e[n * 3 - 3], e[n * 3 - 2], e[n * 3 - 3] + b[0], e[n * 3 - 2] + b[1], antes);
  return p;
}

describe('puentes con rampa', () => {
  it('están los doce que cruza una calle, cada uno con su tablero levantado', () => {
    expect(puentes).toHaveLength(12);
    for (const p of puentes) { const alto = Math.max(...p.rampa.eje.filter((_, i) => i % 3 === 2)); expect(alto, nombre(p.rampa)).toBeGreaterThan(0.15); expect(alto, nombre(p.rampa)).toBeLessThan(1.25); }
    expect(puentes.filter((p) => Math.max(...p.rampa.eje.filter((_, i) => i % 3 === 2)) > 0.45).length).toBeGreaterThanOrEqual(11);
  });
  it('la rampa no pasa del 12 % sobre la calle, arranca y termina a ras, y no tiene quiebres', () => {
    for (const { rampa: q } of puentes) {
      const e = q.eje, n = e.length / 3; expect(e[2], nombre(q)).toBe(0); expect(e[n * 3 - 1], nombre(q)).toBe(0);
      const p = eje(q), z = p.map(([x, y]) => alzada(q, x, y));
      for (let i = 4; i < p.length; i++) expect(Math.abs(z[i] - z[i - 4]) / (p[i][2] - p[i - 4][2] || 1), `${nombre(q)} a ${p[i][2].toFixed(1)} m`).toBeLessThan(0.135);
      for (let i = 1; i < p.length; i++) expect(Math.abs(r.altura(p[i][0], -p[i][1]) - r.altura(p[i - 1][0], -p[i - 1][1])), `${nombre(q)}: escalón a ${p[i][2].toFixed(1)} m`).toBeLessThan(0.075);
      for (let i = 8; i < p.length; i++) expect(Math.abs(z[i] - 2 * z[i - 4] + z[i - 8]), `${nombre(q)}: quiebre a ${p[i - 4][2].toFixed(1)} m`).toBeLessThan(0.085); // cambio de pendiente en un metro
      for (const [x, y, s] of p) if (s < -0.1) expect(r.altura(x, -y)).toBeCloseTo(comun.altura(x, -y), 2);
    }
  });
  it('a lo ancho la calzada sube pareja, y el costado baja en talud', () => {
    for (const { rampa: q } of puentes) for (let i = 9; i < q.eje.length - 9; i += 9) {
      const dx = q.eje[i + 3] - q.eje[i - 3], dy = q.eje[i + 4] - q.eje[i - 2], l = Math.hypot(dx, dy), en = (o: number) => alzada(q, q.eje[i] - (dy / l) * o, q.eje[i + 1] + (dx / l) * o);
      for (const o of [q.ancho[0] - 0.3, -(q.ancho[1] - 0.3)]) expect(Math.abs(en(o) - q.eje[i + 2]), `${nombre(q)} a ${o} m del eje`).toBeLessThan(0.3);
      expect(en(q.ancho[0] + q.talud[0] + 3)).toBeLessThan(q.eje[i + 2] * 0.5 + 0.01);
    }
  });
  it('el tablero queda por encima del agua, con luz abajo', () => {
    const e = d.cauces.flatMap((c) => Array.from({ length: c.e.length / 7 }, (_, i) => c.e.slice(i * 7, i * 7 + 7)));
    for (const p of puentes) {
      let n = 0, menos = Infinity;
      for (const s of e) { const x = (s[0] + s[2]) / 2, y = (s[1] + s[3]) / 2; for (let i = 0; i < p.piso.length; i += 6) if (dentroDe([p.piso.slice(i, i + 6)], x, y)) { n++; menos = Math.min(menos, r.altura(x, -y) - 0.67 - s[6]); break; } } // 67 cm: lo que baja la viga del borde
      expect(n, nombre(p.rampa)).toBeGreaterThan(0); expect(menos, nombre(p.rampa)).toBeGreaterThan(0.35);
    }
  });
  it('no levanta ningún edificio ni otra calle', () => {
    const quieto = (x: number, y: number, que: string) => { const z = r.rampas!.en(x, -y); if (z > 0.06) throw new Error(`${que} en ${x.toFixed()}, ${y.toFixed()} subió ${z.toFixed(2)} m`); };
    const borde = (a: number[], ox: number, oy: number, que: string) => { for (let k = 0, j = a.length - 2; k < a.length; j = k, k += 2) { const n = Math.ceil(Math.hypot(a[k] - a[j], a[k + 1] - a[j + 1])) || 1; for (let i = 0; i < n; i++) quieto(ox + a[j] + (a[k] - a[j]) * i / n, oy + a[j + 1] + (a[k + 1] - a[j + 1]) * i / n, que); } };
    for (const q of leerCasas(new Uint8Array(inflateSync(readFileSync(ruta('casas.bin'))))).cuadrados) for (const c of q.casas) borde(c.anillo, 0, 0, `casa ${c.id}`);
    for (const k of Object.keys(indice.chunks)) { const c: DatosChunk = json(`chunks/${k}.json`); for (const e of c.edificios) borde(e.anillos[0], ...c.origen, `edificio ${e.id}`); }
  });
  it('la grilla sigue a la cuenta exacta y lejos no cambia nada', () => {
    for (const { rampa: q } of puentes) for (const [x, y] of eje(q)) expect(Math.abs(r.rampas!.en(x, -y) - alzada(q, x, y)), nombre(q)).toBeLessThan(0.03);
    for (let x = -3000; x < 3000; x += 211) for (let z = -3000; z < 3000; z += 223) if (puentes.every((p) => Math.hypot(p.rampa.eje[0] - x, p.rampa.eje[1] + z) > 90)) expect(r.altura(x, z)).toBe(comun.altura(x, z));
  });
  it('en bici se cruzan de punta a punta, en los dos sentidos, sin saltos ni trabarse con las piedras de abajo', () => {
    for (const { rampa } of puentes) for (const ida of [true, false]) {
      const p = eje(rampa, 6), camino = ida ? p : p.reverse(), j = new Jugador(r, mundo.lagos, escalon, (x, z) => arroyos.choca(x, z), (x, z, t) => arroyos.hondura(x, z, t));
      j.modo = 'bici'; j.x = camino[0][0]; j.z = -camino[0][1]; let k = 0, y = NaN, pasos = 0;
      while (k < camino.length - 1 && pasos++ < 6000) {
        while (k < camino.length - 1 && Math.hypot(camino[k][0] - j.x, -camino[k][1] - j.z) < 1.5) k++;
        j.giro = Math.atan2(-(camino[k][0] - j.x), camino[k][1] + j.z); j.paso({ adelante: 1, costado: 0, vertical: 0, rapido: false, saltar: false }, 1 / 60);
        expect(Math.abs(j.y - 1.55 - r.altura(j.x, j.z)), nombre(rampa)).toBeLessThan(0.2); if (pasos > 1) expect(Math.abs(j.y - y), `${nombre(rampa)}: salto`).toBeLessThan(0.05); y = j.y;
      }
      expect(k, `${nombre(rampa)}: no llegó`).toBe(camino.length - 1);
    }
  });
});

describe('lo que se apoya en la rampa', () => {
  const area = (v: number[], por: number) => { let s = 0; for (let i = 0; i < v.length; i += por * 3) s += Math.abs((v[i + por] - v[i]) * (v[i + 2 * por + 1] - v[i + 1]) - (v[i + 2 * por] - v[i]) * (v[i + por + 1] - v[i + 1])) / 2; return s; };
  it('veredas, cordones y sendas suben con el suelo, sin perder superficie', () => {
    let tocados = 0;
    for (const k of Object.keys(indice.chunks)) {
      const c: DatosChunk = json(`chunks/${k}.json`), s = r.rampas!.piso(c); if (s === c) continue; tocados++;
      const [ox, oy] = c.origen, ver = (antes: number[], v: number[], por: number, que: string) => {
        expect(area(v, por), `${k} ${que}`).toBeCloseTo(area(antes, por), 0); if (que !== 'vereda') return;
        for (let i = 0; i < v.length; i += por * 3) { const m = [0, 1, 2].map((o) => (v[i + o] + v[i + por + o] + v[i + 2 * por + o]) / 3), x = m[0] + ox, z = -m[1] - oy; if (r.rampas!.en(x, z) > 0.01) expect(m[2] - r.altura(x, z), `${k} ${x.toFixed()} ${(-z).toFixed()}`).toBeGreaterThan(-0.02); }
      };
      c.veredas.forEach((q, i) => ver(q.v, s.veredas[i].v, 3, 'vereda')); for (const q of ['cordon', 'pasto', 'lote', 'cebra'] as const) ver(c[q], s[q], 3, q);
    }
    expect(tocados).toBeGreaterThan(4);
  });
  it('la vereda que sobresale del tablero no queda colgada sobre el agua', () => {
    const q = new Relieve(comun.h, mundo.n, mundo.paso, mundo.x0, mundo.y1); q.levantar(puentes.map((p) => p.rampa), d.huecos); let sacado = 0;
    for (const k of Object.keys(indice.chunks)) {
      const c: DatosChunk = json(`chunks/${k}.json`), s = q.rampas!.piso(c); if (s === c) continue; const [ox, oy] = c.origen;
      c.veredas.forEach((v, i) => { sacado += area(v.v, 3) - area(s.veredas[i].v, 3); const u = s.veredas[i].v;
        for (let t = 0; t < u.length; t += 9) { const x = (u[t] + u[t + 3] + u[t + 6]) / 3 + ox, y = (u[t + 1] + u[t + 4] + u[t + 7]) / 3 + oy; if (q.rampas!.en(x, -y) > 0.01) expect(arroyos.enHueco(x, -y), `${x.toFixed(1)}, ${y.toFixed(1)}`).toBe(false); } });
    }
    expect(sacado).toBeGreaterThan(1); expect(sacado).toBeLessThan(400);
  });
  it('de lejos también, y siguen entrando en 16 bits', () => {
    const v = leerLejos(new Uint8Array(inflateSync(readFileSync(ruta('chunks/lejos.bin')))), indice); let n = 0;
    for (const { suelo } of v.values()) { const s = r.rampas!.volumen(suelo); if (s === suelo) continue; n++; expect(s.pos.length).toBe(s.color.length); expect(Math.max(...s.indice)).toBeLessThan(s.pos.length / 3); }
    console.log(`${n} volúmenes lejanos levantados`); expect(n).toBeGreaterThan(4);
  });
});
