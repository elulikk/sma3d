import { afterEach, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs'; import { inflateSync } from 'node:zlib';
import { CIELO, LUZ, SOL, SOL_FIJO } from '../app/src/atmosfera';
import { HORA_U, Hora, colores } from '../app/src/hora';
import { Relieve, abrirAlturas } from '../app/src/relieve';
import { diaDeSol, direccion, horizonte, posicionSol } from '../app/src/sol';

const G = Math.PI / 180, verano = { anio: 2026, mes: 12, dia: 21 }, invierno = { anio: 2026, mes: 6, dia: 21 };
const cerca = (h: number, m: number, s: number, minutos = 3) => expect(Math.abs(h - m - s / 60) * 60).toBeLessThanOrEqual(minutos);

describe('posición del sol', () => {
  it('el 23 de diciembre: mediodía 13:45, sale 6:15 y se pone 21:15 con horizonte plano', () => {
    const d = diaDeSol({ anio: 2026, mes: 12, dia: 23 }); cerca(d.mediodia, 13, 45); cerca(d.sale, 6, 15); cerca(d.pone, 21, 15);
  });
  it('al mediodía está al norte, a la altura que manda la latitud', () => {
    for (const [f, dec] of [[verano, -23.44], [invierno, 23.44]] as const) {
      const p = posicionSol(f, diaDeSol(f).mediodia); expect(p.alto / G).toBeCloseTo(90 - Math.abs(-40.157 - dec), 1);
      expect(Math.cos(p.rumbo)).toBeGreaterThan(0.999); expect(direccion(p.rumbo, p.alto)[2]).toBeLessThan(0); // norte = -z
    }
  });
  it('sale por el este y se pone por el oeste: al sudeste en verano, al noreste en invierno', () => {
    const a = posicionSol(verano, 7).rumbo / G, b = posicionSol(verano, 20).rumbo / G, c = posicionSol(invierno, 10).rumbo / G;
    expect(a).toBeGreaterThan(90); expect(a).toBeLessThan(180); expect(b).toBeGreaterThan(180); expect(b).toBeLessThan(270); expect(c).toBeGreaterThan(0); expect(c).toBeLessThan(90);
  });
});

describe('los cerros', () => {
  const m = JSON.parse(readFileSync('app/public/datos/mundo.json', 'utf8')), r = new Relieve(abrirAlturas(inflateSync(readFileSync('app/public/datos/terreno.z')), m.n), m.n, m.paso, m.x0, m.y1);
  it('acortan el día en la plaza', () => {
    const x = 80, z = -69, y = r.altura(x, z) + 1.7;
    for (const f of [verano, invierno]) { const l = diaDeSol(f), c = diaDeSol(f, (a) => Math.atan(horizonte(r, x, z, y, a).tan)); expect(c.sale).toBeGreaterThan(l.sale + 0.3); expect(c.pone).toBeLessThan(l.pone - 0.5); }
  });
});

describe('hora', () => {
  const h = new Hora(); afterEach(() => { h.modo = 'fija'; h.paso(0, 0, 0, 0); });
  it('fija no toca nada, y volver a fija deja los números de siempre', () => {
    const antes = HORA_U.horaSh.value.map((c) => c.toArray()); h.modo = 'mano'; h.hora = 20; h.paso(0.1, 0, 0, 0); expect(SOL.angleTo(SOL_FIJO)).toBeGreaterThan(0.1); expect(HORA_U.horaDir.value.x).toBeLessThan(1);
    h.modo = 'fija'; h.paso(0.1, 0, 0, 0); expect(SOL.toArray()).toEqual(SOL_FIJO.toArray()); expect(HORA_U.horaDir.value.toArray()).toEqual([1, 1, 1]); expect(HORA_U.horaSh.value.map((c) => c.toArray())).toEqual(antes); expect(h.claridad).toBe(1);
  });
  it('sin efectos queda fija aunque se pida otra hora', () => { h.efectos = 0; h.modo = 'mano'; h.hora = 3; h.paso(0.1, 0, 0, 0); expect(SOL.toArray()).toEqual(SOL_FIJO.toArray()); h.efectos = 2; });
  it('la real es la del reloj de acá, en cualquier compu', () => { h.modo = 'real'; h.paso(0, 0, 0, 0, Date.UTC(2026, 11, 24, 1, 30)); expect(h.hora).toBeCloseTo(22.5, 5); expect(h.fecha(Date.UTC(2026, 11, 24, 1, 30))).toEqual({ anio: 2026, mes: 12, dia: 23 }); });
  it('la acelerada da una vuelta en lo que dura', () => { h.modo = 'acelerado'; h.hora = 6; h.dura = 10; h.paso(300, 0, 0, 0); expect(h.hora).toBeCloseTo(18, 5); });
  it('de noche alumbra la luna, que está enfrente y nunca abajo', () => { h.modo = 'mano'; h.hora = 1.5; h.paso(0.1, 0, 0, 0); expect(LUZ.y).toBeGreaterThan(0); expect(LUZ.dot(SOL)).toBeCloseTo(-1, 5); expect(HORA_U.horaDir.value.z).toBeLessThan(0.1); expect(HORA_U.horaDir.value.z).toBeGreaterThan(0); });
  it('los colores cambian sin escalones y de día alto son los de siempre', () => {
    expect(colores(50)).toEqual({ cenit: CIELO.cenit, horizonte: CIELO.horizonte, halo: CIELO.halo, directa: [1, 1, 1], claridad: 1 });
    for (let g = -20; g < 60; g += 0.1) { const a = colores(g), b = colores(g + 0.1); for (const k of ['cenit', 'horizonte', 'halo', 'directa'] as const) a[k].forEach((v, i) => expect(Math.abs(v - b[k][i])).toBeLessThan(0.06)); }
  });
});
