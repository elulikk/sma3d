import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conNodo, correrNodo, entra, nodosDe, sumarNodo, topeDe } from '../app/editor/anchar';
import { Cuadras, conAnchos, conCuadras, medir, sinCuadras, type Entorno } from '../app/editor/cuadras';
import { diferencias } from '../app/editor/historia';
import { Manzanas } from '../app/src/centro';
import { Correr, afinar, anchoEn, conCalles, conIndice, correrPiso, largo, pisosDe, rutasPartidas, tramo, type CalleCambiada } from '../app/src/callesCambiadas';
import { Capa, VACIAS, validar, type Lugar } from '../app/src/ediciones';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';
import type { Mundo } from '../app/src/relieve';
import type { DatosRutas } from '../app/src/rutasDatos';
import { escribir } from '../editor/servidor';

const json = (r: string) => JSON.parse(readFileSync(new URL(`../app/public/datos/${r}`, import.meta.url), 'utf-8'));
const mundo = json('mundo.json') as Mundo, indice = json('chunks/indice.json') as IndiceChunks, cuadras = new Cuadras(mundo), manzanas = new Manzanas(indice.manzanas, indice.alto, indice.tierra, indice.borde, indice.rampas);
const entorno: Entorno = { manzana: (x, z) => manzanas.escalon(x, z) > 0, edificio: () => false, puente: () => false, hormigon: indice.hormigon };
const c = cuadras.de('Avenida San Martín').find((q) => q.entre[0] && q.entre[1] && medir(q, entorno).era.cordon)!, m = medir(c, entorno), q = { c, m }, base = nodosDe(q, VACIAS), k = base.length >> 1, era = m.era.ancho;
const recta: CalleCambiada = { nombre: 'A', puntos: [[0, 0], [100, 0]], bocas: [5, 5], era: { ancho: 10, tipo: 'asfalto', cordon: true }, ancho: 10, tipo: 'asfalto', nodos: [{ s: 5, ancho: 10 }, { s: 50, ancho: 14 }, { s: 95, ancho: 10 }] };

describe('el ancho a lo largo', () => {
  it('pasa de a poco de un nodo a otro, y lo del costado acompaña', () => {
    expect(anchoEn(recta, 0)).toBe(10); expect(anchoEn(recta, 50)).toBe(14); expect(anchoEn(recta, 27.5)).toBeCloseTo(12); expect(anchoEn(recta, 200)).toBe(10); expect(anchoEn({ ancho: 7 }, 30)).toBe(7);
    const r = new Correr({ a: recta }); expect(r.ir([50, 5])[1]).toBeCloseTo(7); expect(r.ir([5, 5])[1]).toBeCloseTo(5); const v = r.vuelta(r.ir([40, 7])); expect(Math.hypot(v[0] - 40, v[1] - 7)).toBeLessThan(0.01);
  });
  it('los triángulos largos se parten sin dejar luz ni perder superficie', () => {
    const r = new Correr({ a: recta }), piso = [0, 5, 0, 100, 5, 0, 100, 9, 0, 0, 5, 0, 100, 9, 0, 0, 9, 0], cordon = [0, 5, 0, 100, 5, 0, 100, 5, 0.2, 0, 5, 0, 100, 5, 0.2, 0, 5, 0.2], a = afinar(piso, 3, r, 0, 0), b = afinar(cordon, 3, r, 0, 0);
    const area = (l: number[]) => { let t = 0; for (let i = 0; i < l.length; i += 9) t += Math.abs((l[i + 3] - l[i]) * (l[i + 7] - l[i + 1]) - (l[i + 6] - l[i]) * (l[i + 4] - l[i + 1])) / 2; return t; }, orilla = (l: number[]) => [...new Set(Array.from({ length: l.length / 3 }, (_, i) => i * 3).filter((i) => l[i + 1] === 5).map((i) => l[i]))].sort((x, y) => x - y);
    expect(a.length).toBeGreaterThan(piso.length); expect(area(a)).toBeCloseTo(400); expect(orilla(a)).toEqual(orilla(b)); // el cordón y la vereda se parten en los mismos lugares
    for (let i = 0; i < b.length; i += 9) expect(Math.max(b[i + 2], b[i + 5], b[i + 8])).toBe(0.2); // cada pedazo de la cara llega al filo
    const x = orilla(a); for (let i = 1; i < x.length; i++) { const f = (x[i] + x[i - 1]) / 2, recto = (r.ir([x[i], 5])[1] + r.ir([x[i - 1], 5])[1]) / 2; expect(Math.abs(r.ir([f, 5])[1] - recto)).toBeLessThan(0.04); }
    expect(afinar(piso, 3, new Correr({ a: { ...recta, nodos: undefined, ancho: 14 } }), 0, 0)).toEqual(piso);
  });
});

