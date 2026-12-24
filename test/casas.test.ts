import { cola } from '../app/src/cola';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { BatchedMesh, Mesh } from 'three';
import { Casas, mostrarCasas, usarDetalleCasas, type Casa } from '../app/src/casas';
import { Relieve, dentroDe, type Mundo } from '../app/src/relieve';
import { Jugador } from '../app/src/jugador';

const ruta = (f: string) => new URL(`../app/public/datos/${f}`, import.meta.url);
const mundo: Mundo = JSON.parse(readFileSync(ruta('mundo.json'), 'utf-8'));
const crudo = readFileSync(ruta('terreno.bin'));
const alturas = Float32Array.from(new Uint16Array(crudo.buffer.slice(crudo.byteOffset, crudo.byteOffset + crudo.length)), (v) => v / 20);
const r = new Relieve(alturas, mundo.n, mundo.paso, mundo.x0, mundo.y1);
const detalle = new Set<string>(readdirSync(ruta('chunks/')).filter((f) => /^\d+_\d+\.json$/.test(f))
  .flatMap((f) => (JSON.parse(readFileSync(ruta(`chunks/${f}`), 'utf-8')).edificios as { id: string }[]).map((e) => e.id)));
const comprimido = readFileSync(ruta('casas.bin'));
const casas = new Casas(new Uint8Array(inflateSync(comprimido)), (x, z) => r.altura(x, z));

/** Un punto bien adentro del contorno: el medio del triángulo más grande de los que arma con su primer vértice. */
function medio({ anillo: a }: Casa): [number, number] | null {
  let mejor: [number, number] | null = null, area = 0;
  for (let i = 2; i + 3 < a.length; i += 2) {
    const e = (a[0] + a[i] + a[i + 2]) / 3, n = (a[1] + a[i + 1] + a[i + 3]) / 3, s = Math.abs((a[i] - a[0]) * (a[i + 3] - a[1]) - (a[i + 2] - a[0]) * (a[i + 1] - a[1]));
    if (s > area && dentroDe([a], e, n)) { area = s; mejor = [e, -n]; }
  }
  return mejor;
}

