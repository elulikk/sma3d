import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { aVias } from '../app/src/caminoPropio';
import { Casas } from '../app/src/casas';
import { Relieve, cotaAgua, dentroDe } from '../app/src/relieve';
import { Suelos } from '../app/src/suelos';
import { apoyos, contornoRuta, ladoDe, lineas, recorrer, sinRutas, type DatosRutas } from '../app/src/rutasDatos';
import { arroyos, escalon, indice, json, mundo, r, ruta } from './suelo';

const d: DatosRutas = json('rutas.json'), casas = new Casas(new Uint8Array(inflateSync(readFileSync(ruta('casas.bin'))))), A_PIE = ['footway', 'path', 'cycleway', 'steps', 'pedestrian'];
const largo = (p: number[]) => { let l = 0; for (let i = 2; i < p.length; i += 2) l += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return l; };
const lugar = (t: { nombre: string }, x: number, y: number) => `${t.nombre} en E ${x.toFixed()}, N ${y.toFixed()}`;
/** Tramos de calle por celdas de 20 m, sin los pedazos que son ruta. */
const celdas = new Map<string, number[][]>(), puentes: number[][] = [];
for (const [v] of sinRutas(mundo.vias, d)) for (let i = 0; i + 3 < v[3].length; i += 2) {
  const [ax, ay, bx, by] = v[3].slice(i, i + 4), q = [ax, ay, bx, by, v[1] / 2, v[0], A_PIE.includes(v[4]!) ? 1 : 0, ['service', 'track'].includes(v[4]!) ? 1 : 0], m = v[1] / 2;
  for (let a = Math.floor((Math.min(ax, bx) - m) / 20); a * 20 <= Math.max(ax, bx) + m; a++) for (let b = Math.floor((Math.min(ay, by) - m) / 20); b * 20 <= Math.max(ay, by) + m; b++) { const k = `${a}_${b}`, l = celdas.get(k); l ? l.push(q) : celdas.set(k, [q]); }
}
for (const v of mundo.vias) if (v[5] && v[0] < 2) for (let i = 0; i + 3 < v[3].length; i += 2) puentes.push([...v[3].slice(i, i + 4), v[1] / 2]);
const a = (q: number[], x: number, y: number) => { const dx = q[2] - q[0], dy = q[3] - q[1], t = Math.max(0, Math.min(1, ((x - q[0]) * dx + (y - q[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(q[0] + dx * t - x, q[1] + dy * t - y) - q[4]; };
const pisa = (x: number, y: number, cual: (q: number[]) => boolean) => (celdas.get(`${Math.floor(x / 20)}_${Math.floor(y / 20)}`) ?? []).some((q) => cual(q) && a(q, x, y) < 0);
const enPuente = (x: number, y: number) => puentes.some((q) => { const dx = q[2] - q[0], dy = q[3] - q[1], t = ((x - q[0]) * dx + (y - q[1]) * dy) / (dx * dx + dy * dy); return t > 0 && t < 1 && a(q, x, y) < 0; });
const enAgua = (x: number, y: number) => mundo.rios.some((p) => dentroDe(p, x, y)) || arroyos.enHueco(x, -y) || cotaAgua(mundo.lagos, x, -y) > r.base(x, -y) || pisa(x, y, (q) => q[5] === 2);

describe('rutas de fuera del pueblo', () => {
  it('solo asfalto de las rutas, y nada en el centro detallado', () => {
    for (const k of Object.keys(d.vias)) { const v = mundo.vias[+k]; expect(v[0], v[2]).toBe(0); expect(v[2]).toMatch(/^Ruta (Nacional|Provincial|Alternativa)|Siete Lagos|Cuesta de los Andes|Cuesta Alihuén|Koessler|Lavalle/); }
    for (const t of d.tramos) for (let i = 0; i < t.p.length; i += 5) expect(indice.manzanas.some((m) => dentroDe([m], t.p[i], t.p[i + 1])), lugar(t, t.p[i], t.p[i + 1])).toBe(false);
  });
  it('lo que pinta un tramo es justo lo que se saca de las calles', () => {
    const antes = mundo.vias.reduce((s, v) => s + largo(v[3]), 0), queda = sinRutas(mundo.vias, d).reduce((s, [v]) => s + largo(v[3]), 0), rutas = d.tramos.reduce((s, t) => s + recorrer(t.p).largo, 0);
    expect(rutas).toBeGreaterThan(30000); expect(Math.abs(antes - queda - rutas) / rutas).toBeLessThan(0.01);
    const e = Object.entries(d.vias); for (const t of d.tramos) for (let i = 0; i < t.p.length; i += 25) { // y va por el mismo lugar
      const cerca = Math.min(...e.map(([k]) => { const p = mundo.vias[+k][3]; let m = Infinity; for (let j = 0; j + 3 < p.length; j += 2) m = Math.min(m, a([p[j], p[j + 1], p[j + 2], p[j + 3], 0], t.p[i], t.p[i + 1])); return m; })); expect(cerca, lugar(t, t.p[i], t.p[i + 1])).toBeLessThan(1.3); }
  });
  it('los caminos del editor y las demás calles quedan como estaban', () => {
    const mio = aVias({ id: 'x', tipo: 'asfalto', ancho: 7, puntos: [[6300, 2400], [6300, 2700]] }), todas = [...mundo.vias, ...mio], s = sinRutas(todas, d);
    expect(s.slice(-mio.length).map(([v]) => v)).toEqual(mio); for (const [v, k] of s) if (!d.vias[k]) expect(v).toBe(todas[k]);
    expect(sinRutas(todas)).toHaveLength(todas.length);
  });
  it('las líneas no pisan bocacalles ni puentes y quedan adentro del asfalto', () => {
    for (const t of d.tramos) { const eje = recorrer(t.p); for (const l of lineas(t)) for (let s = l.desde; s <= l.hasta; s += 1) {
      const m = eje.valor(s, 2), o = ladoDe(l, m), [x, y] = eje.en(s, o); expect(Math.abs(o)).toBeLessThan(m);
      expect(enPuente(x, y), `línea en el puente, ${lugar(t, x, y)}`).toBe(false);
      expect(pisa(x, y, (q) => q[5] < 2 && !q[6] && !(l.amarilla && q[7])), `${l.amarilla ? 'amarilla' : 'blanca'} en un cruce, ${lugar(t, x, y)}`).toBe(false);
    } }
  });
  it('en las curvas cerradas no se pasa: doble continua', () => {
    let hay = 0; for (const t of d.tramos) { const eje = recorrer(t.p); for (const [desde, hasta, modo] of t.amarillas) for (let s = desde + 30; s < hasta - 30; s += 10) {
      const u = eje.en(s - 20), v = eje.en(s + 20); if (u[2] * v[2] + u[3] * v[3] < Math.cos(40 / 120)) { hay++; expect(modo, lugar(t, u[0], u[1])).toBe(1); } } }
    expect(hay).toBeGreaterThan(50); const modos = new Set(d.tramos.flatMap((t) => t.amarillas.map((q) => q[2]))); expect([...modos].sort()).toEqual([1, 2, 3]);
  });
  it('la banquina no pisa casas, agua ni puentes, y nace de a poco', () => {
    for (const t of d.tramos) { const eje = recorrer(t.p); for (let s = 0; s < eje.largo; s += 4) for (const [cual, lado] of [[3, 1], [4, -1]]) {
      const b = eje.valor(s, cual), m = eje.valor(s, 2); expect(Math.abs(eje.valor(Math.min(eje.largo, s + 4), cual) - b), lugar(t, ...(eje.en(s).slice(0, 2) as [number, number]))).toBeLessThan(1); if (b < 0.1) continue;
      for (const o of [m + b * 0.5, m + b]) { const [x, y] = eje.en(s, o * lado); expect(!!casas.en(x, -y) || enAgua(x, y) || enPuente(x, y), `banquina, ${lugar(t, x, y)}`).toBe(false); }
    } expect(t.p[3] + t.p[4] + t.p.at(-1)! + t.p.at(-2)!, t.nombre).toBeLessThan(0.1); expect(contornoRuta(t.p, 0).length).toBe((t.p.length / 5) * 4); }
  });
  it('en la banquina no crece nada, y al lado sí', () => {
    const con = new Suelos(r, mundo, indice, escalon, arroyos.d.huecos, d), t = d.tramos.reduce((u, v) => (v.nombre === 'RN 40' && Math.min(...v.p.filter((_, i) => i % 5 === 0)) > 8000 ? v : u)), eje = recorrer(t.p); let crece = 0, n = 0;
    for (let s = 400; s < eje.largo - 400; s += 40) for (const [cual, lado] of [[3, 1], [4, -1]]) {
      const m = eje.valor(s, 2), b = eje.valor(s, cual); if (b < 1) continue;
      const mira = (o: number) => { const [x, y] = eje.en(s, o * lado), g = con.mirar({ x0: x - 1, y0: y - 1, x1: x + 1, y1: y + 1 }, []); let q = g.next(); while (!q.done) q = g.next(); return q.value.en(x, -y); };
      expect(mira(m + b * 0.6)).toBe(false); n++; crece += +mira(m + b + 2.5);
    }
    expect(n).toBeGreaterThan(50); expect(crece / n).toBeGreaterThan(0.6);
  });
  it('el alambrado no pisa calles, sendas, agua ni casas', () => {
    let total = 0; for (const t of d.tramos) for (const c of t.cerco) {
      const l = recorrer(c, 2), eje = recorrer(t.p); total += l.largo; expect(l.largo).toBeGreaterThan(50);
      for (let s = 0; s <= l.largo; s += 2) { const [x, y] = l.en(s);
        expect(pisa(x, y, (q) => q[5] < 2) || enPuente(x, y), `alambrado en una calle, ${lugar(t, x, y)}`).toBe(false); expect(enAgua(x, y) || !!casas.en(x, -y), `alambrado en agua o casa, ${lugar(t, x, y)}`).toBe(false);
        if (s % 20 === 0) { let cerca = Infinity; for (let i = 0; i + 9 < t.p.length; i += 5) cerca = Math.min(cerca, a([t.p[i], t.p[i + 1], t.p[i + 5], t.p[i + 6], 0], x, y)); expect(cerca, lugar(t, x, y)).toBeGreaterThan(11); } }
      void eje;
    }
    expect(total).toBeGreaterThan(5000);
  });
  it('las líneas quedan apoyadas, con y sin los cortes de los caminos', () => {
    const cortado = new Relieve(r.h, mundo.n, mundo.paso, mundo.x0, mundo.y1); cortado.cortar(json('caminos.json'));
    for (const [q, tope] of [[r, 0.012], [cortado, 0.03]] as const) { let peor = 0, donde = ''; // 12 mm: lo que se despegan del suelo
      for (const t of d.tramos) { const eje = recorrer(t.p); for (const l of lineas(t).filter((_, i) => i % 5 === 0)) {
        const en = (s: number) => eje.en(s, ladoDe(l, eje.valor(s, 2))), s = apoyos(en, l.desde, Math.min(l.hasta, l.desde + 300), q), h = (p: number[]) => q.altura(p[0], -p[1]);
        for (let i = 0; i + 1 < s.length; i++) { const u = en(s[i]), v = en(s[i + 1]), m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], falta = h(m) - (h(u as number[]) + h(v as number[])) / 2; if (falta > peor) { peor = falta; donde = lugar(t, m[0], m[1]); } }
      } }
      expect(peor, donde).toBeLessThan(tope); }
  });
});
