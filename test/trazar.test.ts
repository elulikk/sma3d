import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conAncho, conTipo, empalme, simplificar, tramosDe } from '../app/editor/trazar';
import { conCamino, diferencias, sinCamino } from '../app/editor/historia';
import { cortesDe, conCaminos, losas, aVias, type CaminoPropio } from '../app/src/caminoPropio';
import { Cortes } from '../app/src/caminos';
import { VACIAS, validar, type Capa } from '../app/src/ediciones';
import { Relieve, type Mundo } from '../app/src/relieve';
import { escribir } from '../editor/servidor';
import { resumir } from '../editor/resumir';

const c = (q: Partial<CaminoPropio> = {}): CaminoPropio => ({ id: 'a', tipo: 'ripio', ancho: 5, puntos: [[0, 0], [50, 20, 7], [100, 0]], ...q }), vias = [[0, 10, 'Calle', [0, 0, 100, 0], 'residential', false], [2, 3, '', [0, 40, 100, 40], 'stream', false]] as unknown as Mundo['vias'];

describe('caminos con el editor', () => {
  it('se guarda con formato 6 y rechaza lo roto', () => {
    const ed = conCamino(VACIAS, c()), l = validar(JSON.parse(escribir(ed))); expect(l.formato).toBe(6); expect(l.caminos).toEqual([c()]); expect(JSON.parse(escribir(VACIAS)).formato).toBe(1); expect(sinCamino(ed, 'a')).toEqual(VACIAS); expect(resumir(VACIAS, ed)).toEqual(['1 camino nuevo']);
    for (const q of [c({ puntos: [[0, 0]] }), c({ tipo: 'agua' as 'ripio' }), c({ ancho: 90 }), c({ puntos: [[0, 0], [1, NaN]] })]) expect(() => validar({ ...VACIAS, caminos: [q] })).toThrow();
  });
  it('cambiarlo replanta y rearma solo alrededor', () => {
    const capa = { cuadradoDe: ([x, y]: number[]) => `${Math.floor(x / 200)}_${Math.floor(y / 200)}` } as unknown as Capa, ed = conCamino(VACIAS, c()), d = diferencias(VACIAS, ed, capa); expect(d.arboles.length).toBeGreaterThan(2); expect(d.cuadrados.has('0_0')).toBe(true); expect(diferencias(ed, ed, capa).arboles).toEqual([]);
    expect(diferencias(VACIAS, conCamino(VACIAS, c({ tipo: 'tierra', ancho: 1.6 })), capa).cuadrados.size).toBe(0);
  });
  it('la punta se une: el auto en el medio de la calle, el sendero en su borde; el arroyo no cuenta', () => {
    const l = tramosDe(vias); expect(empalme([30, 6], 'ripio', l)).toEqual([30, 0]); expect(empalme([30, 6], 'tierra', l)).toEqual([30, 4.85]); expect(empalme([30, 9], 'ripio', l)).toBeNull(); expect(empalme([30, 40], 'ripio', l)).toBeNull();
  });
  it('simplifica un trazo sin perder la curva', () => { const l = Array.from({ length: 101 }, (_, i): [number, number] => [i, Math.sin(i / 16) * 20]), s = simplificar(l, 0.5); expect(s.length).toBeLessThan(20); expect(s.length).toBeGreaterThan(5); expect([s[0], s.at(-1)]).toEqual([l[0], l[100]]); });
  it('cambiar de tipo o de ancho respeta los límites', () => { expect(conTipo(c(), 'tierra')).toMatchObject({ ancho: 1.6, puntos: [[0, 0], [50, 20], [100, 0]] }); expect(conTipo(c(), 'asfalto').puntos[1]).toEqual([50, 20, 7]); expect(conAncho(c(), 10).puntos[1]).toEqual([50, 20, 12]); });
  it('sin caminos el mapa es el mismo; la huella son dos rodadas y el hormigón trae su eje entero', () => { const m = { vias } as Mundo; expect(conCaminos(m, [])).toBe(m); expect(conCaminos(m, [c({ tipo: 'huella', ancho: 3 })]).vias).toHaveLength(4); expect(losas(c({ tipo: 'hormigon' })).every((t) => t.rampa.eje.length === 9 && t.rampa.eje.every(Number.isFinite))).toBe(true); expect(aVias(c({ tipo: 'huella', ancho: 3 }))[0][3][1]).not.toBe(0); });
  it('con el terreno de verdad: empalma con el camino que cruza y no tarda', () => {
    const d = 'app/public/datos/', m = JSON.parse(readFileSync(d + 'mundo.json', 'utf8')) as Mundo, b = readFileSync(d + 'terreno.bin'), h = Float32Array.from(new Uint16Array(b.buffer, b.byteOffset, b.length / 2), (v) => v / 20), datos = JSON.parse(readFileSync(d + 'caminos.json', 'utf8')), r = new Relieve(h, m.n, m.paso, m.x0, m.y1); r.cortar(datos);
    const t = datos.tramos[0][1], x = (t[0] + t[5]) / 10, y = (t[1] + t[6]) / 10, q = c({ puntos: [[x, y], [x + 60, y + 90], [x + 40, y + 200]] }), antes = r.natural(x, -y), t0 = performance.now(), nuevos = cortesDe([q], r, m.vias); r.cortar({ tramos: [...datos.tramos, ...nuevos] }); const ms = performance.now() - t0; console.log(`cortar: ${ms.toFixed(0)} ms`);
    expect(new Cortes(r, { tramos: nuevos }).celdas).toBeGreaterThan(5); expect(Math.abs(r.natural(x, -y) - antes)).toBeLessThan(0.4); expect(ms).toBeLessThan(1500);
  });
});
