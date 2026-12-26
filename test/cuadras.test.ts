import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Cuadras, anchoEntero, bordeCalle, conCuadras, conVereda, limitesVereda, topeEntero, veredaDe, medir, nombreDeCuadra, sinCuadras, type Cuadra, type Entorno, type Medida } from '../app/editor/cuadras';
import { Historia, diferencias } from '../app/editor/historia';
import { Manzanas, lejania } from '../app/src/centro';
import { Correr, anchoEn, conCalles, conIndice, correrPiso, largo, partir, pisosDe, rutasPartidas, tramo, type CalleCambiada } from '../app/src/callesCambiadas';
import { Capa, VACIAS, estaVacia, validar, type Lugar } from '../app/src/ediciones';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';
import type { Mundo } from '../app/src/relieve';
import { sinRutas, type DatosRutas } from '../app/src/rutasDatos';
import { escribir } from '../editor/servidor';
import { resumir } from '../editor/resumir';

const json = (r: string) => JSON.parse(readFileSync(new URL(`../app/public/datos/${r}`, import.meta.url), 'utf-8'));
const mundo = json('mundo.json') as Mundo, indice = json('chunks/indice.json') as IndiceChunks, cuadras = new Cuadras(mundo), manzanas = new Manzanas(indice.manzanas, indice.alto, indice.tierra, indice.borde, indice.rampas);
const entorno: Entorno = { manzana: (x, z) => manzanas.escalon(x, z) > 0, edificio: () => false, puente: () => false, hormigon: indice.hormigon };
const calle = (d: Partial<CalleCambiada> = {}): CalleCambiada => ({ nombre: 'A', puntos: [[0, 0], [100, 0]], bocas: [5, 5], era: { ancho: 10, tipo: 'asfalto', cordon: true }, ancho: 13, tipo: 'asfalto', ...d });
const medio = (c: Cuadra) => tramo(c.puntos, 0, largo(c.puntos) / 2).at(-1)!;
const avenida = cuadras.de('Avenida San Martín').find((c) => c.entre[0] && c.entre[1] && medir(c, entorno).era.cordon)!;

describe('correr lo que está al costado', () => {
  const k = new Correr({ a: calle() });
  it('la calzada se estira, la vereda cede y las casas quedan', () => {
    expect(k.ir([50, 5])).toEqual([50, 6.5]); expect(k.ir([50, -5])).toEqual([50, -6.5]); expect(k.ir([50, 2.5])[1]).toBeCloseTo(3.25); expect(k.ir([50, 8])[1]).toBeCloseTo(8.75);
    const lejos: Lugar = [50, 11]; expect(k.ir(lejos)).toBe(lejos); expect(k.ir([130, 5])[1]).toBe(5);
  });
  it('en la esquina se reparte con la cuadra que sigue, sin escalón', () => {
    const dos = new Correr({ a: calle(), b: calle({ puntos: [[100, 0], [200, 0]] }) }); for (const x of [94, 97, 100, 103, 106]) expect(Math.abs(dos.ir([x, 5])[1] - 6.5)).toBeLessThan(0.1);
    expect(k.ir([100, 5])[1]).toBeCloseTo(5.75); expect(k.ir([95, 5])[1]).toBeCloseTo(6.5); expect(k.ir([105, 5])[1]).toBeCloseTo(5);
  });
  it('la vuelta deshace la ida, también al angostar', () => {
    for (const q of [k, new Correr({ a: calle({ ancho: 6 }) }), new Correr({ a: calle(), b: calle({ puntos: [[100, -60], [100, 60]], bocas: [0, 0] }) })]) for (const p of [[50, 7], [98, 6], [20, -3], [100, 8], [3, 40]] as Lugar[]) { const v = q.vuelta(q.ir(p)); expect(Math.hypot(v[0] - p[0], v[1] - p[1])).toBeLessThan(0.01); }
  });
});

