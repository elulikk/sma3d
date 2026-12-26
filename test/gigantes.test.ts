import { describe, expect, it } from 'vitest';
import { agrandar } from '../app/src/gigantes';

const plano = () => [0, 0], falda = () => [0.4, 0];
const muchos = (piso: number, pendiente: () => number[], ocupado?: () => boolean) => Array.from({ length: 4000 }, (_, i) => agrandar(i * 3.7, i * 1.3, piso, pendiente, ocupado));

describe('árboles gigantes de los cerros', () => {
  it('arriba, la mitad crece entre el doble y el triple', () => {
    const l = muchos(850, plano), grandes = l.filter((g) => g > 1);
    expect(grandes.length / l.length).toBeGreaterThan(0.46); expect(grandes.length / l.length).toBeLessThan(0.54);
    expect(Math.min(...grandes)).toBeGreaterThanOrEqual(2); expect(Math.max(...grandes)).toBeLessThanOrEqual(3);
  });
  it('en el pueblo y al lado de las casas no', () => {
    expect(muchos(650, falda).every((g) => g === 1)).toBe(true);
    expect(muchos(680, plano).every((g) => g === 1)).toBe(true);
    expect(muchos(850, falda, () => true).every((g) => g === 1)).toBe(true);
  });
});
