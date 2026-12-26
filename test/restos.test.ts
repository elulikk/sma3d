import { readFileSync, readdirSync } from 'node:fs';
import { InstancedMesh, Mesh, Texture, Vector3, type BufferAttribute, type Object3D } from 'three';
import { expect, it } from 'vitest';
import { FIRMES, frenaDe } from '../app/src/manejo';
import { Muebles, type Pieza } from '../app/src/muebles';
import { Cuerpo, Restos } from '../app/src/restos';

const CARPETA = 'app/public/datos/chunks', chunks = readdirSync(CARPETA).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`${CARPETA}/${f}`, 'utf8'))).filter((d) => d.puestos);
const conPostes = chunks.filter((d) => (d.calle?.puestos.poste?.length ?? 0) > 3);
/** Lo que se dibuja: vértices distintos de cero y figuras repetidas a la vista. */
const dibujado = (g: Object3D) => { let n = 0; g.traverse((o) => {
  if (o instanceof InstancedMesh) { const e = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) if (Math.abs(e[i * 16]) + Math.abs(e[i * 16 + 2]) > 1e-6) n++; }
  else if (o instanceof Mesh) { const v = o.geometry.getAttribute('position') as BufferAttribute; let a = ''; for (let i = 0; i < v.count; i++) { const k = `${v.getX(i)},${v.getY(i)},${v.getZ(i)}`; if (k !== a) n++; a = k; } }
}); return n; };

it('un poste roto deja de verse, de frenar y de sostener cables; los demás quedan', () => {
  expect(conPostes.length).toBeGreaterThan(3); const d = conPostes[0], m = new Muebles(d, () => 0, new Texture()), [e, n] = d.calle.puestos.poste[0], x = e + d.origen[0], z = -n - d.origen[1];
  const p = [...m.cerca(x, z, 0)].find((q) => /^poste/.test(q.tipo) && Math.hypot(q.m.elements[12] - x, q.m.elements[14] - z) < 0.1)!; expect(p).toBeTruthy(); expect(p.sacar.length).toBeGreaterThan(0);
  const todos = [...m.cerca(x, z, 400)].length, antes = dibujado(m.grupo); p.rota = true; for (const f of p.sacar) f();
  const sin = dibujado(m.grupo); expect(sin).toBeLessThan(antes); expect([...m.cerca(x, z, 400)].length).toBe(todos - 1); expect(m.choca(x, z, 0)).toBe(false);
  if (m.cortar(x, z)) expect(dibujado(m.grupo)).toBeLessThan(sin); expect(m.cortar(x + 5000, z)).toBe(false); m.soltar();
});

it('todo lo que se puede llevar por delante sabe borrarse, y frena poco', () => {
  const vistos = new Set<string>(), mal = new Set<string>(); for (const d of chunks) { const m = new Muebles(d, () => 0, new Texture()); for (const p of m.cerca(d.origen[0] + 125, -d.origen[1] - 125, 1000)) { vistos.add(p.tipo); if (!FIRMES.has(p.tipo) && !p.sacar.length) mal.add(p.tipo); if (frenaDe(p.tipo) > 0.15) mal.add(p.tipo); } m.soltar(); }
  expect([...mal]).toEqual([]); expect(vistos.size).toBeGreaterThan(30);
});

it('un poste suelto cae, queda acostado sobre el piso y se queda quieto', () => {
  const c = new Cuerpo(new Vector3(0.12, 4, 0.12)); c.p.set(0, 4.1, 0); c.v.set(5, 2, 0); c.w.set(0, 0, 1.2); let abajo = Infinity;
  for (let i = 0; i < 1500; i++) { c.paso(0.012, () => 0); abajo = Math.min(abajo, c.p.y); expect(Number.isFinite(c.p.y + c.q.x)).toBe(true); }
  expect(Math.abs(new Vector3(0, 1, 0).applyQuaternion(c.q).y)).toBeLessThan(0.1); expect(c.p.y).toBeLessThan(0.35); expect(abajo).toBeGreaterThan(-0.1); expect(c.quieto).toBeGreaterThan(0.6);
});

it('los restos no se acumulan: hay un tope y con el tiempo desaparecen', () => {
  const d = conPostes[0], m = new Muebles(d, () => 0, new Texture()), r = new Restos(() => 0, new Texture()), p: Pieza = [...m.cerca(d.origen[0] + 125, -d.origen[1] - 125, 1000)].find((q) => q.tipo === 'poste')!;
  for (let i = 0; i < 60; i++) r.lanzar(p, p.m.elements[12], p.m.elements[14], 15, 0); expect(r.cuantos).toBeGreaterThan(5); expect(r.cuantos).toBeLessThanOrEqual(26); expect(r.grupo.children.length).toBe(r.cuantos);
  for (let i = 0; i < 340; i++) r.paso(0.1); expect(r.cuantos).toBe(0); m.soltar();
});
