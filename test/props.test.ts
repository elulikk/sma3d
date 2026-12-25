import { readFileSync, writeFileSync } from 'node:fs';
import { Box3 } from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { MUEBLES } from '../app/src/muebles';
import { resolver, usarCatalogo, type Catalogo } from '../app/src/props';
import type { Datos } from '../app/src/sueltos';

const RUTA = new URL('../app/public/texturas/props.json', import.meta.url), catalogo = JSON.parse(readFileSync(RUTA, 'utf-8')) as Catalogo;
usarCatalogo(catalogo);
const caja = (tipo: string, datos?: Datos) => { const c = new Box3(); for (const [, g] of MUEBLES[tipo].modelo(datos).juntas()) { g.computeBoundingBox(); c.union(g.boundingBox!); } return c; };
const r2 = (v: number) => Math.round(v * 100) / 100, color = /^#[0-9a-f]{6}$/;
const medir = (tipo: string, datos?: Datos) => { const c = caja(tipo, datos); return { ancho: r2(c.max.x - c.min.x), alto: r2(c.max.y), hondo: r2(c.max.z - c.min.z) }; };

describe('catálogo de props', () => {
  it('cada prop tiene su modelo, su categoría y de dónde salió', () => {
    expect(new Set(catalogo.props.map((p) => p.clave)).size).toBe(catalogo.props.length); expect(new Set(catalogo.props.map((p) => p.nombre)).size).toBe(catalogo.props.length);
    for (const p of catalogo.props) {
      expect(MUEBLES[p.tipo], p.clave).toBeTruthy(); expect(catalogo.categorias, p.clave).toContain(p.categoria); expect(p.clave).toMatch(/^[a-z0-9-]+$/);
      expect(!!(p.primero && p.origen.autor && p.origen.licencia), p.clave).toBe(true); if (p.origen.licencia !== 'propia') expect(p.origen.url, p.clave).toMatch(/^https:/);
      if (MUEBLES[p.clave]) expect(p.tipo, `${p.clave}: la clave es también un modelo, y es otro`).toBe(p.clave);
      expect(p.parametros.texto?.inicial ?? '', `${p.clave}: sin nombres de comercios`).toBe('');
    }
  });
  it('las medidas son las del modelo', () => {
    for (const p of catalogo.props) { const m = medir(p.tipo, p.datos); if (!process.env.MEDIR_PROPS) expect(p.medidas, p.clave).toEqual(m); }
  });
  it('los valores iniciales son los de fábrica, y en los límites sigue siendo un objeto sano', () => {
    const forma = (t: string, d?: Datos) => JSON.stringify(MUEBLES[t].modelo(d).juntas().map(([m, g]) => [m, [...g.getAttribute('position').array].map(r2), g.getAttribute('color') && [...g.getAttribute('color').array].map(r2)]));
    for (const p of catalogo.props) {
      const inicial: Datos = {};
      for (const [k, q] of Object.entries(p.parametros)) {
        if (q.inicial !== null && q.inicial !== '') Object.assign(inicial, { [k]: q.inicial });
        if (q.tipo === 'color' && q.inicial) expect(q.inicial, `${p.clave}.${k}`).toMatch(color);
        if (q.tipo === 'opcion') expect(q.opciones.map(([v]) => v), `${p.clave}.${k}`).toContain(q.inicial);
        const prueba: unknown[] = q.tipo === 'numero' ? [q.min, q.max] : q.tipo === 'color' ? ['#12ab34'] : q.tipo === 'texto' ? ['Letras de|prueba'] : q.opciones.map(([v]) => v);
        if (q.tipo === 'numero') { expect(q.inicial, `${p.clave}.${k}`).toBeGreaterThanOrEqual(q.min); expect(q.inicial).toBeLessThanOrEqual(q.max); }
        const base: Datos = { ...p.datos, ...(k === 'letra' ? { texto: 'hola' } : {}), ...(k === 'color' && p.parametros.con ? { con: 'lisa' } : {}) }, antes = forma(p.tipo, base), distintos = new Set([antes]);
        for (const v of prueba) { const d = { ...base, [k]: v }, c = caja(p.tipo, d); expect([...c.min.toArray(), ...c.max.toArray()].every(Number.isFinite), `${p.clave}.${k}`).toBe(true); distintos.add(forma(p.tipo, d)); }
        expect(distintos.size, `${p.clave}.${k} no cambia nada`).toBeGreaterThan(1);
      }
      expect(forma(p.tipo, { ...p.datos, ...inicial }), `${p.clave}: iniciales`).toBe(forma(p.tipo, p.datos));
    }
  });
  it('pesan poco y los de suelo se apoyan', () => {
    for (const p of catalogo.props) {
      const c = caja(p.tipo, p.datos), tris = MUEBLES[p.tipo].modelo(p.datos).juntas().reduce((s, [, g]) => s + g.getAttribute('position').count / 3, 0);
      expect(tris, p.clave).toBeLessThan(2500); if (p.va === 'suelo') { expect(c.min.y, p.clave).toBeLessThanOrEqual(0.01); expect(c.min.y, p.clave).toBeGreaterThan(-0.5); } else expect(c.max.z, `${p.clave}: atraviesa la pared`).toBeLessThan(0.02);
    }
  });
  it('la clave se resuelve al modelo con sus datos, y lo que ya estaba puesto sigue igual', () => {
    expect(resolver('mesa-sombrilla', { banda: '#ffffff' })).toEqual({ tipo: 'mesa-bar', datos: { con: 'sombrilla', banda: '#ffffff' } });
    expect(resolver('fuente')).toEqual({ tipo: 'fuente', datos: undefined }); expect(resolver('tacho', { alto: 1 })).toEqual({ tipo: 'tacho', datos: { alto: 1 } });
  });
});
/** `MEDIR_PROPS=1 npx vitest run test/props.test.ts` vuelve a escribir las medidas del catálogo. */
afterAll(() => {
  if (!process.env.MEDIR_PROPS) return;
  let t = readFileSync(RUTA, 'utf-8'); for (const p of catalogo.props) t = t.replace(new RegExp(`("clave": "${p.clave}".*?"medidas": )\\{[^}]*\\}`), (_, a: string) => { const m = medir(p.tipo, p.datos); return `${a}{"ancho": ${m.ancho}, "alto": ${m.alto}, "hondo": ${m.hondo}}`; });
  writeFileSync(RUTA, t);
});
