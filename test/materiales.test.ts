import { readFileSync } from 'node:fs';
import { Ray, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { aplicar, borde, bordeVereda, colorPara, grupos, nombreDeVereda, parteDe, tinteDe, type Brocha, type Donde, type Efecto, type Sitio } from '../app/editor/materiales';
import { tocaParte } from '../app/editor/elegir';
import { Historia, conVereda, diferencias, sinVereda } from '../app/editor/historia';
import { Capa, MUROS, TECHOS, VACIAS, aplicarEdificio, estaVacia, validar, type Cerco, type Ediciones } from '../app/src/ediciones';
import type { Casa } from '../app/src/casas';
import type { CasaPropia } from '../app/src/casaPropia';
import type { DatosChunk } from '../app/src/chunks';
import type { CaminoPropio } from '../app/src/caminoPropio';
import type { Edificio } from '../app/src/edificios';
import { escribir } from '../editor/servidor';
import { resumir } from '../editor/resumir';

const json = (r: string) => JSON.parse(readFileSync(new URL(`../app/public/${r}`, import.meta.url), 'utf-8')), foto = json('texturas/edificios.json'), veredas = json('texturas/veredas.json');
const base = { id: '7', nombre: 'Prueba', anillos: [[0, 0, 10, 0, 10, 6, 0, 6]], piso: 700, fondo: 699, pisos: 3, alto: 3, muro: 'madera', bajo: 'madera', color: '#c0a080', techo: 'chapa', tinte: '#445566', tejado: [0, 0, 0, 10, 0, 0, 10, 6, 2, 0, 0, 0, 10, 6, 2, 0, 6, 2], cierre: [], filo: [], caras: [1, 1, 1, 1] } as unknown as Edificio;
const q = (clave: string, color = '', donde: Donde = 'pared'): Brocha => ({ m: { clave, nombre: clave, donde }, color }), pone = (ed: Ediciones, b: Brocha, s: Sitio) => aplicar(ed, b, s, (c) => c, (m) => foto.fotos[m].medio);
const en = (parte: 'techo' | 'bajo' | 'arriba', e = base, aMano = false): Sitio => ({ b: { que: 'edificio', k: '', e }, parte, e, en: [5, 3], aMano }), si = (f: Efecto) => { if (!('ed' in f)) throw new Error(f.no); return f; };
/** Cómo queda el edificio después de ponerle algo. */
const queda = (f: Efecto, e = base) => aplicarEdificio(e, si(f).ed.edificios['7'].cambios, [0, 0], () => false);

describe('materiales sobre un edificio', () => {
  it('arriba cambia las paredes, y la planta baja si se veía igual', () => {
    const f = si(pone(VACIAS, q('ladrillo'), en('arriba'))); expect(f.zona).toEqual([0, 9]); expect(queda(f)).toMatchObject({ muro: 'ladrillo', bajo: 'ladrillo', color: '#8f5f4d', color_bajo: '#8f5f4d', techo: 'chapa' }); expect(validar(f.ed)).toBe(f.ed);
  });
  it('la planta baja que era distinta queda como estaba, aunque comparta el material', () => {
    const e = { ...base, color_bajo: '#203040' }, f = si(pone(VACIAS, q('piedra'), en('arriba', e))); expect(f.zona).toEqual([3, 9]); expect(queda(f, e)).toMatchObject({ muro: 'piedra', bajo: 'madera', color_bajo: '#203040' });
    const otro = { ...base, bajo: 'piedra' }; expect(queda(pone(VACIAS, q('chapa'), en('arriba', otro)), otro)).toMatchObject({ muro: 'chapa', bajo: 'piedra' });
  });
  it('abajo cambia solo la planta baja, y con un piso solo, todo', () => {
    const f = si(pone(VACIAS, q('bola', '#112233'), en('bajo'))); expect(f.zona).toEqual([0, 3]); expect(queda(f)).toMatchObject({ muro: 'madera', color: '#c0a080', bajo: 'bola', color_bajo: '#112233' });
    const uno = { ...base, pisos: 1 }; expect(queda(pone(VACIAS, q('revoque'), en('bajo', uno)), uno)).toMatchObject({ muro: 'revoque', bajo: 'revoque' });
  });
  it('el techo es para la chapa y la tejuela; la tejuela va al techo aunque se suelte en la pared', () => {
    expect(queda(pone(VACIAS, q('chapa', '#aa0000'), en('techo')))).toMatchObject({ techo: 'chapa', tinte: '#aa0000', muro: 'madera' }); expect(queda(pone(VACIAS, q('tejuela', '', 'techo'), en('arriba')))).toMatchObject({ techo: 'tejuela', tinte: '#ffffff' });
    expect(queda(pone(VACIAS, q('madera'), en('techo')))).toMatchObject({ muro: 'madera', techo: 'chapa', color: '#a68260' }); expect(queda(pone(VACIAS, q('chapa'), en('arriba')))).toMatchObject({ muro: 'chapa', tinte: '#445566' });
  });
  it('volver a poner el material de fábrica de la planta baja se ve', () => {
    const una = si(pone(VACIAS, q('ladrillo'), en('arriba'))).ed, dos = si(pone(una, q('madera'), en('bajo', queda({ ed: una, dice: '' })))); expect(queda(dos)).toMatchObject({ muro: 'ladrillo', bajo: 'madera', color_bajo: '#a68260' });
    expect(aplicarEdificio(base, { muro: 'ladrillo', planta_baja: 'madera' }, [0, 0], () => false)).toMatchObject({ muro: 'ladrillo', bajo: 'madera', color_bajo: '#c0a080' });
  });
  it('avisa lo que no se puede, y se deshace en un paso', () => {
    expect(pone(VACIAS, q('piedra'), en('arriba', base, true))).toHaveProperty('no'); expect(pone(VACIAS, q('piedra'), en('arriba', { ...base, pisos: 2, bajo: 'piedra', ultimo: 'madera' } as Edificio))).toHaveProperty('no'); expect(pone(VACIAS, q('laja', '', 'vereda'), en('bajo'))).toHaveProperty('no');
    const h = new Historia(VACIAS); h.hacer(si(pone(h.actual, q('piedra', '#112233'), en('arriba'))).ed); expect(h.deshacer()).toBe(true); expect(h.actual).toBe(VACIAS);
  });
});

describe('materiales sobre lo demás', () => {
  it('casas propias, casas simples, cercos y caminos', () => {
    const c = { id: 'c', en: [0, 0], giro: 0, base: 'rect', largo: 10, fondo: 6, pisos: 1, techo: 'dos-aguas', muro: 'madera', color: '#a68260', cubierta: 'chapa', color_cubierta: '#4b5a52', y: 700 } as CasaPropia, ed = { ...VACIAS, casas: [c] };
    expect(si(pone(ed, q('ladrillo'), { b: { que: 'propia', c }, parte: 'bajo' })).ed.casas![0]).toEqual({ ...c, muro: 'ladrillo', color: '#8f5f4d' }); expect(si(pone(ed, q('tejuela', '', 'techo'), { b: { que: 'propia', c }, parte: 'techo' })).ed.casas![0]).toMatchObject({ cubierta: 'tejuela', muro: 'madera' });
    const s = { id: 's', anillo: [0, 0, 8, 0, 8, 6, 0, 6], piso: 700, alto: 3 } as Casa; expect(si(pone(VACIAS, q('ladrillo'), { b: { que: 'casa', c: s } })).ed.edificios.s).toEqual({ en: [4, 3], cambios: { color: '#8f5f4d' } }); expect(si(pone(VACIAS, q('tejuela', '', 'techo'), { b: { que: 'casa', c: s } })).ed.edificios.s.cambios).toEqual({ color_techo: '#645a50' });
    const k: Cerco = { id: 'k', puntos: [[0, 0], [5, 0]], tipo: 'tablas', alto: 1.5, color: '#5a4230', porton: { lado: 0, en: 2, ancho: 1 } }; expect(si(pone({ ...VACIAS, cercos: [k] }, q('chapa', '#aa0000'), { b: { que: 'cerco', c: k } })).ed.cercos).toEqual([{ ...k, tipo: 'chapa', color: '#aa0000' }]); expect(pone(VACIAS, q('ladrillo'), { b: { que: 'cerco', c: k } })).toHaveProperty('no');
    const v: CaminoPropio = { id: 'v', tipo: 'ripio', ancho: 5, puntos: [[0, 0], [20, 0]] }; expect(si(pone({ ...VACIAS, caminos: [v] }, q('asfalto', '', 'camino'), { b: { que: 'camino', c: v } })).ed.caminos![0]).toMatchObject({ tipo: 'asfalto', ancho: 5 }); expect(pone(VACIAS, q('asfalto', '', 'camino'), en('bajo'))).toHaveProperty('no');
  });
  it('la baldosa de una vereda se guarda, se lee, cambia solo su cuadrado y se puede sacar', () => {
    const indice = json('datos/chunks/indice.json'), [k, m] = Object.entries<{ huella: string }>(indice.chunks)[0]; void m; const d: DatosChunk = json(`datos/chunks/${k}.json`), id = d.veredas[0]?.id ?? 'x', d2 = d.veredas.length ? d : { ...d, veredas: [{ id, eje: [1, 0], desde: [0, 0], v: [] }] } as DatosChunk;
    const centro: [number, number] = [d.origen[0] + indice.lado / 2, d.origen[1] - indice.lado / 2], ed = si(pone(VACIAS, q('laja', '', 'vereda'), { vereda: { id, en: centro } })).ed, capa = new Capa(ed, indice, () => false); expect(capa.cuadradoDe(centro)).toBe(k);
    expect(estaVacia(ed)).toBe(false); expect(escribir(ed)).toContain('"formato": 8'); expect(validar(JSON.parse(escribir(ed))).veredas).toEqual(ed.veredas); expect(resumir(VACIAS, ed)).toEqual(['1 vereda con otra baldosa']); expect([...diferencias(VACIAS, ed, capa).cuadrados]).toEqual([k]);
    const n = capa.chunk(k, d2); expect(n.veredas[0].baldosa).toBe('laja'); expect(d2.veredas[0].baldosa).toBeUndefined(); expect(capa.chunk(k, d2).veredas).toBe(n.veredas); expect(new Capa(conVereda(VACIAS, 'otra', centro, 'laja'), indice, () => false).chunk(k, d2).veredas).toBe(d2.veredas);
    expect(sinVereda(ed, id)).toEqual(VACIAS); for (const v of [[], { a: 1 }, { a: { en: [0, 0], baldosa: '../x' } }]) expect(() => validar({ ...VACIAS, veredas: v })).toThrow();
  });
});

describe('muestras y bordes', () => {
  it('hay una muestra por material, con su foto, y las baldosas salen del catálogo', () => {
    const g = grupos(foto, { texturas: { ...veredas.texturas, 'adoquin-gris': { archivo: 'a.jpg', metros: 2 } } }, MUROS, TECHOS); expect(g.map(([n, l]) => [n, l.length])).toEqual([['Paredes', 7], ['Techos', 2], ['Veredas', 3], ['Caminos dibujados', 5]]);
    for (const [, l] of g) for (const m of l) { expect(m.foto || m.dibujo).toBeTruthy(); if (m.foto && m.nombre !== 'Adoquin gris') readFileSync(new URL(`../app/public/${m.foto}`, import.meta.url)); }
  });
  it('el color natural deja la foto como es', () => { expect(colorPara(q('ladrillo'))).toBe('#8f5f4d'); expect(tinteDe(q('ladrillo'))).toBe('#ffffff'); expect(tinteDe(q('ladrillo', '#8f5f4d'))).toBe('#ffffff'); expect(tinteDe(q('revoque', '#5a3f2c'))).not.toBe('#ffffff'); });
  it('sabe si se apunta a la pared o al techo, y a qué piso', () => {
    const abajo = tocaParte(new Ray(new Vector3(5, 720, -3), new Vector3(0, -1, 0)), base, [0, 0])!, lado = tocaParte(new Ray(new Vector3(5, 701, 20), new Vector3(0, 0, -1)), base, [0, 0])!; expect(abajo.en).toBe('techo'); expect(lado).toMatchObject({ en: 'pared', t: 20 });
    expect([parteDe(base, 'pared', 701), parteDe(base, 'pared', 704), parteDe(base, 'techo', 701)]).toEqual(['bajo', 'arriba', 'techo']);
  });
  it('los bordes siguen lo que cambia', () => {
    expect(borde(base, [0, 0], [0, 3]).length).toBe(4 * 3 * 6); expect(borde(base, [0, 0], 'techo').length).toBe(4 * 6); expect(bordeVereda(base.tejado, [0, 0]).length).toBe(4 * 6);
    expect(nombreDeVereda('belgrano-entre-perito-moreno-y-roca-oeste')).toBe('Belgrano entre Perito Moreno y Roca'); expect(nombreDeVereda('cualquiera')).toBe('Vereda');
  });
});
