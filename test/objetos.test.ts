import { describe, expect, it, vi } from 'vitest';
import * as T from 'three';
import { deProps, filtrar, juntar, OBJETOS } from '../app/editor/paleta';
import { alLado, apuntar, asentar, cajaEn, huellaDe } from '../app/editor/pegar';
import { conCasa, conEdificio, conPegado, copiarPegados, sinCasa, sinEdificio, sinPegado } from '../app/editor/historia';
import { VACIAS, estaVacia, validar } from '../app/src/ediciones';
import { hayModelo, juntasDe } from '../app/src/muebles';
import { marco, mudar } from '../app/src/mudanza';
import { deEdificio, Pegados } from '../app/src/pegados';
import { dondeVa, panos, type Obra, type Pegado } from '../app/src/pegado';
import { deFabrica, fichaDe, leerCatalogo, valorDe } from '../app/editor/catalogo';
import type { Edificio } from '../app/src/edificios';
import type { CasaPropia } from '../app/src/casaPropia';
import { escribir } from '../editor/servidor';
import { resumir } from '../editor/resumir';

const num = { nombre: 'Ancho', tipo: 'numero', min: 1, max: 6, paso: 0.1, inicial: 2 };
const CATALOGO = { version: 1, categorias: ['Partes de frente', 'plaza y feria'], props: [
  { clave: 'tacho', tipo: 'tacho', nombre: 'Tacho nuevo', categoria: 'plaza y feria', datos: { tablas: true }, va: 'suelo', parametros: {} }, { clave: 'tacho-liso', tipo: 'tacho', nombre: 'Tacho liso', categoria: 'plaza y feria', va: 'suelo' },
  { clave: 'cartel-de-frente', tipo: 'cartel-madera', nombre: 'Cartel de frente', categoria: 'Partes de frente', va: 'pared', parametros: { ancho: num, color: { tipo: 'color', inicial: '#8a5a33' }, banda: { tipo: 'color', inicial: null }, texto: { nombre: 'Texto', tipo: 'texto', largo: 12, inicial: 'HOLA' }, con: { tipo: 'opcion', inicial: 'b', opciones: [['a', 'Una'], ['b', 'Otra']] }, roto: { tipo: 'nada' } } },
  { clave: 'del-futuro', tipo: 'del-futuro', nombre: 'Holograma' }, { clave: 'trampa', tipo: 'constructor' }, 7] };
const { props, sin } = leerCatalogo(CATALOGO, hayModelo);
/** Un cuadrado de 10 x 6 con el frente al sur. */
const e = { id: '7', anillos: [[0, 0, 10, 0, 10, 6, 0, 6]], piso: 700, fondo: 699, pisos: 2, alto: 2.9, tejado: [], cierre: [], filo: [], caras: [1, 1, 1, 1] } as unknown as Edificio, obra: Obra = deEdificio(e, [100, 200]);
const caja = { min: new T.Vector3(-1, 2.3, -0.8), max: new T.Vector3(1, 2.9, 0) }, pegado = (q: Partial<Pegado> = {}): Pegado => ({ id: 'p', tipo: 'cartel-madera', casa: '7', en: [105, 203], lado: 0, lados: 4, s: 0.5, alto: 0, ...q });

