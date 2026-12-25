import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conArbol, conFrente, sinCosa } from '../app/editor/historia';
import { leerCasas } from '../app/src/casas';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';
import { Capa, VACIAS, aplicarCasa, aplicarEdificio, ladosDe, validar, type Cosa, type Ediciones, type Puesta } from '../app/src/ediciones';
import { conCuadrados, mudarPies, recortar } from '../app/src/pies';
import { inflateSync } from 'node:zlib';

const base = new URL('../app/public/datos/', import.meta.url), json = (f: string) => JSON.parse(readFileSync(new URL(f, base), 'utf-8'));
const indice: IndiceChunks = json('chunks/indice.json'), chunks: [string, DatosChunk][] = readdirSync(new URL('chunks', base)).filter((f) => /^\d+_\d+\.json$/.test(f)).map((f) => [f.slice(0, -5), json(`chunks/${f}`)]);
const area = (v: number[]) => { let s = 0; for (let i = 0; i < v.length; i += 9) s += Math.abs((v[i + 3] - v[i]) * (v[i + 7] - v[i + 1]) - (v[i + 6] - v[i]) * (v[i + 4] - v[i + 1])) / 2; return s; };
const baldosa = (d: DatosChunk) => d.veredas.filter((s) => conCuadrados(s.id)).reduce((s, q) => s + area(q.v), 0), capa = (e: Ediciones) => new Capa(e, indice, () => false);
/** Un cuadrado de tierra lejos de los bordes, con su vereda en el mismo cuadrado de 250 m. */
const [k, d, pie] = (() => { for (const [k, d] of chunks) for (const q of d.arbolado?.puestos.alcorque ?? []) if (q[0] > 40 && q[0] < 210 && q[1] < -40 && q[1] > -210 && d.veredas.some((s) => { const t = s.tapa ?? []; return t.some((_, i) => !(i % 3) && Math.hypot(t[i] - q[0], t[i + 1] - q[1]) < 0.95); })) return [k, d, q] as const; throw new Error('ninguno'); })();
const en: [number, number] = [+(pie[0] + d.origen[0]).toFixed(2), +(pie[1] + d.origen[1]).toFixed(2)];
const arbol: Omit<Cosa, 'a'> = { id: 'a1', clase: 'arbol', tipo: 'ornamental', de: en }, puesta: Puesta = { en, giro: 0, alto: 8, copa: 2, azar: 0.5, podado: true };
const hallado = { base: { id: 'p1', clase: 'objeto' as const, tipo: 'alcorque', capa: 'arbolado' as const, de: en }, a: { en, giro: pie[2], escala: pie[3] } };

