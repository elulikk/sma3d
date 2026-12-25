import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Historia, conCosa, conEdificio, diferencias, sinEdificio } from '../app/editor/historia';
import { Archivo, atender } from '../editor/servidor';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';
import { leerTesela, type IndiceArboles } from '../app/src/arboles';
import { armarCaras } from '../app/src/edificios';
import { Capa, VACIAS, aplicarEdificio, frentes, validar, type Cosa, type Ediciones } from '../app/src/ediciones';
import { armarTecho } from '../app/src/techos';

const ruta = (f: string) => new URL(`../app/public/datos/${f}`, import.meta.url), json = (f: string) => JSON.parse(readFileSync(ruta(f), 'utf-8'));
const indice: IndiceChunks = json('chunks/indice.json'), lado = indice.lado;
const k = `${Math.floor((81 - indice.esquina[0]) / lado)}_${Math.floor((indice.esquina[1] - 72) / lado)}`, d: DatosChunk = json(`chunks/${k}.json`), [ox, oy] = d.origen;
const nunca = () => false, capa = (e: Partial<Ediciones>) => new Capa({ ...VACIAS, ...e }, indice, nunca);
const banco = d.puestos.banco[0], enBanco: [number, number] = [banco[0] + ox, banco[1] + oy];
const mover = (de: [number, number] | undefined, en: [number, number], id = 'a'): Cosa => ({ id, clase: 'objeto', tipo: 'banco', capa: 'puestos', de, a: { en, giro: 1, escala: 1 } });

describe('capa de ediciones', () => {
  it('el archivo publicado es válido', () => { expect(() => validar(json('ediciones.json'))).not.toThrow(); });
  it('vacía, o con cambios de otro lado, no toca nada', () => {
    expect(capa({}).chunk(k, d)).toBe(d);
    expect(capa({ cosas: [mover([9000, 9000], [9000, 9001])], edificios: { x: { en: [0, 0], cambios: { pisos: 3 } } } }).chunk(k, d)).toBe(d);
  });
  it('borra, mueve y agrega objetos sin tocar el original', () => {
    const antes = JSON.stringify(d), n = d.puestos.banco.length;
    expect(capa({ cosas: [{ id: 'a', clase: 'objeto', tipo: 'banco', capa: 'puestos', de: enBanco, a: null }] }).chunk(k, d).puestos.banco).toHaveLength(n - 1);
    const m = capa({ cosas: [mover(enBanco, [enBanco[0] + 3, enBanco[1]])] }).chunk(k, d);
    expect(m.puestos.banco).toHaveLength(n); expect(m.puestos.banco.at(-1)!.slice(0, 4)).toEqual([+(banco[0] + 3).toFixed(2), banco[1], 1, 1]); expect(m.edificios).toBe(d.edificios);
    expect(capa({ cosas: [mover(undefined, enBanco)] }).chunk(k, d).puestos.banco).toHaveLength(n + 1);
    expect(JSON.stringify(d)).toBe(antes);
  });
  it('encuentra lo que se corrió poco al regenerar, y dice cuándo no', () => {
    const a = capa({ cosas: [mover([enBanco[0] + 1, enBanco[1]], enBanco)] }), lejos = capa({ cosas: [mover([enBanco[0], enBanco[1] + 1.6], enBanco)] });
    expect([...a.objetos(k, d).hallados]).toEqual(['a']); expect(lejos.objetos(k, d).hallados.size).toBe(0);
  });
  it('dos cambios no se llevan el mismo objeto: gana el más cercano', () => {
    const { lista, hallados } = capa({ cosas: [mover([enBanco[0] + 1, enBanco[1]], [0, 0], 'lejos'), mover(enBanco, [0, 0], 'justo')] }).objetos(k, d);
    expect([...hallados]).toEqual(['justo']); expect(lista.some((o) => o.en[0] === enBanco[0] && o.en[1] === enBanco[1])).toBe(false);
  });
  it('lo que se lleva a otro cuadrado se dibuja en ese, y una sola vez', () => {
    const [i, j] = k.split('_').map(Number), otro = `${i + 1}_${j}`, c = capa({ cosas: [mover(enBanco, [enBanco[0] + lado, enBanco[1]])] }), o: DatosChunk = json(`chunks/${otro}.json`);
    expect(c.chunk(k, d).puestos.banco).toHaveLength(d.puestos.banco.length - 1); expect((c.chunk(otro, o).puestos.banco ?? []).length).toBe((o.puestos.banco?.length ?? 0) + 1);
    expect(c.cuadradoDe([-11000, 11000]) in indice.chunks).toBe(true);
  });
  it('rechaza archivos rotos', () => {
    for (const x of [null, {}, { formato: 99, edificios: {}, cosas: [] }, { ...VACIAS, edificios: { 1: { en: [0, 0], cambios: { pisos: 99 } } } }, { ...VACIAS, edificios: { 1: { en: [0, 0], cambios: { toString: 1 } } } },
      { ...VACIAS, edificios: { 1: { en: [0, 0], cambios: { color: 'red' } } } }, { ...VACIAS, cosas: [{ id: 'a', clase: 'objeto', tipo: 'banco', capa: 'puestos', a: null }] }, { ...VACIAS, cosas: [mover(enBanco, enBanco), mover(enBanco, enBanco)] }]) expect(() => validar(x)).toThrow();
  });
});

