import { describe, expect, it } from 'vitest';
import { asentar, conLugar, debajo, iman, paredes } from '../app/editor/mudar';
import { ajustarCasa, diferencias, llevarCasa, sinEdificio } from '../app/editor/historia';
import { VACIAS, aplicarCasa, mudanzas, validar, type Capa, type Cerco, type Ediciones } from '../app/src/ediciones';
import { contornoMudado, marco, type Traslado } from '../app/src/mudanza';
import { planosDe } from '../app/src/mudados';
import { escribir } from '../editor/servidor';
import type { Casa } from '../app/src/casas';
import type { CasaPropia } from '../app/src/propias';
import { colores, manchas } from '../app/src/mapa';

const era = [0, 0, 12, 0, 12, 8, 0, 8], vino = { piso: 100.2, fondo: 99 }, llano = { natural: () => 100, escalon: () => 0 }, cuesta = { natural: (x: number) => 100 + Math.max(0, x - 20) * 0.4, escalon: () => 0 };
const caja = (a: number[]) => [0, 1].flatMap((i) => { const l = a.filter((_, k) => k % 2 === i); return [Math.min(...l), Math.max(...l)].map((v) => Math.round(v * 100) / 100); });
/** La vereda empieza en x = 30 y hay un vecino en y > 20. */
const pisa = (x: number, y: number) => (x > 30 ? 'vereda' as const : y > 20 ? 'vecino' as const : x > 0 && x < 12 && y > 0 && y < 8 ? 'casa' as const : '' as const);

describe('mover y agrandar desde el editor', () => {
  it('en lo llano apoya como estaba; en la cuesta pide el suelo a nivel; quieto, no guarda nada', () => {
    const t = asentar({ era, corre: [5, 5] }, vino, llano); expect(t).toMatchObject({ corre: [5, 5], piso: 100.2, fondo: 99 }); expect(t.plano).toBeUndefined();
    const s = asentar({ era, corre: [40, 0] }, vino, cuesta); expect(s.plano).toBeGreaterThan(105); expect(s.piso).toBeCloseTo(s.plano! + 0.18, 2); expect(s.fondo).toBeLessThan(s.plano!);
    expect(asentar({ era, corre: [0, 0], giro: 0, piso: 5 }, vino, llano)).toEqual({ era }); expect(asentar({ era, crece: [0, 3, 0, 0] }, vino, llano).piso).toBe(100.2);
  });
  it('se pega a la vereda y al vecino que tiene cerca, y dice qué pisa', () => {
    const t: Traslado = { era, corre: [17.5, 0] }, w = paredes(t).find((p) => p.sale[0] > 0.9)!; expect(w.en[0]).toBeCloseTo(29.5); expect(Math.abs(iman(w, pisa) - 0.47)).toBeLessThan(0.08); expect(iman({ ...w, en: [25, 4] }, pisa)).toBe(0);
    expect(debajo(contornoMudado(t), pisa).size).toBe(0); expect([...debajo(contornoMudado({ era, corre: [22, 15] }), pisa)].sort()).toEqual(['vecino', 'vereda']);
  });
  it('el cerco va con el edificio, crece con él y vuelve con él', () => {
    const cerco = { id: 'c', casa: '7', en: [6, 4], cerrado: true, puntos: [[-2, -3], [14, -3], [14, 10], [-2, 10]], tipo: 'tablas', alto: 1, color: '#ffffff' } as unknown as Cerco, ed: Ediciones = { ...VACIAS, formato: 2, cercos: [cerco] };
    const t = asentar({ era, corre: [100, 50], crece: [0, 4, 0, 0] }, vino, llano), a = caja(contornoMudado(t)), n = conLugar(ed, '7', [6, 4], '', t), b = caja(n.cercos![0].puntos.flat()); [-2, 2, -3, 2].forEach((m, i) => expect(b[i] - a[i]).toBeCloseTo(m, 1));
    const g = conLugar(n, '7', [0, 0], '', asentar({ ...t, giro: 0.5 }, vino, llano)); expect(g.edificios['7'].en).toEqual([6, 4]); const v = conLugar(g, '7', [6, 4], '', { era }); expect(v.edificios['7']).toBeUndefined(); caja(v.cercos![0].puntos.flat()).forEach((q, i) => expect(q).toBeCloseTo([-2, 14, -3, 10][i], 1));
  });
  it('al mudarlo o agrandarlo, el portón del cerco acompaña y se revisa con el lugar nuevo', () => {
    const cerco = { id: 'c', casa: '7', en: [6, 4], cerrado: true, puntos: [[-2, -3], [14, -3], [14, 10], [-2, 10]], porton: { lado: 0, en: 8, ancho: 1.1 }, tipo: 'tablas', alto: 1, color: '#ffffff' } as unknown as Cerco, ed: Ediciones = { ...VACIAS, formato: 2, cercos: [cerco] }, t = asentar({ era, crece: [0, 8, 0, 0] }, vino, llano);
    let visto: number[] = []; const n = conLugar(ed, '7', [6, 4], '', t, (c, a) => { visto = a; return c; }); expect(n.cercos![0].porton!.en).toBeCloseTo(12, 1); expect(caja(visto)).toEqual([0, 20, 0, 8]);
  });
  it('una casa propia que se mueve o se gira también revisa su cerco', () => {
    const casa = { id: 'k', en: [0, 0], giro: 0, base: 'rect', largo: 10, fondo: 6, pisos: 1, techo: 'dos-aguas', muro: 'madera', color: '#a68260', cubierta: 'chapa', color_cubierta: '#4b5a52', y: 700 } as CasaPropia, ed: Ediciones = { ...VACIAS, casas: [casa], cercos: [{ id: 'c', casa: casa.id, en: casa.en, cerrado: true, puntos: [[-9, -9], [9, -9], [9, 9], [-9, 9]], tipo: 'tablas', alto: 1, color: '#ffffff' }] }; let veces = 0; const repasa = (c: Cerco) => { veces++; return c; };
    llevarCasa(ed, { ...casa, en: [20, 0] }, repasa); expect(veces).toBe(1); ajustarCasa(ed, { ...casa, giro: 0.5 }, repasa); expect(veces).toBe(2);
  });
  it('se guarda con formato 4, se puede leer, y deja y ocupa su lugar', () => {
    const t = asentar({ era, corre: [60, 0], giro: 0.3 }, vino, cuesta), ed = conLugar(VACIAS, '7', [6, 4], 'x', t), l = validar(JSON.parse(escribir(ed))); expect(l.formato).toBe(4); expect(l.edificios).toEqual(ed.edificios); expect(planosDe(ed)).toHaveLength(1); expect(planosDe(ed)[0]).toBe(planosDe(ed)[0]);
    const m = marco(mudanzas(ed)[0].es!).centro; expect(m[0]).toBeCloseTo(66, 0); const d = diferencias(VACIAS, ed, { cuadradoDe: (p: number[]) => `${Math.floor(p[0] / 100)}` } as unknown as Capa); expect(d.arboles).toHaveLength(2); expect(sinEdificio(ed, '7')).toEqual(VACIAS);
    const borrado = { ...VACIAS, edificios: { 7: { en: [6, 4] as [number, number], cambios: { lugar: { era }, fuera: true as const } } } }; validar(borrado); expect(JSON.parse(escribir(borrado)).formato).toBe(4); expect(mudanzas(borrado)[0].es).toBeNull(); expect(planosDe(borrado)).toEqual([]);
    for (const malo of [{ era: [1, 2] }, { era, giro: 'x' }, { era, crece: [1] }]) expect(() => validar({ ...VACIAS, edificios: { 7: { en: [0, 0], cambios: { lugar: malo } } } })).toThrow();
  });
  it('una casa simple también se muda', () => { const c = { id: '9', piso: 100.2, fondo: 99, anillo: era, alto: 3 } as unknown as Casa, n = aplicarCasa(c, { lugar: { era, corre: [10, 0], piso: 105 } }); expect(caja(n.anillo)).toEqual([10, 22, 0, 8]); expect(n.piso).toBe(105); expect(n.fondo).toBeCloseTo(103.8); expect(c.anillo).toBe(era); });
});

