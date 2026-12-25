import { describe, expect, it } from 'vitest';
import { Arroyos, type DatosArroyos } from '../app/src/arroyo';
import { HONDO, armarArroyo, conArroyos, conRios, correrTramo, dondeEmpieza, fallaDe, nivelar, type ArroyoPropio } from '../app/src/arroyosCambiados';
import { CampoCauce, medioDe, metrosDe, repartir, type CauceCambiado } from '../app/src/campoCauce';
import { Capa, VACIAS, estaVacia, validar, type Ediciones, type Lugar } from '../app/src/ediciones';
import { dentroDe } from '../app/src/relieve';
import { escribir } from '../editor/servidor';
import { resumir } from '../editor/resumir';
import { diferencias } from '../app/editor/historia';
import { Tramos, conAire, conK, conNodos, conTramo, ensanchar, ensancharNodo, fallaArroyo, fallaTramo, limitar, lugarEnTramo, medirLibre, quieto, sumarNodo, unirArroyo } from '../app/editor/tramos';
import type { DatosChunk } from '../app/src/chunks';
import { indice, json, mundo, r } from './suelo';

const d: DatosArroyos = json('arroyos.json'), alto = (x: number, y: number) => r.base(x, -y), POCA = d.cauces.find((c) => c.nombre === 'Arroyo Pocahullo')!;
const est = (e: number[]) => Array.from({ length: e.length / 7 }, (_, i) => e.slice(i * 7, i * 7 + 7)), E = est(POCA.e);
/** El primer tramo libre bien largo, lejos de los puentes. */
const libre = (() => { const tapa = (q: number[]) => d.puentes.some((p) => { for (let i = 0; i < p.piso.length; i += 6) { const [x, y] = medioDe(q); if (Math.hypot(p.piso[i] - x, p.piso[i + 1] - y) < 16) return true; } return false; }); let i = 0; for (let a = 0; a < E.length; a++) { if (tapa(E[a])) i = a + 1; else if (a - i === 60) return i; } throw new Error('sin tramo'); })();
const eje = E.slice(libre, libre + 60).map((q) => q.slice(0, 4) as [number, number, number, number]), S = metrosDe(eje), T = S.at(-1)!;
const cauce = (n: Partial<CauceCambiado['nodos'][number]> = {}): CauceCambiado => ({ nombre: POCA.nombre, eje, nodos: [{ s: T * 0.3, mueve: [0, 0], k: 1, aire: [20, 20] }, { s: T / 2, mueve: [0, 0], k: 1, aire: [20, 20], ...n }, { s: T * 0.7, mueve: [0, 0], k: 1, aire: [20, 20] }] });
const ancho = (q: readonly number[]) => Math.hypot(q[0] - q[2], q[1] - q[3]);
/** El medio del tramo, y para dónde es la izquierda. */
const M = eje[30], lado: Lugar = [(M[0] - M[2]) / ancho(M), (M[1] - M[3]) / ancho(M)];