describe('edificios editados', () => {
  const e = d.edificios.find((q) => q.pisos === 1 && !q.anillos[1])!, ap = (c: Parameters<typeof aplicarEdificio>[1]) => aplicarEdificio(e, c, d.origen, nunca);
  it('cambia pisos y colores sin tocar el original', () => {
    const antes = JSON.stringify(e), n = ap({ pisos: 3, color: '#aa3322', color_techo: '#ffffff' });
    expect(n).toMatchObject({ pisos: 3, color: '#aa3322', tinte: '#ffffff' }); expect(n.finales).toContain('#aa3322'); expect(n.finales).not.toContain('#ffffff'); expect(JSON.stringify(e)).toBe(antes);
    const alto = (q: typeof e) => { let m = -Infinity; for (const l of armarCaras({ origen: d.origen, edificios: [q] }).values()) for (let i = 1; i < l.pos.length; i += 3) m = Math.max(m, l.pos[i]); return m; };
    expect(alto(n) - alto(e)).toBeCloseTo(2 * e.alto, 1);
  });
  it('pone y saca vidriera, balcón y cartel en los lados a la calle', () => {
    const f = frentes(e, d.origen, nunca)[0], n = ap({ vidriera: true, cartel: 'Prueba', pisos: 2, balcon: [1, 4] });
    expect(n.caras[f.lado]).toBe(2); expect(n.detalle!.cartel![1]).toBe('Prueba'); expect(n.detalle!.balcon!.every((b) => b[1] === 1)).toBe(true);
    expect(aplicarEdificio(n, { vidriera: false, cartel: '' }, d.origen, nunca).detalle!.cartel).toBeUndefined();
  });
});

describe('techos', () => {
  const area = (t: number[]) => { let s = 0; for (let i = 0; i < t.length; i += 9) s += ((t[i + 3] - t[i]) * (t[i + 7] - t[i + 1]) - (t[i + 6] - t[i]) * (t[i + 4] - t[i + 1])) / 2; return s; };
  it.each(['dos-aguas', 'faldones', 'plano'] as const)('%s cubre un rectángulo, mirando para arriba', (forma) => {
    const v = { 'dos-aguas': 0.5, faldones: 0.45, plano: 0 }[forma], t = armarTecho([[0, 0, 12, 0, 12, 8, 0, 8]], forma, false);
    expect(area(t.tejado)).toBeCloseTo((12 + 2 * v) * (8 + 2 * v), 1);
  });
  it('arma los tres para todos los edificios de la plaza', () => {
    for (const e of d.edificios) for (const f of ['dos-aguas', 'faldones', 'plano'] as const) { const t = armarTecho(e.anillos, f, false); expect(t.tejado.length, e.id).toBeGreaterThan(8); expect(t.tejado.every(Number.isFinite), e.id).toBe(true); expect(Math.max(...t.tejado.filter((_, i) => i % 3 === 2))).toBeLessThan(6); }
  });
});

