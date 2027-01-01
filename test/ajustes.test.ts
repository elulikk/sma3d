import { describe, expect, it, vi } from 'vitest';
import { Ajustes, CONTROLES, Regulador, calidadDe, limpio, type Clave } from '../app/src/ajustes';

const memoria = (inicial?: string) => {
  let g = inicial ?? null;
  return { getItem: () => g, setItem: (_: string, v: string) => { g = v; }, get dato() { return JSON.parse(g!); } };
};

describe('ajustes gráficos', () => {
  it('arranca en automática en la PC y en Baja en el celular', () => {
    const pc = new Ajustes(memoria(), false), celu = new Ajustes(memoria(), true);
    expect(pc.preajuste).toBe('automatica'); expect(celu.preajuste).toBe('baja'); expect(pc.valores.edificios).toBe(360); expect(pc.valores.campo).toBe(68);
    expect(celu.valores.edificios).toBeLessThan(pc.valores.edificios); expect(celu.valores.sombras).toBeLessThan(pc.valores.sombras);
  });
  it('en el celular, un «automática» guardado antes pasa a Baja; elegida ahora, se respeta', () => {
    expect(new Ajustes(memoria(JSON.stringify({ preajuste: 'automatica', valores: {} })), true).preajuste).toBe('baja');
    const m = memoria(); new Ajustes(m, true).elegir('automatica'); expect(new Ajustes(m, true).preajuste).toBe('automatica');
  });
  it('todo valor de preajuste cabe en su control', () => {
    for (const p of ['papa', 'baja', 'media', 'alta', 'automatica'] as const) for (const [k, v] of Object.entries(calidadDe(p, false)))
      expect(limpio(CONTROLES.find((c) => c.clave === k)!, v), `${p}.${k}`).toBe(v);
    expect(CONTROLES.map((c) => c.clave).sort()).toEqual(Object.keys(new Ajustes(undefined, false).valores).sort());
  });
  it('apaga el traje y la cámara exterior en Papa', () => {
    expect(calidadDe('papa', false).vueloTerceraPersona).toBe(false);
    for (const p of ['baja', 'media', 'alta', 'automatica'] as const) expect(calidadDe(p, false).vueloTerceraPersona).toBe(true);
  });
  it('un cambio a mano pasa a "propia"; los de pantalla no tocan el preajuste', () => {
    const a = new Ajustes(memoria(), false);
    a.poner('nombres', false); a.poner('campo', 80); expect(a.preajuste).toBe('automatica');
    a.poner('sombras', 1024); expect(a.preajuste).toBe('propia'); expect(a.valores.edificios).toBe(360);
    a.elegir('baja'); expect(a.valores.sombras).toBe(0); expect(a.valores.campo).toBe(80);
  });
  it('Papa apaga todo lo que se puede apagar', () => {
    const v = calidadDe('papa', false) as unknown as Record<string, unknown>;
    for (const c of CONTROLES.filter((c) => c.clave in v)) {
      if (c.tipo === 'si') expect(v[c.clave], c.clave).toBe(false);
      else if (c.tipo === 'opciones') expect(v[c.clave], c.clave).toBe(c.opciones[0][0]);
      else if (c.clave !== 'resolucion') expect(v[c.clave], c.clave).toBe(c.min);
    }
    expect(v.resolucion).toBeLessThan(calidadDe('baja', false).resolucion);
    const m = memoria(); new Ajustes(m, false).elegir('papa'); expect(new Ajustes(m, false).preajuste).toBe('papa');
  });
  it('se acuerda de lo elegido', () => {
    const m = memoria(), a = new Ajustes(m, false);
    a.elegir('media'); a.poner('campo', 75);
    let b = new Ajustes(m, false); expect(b.preajuste).toBe('media'); expect(b.valores).toEqual(a.valores);
    a.poner('arboles', 1.3); b = new Ajustes(m, true); expect(b.preajuste).toBe('propia'); expect(b.valores).toEqual(a.valores);
  });
  it('un preajuste guardado con números viejos toma los de ahora', () => {
    const a = new Ajustes(memoria(JSON.stringify({ preajuste: 'alta', valores: { edificios: 200, nombres: false } })), false);
    expect(a.valores.edificios).toBe(360); expect(a.valores.nombres).toBe(false);
  });
  it('aguanta guardados rotos, valores imposibles y almacenamiento prohibido', () => {
    for (const g of ['{', '3', '"x"', '[]', '{"preajuste":"x","valores":7}']) expect(new Ajustes(memoria(g), false).preajuste).toBe('automatica');
    const v = new Ajustes(memoria(JSON.stringify({ preajuste: 'propia', valores: { campo: 9000, sombras: 7, relieve: 'si', arboles: null } })), false).valores;
    expect(v.campo).toBe(95); expect(v.sombras).toBe(4096); expect(v.relieve).toBe(true); expect(v.arboles).toBe(1);
    const no = () => { throw new Error('prohibido'); }, a = new Ajustes({ getItem: no, setItem: no }, false);
    a.poner('campo', 70); expect(a.valores.campo).toBe(70);
  });
  it('las distancias de los árboles se mueven juntas con el alcance, y de a una', () => {
    const a = new Ajustes(undefined, false); a.elegir('alta');
    a.poner('arboles', 0.5); expect([a.valores.arbolesCerca, a.valores.arbolesMedia, a.valores.arbolesLejos]).toEqual([40, 90, 1100]);
    a.poner('arbolesMedia', 360); expect(a.valores.arbolesMedia).toBe(360); expect(a.valores.arbolesCerca).toBe(40); expect(a.preajuste).toBe('propia');
  });
  it('lo guardado antes de las distancias sueltas toma las de su alcance', () => {
    const m = { getItem: () => JSON.stringify({ v: 2, preajuste: 'propia', valores: { arboles: 1.4 } }), setItem: () => {} };
    const v = new Ajustes(m, false).valores;
    expect([v.arbolesCerca, v.arbolesMedia, v.arbolesLejos]).toEqual([112, 252, 3080]);
  });
  it('registrar entrega el valor, avisa solo sus cambios y muestra el control', () => {
    const a = new Ajustes(undefined, false), pasto = vi.fn(), todo = vi.fn(); a.alRegistrar = vi.fn();
    expect(a.visibles()).toEqual([]);
    const soltar = a.registrar('pasto', pasto); a.alCambiar(todo);
    expect(pasto).toHaveBeenLastCalledWith(1); expect(a.visibles().map((c) => c.clave)).toEqual(['pasto']); expect(a.alRegistrar).toHaveBeenCalledOnce();
    a.poner('agua', 'baja'); expect(pasto).toHaveBeenCalledTimes(1); expect(todo).toHaveBeenLastCalledWith(a.valores, ['agua']);
    a.poner('pasto', 0.3); expect(pasto).toHaveBeenLastCalledWith(0.3);
    a.poner('pasto', 0.3); expect(pasto).toHaveBeenCalledTimes(2);
    soltar(); a.poner('pasto', 0.5); expect(pasto).toHaveBeenCalledTimes(2);
  });
  it('elegir un preajuste avisa una sola vez, con lo que cambió', () => {
    const a = new Ajustes(undefined, false), fn = vi.fn(); a.elegir('alta'); a.alCambiar(fn); a.elegir('alta');
    expect(fn).toHaveBeenCalledExactlyOnceWith(a.valores, [] as Clave[]);
  });
});