describe('correr un tramo', () => {
  it('los valores entre nodos no se pasan', () => { const f = repartir([0, 10, 20, 30], [0, 5, 5, 0]); for (let x = 0; x <= 30; x += 0.5) { expect(f(x)).toBeGreaterThanOrEqual(-1e-9); expect(f(x)).toBeLessThanOrEqual(5 + 1e-9); } expect(f(10)).toBeCloseTo(5); });
  it('sin cambios no mueve nada, y las puntas quedan siempre', () => {
    const q = new CampoCauce(cauce()); q.es.forEach((o, i) => expect(o).toBe(eje[i])); const p: Lugar = medioDe(M); expect(q.ir(p)).toBe(p);
    const n = new CampoCauce(cauce({ mueve: [lado[0] * 4, lado[1] * 4], k: 1.5 })); expect(n.es[0]).toBe(eje[0]); expect(n.es.at(-1)).toBe(eje.at(-1));
  });
  it('la orilla va adonde va el cauce, y lejos queda quieto', () => {
    const q = new CampoCauce(cauce({ mueve: [lado[0] * 4, lado[1] * 4] })), k = eje.reduce((m, _, i) => (Math.abs(S[i] - T / 2) < Math.abs(S[m] - T / 2) ? i : m), 0), o = eje[k], n = q.es[k];
    expect(Math.hypot(medioDe(n)[0] - medioDe(o)[0], medioDe(n)[1] - medioDe(o)[1])).toBeCloseTo(4, 1); const v = q.ir([o[0], o[1]]); expect(Math.hypot(v[0] - n[0], v[1] - n[1])).toBeLessThan(0.05);
    const fuera: Lugar = [o[0] + lado[0] * 21, o[1] + lado[1] * 21]; expect(q.ir(fuera)).toBe(fuera); let antes = -Infinity; // lo del costado se junta, pero no se da vuelta
    for (let m = -25; m < 40; m++) { const [x, y] = q.ir([medioDe(o)[0] + lado[0] * m, medioDe(o)[1] + lado[1] * m]), s = x * lado[0] + y * lado[1]; expect(s).toBeGreaterThan(antes); antes = s; }
  });
  it('el ancho cambia solo cerca del nodo', () => { const q = new CampoCauce(cauce({ k: 2 })), k = q.es.map((o, i) => ancho(o) / ancho(eje[i])); expect(Math.max(...k)).toBeCloseTo(2, 1); expect(k[5]).toBeCloseTo(1); });
});

describe('el agua', () => {
  it('nunca sube, y avisa si tendría que subir', () => {
    const n = nivelar([10, 9, 9.4, 8, 7], [1, 1, 1, 1, 1]); n.agua.forEach((v, i) => i && expect(v).toBeLessThanOrEqual(n.agua[i - 1])); expect(fallaDe(n)).toBe('');
    expect(fallaDe(nivelar([10, 5, 9], [1, 1, 1], 9, 8))).toContain('subir'); expect(fallaDe(nivelar([10, 20, 9], [1, 1, 1], 9, 8))).toContain('pozo');
  });
  it('en un tramo movido sigue bajando y llega igual a la otra punta', () => {
    const c = cauce({ mueve: [lado[0] * 3, lado[1] * 3], k: 1.3 }), { e, nivel } = correrTramo(E, dondeEmpieza(E, eje), c, alto); expect(fallaDe(nivel)).toBe(''); expect(nivel.hondo).toBeLessThan(HONDO); expect(e[0]).toEqual(E[libre]); expect(e.at(-1)).toEqual(E[libre + 59]);
    e.forEach((q, i) => { if (!i) return; expect(q[6]).toBeLessThanOrEqual(e[i - 1][6] + 0.011); const a = medioDe(q), b = medioDe(e[i - 1]); expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(2.4); });
  });
  it('sin cambios son los mismos datos, y con uno los demás cauces no se tocan', () => {
    expect(conArroyos(d, {}, mundo, alto)).toBe(d); expect(conRios(mundo, {})).toBe(mundo);
    const c = cauce({ mueve: [lado[0] * 3, lado[1] * 3] }), n = conArroyos(d, { cauces: { c } }, mundo, alto); expect(n.cauces.filter((q, i) => q === d.cauces[i])).toHaveLength(d.cauces.length - 1); expect(n.puentes).toBe(d.puentes); expect(n.huecos.length).toBe(d.huecos.length);
    const o = medioDe(new CampoCauce(c).es[30]); expect(n.huecos.some((h) => dentroDe(h, ...o))).toBe(true); const borde: Lugar = [M[2] - lado[0] * -0.4, M[3] - lado[1] * -0.4]; expect(d.huecos.some((h) => dentroDe(h, ...borde))).toBe(true); expect(n.huecos.some((h) => dentroDe(h, ...borde))).toBe(false); // de donde se fue, el terreno vuelve
    expect(new Arroyos(n).piedras[0].length).toBeGreaterThan(10); const w = conRios(mundo, { cauces: { c } }); expect(w.vias.length).toBe(mundo.vias.length); expect([w.rios, w.vias]).not.toEqual([mundo.rios, mundo.vias]);
  });
});

