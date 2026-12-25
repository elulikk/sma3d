import { readFileSync } from 'node:fs';
import { Box3, Matrix4 } from 'three';
import { describe, expect, it } from 'vitest';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';
import { armarCaras, ladoDe, type Edificio } from '../app/src/edificios';
import { MUEBLES } from '../app/src/muebles';
import { DE_PATIO, repartir, sombrilla } from '../app/src/patio';
import { armarOchava, debajo, hayGotica, medidas, perfil } from '../app/src/ochava';
import { dentroDe } from '../app/src/relieve';

const json = (f: string) => JSON.parse(readFileSync(new URL(`../app/public/datos/chunks/${f}.json`, import.meta.url), 'utf-8'));
const indice: IndiceChunks = json('indice'), DUBLIN = '816348645';
const cuadrados = Object.keys(indice.chunks).map((k) => json(k) as DatosChunk);
const con = cuadrados.flatMap((d) => d.edificios.filter((e) => e.detalle?.frente_ochava).map((e) => ({ d, e, f: e.detalle!.frente_ochava! })));
const grandes = con.filter((q) => q.f.vidrio), locales = con.filter((q) => !q.f.vidrio);
const PATIO = ['mesa-bar', 'cantero-madera', 'barril', 'pizarra', 'cartel-madera'];
/** Todas las caras del frente: textura y puntos [s, o, z] medidos sobre el lado de la ochava. */
function caras(e: Edificio) {
  const f = e.detalle!.frente_ochava!, l = ladoDe(e, f.lado), [ax, ay] = l.a, u = l.p(1, 0, 0), dx = u[0] - ax, dy = u[1] - ay, sale: { t: string; pts: number[][] }[] = [];
  armarOchava(e, f, (t, _, pts) => sale.push({ t, pts: pts.map(([x, y, z]) => [(x - ax) * dx + (y - ay) * dy, (x - ax) * dy - (y - ay) * dx, z]) }), 1);
  return sale;
}

