import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { armarCaras, estiloCartel, ladoDe, lugarCartel, type DatosEdificios } from '../app/src/edificios';

const dir = new URL('../app/public/datos/chunks/', import.meta.url), datos = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf-8')) as DatosEdificios).filter((d) => d.edificios?.length);
const todos = datos.flatMap((d) => d.edificios).flatMap((e) => [...(e.detalle?.cartel ? [[e.detalle.cartel[0], undefined, e.detalle.cartel[1]] as const] : []), ...(e.detalle?.carteles ?? []).map((q) => [q[0], q[1], q[2]] as const)]
  .map(([k, centro, nombre]) => ({ e, k, nombre, q: lugarCartel(e, k, centro, null, estiloCartel(nombre)[4], 40 + nombre.length * 21) })));

describe('carteles y vidrieras de comercio', () => {
  it('van por arriba de la cabeza y no pasan el alero de un solo piso', () => {
    expect(todos.length).toBeGreaterThan(100);
    const bajos = todos.filter(({ e, q }) => q[2] - e.piso < 2.39), mal = todos.filter(({ e, q: [w, h, z, m], k }) => z - e.piso < 2.1 || w < 0.6 || h < 0.4 || m - w / 2 < -0.01 || m + w / 2 > ladoDe(e, k).largo + 0.01);
    if (process.env.VER) console.log(bajos.map(({ e, nombre, q }) => `${e.id} ${nombre} ${(q[2] - e.piso).toFixed(2)} alto ${e.alto}x${e.pisos}`).join('\n'));
    expect(mal.map(({ nombre }) => nombre)).toEqual([]); expect(bajos.length / todos.length).toBeLessThan(0.15);
  });
  it('dos carteles del mismo lado no se pisan', () => {
    const mal: string[] = [];
    todos.forEach((a, i) => todos.slice(i + 1).forEach((b) => { if (a.e === b.e && a.k === b.k && Math.abs(a.q[3] - b.q[3]) < (a.q[0] + b.q[0]) / 2 - 0.02) mal.push(`${a.e.id} ${a.nombre}/${b.nombre}`); }));
    expect(mal).toEqual([]);
  });
  it('el piso alto no tiene una abertura atrás del cartel', () => {
    const mal = todos.filter(({ e, k, q }) => e.pisos > 1 && !e.detalle!.galeria?.some((g) => g[0] === k) && !e.detalle!.balcon?.some((g) => g[0] === k) && e.detalle!.vanos?.some((v) => v[0] === k && v[1] === 1 && e.piso + e.alto + v[5] < q[2] + q[1] - 0.05));
    expect(mal.map(({ e, nombre }) => `${e.id} ${nombre}`)).toEqual([]);
  });
  it('las puertas cambian de lugar de un local a otro y la vidriera llega a 2,65 m', () => {
    const base = { nombre: '', piso: 0, fondo: 0, pisos: 1, alto: 3.4, muro: 'revoque', bajo: 'vidriera', color: '#ffffff', techo: 'chapa', tinte: '#333333', anillos: [[0, 0, 9, 0, 9, 6, 0, 6]], caras: [2, 0, 0, 0], tejado: [], cierre: [], filo: [] };
    const puerta = (id: string) => { const l = [...armarCaras({ origen: [0, 0], edificios: [{ ...base, id }] } as never)].find(([t]) => t === 'vidriera')![1]; const p = []; for (let i = 0; i < l.pos.length; i += 3) p.push(l.pos.slice(i, i + 3)); expect(Math.max(...p.map((q) => q[1]))).toBeCloseTo(2.65); return p.filter((q) => q[2] > 0.05)[0][0].toFixed(1); };
    expect(new Set('abcdefghijkl'.split('').map(puerta)).size).toBeGreaterThan(1);
  });
});