describe('catálogo de objetos', () => {
  it('lee lo que sirve y saltea lo que no conoce', () => {
    expect(props.map((p) => p.clave)).toEqual(['cartel-de-frente', 'tacho', 'tacho-liso']); expect(sin).toEqual(['del-futuro', 'trampa', '?']); expect(props[0].parametros.map((p) => p.clave)).toEqual(['ancho', 'color', 'banda', 'texto', 'con']);
    expect(deFabrica(props[0])).toEqual({ ancho: 2, color: '#8a5a33', texto: 'HOLA', con: 'b' }); for (const x of [null, [], {}, { props: {} }, '<!doctype html>']) expect(leerCatalogo(x, hayModelo).props).toEqual([]);
  });
  it('un valor que no sirve vuelve al de fábrica, y cada cosa encuentra su ficha', () => { const [a] = props; expect(valorDe(a.parametros[1], { color: 'rojo' })).toBe('#8a5a33'); expect(valorDe(a.parametros[0], { ancho: 3 })).toBe(3); expect(valorDe(a.parametros[2], {})).toBeNull(); expect(fichaDe(props, 'cartel-madera')?.clave).toBe('cartel-de-frente'); expect(fichaDe(props, 'tacho', { tablas: true })?.clave).toBe('tacho'); expect(fichaDe(props, 'tacho', { color: '#111111' })?.clave).toBe('tacho-liso'); expect(fichaDe(props, 'banco')).toBeUndefined(); });
  it('entra solo en la paleta: en su grupo o en uno nuevo, y se encuentra buscando', () => {
    const g = juntar(OBJETOS, deProps(props)), nuevo = g.find(([n]) => n === 'Partes de frente')!; expect(nuevo[1][0]).toMatchObject({ clase: 'pared', tipo: 'cartel-madera' }); expect(g.find(([n]) => n === 'Plaza y feria')![1].slice(-2).map((p) => p.nombre)).toEqual(['Tacho nuevo', 'Tacho liso']); expect(g.flatMap(([, l]) => l).some((p) => p.nombre === 'Tacho negro')).toBe(false);
    expect(OBJETOS.find(([n]) => n === 'Plaza y feria')![1].some((p) => p.nombre === 'Tacho nuevo')).toBe(false); expect(filtrar(g, 'cártel frente').flatMap(([, l]) => l.map((p) => p.nombre))).toEqual(['Cartel de frente']); expect(filtrar(g, '', 'Plaza y feria')).toHaveLength(1); expect(filtrar(g, 'zzz')).toEqual([]);
  });
  it('uno desconocido, o que falla, no se dibuja y no rompe nada', () => { expect(juntasDe('del-futuro')).toEqual([]); expect(juntasDe('constructor')).toEqual([]); const v = vi.spyOn(console, 'warn').mockImplementation(() => {}); expect(juntasDe('cartel-madera', { texto: 5 } as never)).toEqual([]); v.mockRestore(); expect(juntasDe('cartel-madera', { texto: 'SI' }).length).toBeGreaterThan(0); });
});