describe('casas lejanas', () => {
  it('suman diez mil, ninguna repetida, en poco peso', () => {
    expect(casas.todas.length).toBeGreaterThan(10000);
    expect(new Set(casas.todas.map((c) => c.id)).size).toBe(casas.todas.length);
    expect(casas.todas.filter((c) => detalle.has(c.id))).toEqual([]);
    expect(comprimido.length).toBeLessThan(1.5e6);
  });
  it('ninguna flota: los muros arrancan bajo el terreno en todo el contorno', () => {
    const flotan = casas.todas.filter((c) => {
      const a = c.anillo;
      for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) for (let s = 0; s < 1; s += 0.2)
        if (c.fondo > r.altura(a[j] + (a[i] - a[j]) * s, -(a[j + 1] + (a[i + 1] - a[j + 1]) * s))) return true;
      return false;
    });
    expect(flotan.map((c) => c.id)).toEqual([]);
  });
  it('ninguna tiene el centro sobre una calle asfaltada', { timeout: 30000 }, () => {
    const tramos: number[][] = [];
    for (const [tipo, ancho, , p] of mundo.vias) if (tipo === 0) for (let i = 0; i + 3 < p.length; i += 2) tramos.push([p[i], p[i + 1], p[i + 2], p[i + 3], ancho / 2]);
    const mal = casas.todas.filter(({ anillo: a }) => {
      let s = 0, x = 0, y = 0;
      for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
        const u = a[j] - a[0], v = a[j + 1] - a[1], p = a[i] - a[0], q = a[i + 1] - a[1], k = u * q - p * v; s += k; x += (u + p) * k; y += (v + q) * k;
      }
      x = a[0] + x / (3 * s); y = a[1] + y / (3 * s);
      return tramos.some(([ax, ay, bx, by, m]) => {
        const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(ax + dx * t - x, ay + dy * t - y) < m;
      });
    });
    expect(mal.map((c) => c.id)).toEqual([]);
  });
  it('se choca contra todas, y la grilla da lo mismo que mirarlas una por una', () => {
    for (const c of casas.todas) { const p = medio(c); if (p) expect(casas.en(...p), c.id).toBeTruthy(); }
    for (let k = 0; k < 400; k++) {
      const p = medio(casas.todas[(k * 97) % casas.todas.length]); if (!p) continue;
      const x = p[0] + ((k * 13) % 30) - 15, z = p[1] + ((k * 7) % 30) - 15;
      expect(!!casas.en(x, z)).toBe(casas.todas.some((c) => dentroDe([c.anillo], x, -z)));
    }
  });
  it('caminando no se atraviesan', () => {
    const c = casas.todas.find((c) => c.anillo.length === 8 && r.adentro(c.anillo[0], -c.anillo[1], 100))!, [x, z] = medio(c)!;
    const j = new Jugador(r, mundo.lagos, () => 0, (x, z) => !!casas.en(x, z, 0.35));
    j.x = x; j.z = z; j.cambiar('caminar'); expect(casas.en(j.x, j.z)).toBeNull();
    for (let g = 0; g < 8; g++) {
      j.x = x + 40 * Math.sin((g * Math.PI) / 4); j.z = z + 40 * Math.cos((g * Math.PI) / 4); j.cambiar('caminar'); j.giro = (g * Math.PI) / 4;
      for (let i = 0; i < 400; i++) { j.paso({ adelante: 1, costado: 0, vertical: 0, rapido: true, saltar: false }, 0.05); expect(casas.en(j.x, j.z)).toBeNull(); }
    }
  });
  it('arma una figura por cuadrado, todas en una malla y sin números rotos', async () => {
    const p = casas.armar(); cola.correr(); await p;
    expect(casas.grupo.children.length).toBe(1); expect((casas.grupo.children[0] as BatchedMesh).instanceCount).toBeGreaterThan(50);
    for (const m of casas.grupo.children as Mesh[]) {
      const p = m.geometry.getAttribute('position');
      expect(p.array.every(Number.isFinite)).toBe(true);
      expect(Math.max(...(m.geometry.index!.array as Uint32Array).subarray(0, 1000))).toBeLessThan(p.count);
    }
  });
  it('a lo sumo una puerta por casa, lejos de las esquinas', () => {
    let puertas = 0;
    for (const m of casas.grupo.children as Mesh[]) {
      const cara = m.geometry.getAttribute('cara'), rasgo = m.geometry.getAttribute('rasgo');
      // el primer vértice de cada muro: metro 0 y bajo el piso
      for (let i = 0; i < cara.count; i++) if (rasgo.getY(i) >= 0 && cara.getX(i) === 0 && cara.getZ(i) < 0) {
        puertas++; const largo = cara.getY(i), u = rasgo.getY(i);
        expect(largo).toBeGreaterThanOrEqual(1.99); expect(u).toBeGreaterThan(0.55); expect(u).toBeLessThan(largo - 0.55);
      }
    }
    expect(puertas).toBeGreaterThan(9000); expect(puertas).toBeLessThanOrEqual(casas.todas.length);
  });
  it('los interruptores cambian el material y, ocultas, no se choca', () => {
    const [m] = casas.grupo.children as Mesh[], con = m.material, p = medio(casas.todas[0])!;
    let avisos = 0; casas.alCambiar = () => avisos++;
    usarDetalleCasas(false); expect(m.material).not.toBe(con); usarDetalleCasas(true); expect(m.material).toBe(con);
    mostrarCasas(false); expect(casas.grupo.visible).toBe(false); expect(casas.en(...p)).toBeNull();
    mostrarCasas(true); expect(casas.grupo.visible).toBe(true); expect(casas.en(...p)).toBeTruthy(); expect(avisos).toBe(4);
  });
});