describe('resolución automática', () => {
  /** Corre `s` segundos con un equipo que tarda `costo(escala)` ms por cuadro; devuelve cuántas veces cambió. */
  const correr = (r: Regulador, s: number, costo: (e: number) => number) => {
    let cambios = 0; for (let t = 0; t < s * 1000;) { const ms = costo(r.escala); t += ms; if (r.cuadro(ms)) cambios++; } return cambios;
  };
  it('no toca nada si el equipo llega', () => { const r = new Regulador(); expect(correr(r, 120, () => 16.7)).toBe(0); expect(r.escala).toBe(1); });
  it('baja hasta que alcanza, y sube cuando afloja', () => {
    const r = new Regulador(); correr(r, 20, (e) => Math.max(16.7, 38 * e * e));
    expect(r.escala).toBe(0.7);
    correr(r, 120, () => 16.7); expect(r.escala).toBe(1);
  });
  it('no oscila: cada subida que no se sostiene espera más', () => {
    const r = new Regulador(), f = (e: number) => (e > 0.7 ? 30 : 16.7);
    correr(r, 600, f); const tarde = correr(r, 600, f);
    expect(tarde).toBeLessThanOrEqual(6);
  });
  it('si bajar no ayuda, vuelve a la resolución de antes', () => {
    const r = new Regulador(); correr(r, 30, () => 33.4); expect(r.escala).toBe(1);
    expect(correr(r, 300, () => 33.4)).toBeLessThanOrEqual(9);
  });
  it('los tirones sueltos y la pestaña tapada no cuentan', () => {
    const r = new Regulador(); let n = 0; expect(correr(r, 60, () => (n++ % 20 ? 16.7 : 120))).toBe(0);
    for (let i = 0; i < 50; i++) expect(r.cuadro(1000)).toBe(false);
  });
});