describe('las cuadras del mapa', () => {
  it('van de esquina a esquina, y desde cualquier lugar sale la misma', () => {
    expect(avenida.puntos.length).toBeGreaterThan(1); expect(largo(avenida.puntos)).toBeGreaterThan(50); expect(largo(avenida.puntos)).toBeLessThan(260); expect(avenida.entre.every(Boolean)).toBe(true);
    for (const f of [0.3, 0.5, 0.7]) expect(cuadras.en(tramo(avenida.puntos, 0, largo(avenida.puntos) * f).at(-1)!)?.clave).toBe(avenida.clave); expect(cuadras.en([-9000, 5000])).toBeNull();
    const todas = cuadras.de('Avenida San Martín'); expect(todas.length).toBeGreaterThan(8); expect(new Set(todas.map((c) => c.clave)).size).toBe(todas.length);
  });
  it('mide el ancho entre cordones y hasta dónde se puede', () => {
    const m = medir(avenida, entorno); expect(m.era.cordon).toBe(true); expect(m.era.ancho).toBeGreaterThan(9); expect(m.era.ancho).toBeLessThan(11.5); expect(m.era.tipo).toBe('hormigon'); expect(m.tope).toBeCloseTo(m.era.ancho + 9, 0);
    const [x, y] = medio(avenida), casa = medir(avenida, { ...entorno, edificio: (a, b) => Math.hypot(a - x, -b - y) < 60 && !(Math.hypot(a - x, -b - y) < 7) }); expect(casa.tope).toBeLessThan(m.tope); expect(casa.porque).toContain('edificio');
    expect(medir(avenida, { ...entorno, puente: () => true })).toMatchObject({ puente: true, tope: m.era.ancho });
  });
});