describe('los nodos de una cuadra', () => {
  const n = conNodo(q, base, k, era + 3).nodos, ed = conAnchos(VACIAS, q, n);
  it('se guarda aparte del formato de siempre, se lee y vuelve', () => {
    expect(base.length).toBeGreaterThan(2); expect(ed.calles![c.clave].nodos).toHaveLength(base.length); expect(escribir(ed)).toContain('"formato": 11'); expect(validar(JSON.parse(escribir(ed))).calles).toEqual(ed.calles); expect(nodosDe(q, ed)).toEqual(n);
    const pareja = conCuadras(ed, [q], { ancho: era + 2 }); expect(pareja.calles![c.clave].nodos).toBeUndefined(); expect(escribir(pareja)).toContain('"formato": 9'); expect(conAnchos(ed, q, base)).toEqual(VACIAS); expect(sinCuadras(ed, [c.clave])).toEqual(VACIAS);
    expect(conCuadras(ed, [q], { tipo: 'ripio' }).calles![c.clave]).toMatchObject({ tipo: 'ripio', nodos: n }); expect(conAnchos(VACIAS, { c, m: { ...m, puente: true } }, n)).toBe(VACIAS);
    for (const nodos of [[], [{ s: 1, ancho: 9 }], [{ s: 9, ancho: 9 }, { s: 3, ancho: 9 }], [{ s: 1, ancho: 99 }, { s: 3, ancho: 9 }], 'x']) expect(() => validar({ ...ed, calles: { x: { ...ed.calles![c.clave], nodos } } })).toThrow();
  });
  it('cada lugar tiene su límite: una casa frena solo ahí', () => {
    const [x, y] = tramo(c.puntos, 0, base[k].s).at(-1)!, cerca = medir(c, { ...entorno, edificio: (a, b) => { const d = Math.hypot(a - x, -b - y); return d > era / 2 + 2.5 && d < era / 2 + 6; } }), p = { c, m: cerca };
    expect(topeDe(cerca, base, k).tope).toBeLessThan(topeDe(m, base, k).tope); expect(topeDe(cerca, base, k).porque).toContain('edificio'); const r = conNodo(p, base, k, 40); expect(r.porque).toContain('edificio'); expect(entra(cerca, r.nodos)).toBe(true); expect(topeDe(cerca, base, 0).tope).toBeGreaterThan(r.nodos[k].ancho); expect(conNodo(p, base, k, 0).nodos[k].ancho).toBe(4);
  });
  it('un punto se corre sin pasar a los vecinos, y sumar uno no cambia nada', () => {
    const l = correrNodo(q, n, k, 9999); expect(l[k].s).toBeLessThan(l[k + 1].s); expect(l[k].ancho).toBe(n[k].ancho); expect(correrNodo(q, n, k, -50)[k].s).toBeGreaterThan(n[k - 1].s); const s = (n[k - 1].s + n[k].s) / 2, mas = sumarNodo(n, k, s); expect(mas).toHaveLength(n.length + 1); expect(anchoEn({ ancho: 0, nodos: mas }, s)).toBeCloseTo(anchoEn({ ancho: 0, nodos: n }, s), 1);
  });
  it('en el mapa se ensancha en el medio y en las esquinas queda como estaba', () => {
    const i = conIndice(indice, ed.calles), nuevas = new Manzanas(i.manzanas, i.alto, i.tierra, i.borde, i.rampas), ancho = (s: number) => { const [a, b] = [tramo(c.puntos, 0, s - 0.5).at(-1)!, tramo(c.puntos, 0, s + 0.5).at(-1)!], d = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; return (w: Manzanas) => [1, -1].reduce((t, l) => { for (let r = 1; r < 14; r += 0.05) if (w.escalon(a[0] - u[1] * l * r, -(a[1] + u[0] * l * r)) > 0) return t + r; return NaN; }, 0); };
    const medio = ancho(n[k].s); expect(medio(nuevas) - medio(manzanas)).toBeCloseTo(3, 0); const punta = ancho(n[0].s + 2); expect(Math.abs(punta(nuevas) - punta(manzanas))).toBeLessThan(0.3);
    const w = conCalles(mundo, ed.calles), suyas = w.vias.filter((v) => v[2] === c.nombre), largoDe = (z: Mundo) => z.vias.reduce((t, v) => { if (v[2] === c.nombre) for (let j = 0; j + 3 < v[3].length; j += 2) t += Math.hypot(v[3][j + 2] - v[3][j], v[3][j + 3] - v[3][j + 1]); return t; }, 0); expect(Math.max(...suyas.map((v) => v[1]))).toBeCloseTo(era + 3, 0); expect(new Set(suyas.map((v) => v[1])).size).toBeGreaterThan(5); expect(largoDe(w)).toBeCloseTo(largoDe(mundo), 0);
    const rutas = json('rutas.json') as DatosRutas; for (const [v, l] of Object.entries(rutasPartidas(mundo, rutas, ed.calles).vias)) for (const [a, b] of l) { const p = w.vias[+v][3]; let L = 0; for (let j = 0; j + 3 < p.length; j += 2) L += Math.hypot(p[j + 2] - p[j], p[j + 3] - p[j + 1]); expect(b).toBeGreaterThan(a); expect(b).toBeLessThan(L + 1); }
    expect(Math.max(...pisosDe(conCuadras(ed, [q], { tipo: 'hormigon' }).calles).map((p) => p.rampa.hormigon ?? 0), ...pisosDe(conCuadras(ed, [q], { tipo: 'ripio' }).calles).map((p) => p.ripio?.ancho ?? 0))).toBeGreaterThan(era + 2.5);
  });
  it('la vereda del cuadrado se parte y sigue al cordón, y lo que no toca queda igual', () => {
    const capa = new Capa(ed, indice, () => false), lugar = tramo(c.puntos, 0, n[k].s).at(-1)! as Lugar, clave = capa.cuadradoDe(lugar), d = json(`chunks/${clave}.json`) as DatosChunk, x = capa.chunk(clave, d); expect(x.cordon.length % 18 === 0 || x.cordon.length % 9 === 0).toBe(true); expect(x.cordon.length).toBeGreaterThan(d.cordon.length); expect(x.cordon.every(Number.isFinite)).toBe(true); expect(x.edificios).toBe(d.edificios);
    for (const v of x.veredas) { expect(v.v.length % 9).toBe(0); expect((v.borde?.length ?? 0) % 12).toBe(0); } expect(diferencias(VACIAS, ed, capa).cuadrados.has(clave)).toBe(true); expect(largo(c.puntos)).toBeGreaterThan(n[k].s);
  });
});

