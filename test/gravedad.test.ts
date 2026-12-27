import * as T from 'three';
import { expect, test } from 'vitest';
import { HUNDE, fondoDe, gravedad } from '../app/editor/gravedad';

const banco = [new T.BoxGeometry(2, 0.5, 0.5).translate(0, 0.25, 0)], llano = () => 10;

test('en el llano queda en el piso', () => { expect(gravedad(banco, 0, 0, 0, 1, llano)).toBeCloseTo(0); });
test('en una pendiente baja hasta que la pata de abajo toca', () => { expect(gravedad(banco, 0, 0, 0, 1, (x) => x * 0.1)).toBeCloseTo(-0.1); });
test('gira y escala con el objeto', () => { expect(gravedad(banco, 0, 0, Math.PI / 2, 2, (x) => x * 0.1)).toBeCloseTo(-0.05); });
test('en un escalón alto apoya arriba, sin hundirse de más', () => { expect(gravedad(banco, 0, 0, 0, 1, (x) => (x > 0.5 ? 1 : 0))).toBeCloseTo(1 - HUNDE); });
test('un modelo que arranca en alto baja hasta el piso; las patas enterradas no cuentan', () => {
  const alto = [new T.BoxGeometry(1, 1, 1).translate(0, 3, 0)]; expect(fondoDe(alto)).toBeCloseTo(2.5); expect(gravedad(alto, 0, 0, 0, 1, llano)).toBeCloseTo(-2.5);
  expect(fondoDe([new T.BoxGeometry(1, 1, 1).translate(0, 0.3, 0)])).toBe(0);
});
test('apoya sobre una escalera que esté debajo', () => { expect(gravedad(banco, 0, 0, 0, 1, llano, () => 10.6)).toBeCloseTo(0.6); });