describe('cambiar una cuadra', () => {
  const m: Medida = medir(avenida, entorno), l = [{ c: avenida, m }], ed = conCuadras(VACIAS, l, { ancho: m.era.ancho + 3 }), c = ed.calles![avenida.clave];
  it('se guarda, se lee, se resume y se deshace en un paso', () => {
    expect(escribir(ed)).toContain('"formato": 9'); expect(validar(JSON.parse(escribir(ed))).calles).toEqual(ed.calles); expect(estaVacia(ed)).toBe(false); expect(resumir(VACIAS, ed)).toEqual(['1 cuadra con otro ancho, vereda o piso']);
    expect(conCuadras(ed, l, { ancho: m.era.ancho })).toEqual(VACIAS); expect(sinCuadras(ed, [avenida.clave])).toEqual(VACIAS); expect(conCuadras(VACIAS, l, { ancho: 99 }).calles![avenida.clave].ancho).toBe(m.tope);
    expect(conCuadras(ed, l, { tipo: 'ripio' }).calles![avenida.clave]).toMatchObject({ ancho: c.ancho, tipo: 'ripio', era: m.era }); const h = new Historia(VACIAS); h.hacer(ed); h.deshacer(); expect(h.actual).toBe(VACIAS);
    for (const mala of [{ ancho: 90 }, { tipo: 'barro' }, { puntos: [[0, 0]] }, { bocas: [1] }]) expect(() => validar({ ...ed, calles: { x: { ...c, ...mala } } })).toThrow();
  });
  it('solo cambia esa cuadra de la calle, y las demás conservan su número', () => {
    const n = conCalles(mundo, ed.calles), suyas = n.vias.filter((v) => v[1] === c.ancho && v[2] === c.nombre), total = (w: Mundo) => w.vias.filter((v) => v[2] === c.nombre).reduce((s, v) => { for (let i = 0; i + 3 < v[3].length; i += 2) s += Math.hypot(v[3][i + 2] - v[3][i], v[3][i + 3] - v[3][i + 1]); return s; }, 0);
    expect(suyas.length).toBeGreaterThan(0); expect(total(n)).toBeCloseTo(total(mundo), 0); expect(mundo.vias.filter((v, i) => n.vias[i] !== v).length).toBeLessThan(4); expect(conCalles(mundo, undefined)).toBe(mundo);
    expect(partir([[50, -40], [50, 40]], calle())).toBeNull(); expect(partir([[-50, 0], [150, 0]], calle())!.map((q) => q.adentro)).toEqual([false, true, false]);
  });
  it('el cordón, la manzana y la vereda quedan donde dice el ancho nuevo', () => {
    const i = conIndice(indice, ed.calles), nuevas = new Manzanas(i.manzanas, i.alto, i.tierra, i.borde, i.rampas); expect(medir(avenida, { ...entorno, manzana: (x, z) => nuevas.escalon(x, z) > 0 }).era.ancho).toBeCloseTo(c.ancho, 0);
    expect(i.manzanas.filter((q, k) => q === indice.manzanas[k]).length).toBeGreaterThan(indice.manzanas.length - 12); expect(conIndice(indice)).toBe(indice);
    const capa = new Capa(ed, indice, () => false), k = capa.cuadradoDe(medio(avenida)), d = json(`chunks/${k}.json`) as DatosChunk, n = capa.chunk(k, d), eje = [avenida.puntos.flat()], cerca = (q: DatosChunk) => { let t = Infinity; for (let j = 0; j < q.cordon.length; j += 3) { const x = q.cordon[j] + d.origen[0], y = q.cordon[j + 1] + d.origen[1]; if (Math.hypot(x - medio(avenida)[0], y - medio(avenida)[1]) < 40) t = Math.min(t, lejania(eje, x, y)); } return t; };
    expect(n.cordon).not.toBe(d.cordon); expect(cerca(n) - cerca(d)).toBeCloseTo((c.ancho - m.era.ancho) / 2, 0); expect(capa.chunk(k, d).cordon).toBe(n.cordon); expect(n.edificios).toBe(d.edificios); expect(diferencias(VACIAS, ed, capa).cuadrados.has(k)).toBe(true);
    const otro = Object.keys(indice.chunks).find((q) => { const [a, b] = q.split('_').map(Number), [e, f] = k.split('_').map(Number); return Math.hypot(a - e, b - f) > 3; })!, lejos = json(`chunks/${otro}.json`) as DatosChunk; expect(correrPiso(lejos, capa.correr, indice.lado, () => 0)).toBe(lejos);
    const { lista } = capa.objetos(k, d), corridos = lista.filter((o) => o.de); expect(corridos.length).toBeGreaterThan(0); for (const o of corridos) expect(Math.hypot(o.en[0] - o.de![0], o.en[1] - o.de![1])).toBeLessThan((c.ancho - m.era.ancho) / 2 + 0.01);
  });
  it('lo agregado sobre la vereda la acompaña, y vuelve', () => {
    const [x, y] = medio(avenida), [a, b] = [avenida.puntos[0], avenida.puntos.at(-1)!], L = Math.hypot(b[0] - a[0], b[1] - a[1]), en = (d: number): Lugar => [Math.round((x - ((b[1] - a[1]) / L) * d) * 100) / 100, Math.round((y + ((b[0] - a[0]) / L) * d) * 100) / 100];
    const con = { ...VACIAS, cosas: [{ id: 'q', clase: 'objeto' as const, tipo: 'banco', capa: 'calle' as const, a: { en: en(m.era.ancho / 2 + 1), giro: 0, escala: 1 } }] }, n = conCuadras(con, l, { ancho: m.era.ancho + 3 }), va = n.cosas[0].a!.en, ido = lejania([avenida.puntos.flat()], ...va);
    expect(ido).toBeGreaterThan(m.era.ancho / 2 + 1.5); const v = sinCuadras(n, [avenida.clave]).cosas[0].a!.en; expect(Math.hypot(v[0] - con.cosas[0].a.en[0], v[1] - con.cosas[0].a.en[1])).toBeLessThan(0.03);
  });
  it('el piso: hormigón en tramos, ripio encima del asfalto del centro, sin meterse en los cruces', () => {
    expect(pisosDe({ a: calle({ tipo: 'ripio' }) })).toMatchObject([{ ripio: { ancho: 13, puntos: [5, 0, 95, 0] } }]); expect(pisosDe({ a: calle({ tipo: 'hormigon' }) })[0].rampa.hormigon).toBeCloseTo(13.6); expect(pisosDe({ a: calle() })).toEqual([]); expect(pisosDe({ a: calle({ tipo: 'ripio', era: { ancho: 7, tipo: 'asfalto' } }) })).toEqual([]);
    expect(nombreDeCuadra('Cuadra', ['Roca', 'Moreno'])).toBe('Cuadra, entre Roca y Moreno'); expect(bordeCalle([[0, 0], [20, 0]], 10, () => 0).length % 6).toBe(0);
  });
  it('partir una calle no corre las rutas, y las rutas no se cambian', () => {
    const rutas = json('rutas.json') as DatosRutas; expect(rutasPartidas(mundo, rutas)).toBe(rutas); const largoVias = (w: Mundo, d: DatosRutas) => sinRutas(w.vias, d).reduce((t, [v]) => { for (let i = 0; i + 3 < v[3].length; i += 2) t += Math.hypot(v[3][i + 2] - v[3][i], v[3][i + 3] - v[3][i + 1]); return t; }, 0);
    let hay = 0; for (const k of Object.keys(rutas.vias)) { const v = mundo.vias[+k], q = cuadras.de(v[2]).find((c) => c.ancho === v[1]); if (!q) continue; const calles = { [q.clave]: { nombre: q.nombre, puntos: q.puntos, bocas: q.bocas, era: { ancho: q.ancho, tipo: 'asfalto' as const }, ancho: q.ancho, tipo: 'asfalto' as const } }, w = conCalles(mundo, calles); if (w.vias.length === mundo.vias.length) continue; hay++; expect(Math.abs(largoVias(w, rutasPartidas(mundo, rutas, calles)) - largoVias(mundo, rutas))).toBeLessThan(2); }
    expect(hay).toBeGreaterThan(3);
    const r = medir(avenida, { ...entorno, ruta: () => true }); expect(r.ruta).toBe(true); expect(conCuadras(VACIAS, [{ c: avenida, m: r }], { ancho: 12, tipo: 'ripio' })).toEqual(VACIAS);
  });
});

