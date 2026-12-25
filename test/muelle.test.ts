import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HOSPITAL, NAVES, PISOS, hospital } from '../app/src/hospital';
import { AGUA, BARANDAS, EXPLANADA, MUELLE, TABLA, TABLEROS, chocaMuelle, muelle, tablas } from '../app/src/muelle';
import { ABIERTOS, MODELADOS, dibujado } from '../app/src/reemplazos';
import { Relieve, cotaAgua, type Mundo } from '../app/src/relieve';
import { aMundo, type Lugar, type Obra } from '../app/src/singulares';

const ruta = (f: string) => new URL(`../app/public/datos/${f}`, import.meta.url);
const mundo: Mundo = JSON.parse(readFileSync(ruta('mundo.json'), 'utf-8')), crudo = readFileSync(ruta('terreno.bin'));
const r = new Relieve(Float32Array.from(new Uint16Array(crudo.buffer.slice(crudo.byteOffset, crudo.byteOffset + crudo.length)), (v) => v / 20), mundo.n, mundo.paso, mundo.x0, mundo.y1);
const suelo = (q: Lugar, base: number) => (x: number, z: number) => { const [e, n] = aMundo(q, x, z); return r.altura(e, -n) - base; };
const sano = (o: Obra) => { let caras = 0; for (const p of [o.gruesa, o.fina]) for (const [m, g] of p.juntas()) { expect(m).toBe('pintado'); const a = g.getAttribute('position'); caras += a.count / 3; expect([...a.array].every(Number.isFinite)).toBe(true); } return caras; };
const en = (x: number, z: number) => { const [e, n] = aMundo(MUELLE, x, z); return [e, -n] as const; };

describe('muelle del Lácar', () => {
  it('se arma sin roturas y con caras medidas', () => { const n = sano(muelle(suelo(MUELLE, AGUA))); expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(90000); });
  it('la cota es la del lago, y las tablas quedan por encima', () => { const [x, z] = en(0, 30); expect(cotaAgua(mundo.lagos, x, z)).toBe(AGUA); expect(tablas(x, z)).toBe(AGUA + TABLA); expect(tablas(...en(5, -25))).toBeCloseTo(AGUA + 0.48); expect(tablas(...en(10, 30))).toBeNull(); });
  it('se camina de la explanada a la punta, sin saltos ni nada que frene', () => {
    let antes = en(-0.8, -20), y = r.altura(...antes);
    for (let z = -19.5; z <= 52; z += 0.5) { const p = en(z < 2 ? -0.8 : 0, z), h = Math.max(tablas(...p) ?? -Infinity, r.altura(...p)); expect(Math.abs(h - y)).toBeLessThan(0.45); expect(chocaMuelle(...p, ...antes)).toBe(false); antes = p; y = h; }
  });
  it('las barandas no dejan caer al agua', () => {
    for (const [a, b] of [[[1, 20], [2.2, 20]], [[-1, 20], [-2.2, 20]], [[-10, 53.5], [-10, 54.8]], [[-10, 0.5], [-10, 1.6]]]) expect(chocaMuelle(...en(b[0], b[1]), ...en(a[0], a[1]))).toBe(true);
    for (const [x, z] of BARANDAS.flat()) expect(TABLEROS.some(([x0, x1, z0, z1]) => x >= x0 - 0.1 && x <= x1 + 2.5 && z >= z0 - 0.1 && z <= z1 + 2)).toBe(true);
  });
  it('la explanada no se mete en el lago', () => { for (const q of EXPLANADA) for (const [x, z] of q) { const h = tablas(...en(x * 0.98 - 0.4, z * 0.99)); if (h !== null) expect(h).toBeGreaterThan(AGUA + 0.3); expect(r.altura(...en(x, z))).toBeGreaterThan(AGUA - 2); } });
});
describe('hospital', () => {
  it('se arma sin roturas y con caras medidas', () => { const n = sano(hospital(suelo(HOSPITAL, r.altura(HOSPITAL.en[0], -HOSPITAL.en[1])))); expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(60000); });
  it('la explanada llega a la puerta', () => { expect(PISOS.explanada[0][1]).toBeCloseTo(NAVES.centro.z1); });
  it('los modelados aparte no se dibujan dos veces', () => { for (const id of [...MODELADOS, ...ABIERTOS]) expect(dibujado(id)).toBe(false); expect(dibujado('1')).toBe(true); });
});