describe('duplicados y foto del mapa', () => {
  const t: Traslado = { era, corre: [20, 0], piso: 100 }, ed: Ediciones = { ...VACIAS, edificios: { '7c1': { en: [6, 4], copia: '7', cambios: { lugar: t, pisos: 2 } } } };
  it('se guarda con formato 5, no vacía el lugar del original y sigue siendo copia al cambiarlo', () => {
    const l = validar(JSON.parse(escribir(ed))); expect(l.formato).toBe(5); expect(l.edificios).toEqual(ed.edificios); expect(mudanzas(ed)[0].era).toBeNull(); expect(caja(mudanzas(ed)[0].es!)).toEqual([20, 32, 0, 8]);
    const n = conLugar(ed, '7c1', [6, 4], '', { era }); expect(n.edificios['7c1']).toMatchObject({ copia: '7', cambios: { lugar: { era }, pisos: 2 } }); expect(() => validar({ ...VACIAS, edificios: { 7: { en: [0, 0], copia: '7', cambios: { lugar: { era } } } } })).toThrow(); expect(() => validar({ ...VACIAS, edificios: { a: { en: [0, 0], copia: '7', cambios: {} } } })).toThrow();
  });
  it('en el mapa se tapa el lugar viejo con lo de alrededor y se pinta el nuevo', () => {
    expect(manchas(ed)).toHaveLength(1); const foto = (x: number, y: number) => (x >= 10 && x < 14 && y >= 10 && y < 13 ? [200, 0, 0, 255] : [0, 100, 0, 255]), leer = (x: number, y: number, w: number, h: number) => Array.from({ length: w * h }, (_, i) => foto(x + (i % w), y + Math.floor(i / w))).flat();
    expect(colores([10, 10, 14, 10, 14, 13, 10, 13], leer)).toEqual({ adentro: [200, 0, 0], afuera: [0, 100, 0] });
  });
});