describe('la cuadra entera', () => {
  const aprieta: Entorno = { ...entorno, edificio: (a, b) => { const [x, y] = medio(avenida); return Math.hypot(a - x, -b - y) > 7 && Math.hypot(a - x, -b - y) < 10; }, baldosa: () => true }, m = medir(avenida, aprieta), q = { c: avenida, m };
  it('una pared cerca no traba al resto: ahí se angosta y después se vuelve a abrir', () => {
    expect(topeEntero(m)).toBeGreaterThan(m.tope + 2); const { nodos } = anchoEntero(m, topeEntero(m)), c = { ancho: 0, nodos }; expect(Math.max(...nodos!.map((n) => n.ancho))).toBeCloseTo(topeEntero(m), 1); for (const t of m.topes) expect(anchoEn(c, t.s)).toBeLessThanOrEqual(t.tope + 0.01);
    for (let i = 1; i < nodos!.length; i++) expect(Math.abs(nodos![i].ancho - nodos![i - 1].ancho)).toBeLessThanOrEqual((nodos![i].s - nodos![i - 1].s) * 0.5 + 0.03); expect(anchoEntero(m, m.tope)).toEqual({ ancho: m.tope }); validar(JSON.parse(escribir(conCuadras(VACIAS, [q], { ancho: 99 }))));
  });
  const libre = medir(avenida, { ...entorno, baldosa: () => true }), suyo = { c: avenida, m: { ...libre, vereda: 6 } };
  it('la vereda sale de la calle o del terreno, se guarda y vuelve', () => {
    const a = conVereda(VACIAS, [suyo], 4, 'calle').calles![avenida.clave]; expect(a.vereda).toBeUndefined(); expect(a.ancho).toBeCloseTo(libre.era.ancho + 4); expect(veredaDe(suyo.m, a)).toBeCloseTo(4);
    const ed = conVereda(VACIAS, [suyo], 3, 'terreno'), b = ed.calles![avenida.clave]; expect(b).toMatchObject({ vereda: 3, ancho: libre.era.ancho, era: { vereda: 6 } }); expect(escribir(ed)).toContain('"formato": 15'); expect(validar(JSON.parse(escribir(ed))).calles).toEqual(ed.calles);
    expect(diferencias(VACIAS, ed, { cuadradoDe: (p: Lugar) => `${Math.floor(p[0] / 100)}` } as unknown as Capa).cuadrados.size).toBeGreaterThan(0); expect(conVereda(ed, [suyo], 6, 'terreno')).toEqual(VACIAS); expect(conVereda(ed, [suyo], 6, 'calle')).toEqual(VACIAS); expect(conCuadras(ed, [suyo], { ancho: libre.era.ancho + 2 }).calles![avenida.clave]).toMatchObject({ vereda: 3, ancho: libre.era.ancho + 2 }); expect(() => validar({ ...ed, calles: { x: { ...b, vereda: 90 } } })).toThrow();
  });
  it('no pasa la pared, y lo del costado se corre sin saltos y se puede deshacer', () => {
    expect(limitesVereda({ ...suyo.m, muro: libre.era.ancho / 2 + 7 }, 'terreno')[1]).toBeCloseTo(7); expect(limitesVereda({ ...suyo.m, muro: libre.era.ancho / 2 + 4 }, 'terreno')[1]).toBeCloseTo(6);
    for (const v of [1.5, 3, 9, 12]) { const k = new Correr({ a: calle({ ancho: 10, vereda: v, era: { ancho: 10, tipo: 'asfalto', cordon: true, vereda: 4 } }) }); expect(k.ir([50, 5])[1]).toBeCloseTo(5); expect(k.ir([50, 9])[1]).toBeCloseTo(5 + v); let y = 0; for (let d = 0.5; d < 30; d += 0.5) { const n = k.ir([50, d])[1]; expect(n).toBeGreaterThan(y); y = n; const w = k.vuelta([50, n]); expect(Math.abs(w[1] - d)).toBeLessThan(0.02); } expect(k.ir([50, 25])[1]).toBe(25); }
  });
});