describe('cuadrado de tierra', () => {
  it('recorta un cuadrado sin perder superficie ni altura', () => {
    const v = [0, 0, 5, 10, 0, 6, 10, 10, 7, 0, 0, 5, 10, 10, 7, 0, 10, 6], r = recortar(v, { en: [5, 5], giro: 0.4, lado: 1.3 })!;
    expect(area(r.sale)).toBeCloseTo(1.69, 5); expect(area(r.queda) + area(r.sale)).toBeCloseTo(100, 5);
    for (const t of [r.queda, r.sale]) for (let i = 0; i < t.length; i += 3) expect(t[i + 2]).toBeCloseTo(5 + (t[i] + t[i + 1]) / 10, 6);
    expect(recortar(v, { en: [50, 5], giro: 0, lado: 1.3 })).toBeNull();
  });
  it('mover el árbol cierra la baldosa donde estaba y la corta donde queda', () => {
    const borrado = capa(conArbol(VACIAS, arbol, null, en, hallado, null)).chunk(k, d), lado2 = pie[3] ** 2;
    expect(baldosa(borrado) - baldosa(d)).toBeCloseTo(lado2, 1); expect(borrado.arbolado!.puestos.alcorque).toHaveLength(d.arbolado!.puestos.alcorque.length - 1);
    const s = d.veredas.find((q) => (q.tapa ?? []).some((_, i, t) => !(i % 3) && Math.hypot(t[i] - pie[0], t[i + 1] - pie[1]) < 0.95))!, a = Math.atan2(s.eje[1], s.eje[0]);
    const corrido: [number, number] = [en[0] + s.eje[0] * 2, en[1] + s.eje[1] * 2], ed = conArbol(VACIAS, arbol, { ...puesta, en: corrido }, en, hallado, a), n = capa(ed).chunk(k, d);
    expect(ed.cosas).toHaveLength(2); expect(ed.cosas[1]).toMatchObject({ sigue: 'a1', de: en, a: { en: corrido, escala: pie[3] } }); expect(() => validar(JSON.parse(JSON.stringify(ed)))).not.toThrow();
    expect(baldosa(n)).toBeCloseTo(baldosa(d), 1); expect(n.veredas).not.toBe(d.veredas); expect(capa({ ...ed }).chunk(k, d).veredas).toBe(n.veredas); // el piso no se rehace si no cambió
    expect(sinCosa(ed, 'a1').cosas).toHaveLength(0);
  });
  it('el que tenía pasto sigue con pasto', () => {
    const [x, y] = [100, -100], v = [90, -110, 5, 110, -110, 5, 110, -90, 5, 90, -110, 5, 110, -90, 5, 90, -90, 5], pie = { en: [x, y] as [number, number], giro: 0, lado: 1 }, uno = { ...d, veredas: [{ ...d.veredas[0], id: 'v', v, tapa: [] }], pasto: [] as number[], umbria: [] as number[] };
    const conTierra = mudarPies(uno, [], [pie]); expect(area(conTierra.umbria)).toBeCloseTo(1, 5); expect(conTierra.pasto).toHaveLength(0);
    const dePasto = { ...conTierra, pasto: conTierra.umbria, umbria: [] as number[] }, movido = mudarPies(dePasto, [[x, y]], [{ ...pie, en: [x + 5, y], de: [x, y] }]); expect(area(movido.pasto)).toBeCloseTo(1, 5); expect(movido.umbria).toHaveLength(0); expect(area(movido.veredas[0].v)).toBeCloseTo(399, 4);
  });
  it('fuera de una vereda no queda cuadrado, y al volver a una reaparece', () => {
    const pasto = conArbol(VACIAS, arbol, { ...puesta, en: [en[0] + 30, en[1]] }, en, hallado, null); expect(pasto.cosas[1].a).toBeNull();
    const vuelve = conArbol(pasto, arbol, puesta, [en[0] + 30, en[1]], null, 0.3); expect(vuelve.cosas).toHaveLength(2); expect(vuelve.cosas[1].a).toMatchObject({ en, giro: 0.3 });
    const nuevo = { id: 'n', clase: 'arbol' as const, tipo: 'ciruelo' }; expect(conArbol(VACIAS, nuevo, puesta, null, null, 0).cosas).toHaveLength(2); expect(conArbol(VACIAS, nuevo, puesta, null, null, null).cosas).toHaveLength(1);
    expect(conArbol(VACIAS, arbol, { ...puesta, alto: 12 }, en, hallado, 0).cosas).toHaveLength(1);
  });
});

describe('frentes', () => {
  const [origen, e] = (() => { for (const [, d] of chunks) for (const e of d.edificios) if (e.detalle?.cartel && e.detalle.galeria && e.pisos > 1) return [d.origen, e] as const; throw new Error('ninguno'); })(), n = ladosDe(e), otro = (e.detalle!.cartel![0] + 1) % n;
  const ap = (c: Parameters<typeof aplicarEdificio>[1]) => aplicarEdificio(e, c, origen, () => false).detalle;
  it('cambia un lado y deja los demás', () => {
    const c = conFrente({}, n, otro, { cartel: 'Kiosco', galeria: 2.5, balcon: [1] }), r = ap(c)!;
    expect(r.cartel).toEqual(e.detalle!.cartel); expect(r.carteles!.at(-1)).toMatchObject([otro, expect.any(Number), 'Kiosco', '']); expect(r.galeria).toContainEqual([otro, 2.5]); expect(r.balcon).toContainEqual([otro, 1]);
    const sin = ap(conFrente(c, n, e.detalle!.cartel![0], { cartel: '', galeria: 0 }))!; expect(sin.cartel).toEqual([otro, 'Kiosco']); expect(sin.galeria!.some((q) => q[0] === e.detalle!.cartel![0])).toBe(false); expect(sin.carteles?.length ?? 0).toBe(e.detalle!.carteles?.length ?? 0);
  });
  it('si el contorno cambió no se aplica, y lo roto se rechaza', () => {
    expect(ap(conFrente({}, n + 1, otro, { cartel: 'Kiosco' }))).toEqual(e.detalle);
    const con = (frentes: unknown) => ({ ...VACIAS, edificios: { 1: { en: [0, 0], cambios: { frentes } } } }); expect(() => validar(con({ lados: 4, de: { 1: { cartel: 'x' } } }))).not.toThrow();
    for (const f of [{ lados: 4, de: { 9: {} } }, { lados: 4, de: { 1: { otro: 1 } } }, { lados: 4, de: { 1: { galeria: 99 } } }]) expect(() => validar(con(f))).toThrow();
  });
});

it('una casa simple cambia pisos, techo y colores', () => {
  const c = leerCasas(new Uint8Array(inflateSync(readFileSync(new URL('casas.bin', base))))).cuadrados[0].casas[0];
  expect(aplicarCasa(c, { pisos: 2, forma: 'plano', color: '#aa3322' })).toMatchObject({ alto: 5.8, dosAguas: false, colorMuro: '#aa3322', techo: c.techo, id: c.id });
});