describe('dibujar un arroyo', () => {
  // Desde 120 m ladera arriba hasta el medio del Calbuco
  const cal = est(d.cauces.find((c) => c.nombre === 'Arroyo Calbuco')!.e), fin = cal[Math.floor(cal.length / 3)], [fx, fy] = medioDe(fin), w = ancho(fin), u: Lugar = [(fin[0] - fin[2]) / w, (fin[1] - fin[3]) / w], sube = [1, -1].map((s) => ({ s, z: alto(fx + u[0] * s * 120, fy + u[1] * s * 120) })).sort((a, b) => b.z - a.z)[0].s;
  const nuevo: ArroyoPropio = { id: 'n', ancho: 3, puntos: [[fx, fy], [fx + u[0] * sube * 60, fy + u[1] * sube * 60], [fx + u[0] * sube * 120, fy + u[1] * sube * 120]] }, sinCalles = { vias: [], lagos: mundo.lagos };
  it('corre para abajo aunque se dibuje al revés, y se une a la altura del otro', () => {
    const h = armarArroyo(nuevo, d.cauces, sinCalles, alto)!; expect(h.une).toBe(true); expect(Math.hypot(...medioDe(h.e.at(-1)!).map((v, i) => v - [fx, fy][i]))).toBeLessThan(Math.max(1, 0.3 * w)); h.e.forEach((q, i) => i && expect(q[6]).toBeLessThanOrEqual(h.e[i - 1][6] + 0.011)); expect(h.e.at(-1)![6]).toBeCloseTo(fin[6], 0); expect(h.huecos).toHaveLength(1);
  });
  it('donde lo cruza una calle queda un tablero, y el terreno no se saca', () => {
    const [x, y] = nuevo.puntos[1], via = [0, 6, 'X', [x - u[1] * 50, y + u[0] * 50, x + u[1] * 50, y - u[0] * 50], 'residential'] as unknown as typeof mundo.vias[number], h = armarArroyo(nuevo, d.cauces, { ...sinCalles, vias: [via] }, alto)!; expect(h.cruza).toBe(true); expect(h.puentes).toHaveLength(1); expect(h.huecos).toHaveLength(2); expect(h.puentes[0].lados).toHaveLength(2); expect(h.huecos.some((q) => dentroDe(q, x, y))).toBe(false);
  });
});

describe('las puntas de un arroyo dibujado', () => {
  const cal = est(d.cauces.find((c) => c.nombre === 'Arroyo Calbuco')!.e), k = Math.floor(cal.length / 3), fin = cal[k], [fx, fy] = medioDe(fin), w = ancho(fin), u: Lugar = [(fin[0] - fin[2]) / w, (fin[1] - fin[3]) / w], s = alto(fx + u[0] * 60, fy + u[1] * 60) > alto(fx - u[0] * 60, fy - u[1] * 60) ? 1 : -1, en = (m: number): Lugar => [fx + u[0] * s * m, fy + u[1] * s * m], a: ArroyoPropio = { id: 'q', ancho: 5, puntos: [en(60), en(30), en(0)] };
  it('donde se une a otro, la orilla se abre', () => {
    const lagos = { vias: [], lagos: mundo.lagos }, antes = new Arroyos(d), ahora = new Arroyos(conArroyos(d, { arroyos: [a] }, lagos, alto)), [x, y] = en(w / 2 - 0.15), z = alto(x, y); expect(antes.hondura(x, -y, z)).toBeLessThan(0.7); expect(ahora.hondura(x, -y, z)).toBeGreaterThan(antes.hondura(x, -y, z) + 0.3);
    const [lx, ly] = [medioDe(cal[k + 30])[0], medioDe(cal[k + 30])[1]]; expect(ahora.hondura(lx, -ly, alto(lx, ly))).toBe(antes.hondura(lx, -ly, alto(lx, ly))); expect(ahora.piedras.slice(0, d.cauces.length).flat().length).toBeGreaterThan(antes.piedras.flat().length - 30);
  });
  it('si arranca sobre una calle, empieza al costado y no deja una losa', () => {
    const [x, y] = en(60), via = [0, 6, 'X', [x - u[1] * 40, y + u[0] * 40, x + u[1] * 40, y - u[0] * 40], 'residential'] as unknown as typeof mundo.vias[number], h = armarArroyo(a, d.cauces, { vias: [via], lagos: mundo.lagos }, alto)!; expect(h.cruza).toBe(false); expect(h.puentes).toHaveLength(0); const [px, py] = medioDe(h.e[0]); expect(Math.hypot(px - x, py - y)).toBeGreaterThan(5);
  });
});

