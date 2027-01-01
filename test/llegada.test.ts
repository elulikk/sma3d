import { describe, expect, it } from 'vitest';
import { CENTRO, Desbloqueos, OBJETOS } from '../app/src/desbloqueos';
import { Salto, type MandoSalto } from '../app/src/salto';

const terreno = { suelo: () => 640, adentro: () => true, seguro: () => ({ x: 999, z: 999 }) };

describe('llegada en paracaídas', () => {
  it.each<[string, Partial<MandoSalto>]>([
    ['sin tocar nada', {}], ['empujando para adelante', { adelante: 1 }], ['para un costado y en picada', { costado: 1, apurar: true }], ['abriendo enseguida y yéndose', { adelante: 1, accion: true }],
  ])('cae en el centro %s', (_, mando) => {
    const s = new Salto(terreno); s.llegar(CENTRO.x, CENTRO.z, 0);
    for (let i = 0; i < 60 * 200 && s.fase !== 'piso'; i++) { s.paso({ adelante: 0, costado: 0, apurar: false, accion: false, ...mando }, i / 300, 1 / 60); expect(Math.hypot(s.x - CENTRO.x, s.z - CENTRO.z)).toBeLessThanOrEqual(60.001); }
    expect(s.fase).toBe('piso'); expect(s.x).toBe(CENTRO.x); expect(s.z).toBe(CENTRO.z);
  });
});

describe('objetos encontrados', () => {
  const almacen = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  it('solo caminar está desde el principio; lo encontrado queda guardado y se puede reiniciar', () => {
    const a = almacen(), d = new Desbloqueos(a);
    expect(d.permite('caminar')).toBe(true); for (const o of OBJETOS) expect(d.permite(o.modo, o.estilo)).toBe(false);
    expect(d.encontrar('volar')).toBe(true); expect(d.encontrar('volar')).toBe(false); expect(d.permite('volar', 'traje')).toBe(true); expect(d.permite('volar', 'parca')).toBe(false);
    expect(new Desbloqueos(a).tiene('volar')).toBe(true); d.reiniciar(); expect(new Desbloqueos(a).cuantos).toBe(0);
  });
  it('aguanta un guardado roto', () => { expect(new Desbloqueos({ getItem: () => '{', setItem: () => {} }).cuantos).toBe(0); });
});
