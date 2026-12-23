import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aGeo, aLocal, leerCoordenadas } from '../app/src/geo';
import { Relieve, calleCercana, cotaAgua, type Mundo } from '../app/src/relieve';
import { Jugador, type Entrada } from '../app/src/jugador';
import { esMayor } from '../app/src/actualizar';

const ruta = (f: string) => new URL(`../app/public/datos/${f}`, import.meta.url);
const mundo: Mundo = JSON.parse(readFileSync(ruta('mundo.json'), 'utf-8'));
const crudo = readFileSync(ruta('terreno.bin'));
const alturas = Float32Array.from(new Uint16Array(crudo.buffer.slice(crudo.byteOffset, crudo.byteOffset + crudo.length)), (v) => v / 20);
const r = new Relieve(alturas, mundo.n, mundo.paso, mundo.x0, mundo.y1);
const nada: Entrada = { adelante: 0, costado: 0, vertical: 0, rapido: false, saltar: false };
const correr = (j: Jugador, e: Partial<Entrada>, s: number) => { for (let i = 0; i < s * 60; i++) j.paso({ ...nada, ...e }, 1 / 60); };

describe('coordenadas', () => {
  // Valores de referencia calculados con pyproj
  it.each([[-40.25, -71.22, 11358.398, -10279.616], [-40.09, -71.47, -9935.312, 7488.493], [-40.0772, -71.2012, 12990.829, 8905.146]])(
    'coincide con pyproj en %f, %f', (lat, lon, x, y) => {
      const [a, z] = aLocal(lat, lon);
      expect(a).toBeCloseTo(x, 1); expect(-z).toBeCloseTo(y, 1);
      const [la, lo] = aGeo(a, z);
      expect(la).toBeCloseTo(lat, 7); expect(lo).toBeCloseTo(lon, 7);
    });
  it('lee lo que se pega de un mapa', () => {
    expect(leerCoordenadas('(-40.1575, -71.3535)')).toEqual([-40.1575, -71.3535]);
    expect(leerCoordenadas('plaza')).toBeNull();
  });
});

describe('relieve real', () => {
  it('tiene alturas creíbles en lugares conocidos', () => {
    expect(alturas.length).toBe(mundo.n ** 2);
    expect(r.altura(80, -72)).toBeGreaterThan(640); expect(r.altura(80, -72)).toBeLessThan(660);
    // Alturas según OSM. Los picos filosos quedan más bajos: el modelo es de 30 m y los redondea.
    for (const [nombre, metros, margen] of [['Cerro Negro', 1284, 15], ['Cerro Mirador', 1020, 15], ['Cerro El Quemado', 1093, 15],
      ['Cerro de la Cortadera', 1171, 15], ['Cerro Colorado', 1784, 20], ['Cerro Chapelco Grande', 2394, 50]] as const) {
      const c = mundo.lugares.find((l) => l[1] === nombre)!;
      expect(Math.abs(r.altura(c[2], -c[3]) - metros), nombre).toBeLessThan(margen);
    }
  });
  it('el Lácar está a su cota y tiene fondo', () => {
    const c = cotaAgua(mundo.lagos, -5200, 600);
    expect(c).toBeGreaterThan(625); expect(c).toBeLessThan(645);
    expect(r.altura(-5200, 600)).toBeLessThan(c - 5);
    expect(cotaAgua(mundo.lagos, 80, -72)).toBe(-Infinity);
  });
  it('respeta los puntos de la grilla', () => {
    expect(r.altura(mundo.x0 + 100 * 20, -mundo.y1 + 50 * 20)).toBeCloseTo(alturas[50 * mundo.n + 100], 3);
  });
});

it('se arranca sobre una calle junto a la plaza, mirando al oeste', () => {
  const s = calleCercana(mundo, 80, -72);
  expect(Math.hypot(s.x - 80, s.z + 72)).toBeLessThan(120);
  expect(-Math.sin(s.giro)).toBeLessThan(0);
});

describe('moverse', () => {
  const nuevo = (modo: 'caminar' | 'bici' | 'volar') => { const j = new Jugador(r, mundo.lagos); [j.x, j.z] = [80, -72]; j.cambiar(modo); return j; };
  it('caminar avanza pegado al suelo', () => {
    const j = nuevo('caminar'); correr(j, { adelante: 1 }, 10);
    expect(j.recorrido).toBeGreaterThan(12); expect(j.recorrido).toBeLessThan(24);
    expect(j.y - j.suelo()).toBeCloseTo(1.7, 5);
  });
  it('al saltar vuelve al suelo', () => {
    const j = nuevo('caminar'); correr(j, { saltar: true }, 0.2); expect(j.y - j.suelo()).toBeGreaterThan(2);
    correr(j, {}, 2); expect(j.y - j.suelo()).toBeCloseTo(1.7, 5);
  });
  it('la bici va más rápido que caminando y frena', () => {
    const j = nuevo('bici'); correr(j, { adelante: 1 }, 20); expect(j.vel).toBeGreaterThan(3); expect(j.vel).toBeLessThan(23);
    correr(j, { adelante: -1 }, 6); expect(j.vel).toBeLessThan(0.2);
  });
  it('no se camina por el medio del lago ni fuera del mapa', () => {
    const j = nuevo('volar'); j.ir(-5200, 600); j.cambiar('caminar');
    expect(cotaAgua(mundo.lagos, j.x, j.z) - j.suelo()).toBeLessThanOrEqual(1.1);
    expect(j.ir(20000, 0)).toBe(false);
  });
  it('volando no atraviesa el suelo', () => {
    const j = nuevo('volar'); j.cabeceo = -1.5; correr(j, { adelante: 1, rapido: true }, 5);
    expect(j.sobreSuelo()).toBeGreaterThanOrEqual(1.99);
  });
});

it('compara versiones por número, no por texto', () => {
  expect(esMayor('0.10.0', '0.9.9')).toBe(true); expect(esMayor('0.1.0', '0.1.0')).toBe(false); expect(esMayor('0.1.0', '0.2.0')).toBe(false);
});