describe('guardar', () => {
  const c = cauce({ mueve: [lado[0] * 3, lado[1] * 3] }), ed: Ediciones = { ...VACIAS, cauces: { t: c }, arroyos: [{ id: 'a1', ancho: 3, puntos: [[0, 0], [30, 10, 4]] }] };
  it('va y vuelve en formato 10, y se resume', () => {
    const t = escribir(ed); expect(t).toContain('"formato": 10'); const v = validar(JSON.parse(t)); expect(v.cauces).toEqual(ed.cauces); expect(v.arroyos).toEqual(ed.arroyos); expect(estaVacia(ed)).toBe(false); expect(resumir(VACIAS, ed)).toHaveLength(2);
    expect(() => validar({ ...ed, arroyos: [{ id: 'x', ancho: 90, puntos: [[0, 0], [1, 1]] }] })).toThrow(); expect(() => validar({ ...ed, cauces: { t: { ...c, nodos: [{ s: 1, mueve: [0], k: 1, aire: [1, 1] }] } } })).toThrow();
  });
  it('el pasto y los árboles de la orilla acompañan, y lo demás queda', () => {
    const capa = new Capa(ed, indice, () => false), k = capa.cuadradoDe(medioDe(M)), q = json(`chunks/${k}.json`) as DatosChunk, n = capa.chunk(k, q); expect(n.edificios).toBe(q.edificios); expect(new Capa(ed, indice, () => false).correr).toBe(capa.correr); const p: Lugar = [M[0] + lado[0], M[1] + lado[1]]; expect(capa.correr.ir(p)).not.toBe(p); const v = capa.correr.vuelta(capa.correr.ir(p)); expect(Math.hypot(v[0] - p[0], v[1] - p[1])).toBeLessThan(0.02);
  });
});