describe('árboles editados', () => {
  const ia: IndiceArboles = json('arboles/indice.json'), i = Math.floor((81 + 12000) / ia.lado), j = Math.floor((12000 - 72) / ia.lado), clave = `${i}_${j}`;
  const a = leerTesela(new Uint8Array(inflateSync(readFileSync(ruta(`arboles/${clave}.bin`)))), ia.lado, ia.celda), x0 = -12000 + i * ia.lado, z0 = -12000 + j * ia.lado, hay = (q: string) => q in ia.teselas;
  const en = (q: number): [number, number] => [x0 + a.este[q], -(z0 + a.sur[q])], usar = (cosas: Cosa[], q = clave) => capa({ cosas }).arboles(a, ia.tipos, x0, z0, ia.lado, hay, q);
  it('saca justo el elegido y lo pone donde se lo dejó', () => {
    const r = usar([{ id: 't', clase: 'arbol', tipo: ia.tipos[a.tipo[50]], de: en(50), a: { en: [en(50)[0] + 4, en(50)[1]], giro: 0, alto: 8, copa: 2, azar: 0.3 } }])!;
    expect([...r.quitar.keys()]).toEqual([50]); expect(r.poner).toHaveLength(1); expect(usar([])).toBeNull();
  });
  it('con otra especie en el lugar, queda sin dueño', () => {
    const otro = ia.tipos[(a.tipo[50] + 1) % ia.tipos.length]; expect(usar([{ id: 't', clase: 'arbol', tipo: otro, de: en(50), a: null }])?.quitar.has(50) ?? false).toBe(false);
  });
});

describe('historial', () => {
  const base = { id: 'a', clase: 'objeto' as const, tipo: 'banco', capa: 'puestos' as const, de: enBanco }, a = { en: enBanco, giro: 0, escala: 1 };
  it('deshace, rehace y junta los cambios seguidos de lo mismo', () => {
    let t = 0; const h = new Historia(VACIAS, () => t), color = (c: string) => conEdificio(h.actual, '1', [0, 0], '', { color: c });
    h.hacer(color('#111111'), '1 color'); t = 300; h.hacer(color('#222222'), '1 color'); t = 9000; h.hacer(color('#333333'), '1 color');
    h.deshacer(); expect(h.actual.edificios[1].cambios.color).toBe('#222222'); h.deshacer(); expect(h.actual).toBe(VACIAS); expect(h.sucio).toBe(false); expect(h.deshacer()).toBe(false);
    h.rehacer(); h.anotarGuardado(h.actual); expect(h.sucio).toBe(false); h.hacer(sinEdificio(h.actual, '1')); expect(h.puede.rehacer).toBe(false); expect(h.actual.edificios).toEqual({});
  });
  it('borrar lo agregado no deja rastro; borrar algo del mapa, sí', () => {
    const { de: _, ...nueva } = base; expect(conCosa(conCosa(VACIAS, nueva, a), nueva, null).cosas).toEqual([]);
    expect(conCosa(conCosa(VACIAS, base, a), base, null).cosas).toEqual([{ ...base, a: null }]);
  });
  it('sabe qué cuadrados rearmar', () => {
    const c = capa({}), dif = diferencias(VACIAS, conCosa(VACIAS, base, { ...a, en: [enBanco[0] + lado, enBanco[1]] }), c); const [i, j] = k.split('_').map(Number);
    expect([...dif.cuadrados].sort()).toEqual([k, `${i + 1}_${j}`].sort()); expect(diferencias(VACIAS, VACIAS, c).cuadrados.size).toBe(0);
  });
});

