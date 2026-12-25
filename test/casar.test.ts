import { describe, expect, it } from 'vitest';
import { conCasa, diferencias, llevarCasa, sinCasa } from '../app/editor/historia';
import { ESTILO, cambiada, encima, estirar, lados, orientar, type Lado } from '../app/editor/casar';
import { VACIAS, type Capa, type Cerco } from '../app/src/ediciones';
import { aMundo, alNivel, contorno, enMedida, type CasaPropia } from '../app/src/propias';

const ladera = (x: number) => 700 + x * 0.4, casa: CasaPropia = alNivel({ ...ESTILO, id: 'k', en: [10, 20], giro: 0, y: 0 }, ladera);
describe('poner y cambiar casas', () => {
  it('al moverla, su cerco va con ella; al borrarla, se va', () => {
    const cerco = { id: 'c', casa: 'k', en: [10, 20], puntos: [[10, 30], [20, 20]], tipo: 'tablas', alto: 1, color: '#ffffff' } as unknown as Cerco, otro = { ...cerco, id: 'o', casa: 'z' }, ed = { ...conCasa(VACIAS, casa), cercos: [cerco, otro] };
    const n = llevarCasa(ed, { ...casa, en: [110, 20], giro: Math.PI / 2 }); expect(n.cercos![0].puntos).toEqual([[100, 20], [110, 30]]); expect(n.cercos![1]).toBe(otro); expect(ed.cercos[0]).toBe(cerco);
    expect(sinCasa(ed, 'k')).toEqual({ ...VACIAS, cercos: [otro] }); expect(sinCasa(conCasa(VACIAS, casa), 'k')).toEqual(VACIAS);
  });
  it('si cambia la base, el suelo busca su altura y respeta lo que se subió a mano', () => {
    const alta = cambiada(casa, { y: casa.y + 1 }, ladera); expect(alta.y).toBeCloseTo(casa.y + 1); const l = cambiada(alta, { base: 'L', largo: 16 }, ladera); expect(l.ala).toBeTruthy(); expect(l.y).toBeCloseTo(alNivel(l, ladera).y + 1, 1); expect(cambiada(l, { base: 'rect' }, ladera).ala).toBeUndefined(); expect(cambiada(casa, { color: '#112233' }, ladera).y).toBe(casa.y);
  });
  it('en ladera mira cuesta abajo y en lo plano a la cámara', () => { const f = (g: number) => [Math.sin(g), -Math.cos(g)], a = f(orientar([0, 0], ladera, { x: 50, z: 0 })), b = f(orientar([0, 0], () => 5, { x: 0, z: -30 })); expect(a[0]).toBeCloseTo(-1); expect(b[1]).toBeCloseTo(1); });
  describe.each(['rect', 'L', 'T'] as const)('estirar en %s', (base) => {
    const c = alNivel(enMedida({ ...casa, base, giro: 0.7, largo: 14, fondo: 8, ala: { ancho: 5, largo: 5, corre: 1 } }), ladera), pared = (q: CasaPropia, l: Lado) => { const w = lados(q).find((k) => k.que === l)!, p = aMundo(q, ...w.en); return (p[0] * Math.cos(c.giro) + p[1] * Math.sin(c.giro)) * Math.abs(w.sale[0]) + (p[1] * Math.cos(c.giro) - p[0] * Math.sin(c.giro)) * Math.abs(w.sale[1]); };
    it.each(lados(c).map((l) => [l.que, l.sale] as const))('%s: se mueve esa pared y ninguna otra', (que, [su, sv]) => {
      const q = estirar(c, que, su * 1.5, sv * 1.5, ladera), hay = new Set(lados(q).map((l) => l.que)); expect(pared(q, que) - pared(c, que)).toBeCloseTo(1.5 * (su + sv), 1); for (const l of lados(c)) if (l.que !== que && hay.has(l.que) && !(base === 'L' && que === 'derecha' && l.que === 'ala-izquierda')) // en la L el ala va con su lado, sin cambiar de ancho
        expect(pared(q, l.que)).toBeCloseTo(pared(c, l.que), 1);
      expect(q.y).toBeCloseTo(alNivel(q, ladera).y, 2); expect(contorno(q).length).toBe(contorno(c).length);
    });
    it.each(lados(c).map((l) => [l.que, l.sale] as const))('%s: se planta en las medidas límite', (que, [su, sv]) => {
      const en = { izquierda: 'derecha', derecha: 'izquierda', atras: 'frente', frente: 'atras' } as Partial<Record<Lado, Lado>>; for (const m of [-90, 90]) { const q = estirar(c, que, su * m, sv * m, ladera); expect(enMedida(q)).toEqual(q); const o = en[que]; if (o) expect(pared(q, o)).toBeCloseTo(pared(c, o), 1); }
    });
  });
  it('avisa lo que pisa', () => { const m = (q: string) => ({ pisa: () => (x: number) => (x > 12 ? q : ''), enPuente: () => q === 'puente' }) as never; expect(encima(casa, m('calle'))).toBe('Queda sobre una calle.'); expect(encima(casa, m(''))).toBe(''); expect(encima(casa, m('puente'))).toBe('Queda sobre la rampa de un puente.'); });
  it('rearma los cuadrados y los árboles de alrededor', () => { const d = diferencias(VACIAS, conCasa(VACIAS, casa), { cuadradoDe: ([x, y]: number[]) => `${Math.floor(x / 100)}_${Math.floor(y / 100)}` } as unknown as Capa); expect(d.arboles).toEqual([casa.en]); expect(d.cuadrados.size).toBe(4); });
});