describe('objetos pegados a una pared', () => {
  it('la espalda da contra la pared y mira para afuera, en los cuatro lados y con el contorno al revés', () => {
    for (const o of [obra, { ...obra, anillos: [[0, 6, 10, 6, 10, 0, 0, 0]] }]) for (let lado = 0; lado < 4; lado++) {
      const d = dondeVa(o, pegado({ lado }))!, f = new T.Vector3(0, 0, -1).applyAxisAngle(new T.Vector3(0, 1, 0), d.giro), x = d.x + f.x - 105, y = -(d.z + f.z) - 203; expect(Math.abs(x) > 5.9 || Math.abs(y) > 3.9).toBe(true); expect(d.y).toBe(700);
      const costado = new T.Vector3(1, 0, 0).applyAxisAngle(new T.Vector3(0, 1, 0), d.giro), c = cajaEn(d.pano, { min: new T.Vector3(0, 0, 0), max: new T.Vector3(1, 1, 0) }); expect(Math.sign(c.x0 + c.x1)).toBe(Math.sign(costado.x * d.pano.va[0] - costado.z * d.pano.va[1]));
    }
  });
  it('se pega donde se apunta, a su altura, aunque asome', () => {
    const a = apuntar(obra, [104, 199.9], 2.7, caja)!; expect(a).toMatchObject({ entra: true, sitio: { lado: 0, lados: 4, s: 0.4, alto: 0 } }); expect(apuntar(obra, [100.1, 199.9], 2.7, caja)!.sitio.s).toBe(0.01);
    expect(apuntar(obra, [104, 199.9], 5.4, caja)!.sitio.alto).toBe(2.9); expect(apuntar(obra, [104, 199.9], 9, caja)!.sitio.alto).toBe(6.4); expect(apuntar(obra, [104, 199.9], 1.3, caja, 1, true)!.sitio.alto).toBe(-1.3); expect(apuntar(obra, [104, 199.9], 0, caja, 1, true)!.sitio.alto).toBe(-2.3);
    expect(apuntar(obra, [104, 199.9], 2.7, { min: new T.Vector3(-9, 2, 0), max: new T.Vector3(9, 3, 0) })).toMatchObject({ entra: false, sitio: { s: 0.4 } }); expect(apuntar(obra, [104, 199.9], 5, { min: new T.Vector3(-1, 0, -2), max: new T.Vector3(1, 2.7, 0) })!.sitio.alto).toBe(0); // con postes hasta el piso
  });
  it('acompaña al edificio que se mueve, gira y se agranda', () => {
    const t = { corre: [50, 20] as [number, number], giro: 0.7, crece: [0, 4, 0, 0] as [number, number, number, number], piso: 710 }, n = deEdificio(mudar(e, t), [100, 200]), d = dondeVa(n, pegado())!; expect(d.pano.largo).toBeCloseTo(14); expect(d.y).toBe(710);
    const w = panos(n)[0], m = marco(n.anillos[0]).centro; expect(Math.hypot(d.x - (w.a[0] + w.va[0] * 7), -d.z - (w.a[1] + w.va[1] * 7))).toBeCloseTo(0.03); expect((d.x - 100 - m[0]) * w.afuera[0] + (-d.z - 200 - m[1]) * w.afuera[1]).toBeGreaterThan(0);
  });
  it('al agrandarlo queda en su lugar, y el duplicado va al lado aunque no entre', () => {
    expect(asentar(obra, pegado({ s: 0.05, escala: 1.5 }), caja)!.p.s).toBe(0.05); expect(alLado(obra, pegado(), 'q', caja)).toMatchObject({ id: 'q', s: 0.73 }); expect(alLado(obra, pegado({ s: 0.9 }), 'q', caja)!.s).toBe(0.67); expect(alLado(obra, pegado({ escala: 4 }), 'q', caja)!.s).toBeGreaterThan(0.4);
    expect(asentar(obra, pegado({ lados: 5 }), caja)).toBeNull(); expect(dondeVa({ ...obra, nombres: ['frente', 'derecha', 'atras', 'izquierda'] }, pegado({ lado: 'atras', lados: undefined }))!.pano.lado).toBe(2);
  });
  it('se guarda con formato 7, rechaza lo roto y se va con su edificio', () => {
    const ed = conPegado(VACIAS, pegado({ datos: { texto: 'HOLA' } })), l = validar(JSON.parse(escribir(ed))); expect(l.formato).toBe(7); expect(l.pegados).toEqual(ed.pegados); expect(estaVacia(ed)).toBe(false); expect(resumir(VACIAS, ed)).toEqual(['1 objeto nuevo en una pared']); expect(resumir(ed, VACIAS)).toHaveLength(1); expect(sinPegado(ed, 'p')).toEqual(VACIAS);
    for (const q of [{ s: 2 }, { lado: 4 }, { lado: 'techo' }, { alto: NaN }, { datos: { a: {} } }, { escala: 0 }, { en: [1] }]) expect(() => validar({ ...VACIAS, pegados: [pegado(q as never)] }), JSON.stringify(q)).toThrow(); expect(() => validar({ ...VACIAS, pegados: [pegado({ tipo: 'del-futuro' })] })).not.toThrow();
    let n = 0; const dos = copiarPegados(ed, '7', '7c1', [1, 2], () => `n${n++}`); expect(dos.pegados).toHaveLength(2); expect(dos.pegados![1]).toMatchObject({ id: 'n0', casa: '7c1', en: [1, 2] });
    const conCopia = { ...dos, edificios: { '7c1': { en: [1, 2] as [number, number], copia: '7', cambios: {} } } }; expect(sinEdificio(conCopia, '7c1').pegados).toHaveLength(1); expect(sinEdificio(conEdificio(ed, '7', [0, 0], '', { pisos: 3 }), '7').pegados).toHaveLength(1);
    expect(sinCasa(conCasa(conPegado(VACIAS, pegado({ casa: 'c' })), { id: 'c' } as CasaPropia), 'c')).toEqual(VACIAS);
  });
  it('se dibuja cerca, junta las piezas de un edificio y espera al que todavía no llegó', async () => {
    let hay: Obra | null | undefined; const p = new Pegados(async () => hay, new T.Texture()), ed = conPegado(conPegado(VACIAS, pegado()), pegado({ id: 'q', tipo: 'del-futuro' })), pasa = async (x: number, t: number) => { p.actualizar(x, -200, t); await new Promise((r) => setTimeout(r)); };
    p.editar(ed); await pasa(5000, 0); await pasa(100, 1000); expect(p.grupo.children).toHaveLength(0); hay = obra; await pasa(100, 1100); expect(p.grupo.children).toHaveLength(0); await pasa(100, 2000); expect(p.grupo.children).toHaveLength(1); expect(p.grupo.children[0].children).toHaveLength(1); expect(p.faltan).toBe(0);
    const g = p.grupo.children[0]; p.editar({ ...ed }); expect(p.grupo.children[0]).toBe(g); await pasa(900, 3000); expect(g.visible).toBe(false); p.editar(VACIAS); expect(p.grupo.children).toHaveLength(0);
  });
  it('la huella de un objeto gira como su dibujo', () => { const v = new T.Vector3(-1, 0, -0.8).applyAxisAngle(new T.Vector3(0, 1, 0), 0.6).multiplyScalar(2), h = huellaDe([10, 20], 0.6, 2, caja)[1]; expect(h[0]).toBeCloseTo(10 + v.x); expect(h[1]).toBeCloseTo(20 - v.z); });
});