describe('guardar en el disco', () => {
  const ed: Ediciones = { ...VACIAS, cosas: [mover(enBanco, enBanco)] }; let dir = ''; beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'editor-')); }); afterEach(() => rmSync(dir, { recursive: true }));
  it('guarda, deja copia de lo anterior y no pisa lo que cambió por otro lado', () => {
    const f = join(dir, 'ediciones.json'), a = new Archivo(f, join(dir, 'copias')), h1 = a.guardar(VACIAS, '')!; expect(a.leer().huella).toBe(h1);
    const h2 = a.guardar(ed, h1)!; expect(a.leer()).toEqual({ ediciones: ed, huella: h2 }); expect(readdirSync(join(dir, 'copias'))).toHaveLength(1);
    expect(a.guardar(VACIAS, h1)).toBeNull(); expect(() => a.guardar({ formato: 9 }, h2)).toThrow(); expect(a.leer().huella).toBe(h2);
  });
  it('guarda los cercos con formato 2 y sin ellos vuelve al 1', () => {
    const f = join(dir, 'e.json'), a = new Archivo(f, join(dir, 'c')), conCerco: Ediciones = { ...VACIAS, cercos: [{ id: 'c1', puntos: [[0, 0], [5, 0]], tipo: 'tablas', alto: 1.8, color: '#8a6a4a' }] };
    const h = a.guardar(conCerco, '')!; expect(a.leer().ediciones).toEqual({ ...conCerco, formato: 2 });
    a.guardar({ ...a.leer().ediciones, cercos: [] }, h); expect(JSON.parse(readFileSync(f, 'utf-8'))).toEqual(VACIAS);
  });
  it('guarda las casas propias con formato 3 y rechaza las imposibles', () => {
    const casa = { id: 'k', en: [10, 20], giro: 0.5, base: 'L', largo: 12, fondo: 8, ala: { ancho: 5, largo: 4, corre: 3.5 }, pisos: 2, techo: 'dos-aguas', muro: 'madera', color: '#a68260', cubierta: 'chapa', color_cubierta: '#7a2f2a', y: 700, frentes: { ala: { cartel: 'Hola', galeria: 2, balcon: [1] } } }, e = { ...VACIAS, casas: [casa] } as unknown as Ediciones, a = new Archivo(join(dir, 'e.json'), dir);
    a.guardar(e, ''); expect(a.leer().ediciones).toEqual({ ...e, formato: 3 }); for (const m of [{ pisos: 9 }, { largo: NaN }, { base: 'Z' }, { ala: undefined }, { muro: 'oro' }, { y: 'x' }, { color: 'rojo' }, { frentes: { techo: {} } }, { frentes: { ala: { galeria: 99 } } }]) expect(() => validar({ ...e, casas: [{ ...casa, ...m }] })).toThrow(/casa k/);
  });
  it('muestra los guardados anteriores y no lee otra cosa', () => {
    const d = join(dir, 'c'), a = new Archivo(join(dir, 'e.json'), d); expect(a.copias()).toEqual([]); const h = a.guardar(ed, '')!; a.guardar(VACIAS, h); const [c] = a.copias();
    expect(c.tiene).toEqual(['1 árbol u objeto movido o cambiado']); expect(Math.abs(Date.parse(c.cuando) - Date.now())).toBeLessThan(60000); expect(a.copia(c.nombre)).toEqual(ed); expect(a.copia('../e.json')).toBeNull();
  });
  it('solo acepta pedidos del propio editor, desde esta compu', async () => {
    const f = join(dir, 'e.json'), s = createServer((q, r) => void atender(new Archivo(f, join(dir, 'c')))(q, r, () => r.end())); await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
    const { port } = s.address() as AddressInfo, pedir = (headers: Record<string, string>) => new Promise<number>((bien, mal) => {
      const q = request({ port, host: '127.0.0.1', path: '/api/ediciones', method: 'PUT', headers }, (r) => { r.resume(); bien(r.statusCode!); }); q.on('error', mal); q.end(JSON.stringify({ base: '', ediciones: ed }));
    }), propio = `http://127.0.0.1:${port}`, tipo = 'application/json';
    try {
      expect(await pedir({ origin: 'https://otra.com', 'content-type': tipo })).toBe(403); expect(await pedir({ 'content-type': tipo })).toBe(403); expect(await pedir({ origin: propio, 'content-type': 'text/plain' })).toBe(403);
      expect(await pedir({ origin: 'http://otra.com', host: 'otra.com', 'content-type': tipo })).toBe(403); expect(existsSync(f)).toBe(false);
      expect(await pedir({ origin: propio, 'content-type': tipo })).toBe(200); expect(existsSync(f)).toBe(true);
    } finally { s.close(); }
  });
});