describe('los tramos en el editor', () => {
  const tr = new Tramos(d), t = tr.lista.filter((q) => q.nombre === POCA.nombre).sort((a, b) => b.largo - a.largo)[0], c = conNodos(t), nada = () => false, libre = medirLibre(t, nada), med = (n: number) => { const s = c.nodos[n].s, a = lugarEnTramo(c, s - 2), b = lugarEnTramo(c, s + 2), w = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / w, (b[0] - a[0]) / w]; };
  const corrido = (n: number, m: number) => { const u = med(n); return { ...c, nodos: c.nodos.map((o, i) => (i === n ? { ...o, mueve: [u[0] * m, u[1] * m] as Lugar } : o)) }; };
  it('cada arroyo se parte en los puentes, con claves distintas, y como viene está bien', () => {
    expect(tr.lista.length).toBeGreaterThan(12); expect(new Set(tr.lista.map((q) => q.clave)).size).toBe(tr.lista.length); expect(tr.en(medioDe(t.eje[20]))).toBe(t); expect(tr.en([0, 9000])).toBeNull();
    for (const q of tr.lista) { const l = medirLibre(q, nada), n = conAire(conNodos(q), l); expect(quieto(n)).toBe(true); expect(fallaTramo(n, l, tr.cauce(q), alto), q.clave).toBe(''); }
  });
  it('se mueve lo que se puede y dice qué lo frena', () => {
    const cauce = tr.cauce(t), bien = limitar(c, corrido(4, 2), libre, cauce, alto); expect(bien.porque).toBe(''); expect(Math.hypot(...bien.c.nodos[4].mueve)).toBeCloseTo(2, 1);
    const pared = medirLibre(t, (x, y) => { const q = lugarEnTramo(c, c.nodos[4].s), u = med(4); return (x - q[0]) * u[0] + (y - q[1]) * u[1] > q[2] / 2 + 5 && Math.hypot(x - q[0], y - q[1]) < 30; }), mal = limitar(c, corrido(4, 25), pared, cauce, alto); expect(mal.porque).toContain('casa'); const m = Math.hypot(...mal.c.nodos[4].mueve); expect(m).toBeGreaterThan(0.5); expect(m).toBeLessThan(5); expect(fallaTramo(mal.c, pared, cauce, alto)).toBe('');
  });
  it('al ensanchar todo, donde no entra queda más angosto', () => {
    const q = lugarEnTramo(c, c.nodos[4].s), l = medirLibre(t, (x, y) => Math.hypot(x - q[0], y - q[1]) > q[2] / 2 + 1 && Math.hypot(x - q[0], y - q[1]) < 12), n = ensanchar(c, 1.6, l, tr.cauce(t), alto); expect(n.porque).not.toBe(''); expect(n.c.nodos[4].k).toBeLessThan(1.4); expect(Math.max(...n.c.nodos.map((o) => o.k))).toBeCloseTo(1.6, 1); expect(fallaTramo(n.c, l, tr.cauce(t), alto)).toBe('');
  });
  it('contra una vereda crece para el otro lado', () => {
    const l = { izq: libre.izq.map(() => 0), der: libre.der }, cauce = tr.cauce(t), n = ensancharNodo(c, 4, 1.4, l, cauce, alto), g = ensanchar(c, 1.3, l, cauce, alto); expect(n.c.nodos[4].k).toBeGreaterThan(1.2); expect(fallaTramo(n.c, l, cauce, alto)).toBe(''); expect(g.c.nodos.filter((o) => o.k > 1.15).length).toBeGreaterThan(c.nodos.length / 2); expect(fallaTramo(g.c, l, cauce, alto)).toBe('');
  });
  it('sumar un punto no cambia lo demás, y el ancho no se pasa', () => { const n = sumarNodo(c, 3, lugarEnTramo(c, (c.nodos[2].s + c.nodos[3].s) / 2).slice(0, 2) as Lugar); expect(n.nodos).toHaveLength(c.nodos.length + 1); expect(quieto(n)).toBe(true); expect(conK(c, null, 99).nodos.every((o) => o.k === 3)).toBe(true); });
  it('lo agregado en la orilla acompaña, y volver lo deja donde estaba', () => {
    const q = t.eje[campo(t.eje, c.nodos[4].s)], en: Lugar = [q[0] + (q[0] - q[2]) * 0.1, q[1] + (q[1] - q[3]) * 0.1], ed: Ediciones = { ...VACIAS, cosas: [{ id: 'b', clase: 'objeto', tipo: 'banco', a: { en, giro: 0 } } as Ediciones['cosas'][number]] }, m = limitar(c, corrido(4, 3), libre, tr.cauce(t), alto).c;
    const n = conTramo(ed, t.clave, m); expect(Math.hypot(n.cosas[0].a!.en[0] - en[0], n.cosas[0].a!.en[1] - en[1])).toBeGreaterThan(1.5); const v = conTramo(n, t.clave, null); expect(v.cauces).toBeUndefined(); expect(Math.hypot(v.cosas[0].a!.en[0] - en[0], v.cosas[0].a!.en[1] - en[1])).toBeLessThan(0.05);
    expect(diferencias(ed, n, new Capa(ed, indice, () => false)).cuadrados.size).toBeGreaterThan(0);
  });
  it('un arroyo nuevo no pasa sobre casas ni sube, y la punta se une al que tiene cerca', () => {
    const a: ArroyoPropio = { id: 'z', ancho: 3, puntos: [[0, 0], [40, 0]] }, plano = (x: number) => 700 - x * 0.05, lomo = (x: number) => 700 + 12 * Math.exp(-(((x - 20) / 6) ** 2)), m = { vias: [], lagos: [] };
    expect(fallaArroyo(a, [], m, plano, () => '')).toBe(''); expect(fallaArroyo(a, [], m, plano, () => 'casa')).toContain('casa'); expect(fallaArroyo(a, [], m, lomo, () => '')).not.toBe(''); const q = medioDe(t.eje[30]); expect(unirArroyo([q[0] + 1, q[1]], d.cauces)).not.toBeNull(); expect(unirArroyo([q[0] + 900, q[1] + 3000], d.cauces)).toBeNull();
  });
});
function campo(eje: number[][], s: number) { const m = metrosDe(eje); let i = 0; while (m[i] < s) i++; return i; }
