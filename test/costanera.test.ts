import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTORNOS_PASEO, COSAS, COSTANERA_PASEO, MONUMENTO, PORTON, chocaCostanera, costanera, miradorLetras } from '../app/src/costanera';
import { adentro } from '../app/src/isla';
import { ARBOLES, LAGO, PASEO, TIERRA, en, largoDe, type P } from '../app/src/costaneraTraza';
import { Relieve, type Mundo } from '../app/src/relieve';
import { LETRAS, aMundo, type Lugar, type Obra } from '../app/src/singulares';

const ruta = (f: string) => new URL(`../app/public/datos/${f}`, import.meta.url);
const mundo: Mundo = JSON.parse(readFileSync(ruta('mundo.json'), 'utf-8')), crudo = readFileSync(ruta('terreno.bin'));
const r = new Relieve(Float32Array.from(new Uint16Array(crudo.buffer.slice(crudo.byteOffset, crudo.byteOffset + crudo.length)), (v) => v / 20), mundo.n, mundo.paso, mundo.x0, mundo.y1);
const suelo = (q: Lugar) => { const base = r.altura(q.en[0], -q.en[1]); return (x: number, z: number) => { const [e, n] = aMundo(q, x, z); return r.altura(e, -n) - base; }; };
const sano = (o: Obra) => { let caras = 0; for (const p of [o.gruesa, o.fina]) for (const [m, g] of p.juntas()) { expect(m).toBe('pintado'); const a = g.getAttribute('position'); caras += a.count / 3; expect(Array.from(a.array).every(Number.isFinite)).toBe(true); } return caras; };

describe('costanera del Lácar', () => {
  it('se arma sin roturas y con caras medidas', () => {
    const n = sano(costanera(suelo(COSTANERA_PASEO))); expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(90000);
    expect(sano(miradorLetras(suelo(LETRAS)))).toBeLessThan(3000);
  });
  it('se camina de Roca al muelle por las dos manos sin chocar', () => {
    for (const l of [LAGO, TIERRA, PASEO]) for (let s = 0; s < largoDe(l); s += 0.5) {
      const [e, n] = en(l, s).p, [e0, n0] = en(l, Math.max(0, s - 0.5)).p; expect(chocaCostanera(e, -n, e0, -n0), `${e.toFixed(1)} ${n.toFixed(1)}`).toBe(false);
    }
  });
  it('el monumento frena; lo suelto frena como cualquier mueble', () => {
    expect(chocaCostanera(MONUMENTO[0], -MONUMENTO[1], MONUMENTO[0] + 6, -MONUMENTO[1])).toBe(true);
    for (const c of COSAS.filter((q) => q.tipo === 'contenedor')) expect(chocaCostanera(c.en[0], -c.en[1], c.en[0] + 6, -c.en[1])).toBe(false);
    expect(COSAS.find((c) => c.tipo === 'porton-troncos')!.en).toEqual(PORTON);
  });
  it('ningún árbol nace en la calzada', () => {
    for (const a of ARBOLES) for (const l of [LAGO, TIERRA, PASEO]) for (let s = 0; s < largoDe(l); s += 1) { const [e, n] = en(l, s).p; expect(Math.hypot(e - a.en[0], n - a.en[1]), `${a.en}`).toBeGreaterThan(3); }
  });
  it('la playa del lago es solo arena: ahí no se siembra nada', () => {
    const pelado = CONTORNOS_PASEO.map((l) => Array.from({ length: l.length / 2 }, (_, i): P => [l[2 * i], l[2 * i + 1]]));
    for (const p of [[-586, -330], [-620, -300], [-680, -340], [-540, -340]] as P[]) expect(pelado.some((l) => adentro(l, ...p) > 0), `${p}`).toBe(true);
  });
});