it('en las cuadras de verdad, un ancho que sube y baja no se cuelga partiendo el piso', () => {
  const [ex, ey] = indice.esquina, L = indice.lado, todas = ['Mariano Moreno', 'Avenida San Martín', 'Coronel Díaz', 'Juez del Valle'].flatMap((n) => cuadras.de(n)).filter((q) => Math.hypot(q.puntos[0][0], q.puntos[0][1]) < 600); expect(todas.length).toBeGreaterThan(20);
  for (const q of todas) {
    const m = medir(q, entorno), S = largo(q.puntos), w = m.era.ancho, nodos = [{ s: q.bocas[0], ancho: w + 6 }]; if (!m.era.cordon) continue; for (let s = q.bocas[0] + 3, i = 0; s < S - q.bocas[1] - 3; s += 3, i++) nodos.push({ s, ancho: w + 3 + 3 * Math.cos(i * 0.45) });
    const k = new Correr({ a: { nombre: q.nombre, puntos: q.puntos, bocas: q.bocas, era: m.era, ancho: w + 3, tipo: m.era.tipo, nodos } }); for (const u of new Set(q.puntos.map(([x, y]) => `${Math.floor((x - ex) / L)}_${Math.floor((ey - y) / L)}`))) if (u in indice.chunks) { const d = json(`chunks/${u}.json`) as DatosChunk; expect(correrPiso(d, k, L, () => 0).cordon.every(Number.isFinite)).toBe(true); }
  }
});

it('San Martín hasta Koessler, como la dejó el usuario: el cuadrado se arma (quedaba pelado, sin vidrieras ni vereda)', () => {
  const calles = {"772_298_863_336": {"nombre": "Avenida San Martín", "puntos": [[772.41, 297.8], [863.2, 336.3]], "bocas": [6, 6], "era": {"ancho": 10, "tipo": "hormigon", "cordon": true}, "ancho": 12.72, "tipo": "hormigon", "nodos": [{"s": 6, "ancho": 12.43}, {"s": 34.87, "ancho": 12.19}, {"s": 63.74, "ancho": 12.54}, {"s": 92.62, "ancho": 13.71}]}} as unknown as Record<string, CalleCambiada>, d = json('chunks/47_34.json') as DatosChunk;
  const r = correrPiso(d, new Correr(calles), indice.lado, () => 0); expect(r.cordon.length).toBeGreaterThan(1000); expect(r.cordon.every(Number.isFinite)).toBe(true);
});