describe('frentes en ochava', () => {
  it('Dublin tiene el suyo, en el lado que corta la esquina y mirando al cruce', () => {
    const { d, e, f } = con.find((q) => q.e.id === DUBLIN)!, l = ladoDe(e, f.lado), [x, y] = l.p(l.largo / 2, 0, 0), [x1, y1] = l.p(l.largo / 2, 1, 0);
    expect(l.largo).toBeGreaterThan(14); expect(l.largo).toBeLessThan(18);
    const rumbo = (Math.atan2(x1 - x, y1 - y) * 180) / Math.PI; expect(rumbo).toBeGreaterThan(12); expect(rumbo).toBeLessThan(32);
    expect(x + d.origen[0]).toBeCloseTo(-14.8, 0); expect(y + d.origen[1]).toBeCloseTo(-52.4, 0); expect(f.cartel).toBe('Dublin');
  });
  it('dos torres iguales en las puntas, el vidrio en el medio y nada sale más que el balcón y sus banderas', () => {
    for (const { e, f } of grandes) {
      const l = caras(e), m = medidas(e, f), pts = l.flatMap((q) => q.pts), tope = e.piso + (f.torres?.pisos ?? 0) * 2.9;
      expect(pts.flat().every(Number.isFinite)).toBe(true);
      const altos = pts.filter((q) => q[2] > tope + (f.torres?.punta ?? 0)).map((q) => q[0]);      // solo las agujas
      expect(altos.some((s) => s < m.a) && altos.some((s) => s > m.b) && !altos.some((s) => s > m.a && s < m.b)).toBe(true);
      expect(Math.max(...pts.map((q) => q[1]))).toBeLessThan(m.sale + 1);
      // simétrico: a cada vértice del muro de vidrio le toca otro del otro lado
      const v = l.filter((q) => q.t === 'vidriera').flatMap((q) => q.pts).filter((q) => q[0] > m.a + 0.01 && q[0] < m.b - 0.01 && q[2] > m.base && q[1] >= 0.3);
      expect(v.length).toBeGreaterThan(200);
      for (const q of v) expect(v.some((w) => Math.abs(w[0] + q[0] - 2 * m.medio) < 0.01 && Math.abs(w[1] - q[1]) < 0.01 && Math.abs(w[2] - q[2]) < 0.01)).toBe(true);
      expect(l.some((q) => q.t === 'piedra')).toBe(false);
    }
  });
  it('sin dos caras encimadas en el mismo plano, que parpadearían', () => {
    for (const { e } of con) {
      const planos = new Map<string, number[][][]>();
      for (const { pts } of caras(e)) for (let i = 0; i < pts.length; i += 3) {
        const [A, B, C] = pts.slice(i, i + 3), u = B.map((v, k) => v - A[k]), w = C.map((v, k) => v - A[k]);
        let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const L = Math.hypot(...n); if (L < 1e-3) continue;
        n = n.map((v) => v / L); if ((n.find((v) => Math.abs(v) > 1e-3) ?? 1) < 0) n = n.map((v) => -v);
        const k = [...n, n[0] * A[0] + n[1] * A[1] + n[2] * A[2]].map((v) => Math.round(v * 200)).map((v) => v || 0).join(); planos.set(k, [...(planos.get(k) ?? []), [A, B, C]]);
      }
      const mal: string[] = [];
      for (const [k, l] of planos) {
        const n = k.split(',').map(Number), eje = [0, 1, 2].sort((a, b) => Math.abs(n[b]) - Math.abs(n[a]))[0], [x, y] = [0, 1, 2].filter((q) => q !== eje), en = l.map((t) => t.flatMap((p) => [p[x], p[y]]));
        const chico = (t: number[]) => { const [cx, cy] = [(t[0] + t[2] + t[4]) / 3, (t[1] + t[3] + t[5]) / 3]; return t.map((v, i) => v + ((i % 2 ? cy : cx) - v) * 0.02); };
        en.forEach((t, i) => { const c = chico(t), m = [(t[0] + t[2] + t[4]) / 3, (t[1] + t[3] + t[5]) / 3]; en.forEach((o, j) => { if (i !== j && [m, c.slice(0, 2), c.slice(2, 4), c.slice(4)].every(([a, b]) => dentroDe([o], a, b))) mal.push(`${k}: ${l[i].map((p) => p.map((v) => v.toFixed(2)))}`); }); });
      }
      expect(mal.slice(0, 5)).toEqual([]);
    }
  });
  it('pesan poco y no dejan la pared vieja abajo', () => {
    for (const { e } of locales) expect(caras(e).reduce((n, q) => n + q.pts.length / 3, 0), e.id).toBeLessThan(700);
    for (const { e, f } of grandes) {
      expect(caras(e).reduce((n, q) => n + q.pts.length / 3, 0)).toBeLessThan(2200);
      const l = ladoDe(e, f.lado), [ax, ay] = l.p(0, 0, 0), [bx, by] = l.p(l.largo, 0, 0); // ninguna pared de punta a punta
      const pared = (pos: number[]) => { for (let i = 0; i < pos.length; i += 9) { const cerca = (x: number, y: number) => [0, 3, 6].some((o) => Math.hypot(pos[i + o] - x, -pos[i + o + 2] - y) < 0.01); if (cerca(ax, ay) && cerca(bx, by) && pos[i + 1] < e.piso + 3) return true; } return false; };
      for (const q of armarCaras({ origen: [0, 0], edificios: [e] }).values()) expect(pared(q.pos)).toBe(false);
    }
  });
  it('los locales de esquina tienen la entrada en el lado que corta la esquina', () => {
    expect(locales.map((q) => q.e.id).sort()).toEqual(['1375912671', '1432750897', '815761707', '815761712', '815953944', '815953946', '815953953', '815953956', '815953967', '836631011', '836634351']);
    const postes = (JSON.parse(readFileSync(new URL('../app/public/datos/carteles.json', import.meta.url), 'utf-8')) as { postes: number[][] }).postes;
    for (const { d, e, f } of locales) {
      const n = e.anillos[0].length / 2, rumbo = (k: number) => { const l = ladoDe(e, (k + n) % n), a = l.p(0, 0, 0), b = l.p(0, 1, 0); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
      const giro = (a: number, b: number) => Math.abs((((((a - b) * 180) / Math.PI + 540) % 360) + 360) % 360 - 180), l = ladoDe(e, f.lado);
      for (const v of [f.lado - 1, f.lado + 1]) { const g = giro(rumbo(f.lado), rumbo(v)); expect(g, e.id).toBeGreaterThan(8); expect(g, e.id).toBeLessThan(65); }
      expect(l.largo, e.id).toBeGreaterThan(4); expect(l.largo, e.id).toBeLessThan(8);
      expect(!!(f.puerta || f.vidriera || f.ventanas), e.id).toBe(true);
      const mundo = (s: number, o: number) => { const [x, y] = l.p(l.largo / 2 + s, o, 0); return [x + d.origen[0], y + d.origen[1]] as const; };
      // 1398 queda a 20 m de la última manzana con cordón cargado: ahí no hay contra qué medir
      const conManzana = indice.manzanas.some((m) => dentroDe([m], ...mundo(0, 0))); expect(conManzana, `${e.id}: frente fuera de la manzana`).toBe(e.id !== '1432750897');
      if (f.portico && conManzana) for (const s of [-1, 1]) expect(indice.manzanas.some((m) => dentroDe([m], ...mundo((s * f.portico!.ancho) / 2, f.portico!.sale))), `${e.id}: un poste del pórtico en la calle`).toBe(true);
      const [cx, cy] = mundo(0, 0), [ux, uy] = [mundo(1, 0)[0] - cx, mundo(1, 0)[1] - cy], ancho = Math.max(f.portico ? f.portico.ancho / 2 + 0.6 : 0, (f.puerta?.ancho ?? 1) / 2 + 0.4);
      for (const [x, y] of postes) { const s = (x - cx) * ux + (y - cy) * uy, o = (x - cx) * uy - (y - cy) * ux; expect(Math.abs(s) < ancho && o > 0 && o < 3, `${e.id}: poste indicador en la puerta`).toBe(false); }
      expect(caras(e).every((q) => q.pts.flat().every(Number.isFinite))).toBe(true);
    }
    const mamusia = indice.hitos.edificios.find((e) => e.id === '815953962')!; expect(mamusia.anillos[0].length).toBe(10); expect(ladoDe(mamusia as Edificio, 1).largo).toBeCloseTo(3.17, 1);
  });
  it('la línea del hastial es simétrica y su punta está en el medio', () => {
    for (const forma of [undefined, 'quebrada', 'chanfle'] as const) {
      const l = perfil({ ancho: 4, desde: 0, sube: 1, punta: 2, hondo: 3, forma }), n = l.length; expect(l[(n - 1) / 2]).toEqual([0, 3]);
      l.forEach(([s, z], i) => { expect(s).toBeCloseTo(-l[n - 1 - i][0]); expect(z).toBeCloseTo(l[n - 1 - i][1]); });
    }
  });
  it('recorta los paños contra la pendiente de la punta', () => {
    expect(debajo([[0, 0], [1, 0], [1, 1], [0, 1]], 2, 1).length).toBe(4); expect(debajo([[0, 0], [1, 0], [1, 1], [0, 1]], -2, 1)).toEqual([]);
    const t = debajo([[0, 0], [1, 0], [1, 1], [0, 1]], 0, 1); expect(t.every(([x, y]) => y <= x + 1e-9)).toBe(true); expect(t.length).toBeGreaterThanOrEqual(3);
  });
  it('el nombre del cartel tiene todas sus letras góticas', () => { expect(hayGotica('Dublin')).toBe(true); expect(hayGotica('Zoé')).toBe(false); });
});

describe('patio del bar', () => {
  const { d, e, f } = con.find((q) => q.e.id === DUBLIN)!, l = ladoDe(e, f.lado), puestos = d.calle!.puestos;
  const cosas = PATIO.flatMap((t) => (puestos[t] ?? []).filter((q) => Math.hypot(q[0] + d.origen[0] + 14, q[1] + d.origen[1] + 48) < 14).flatMap(([x, y, g, , datos]) => {
    const m = MUEBLES[t], b = typeof m.bultos === 'function' ? m.bultos(datos ?? {}) : m.bultos ?? [[0, 0, m.radio]];
    return b.map(([u, w, r]) => ({ t, x: x + u * Math.cos(g) + w * Math.sin(g), y: y + u * Math.sin(g) - w * Math.cos(g), r }));
  }));
  const manzana = indice.manzanas.find((a) => dentroDe([a], -14, -48))!;
  const alCordon = (x: number, y: number) => { let m = Infinity; for (let i = 0; i < manzana.length; i += 2) { const j = (i + 2) % manzana.length, [ax, ay, bx, by] = [manzana[i], manzana[i + 1], manzana[j], manzana[j + 1]], t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1))); m = Math.min(m, Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y)); } return m; };
  it('va con lo de la calle, que en Potato se apaga, y está sobre la vereda', () => {
    for (const t of PATIO) expect(puestos[t]?.length, t).toBeGreaterThan(0);
    expect(cosas.length).toBeGreaterThan(30);
    const baldosa = d.veredas.concat(cuadrados.find((c) => c.origen[0] === d.origen[0] + indice.lado && c.origen[1] === d.origen[1])!.veredas.map((v) => ({ ...v, v: v.v.map((q, i) => (i % 3 ? q : q + indice.lado)) })));
    for (const c of cosas) {
      expect(dentroDe(e.anillos, c.x, c.y), c.t).toBe(false); expect(dentroDe([manzana], c.x + d.origen[0], c.y + d.origen[1]), c.t).toBe(true);
      expect(baldosa.some(({ v }) => { for (let i = 0; i < v.length; i += 9) if (dentroDe([[v[i], v[i + 1], v[i + 3], v[i + 4], v[i + 6], v[i + 7]]], c.x, c.y)) return true; return false; }), `${c.t} sin baldosa`).toBe(true);
    }
  });
  it('deja pasar: por la vereda de una calle a la otra, y hasta la puerta', () => {
    const libre = (s: number, o: number) => { const [x, y] = l.p(s, o, 0); return !dentroDe(e.anillos, x, y) && cosas.every((c) => Math.hypot(c.x - x, c.y - y) > c.r + 0.35) && alCordon(x + d.origen[0], y + d.origen[1]) > 0.3; }, m = l.largo / 2;
    for (let s = -8; s <= 8; s += 0.25) { const o = Math.min(7.6, 11.2 - Math.abs(s) * 0.85); expect([-0.6, -0.3, 0, 0.3, 0.6].filter((q) => libre(m + s, o + q)).length, `s ${s}`).toBeGreaterThanOrEqual(3); }
    for (let o = 0.6; o < 7.6; o += 0.25) expect(libre(m, o), `o ${o}`).toBe(true);
  });
  it('cada mueble pesa poco, se apoya en el piso y mide lo de una persona', () => {
    for (const [t, tope, alto] of [['mesa-bar', 480, 2.9], ['cantero-madera', 400, 1.2], ['barril', 540, 1.5], ['pizarra', 400, 1.6]] as const) for (const datos of [undefined, { con: 'sombrilla' }]) {
      const juntas = MUEBLES[t].modelo(datos).juntas(); expect(juntas.map(([m]) => m)).toEqual(['pintado']);
      const g = juntas[0][1]; g.computeBoundingBox(); const b = g.boundingBox ?? new Box3();
      expect(g.getAttribute('position').count / 3, t).toBeLessThan(tope); expect(b.min.y).toBeLessThanOrEqual(0); expect(b.min.y).toBeGreaterThan(-0.1); expect(b.max.y, t).toBeLessThan(alto);
    }
  });
  it('de cerca, cada cosa tiene su modelo liviano, del mismo tamaño que la simple', () => {
    const nodos = new Map<string, { tris: number; max: number[]; min: number[] }>(); let total = 0;
    for (const f of ['barril', 'mesa', 'pizarra', 'cantero', 'plantas']) {
      const b = readFileSync(new URL(`../app/public/texturas/patio/${f}.glb`, import.meta.url)), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); total += b.length;
      for (const n of g.nodes) { const p = g.meshes[n.mesh].primitives, a = g.accessors[p[0].attributes.POSITION], m = (v: number[]) => v.map((q) => (q / 32767) * n.scale[0]); nodos.set(n.name, { tris: p.reduce((s: number, q: any) => s + g.accessors[q.indices].count / 3, 0), max: m(a.max), min: m(a.min) }); }
    }
    expect(total).toBeLessThan(800_000);
    const s = sombrilla(), caja = new Box3().setFromBufferAttribute(s.getAttribute('position') as any); nodos.set('sombrilla', { tris: s.getAttribute('position').count / 3, max: caja.max.toArray(), min: caja.min.toArray() });
    const lugares = [...DE_PATIO].flatMap((tipo) => (puestos[tipo] ?? []).filter((q) => Math.hypot(q[0] + d.origen[0] + 14, q[1] + d.origen[1] + 48) < 14).map(([x, y, , , datos]) => ({ tipo, m: new Matrix4().makeTranslation(x, 0, -y), datos })));
    const l = repartir(lugares); let tris = 0; for (const [n, q] of l) { expect(nodos.has(n), n).toBe(true); tris += nodos.get(n)!.tris * q.length; }
    expect(l.size).toBeLessThanOrEqual(11); expect(tris).toBeLessThan(75_000); // un dibujo por modelo
    for (const [tipo, datos] of [['barril', {}], ['pizarra', {}], ['mesa-bar', { con: 'sombrilla' }], ['cantero-madera', { largo: 3.2 }]] as const) {
      const cerca = new Box3(), v = new Box3(); for (const [n, q] of repartir([{ tipo, m: new Matrix4(), datos }])) for (const { m } of q) { const c = nodos.get(n)!; cerca.union(v.set(v.min.fromArray(c.min), v.max.fromArray(c.max)).applyMatrix4(m)); }
      const g = MUEBLES[tipo].modelo(datos).juntas()[0][1]; g.computeBoundingBox(); const b = g.boundingBox!;
      expect(Math.abs(b.max.y - cerca.max.y), tipo).toBeLessThan(0.2); expect(Math.abs(b.max.x - cerca.max.x), tipo).toBeLessThan(0.15); expect(cerca.min.y).toBeGreaterThan(-0.05); expect(cerca.min.y).toBeLessThan(0.02);
    }
  });
});
