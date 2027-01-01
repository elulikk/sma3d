import type { DatosChunk, IndiceChunks } from './chunks';
import type { Arbolado } from './arboles';
import type { Casa } from './casas';
import type { Detalle, Edificio } from './edificios';
import type { Puesto } from './muebles';
import type { Datos } from './sueltos';
import { mudarPies, type Pie } from './pies';
import { ANCHOS_ARROYO, type ArroyoPropio } from './arroyosCambiados';
import { ANCHO_K, type Cauces } from './campoCauce';
import { ANCHOS, NODOS_CALLE, TIPOS_CALLE, correrPiso, correrTodo, type Calles, type Correr } from './callesCambiadas';
import { TIPOS_CAMINO, type CaminoPropio } from './caminoPropio';
import { LIMITES, PAREDES, type CasaPropia } from './casaPropia';
import { FORMAS, armarTecho, type Forma } from './techos';
import type { TipoCerco } from './cercos';
import { datosSanos, type Pegado } from './pegado';
import { esquinaSana, type CartelEsquina } from './esquinas';
import { despintar, marcaSana, triangulos, type Marca } from './marcas';
import { TOPE_RECOGIBLES, recogibleSano, type Recogible } from './recogibles';
import { contornoMudado, llevar, marco, type Traslado } from './mudanza';

/*
 * La capa de cambios hechos con el editor (app/editor): datos/ediciones.json. Lo generado por herramientas/ no se toca; esto se aplica encima al
 * cargar cada cuadrado y cada tesela de árboles. Vacía, devuelve los mismos objetos que recibió. Posiciones en metros del mundo: (este, norte).
 */
export type Lugar = [este: number, norte: number];
/** Lo que se cambió de un edificio, con los nombres del catálogo (texturas/edificios.json). Lo que no figura queda como vino. */
export interface CambioEdificio {
  pisos?: number; forma?: Forma; techo?: string; color_techo?: string; muro?: string; color?: string; planta_baja?: string; color_bajo?: string;
  vidriera?: boolean; /** Pisos con balcón. */ balcon?: number[]; /** Vacío: sin cartel. */ cartel?: string;
  /** Lo cambiado de cada lado del contorno, por su número. `lados`: cuántos tenía; si al regenerar son otros, no se sabe cuál era y no se aplica. */
  frentes?: { lados: number; de: Record<string, Frente> };
  /** Se movió, se giró o cambió de tamaño: lo dibuja mudados.ts, y su cuadrado ya no. */ lugar?: Traslado; /** Se sacó del mapa; con `lugar`, para saber qué hueco deja. */ fuera?: true;
}
/** Lo que se cambió de un lado; lo que no figura queda como vino. `cartel` vacío: sin cartel. `galeria`: metros que sale, 0 sin galería. `balcon`: pisos. */
export interface Frente { cartel?: string; galeria?: number; balcon?: number[] }
export const ladosDe = (e: { anillos: number[][] }) => e.anillos.reduce((s, r) => s + r.length / 2, 0);
export type Capa3 = 'puestos' | 'calle' | 'arbolado';
/** Dónde queda una cosa. `escala`, para los objetos; `alto`, `copa`, `azar` y `podado`, para los árboles. `azar` conserva la forma y el tono. */
export interface Puesta { en: Lugar; giro: number; escala?: number; datos?: Datos; alto?: number; copa?: number; azar?: number; podado?: boolean }
/** Un árbol o un objeto cambiado. `de`: dónde estaba (sin él, es agregado). `a`: dónde queda; null, se borró. `sigue`: el árbol que lleva este cuadrado de tierra. */
export interface Cosa { id: string; clase: 'objeto' | 'arbol'; tipo: string; capa?: Capa3; de?: Lugar; sigue?: string; a: Puesta | null }
/**
 * Un cerco. `casa`: el edificio que rodea, y `en`, dónde está; reemplaza al que venía, y sin `puntos` solo lo saca. `cerrado`: da toda la vuelta.
 * `sin`: lados apagados. `huecos`: [lado, desde, hasta], lo que se corta solo para no pisar algo. `porton`: a cuántos metros del comienzo de su lado; con `hoja`, cerrado.
 */
export interface Cerco { id: string; casa?: string; en?: Lugar; cerrado?: boolean; puntos: Lugar[]; sin?: number[]; huecos?: [number, number, number][]; porton?: { lado: number; en: number; ancho: number; hoja?: boolean }; tipo: TipoCerco; alto: number; color: string }
const TIPOS_CERCO: Record<TipoCerco, 1> = { tablas: 1, bajas: 1, testeros: 1, alambre: 1, tela: 1, ligustro: 1, reja: 1, piedra: 1, revoque: 1, chapa: 1, horizontales: 1, tapial: 1 };
/** `formato` 2: trae `cercos`; 3: trae `casas`, las armadas con el editor; 4: algún edificio con `lugar` o `fuera`; 5: alguno con `copia`; 6: trae `caminos`; 7: trae `pegados`; 8: trae `veredas`; 9: trae `calles`; 10: trae `cauces` o `arroyos`; 11: alguna calle con `nodos`; 12: trae `inicio`; 13: trae `marcas`; 14: trae `carteles`; 15: alguna calle con `vereda`; 16: algún borde movido de un solo lado (`lados`, `corre`, `veredaIzq`, `veredaDer`); 17: trae `recogibles`. Sin ninguno se guarda como 1, igual que antes. */
/** `en`: dónde estaba al venir. `copia`: es uno nuevo, igual a ese edificio; su clave empieza con la del original. */
export interface Cambiado { en: Lugar; nombre?: string; copia?: string; cambios: CambioEdificio }
/** La baldosa de una vereda (una textura de veredas.json). `en`: el medio de su cuadrado. */
export interface Vereda { en: Lugar; baldosa: string }
/** Dónde y cómo aparece el jugador al empezar. `giro` y `cabeceo` en radianes, como la cámara; `alto`: metros sobre el piso si empieza volando. `modo`: el que propone la portada. */
export interface Inicio { en: Lugar; giro: number; cabeceo: number; alto: number; modo?: 'caminar' | 'bici' | 'volar' }
/** San Martín y Curruhuinca, frente a la YPF, mirando al centro. */
export const INICIO: Inicio = { en: [912, 365], giro: (-233 * Math.PI) / 180, cabeceo: (-3 * Math.PI) / 180, alto: 3.3 };
export interface Ediciones { formato: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17; /** Los pickups; si falta, los de siempre (recogibles.ts). Vacío, no hay ninguno. */ recogibles?: Recogible[]; /** Los carteles de esquina que se movieron, cambiaron, borraron o son nuevos. */ carteles?: CartelEsquina[]; /** Lo pintado en la calle que se movió, se borró o es nuevo. */ marcas?: Marca[]; /** Si falta, INICIO. */ inicio?: Inicio; /** Tramos de arroyo corridos o con otro ancho. */ cauces?: Cauces; /** Los arroyos dibujados. */ arroyos?: ArroyoPropio[]; /** Las cuadras del mapa con otro ancho u otro piso. */ calles?: Calles; veredas?: Record<string, Vereda>; /** Lo pegado a las paredes. */ pegados?: Pegado[]; caminos?: CaminoPropio[]; casas?: CasaPropia[]; edificios: Record<string, Cambiado>; cosas: Cosa[]; cercos?: Cerco[] }

export const VACIAS: Ediciones = { formato: 1, edificios: {}, cosas: [] };
/** Si el mapa queda como vino. El inicio no cambia nada del mapa. */
export const estaVacia = (e: Ediciones) => !e.cosas.length && !e.marcas?.length && !e.carteles?.length && !e.cercos?.length && !e.casas?.length && !e.caminos?.length && !e.pegados?.length && !Object.keys(e.veredas ?? {}).length && !Object.keys(e.calles ?? {}).length && !Object.keys(e.cauces ?? {}).length && !e.arroyos?.length && !Object.keys(e.edificios).length;
/** Metros que puede haberse corrido algo al regenerar y seguir siendo lo mismo. */
export const TOLERANCIA = 1.5;
export const MUROS = ['madera', 'tablas', 'revoque', 'piedra', 'bola', 'ladrillo', 'chapa'], TECHOS = ['chapa', 'tejuela'];
const CAPAS: Capa3[] = ['puestos', 'calle', 'arbolado'];

/** Revisa un archivo leído y tira un error que dice qué está mal. */
export function validar(x: unknown): Ediciones {
  const mal = (q: string): never => { throw new Error(`ediciones.json: ${q}`); }, objeto = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
  const num = (v: unknown, a = -20000, b = 20000) => typeof v === 'number' && v >= a && v <= b, lugar = (v: unknown) => Array.isArray(v) && v.length === 2 && v.every((n) => num(n));
  if (!objeto(x) || ![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].includes(x.formato)) return mal('formato desconocido');
  if (!objeto(x.edificios) || !Array.isArray(x.cosas)) return mal('faltan `edificios` o `cosas`');
  const color = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), de = (l: readonly string[]) => (v: unknown) => l.includes(v as string);
  const claves: Record<keyof CambioEdificio, (v: unknown) => boolean> = {
    pisos: (v) => Number.isInteger(v) && num(v, 1, 12), forma: de(FORMAS), techo: de(TECHOS), color_techo: color, muro: de(MUROS), color, planta_baja: de(MUROS), color_bajo: color,
    vidriera: (v) => typeof v === 'boolean', balcon: (v) => Array.isArray(v) && v.every((n) => Number.isInteger(n) && num(n, 1, 12)), cartel: (v) => typeof v === 'string' && v.length <= 60,
    frentes: (v) => objeto(v) && Number.isInteger(v.lados) && objeto(v.de) && Object.entries(v.de).every(([k, f]) => /^\d+$/.test(k) && +k < v.lados && frente(f)),
    fuera: (v) => v === true,
    lugar: (v) => objeto(v) && Array.isArray(v.era) && v.era.length >= 6 && v.era.length <= 2000 && v.era.length % 2 === 0 && v.era.every((n: unknown) => num(n)) && (v.corre === undefined || lugar(v.corre)) && (v.giro === undefined || num(v.giro, -100, 100))
      && (v.crece === undefined || Array.isArray(v.crece) && v.crece.length === 4 && v.crece.every((n: unknown) => num(n, -200, 60))) && [v.piso, v.fondo, v.plano].every((n) => n === undefined || num(n, 0, 7000)),
  };
  const frente = (f: unknown) => objeto(f) && Object.keys(f).every((q) => ['cartel', 'galeria', 'balcon'].includes(q))
    && (f.cartel === undefined || claves.cartel(f.cartel)) && (f.balcon === undefined || claves.balcon(f.balcon)) && (f.galeria === undefined || num(f.galeria, 0, 6));
  for (const [id, e] of Object.entries(x.edificios)) {
    if (!objeto(e) || !lugar(e.en) || !objeto(e.cambios) || e.copia !== undefined && !(typeof e.copia === 'string' && id !== e.copia && e.cambios.lugar)) return mal(`edificio ${id}`);
    for (const [k, v] of Object.entries(e.cambios)) if (!Object.hasOwn(claves, k) || !claves[k as keyof CambioEdificio](v)) return mal(`edificio ${id}, \`${k}\``);
  }
  const vistos = new Set<string>();
  for (const c of x.cosas) {
    if (!objeto(c) || typeof c.id !== 'string' || vistos.has(c.id) || typeof c.tipo !== 'string' || !['objeto', 'arbol'].includes(c.clase)) return mal(`cosa ${objeto(c) ? c.id : '?'}`);
    vistos.add(c.id);
    if (c.clase === 'objeto' && !CAPAS.includes(c.capa)) return mal(`cosa ${c.id}, \`capa\``);
    if (c.de !== undefined && !lugar(c.de) || c.a === undefined || !c.de && !c.a) return mal(`cosa ${c.id}, lugar`);
    const a = c.a; if (a === null) continue;
    if (!objeto(a) || !lugar(a.en) || !num(a.giro, -100, 100) || (a.datos !== undefined && !objeto(a.datos)) || (c.clase === 'arbol' ? !num(a.alto, 0.5, 80) || !num(a.copa, 0.1, 30) || !num(a.azar, 0, 1) : !num(a.escala, 0.05, 20))) return mal(`cosa ${c.id}, puesta`);
  }
  if (x.cercos !== undefined && !Array.isArray(x.cercos)) return mal('`cercos`');
  const entero = (v: unknown, tope: number) => Number.isInteger(v) && num(v, 0, tope);
  for (const c of x.cercos ?? []) {
    if (!objeto(c) || typeof c.id !== 'string' || vistos.has(c.id)) return mal(`cerco ${objeto(c) ? c.id : '?'}`); vistos.add(c.id);
    const p = c.porton, n = Array.isArray(c.puntos) ? c.puntos.length : -1;
    if (n < 0 || n > 200 || n === 1 || !n && !c.casa || !c.puntos.every(lugar) || c.casa !== undefined && (typeof c.casa !== 'string' || !lugar(c.en)) || !Object.hasOwn(TIPOS_CERCO, c.tipo) || !num(c.alto, 0.3, 4) || !color(c.color)
      || c.sin !== undefined && !(Array.isArray(c.sin) && c.sin.every((k: unknown) => entero(k, 200))) || c.huecos !== undefined && !(Array.isArray(c.huecos) && c.huecos.every((h: unknown) => Array.isArray(h) && h.length === 3 && entero(h[0], 200) && num(h[1], 0) && num(h[2], 0)))
      || p !== undefined && !(objeto(p) && entero(p.lado, 200) && num(p.en, 0) && num(p.ancho, 0.7, 12))) return mal(`cerco ${c.id}`);
  }
  if (x.casas !== undefined && !Array.isArray(x.casas)) return mal('`casas`');
  for (const c of x.casas ?? []) {
    if (!objeto(c) || typeof c.id !== 'string' || vistos.has(c.id)) return mal(`casa ${objeto(c) ? c.id : '?'}`); vistos.add(c.id); const a = c.ala, L = LIMITES;
    if (!lugar(c.en) || !num(c.giro, -100, 100) || !['rect', 'L', 'T'].includes(c.base) || !num(c.largo, ...L.largo) || !num(c.fondo, ...L.fondo) || !Number.isInteger(c.pisos) || !num(c.pisos, ...L.pisos) || !de(FORMAS)(c.techo) || !de(MUROS)(c.muro) || !color(c.color) || !de(TECHOS)(c.cubierta) || !color(c.color_cubierta) || !num(c.y, 0, 7000)
      || c.frentes !== undefined && !(objeto(c.frentes) && Object.entries(c.frentes).every(([k, f]) => (PAREDES as readonly string[]).includes(k) && frente(f)))
      || (c.base === 'rect' ? a !== undefined : !objeto(a) || !num(a.ancho, ...L.ala) || !num(a.largo, ...L.sale) || !num(a.corre, -20, 20))) return mal(`casa ${c.id}`);
  }
  if (x.caminos !== undefined && !Array.isArray(x.caminos)) return mal('`caminos`');
  for (const c of x.caminos ?? []) {
    if (!objeto(c) || typeof c.id !== 'string' || vistos.has(c.id)) return mal(`camino ${objeto(c) ? c.id : '?'}`); vistos.add(c.id);
    if (!Object.hasOwn(TIPOS_CAMINO, c.tipo) || !num(c.ancho, 0.3, 20) || !Array.isArray(c.puntos) || c.puntos.length < 2 || c.puntos.length > 600 || !c.puntos.every((p: unknown) => Array.isArray(p) && (p.length === 2 || p.length === 3 && num(p[2], 0.3, 20) || p.length === 5 && num(p[2], 0.3, 20) && num(p[3], -20, 20) && num(p[4], -20, 20)) && num(p[0]) && num(p[1]))
      || c.libre !== undefined && !(Array.isArray(c.libre) && c.libre.every((n: unknown) => num(n, 0, 100)))) return mal(`camino ${c.id}`);
  }
  if (x.pegados !== undefined && !Array.isArray(x.pegados)) return mal('`pegados`');
  for (const c of x.pegados ?? []) {
    if (!objeto(c) || typeof c.id !== 'string' || vistos.has(c.id)) return mal(`objeto de pared ${objeto(c) ? c.id : '?'}`); vistos.add(c.id);
    if (typeof c.tipo !== 'string' || typeof c.casa !== 'string' || !lugar(c.en) || !(typeof c.lado === 'string' ? (PAREDES as readonly string[]).includes(c.lado) : entero(c.lado, 2000) && entero(c.lados, 2000) && c.lado < c.lados) || !num(c.s, 0, 1) || !num(c.alto, -5, 60)
      || c.escala !== undefined && !num(c.escala, 0.05, 20) || c.datos !== undefined && !datosSanos(c.datos)) return mal(`objeto de pared ${c.id}`);
  }
  if (x.veredas !== undefined && !objeto(x.veredas)) return mal('`veredas`');
  for (const [id, v] of Object.entries(x.veredas ?? {})) if (!objeto(v) || !lugar(v.en) || typeof v.baldosa !== 'string' || !/^[\w-]{1,40}$/.test(v.baldosa)) return mal(`vereda ${id}`);
  if (x.cauces !== undefined && !objeto(x.cauces)) return mal('`cauces`');
  for (const [id, c] of Object.entries(x.cauces ?? {})) {
    if (!objeto(c) || typeof c.nombre !== 'string' || !Array.isArray(c.eje) || c.eje.length < 4 || c.eje.length > 3000 || !c.eje.every((q: unknown) => Array.isArray(q) && q.length === 4 && lugar(q.slice(0, 2)) && lugar(q.slice(2))) || !Array.isArray(c.nodos) || !c.nodos.length || c.nodos.length > 300
      || !c.nodos.every((n: any) => objeto(n) && num(n.s, 0, 1e4) && Array.isArray(n.mueve) && n.mueve.length === 2 && n.mueve.every((v: unknown) => num(v, -500, 500)) && num(n.k, ...ANCHO_K) && Array.isArray(n.aire) && n.aire.length === 2 && n.aire.every((v: unknown) => num(v, 0, 500))
        && (n.lados === undefined || Array.isArray(n.lados) && n.lados.length === 2 && n.lados.every((v: unknown) => num(v, -40, 40))))) return mal(`cauce ${id}`);
  }
  if (x.arroyos !== undefined && !Array.isArray(x.arroyos)) return mal('`arroyos`');
  for (const a of x.arroyos ?? []) {
    if (!objeto(a) || typeof a.id !== 'string' || vistos.has(a.id)) return mal(`arroyo ${objeto(a) ? a.id : '?'}`); vistos.add(a.id);
    if (!num(a.ancho, ...ANCHOS_ARROYO) || !Array.isArray(a.puntos) || a.puntos.length < 2 || a.puntos.length > 600 || !a.puntos.every((p: unknown) => Array.isArray(p) && (p.length === 2 || p.length === 3 && num(p[2], ...ANCHOS_ARROYO) || p.length === 5 && num(p[2], ...ANCHOS_ARROYO) && num(p[3], -20, 20) && num(p[4], -20, 20)) && lugar(p.slice(0, 2)))) return mal(`arroyo ${a.id}`);
  }
  if (x.calles !== undefined && !objeto(x.calles)) return mal('`calles`');
  for (const [id, c] of Object.entries(x.calles ?? {})) {
    const tipo = (t: unknown) => typeof t === 'string' && Object.hasOwn(TIPOS_CALLE, t);
    if (!objeto(c) || typeof c.nombre !== 'string' || !Array.isArray(c.puntos) || c.puntos.length < 2 || c.puntos.length > 600 || !c.puntos.every(lugar) || !Array.isArray(c.bocas) || c.bocas.length !== 2 || !c.bocas.every((n: unknown) => num(n, 0, 30))
      || !objeto(c.era) || !num(c.era.ancho, 1, 40) || !tipo(c.era.tipo) || c.era.cordon !== undefined && c.era.cordon !== true || !num(c.ancho, ...ANCHOS) || !tipo(c.tipo)
      || c.nodos !== undefined && (!Array.isArray(c.nodos) || c.nodos.length < 2 || c.nodos.length > NODOS_CALLE || !c.nodos.every((n: unknown, i: number, l: { s: number }[]) => objeto(n) && num(n.s, 0, 5000) && num(n.ancho, ...ANCHOS) && (n.corre === undefined || num(n.corre, -20, 20)) && (!i || (n.s as number) > l[i - 1].s)))
      || c.corre !== undefined && !num(c.corre, -20, 20)
      || [c.vereda, c.veredaIzq, c.veredaDer].some((v) => v !== undefined && (!num(v, 0.5, 15) || !num(c.era.vereda, 0.5, 15)))) return mal(`calle ${id}`);
  }
  if (x.marcas !== undefined && !Array.isArray(x.marcas)) return mal('`marcas`');
  for (const c of x.marcas ?? []) { if (!objeto(c) || typeof c.id !== 'string' || vistos.has(c.id)) return mal(`marca ${objeto(c) ? c.id : '?'}`); vistos.add(c.id); if (!marcaSana(c)) return mal(`marca ${c.id}`); }
  if (x.carteles !== undefined && !Array.isArray(x.carteles)) return mal('`carteles`');
  for (const c of x.carteles ?? []) { if (!objeto(c) || typeof c.id !== 'string' || vistos.has(c.id)) return mal(`cartel ${objeto(c) ? c.id : '?'}`); vistos.add(c.id); if (!esquinaSana(c)) return mal(`cartel ${c.id}`); }
  // 'bici' ya no existe, pero puede venir en un mapa guardado antes: se acepta y no propone ningún modo
  if (x.recogibles !== undefined && (!Array.isArray(x.recogibles) || x.recogibles.length > TOPE_RECOGIBLES || !x.recogibles.every(recogibleSano) || new Set(x.recogibles.map((q: Recogible) => q.id)).size !== x.recogibles.length)) return mal('`recogibles`');
  if (x.inicio !== undefined && !(objeto(x.inicio) && lugar(x.inicio.en) && num(x.inicio.giro, -100, 100) && num(x.inicio.cabeceo, -1.55, 1.55) && num(x.inicio.alto, 2, 3000) && (x.inicio.modo === undefined || de(['caminar', 'bici', 'volar'])(x.inicio.modo)))) return mal('`inicio`');
  return x as unknown as Ediciones;
}

/** Reparte los pedidos entre los candidatos, primero los que están más cerca: cada uno se lleva a lo sumo uno. */
function emparejar(pedidos: Cosa[], candidatos: { tipo: string; en: Lugar }[]): Map<number, Cosa> {
  const pares: [number, number, Cosa][] = [], tomado = new Map<number, Cosa>(), hechos = new Set<Cosa>();
  for (const c of pedidos) candidatos.forEach((q, i) => {
    if (q.tipo !== c.tipo) return;
    const d = Math.hypot(q.en[0] - c.de![0], q.en[1] - c.de![1]); if (d <= TOLERANCIA) pares.push([d, i, c]);
  });
  for (const [, i, c] of pares.sort((a, b) => a[0] - b[0])) if (!tomado.has(i) && !hechos.has(c)) { tomado.set(i, c); hechos.add(c); }
  return tomado;
}

/** Un objeto de calle ya ubicado. `cosa`: el cambio que lo puso o que le toca; `original`: como vino del mapa. */
export interface Objeto { capa: Capa3; tipo: string; en: Lugar; puesto: Puesto; cosa?: Cosa; /** Dónde venía, si lo corrió una calle más ancha o más angosta. */ de?: Lugar }

/** Metros a los que se mira si una pared da a la calle, y desde qué largo cuenta. Como en herramientas/6_edificios.py. */
const A_LA_CALLE = 7, LARGO_FRENTE = 2.4;
export type EnManzana = (x: number, z: number) => boolean;
/** Los lados de un edificio que dan a la calle, del más largo al más corto; si ninguno da, el más largo que no sea medianera. */
export function frentes(e: Edificio, [ox, oy]: Lugar, enManzana: EnManzana): { lado: number; largo: number; calle: boolean }[] {
  const r = e.anillos[0], n = r.length / 2;
  const l = Array.from({ length: n }, (_, k) => {
    const j = (k + 1) % n, x = r[k * 2], y = r[k * 2 + 1], dx = r[j * 2] - x, dy = r[j * 2 + 1] - y, largo = Math.hypot(dx, dy) || 1;
    return { lado: k, largo, calle: !enManzana(x + dx / 2 + (dy / largo) * A_LA_CALLE + ox, -(y + dy / 2 - (dx / largo) * A_LA_CALLE + oy)) };
  }).filter((q) => e.caras[q.lado] && q.largo > LARGO_FRENTE).sort((a, b) => b.largo - a.largo);
  const c = l.filter((q) => q.calle); return c.length ? c : l.slice(0, 1);
}

/** El edificio con sus cambios puestos. Lo mismo hace herramientas/ediciones.py para el volumen lejano. */
export function aplicarEdificio(e: Edificio, c: CambioEdificio, origen: Lugar, enManzana: EnManzana): Edificio {
  const n: Edificio = { ...e, detalle: e.detalle && { ...e.detalle } }, finales = new Set(e.finales), visto = (color: string) => { if (color.toLowerCase() !== '#ffffff') finales.add(color); return color; };
  if (c.pisos) n.pisos = c.pisos;
  if (c.muro && c.muro !== e.muro) { n.muro = c.muro; if (e.bajo === e.muro) n.bajo = c.muro; n.color = '#ffffff'; } // el color viejo era un tinte para el otro material
  if (c.color) n.color = visto(c.color);
  if (c.planta_baja) { // también si es la que traía: las paredes pueden haberla arrastrado a su material nuevo
    n.bajo = c.planta_baja; if (c.planta_baja !== e.bajo) delete n.color_bajo; else if (n.muro !== e.muro && e.bajo === e.muro) n.color_bajo ??= e.color;
  }
  if (c.color_bajo) n.color_bajo = visto(c.color_bajo);
  if (c.techo && c.techo !== e.techo) { n.techo = c.techo; n.tinte = '#ffffff'; }
  if (c.color_techo) n.tinte = visto(c.color_techo);
  if (c.forma && c.forma !== e.forma) {
    Object.assign(n, armarTecho(e.anillos, c.forma, e.caras.includes(0)), { forma: c.forma });
    if (e.casa) { n.casa = [...e.casa]; n.casa[2] &= ~(16 | 64); } // la buhardilla y el testero de madera eran del otro techo
    if (n.detalle && c.forma === 'plano') { delete n.detalle.chimeneas; delete n.detalle.hastiales; }
  }
  if (c.vidriera !== undefined || c.balcon || c.cartel !== undefined) {
    const f = frentes(n, origen, enManzana), d = { ...n.detalle };
    if (c.vidriera) { n.caras = [...n.caras]; for (const q of f) n.caras[q.lado] = 2; }
    else if (c.vidriera === false) { n.caras = n.caras.map((q) => Math.min(q, 1)); if (n.bajo === 'vidriera') n.bajo = n.muro; }
    if (c.balcon) d.balcon = c.balcon.filter((p) => p < n.pisos).flatMap((p) => f.filter((q) => q.largo > 3).map((q): [number, number] => [q.lado, p]));
    if (c.cartel) { if (f[0]) d.cartel = [d.cartel?.[0] ?? f[0].lado, c.cartel]; } else if (c.cartel === '') delete d.cartel;
    n.detalle = d;
  }
  if (c.frentes?.lados === ladosDe(e)) n.detalle = conFrentes(n, c.frentes.de);
  if (finales.size) n.finales = [...finales];
  if (!n.detalle) delete n.detalle;
  return n;
}

/** Pone el cartel, la galería y los balcones de cada lado, por su número. */
export function conFrentes(e: Edificio, de: Record<string, Frente>): Detalle {
  const d: Detalle = { ...e.detalle }, porLado = (a: number[], b: number[]) => a[0] - b[0];
  for (const [clave, f] of Object.entries(de)) {
    const k = +clave;
    if (f.balcon) d.balcon = [...(d.balcon ?? []).filter((q) => q[0] !== k), ...f.balcon.filter((p) => p < e.pisos).map((p): [number, number] => [k, p])];
    if (f.galeria !== undefined) d.galeria = [...(d.galeria ?? []).filter((q) => q[0] !== k), ...(f.galeria ? [[k, f.galeria] as [number, number]] : [])].sort(porLado); // en orden, así las de una esquina se unen
    if (f.cartel !== undefined) {
      if (d.cartel?.[0] === k) delete d.cartel; if (d.carteles) d.carteles = d.carteles.filter((q) => q[0] !== k); if (!f.cartel) continue;
      if (d.cartel) { const r = e.anillos.flatMap((a) => a.map((_, i) => (i % 2 ? 0 : Math.hypot(a[(i + 2) % a.length] - a[i], a[(i + 3) % a.length] - a[i + 1]))).filter((_, i) => !(i % 2))); d.carteles = [...(d.carteles ?? []), [k, r[k] / 2, f.cartel, '']]; } else d.cartel = [k, f.cartel];
    }
  }
  return d;
}
/** Sin el cerco que venía del mapa: lo reemplaza uno puesto con el editor. */
function sinCerco(e: Edificio): Edificio { const { cerco: _, ...n } = e; if (n.detalle?.cerco) { const { cerco: __, ...d } = n.detalle; n.detalle = d; } return n; }
/** Metros de cada piso de una casa simple. */
export const PISO_CASA = 2.9;
/** Una casa simple (casas.ts) con sus cambios. Solo tiene pisos, colores y techo a dos aguas o plano. */
export function aplicarCasa(c: Casa, q: CambioEdificio): Casa {
  if (q.lugar) { const va = llevar(marco(c.anillo), q.lugar), anillo: number[] = [], sube = (q.lugar.piso ?? c.piso) - c.piso; for (let i = 0; i < c.anillo.length; i += 2) anillo.push(...va(c.anillo[i], c.anillo[i + 1])); c = { ...c, anillo, piso: c.piso + sube, fondo: q.lugar.fondo ?? c.fondo + sube }; }
  return { ...c, ...(q.pisos ? { alto: q.pisos * PISO_CASA } : {}), ...(q.forma ? { dosAguas: q.forma !== 'plano' } : {}), ...(q.color ? { colorMuro: q.color } : {}), ...(q.color_techo ? { colorTecho: q.color_techo } : {}) };
}

/** Los contornos que quedaron vacíos en los volúmenes lejanos, y los de los edificios mudados donde están ahora. */
export function mudanzas(ed: Ediciones): { era: number[] | null; es: number[] | null }[] { return Object.values(ed.edificios).flatMap(({ copia, cambios: { lugar, fuera } }) => (lugar ? [{ era: copia ? null : lugar.era, es: fuera ? null : contornoMudado(lugar) }] : [])); }

const pisos = new WeakMap<DatosChunk, { clave: string; d: DatosChunk }>(); // el último piso cortado de cada cuadrado: así un cambio de otra cosa no lo rehace
const redondo = (v: number) => Math.round(v * 100) / 100;
const baldosas = new WeakMap<DatosChunk['veredas'], { clave: string; l: DatosChunk['veredas'] }>(); // igual, para no rehacer el piso por un cambio de otra cosa
/** Las veredas con la baldosa que se les puso. Si no le toca a ninguna, las mismas. */
function embaldosar(l: DatosChunk['veredas'], v: Ediciones['veredas']): DatosChunk['veredas'] {
  const suyas = v ? l.filter((s) => Object.hasOwn(v, s.id)) : []; if (!suyas.length) return l; const clave = suyas.map((s) => `${s.id} ${v![s.id].baldosa}`).join(), ya = baldosas.get(l); if (ya?.clave === clave) return ya.l;
  const n = l.map((s) => (Object.hasOwn(v!, s.id) ? { ...s, baldosa: v![s.id].baldosa } : s)); baldosas.set(l, { clave, l: n }); return n;
}
const pinturas = new WeakMap<DatosChunk, { clave: string; l: number[] }>(); // igual, con lo pintado en la calle
const cercaDe = ([x, y]: Lugar, x0: number, y1: number, lado: number, m: number) => x >= x0 - m && x < x0 + lado + m && y <= y1 + m && y > y1 - lado - m;

/** Un árbol ya ubicado, para el editor. */
export interface ArbolPuesto { tipo: string; en: Lugar; alto: number; copa: number; azar: number; giro: number; podado: boolean; cosa?: Cosa; /** Igual que en Objeto. */ de?: Lugar }

/** La capa lista para aplicar. `d`: qué cuadrados hay; lo que quede fuera de todos va al más cercano. */
export class Capa {
  constructor(readonly ed: Ediciones, private d: Pick<IndiceChunks, 'lado' | 'esquina'> & { chunks: Record<string, unknown> }, private enManzana: EnManzana, private suelo: (x: number, z: number) => number = () => 0) { this.correr = correrTodo(ed); }
  /** Lo que se corre por las calles que cambiaron de ancho. */
  readonly correr: Correr;

  /** El cuadrado que dibuja lo que se pone en un lugar. */
  cuadradoDe([x, y]: Lugar): string {
    const { lado, esquina: [ex, ey] } = this.d, k = `${Math.floor((x - ex) / lado)}_${Math.floor((ey - y) / lado)}`; if (k in this.d.chunks) return k;
    let mejor = '', d = Infinity;
    for (const q of Object.keys(this.d.chunks)) { const [i, j] = q.split('_').map(Number), l = Math.hypot(ex + (i + 0.5) * lado - x, ey - (j + 0.5) * lado - y); if (l < d) { d = l; mejor = q; } }
    return mejor;
  }

  /** Los objetos de un cuadrado como quedan, y qué cambios encontraron acá su original. */
  objetos(k: string, d: DatosChunk): { lista: Objeto[]; tocado: boolean; hallados: Set<string>; /** Dónde está de verdad el original de cada cambio. */ donde: Map<string, Lugar> } {
    const [ox, oy] = d.origen, { lado } = this.d, todos: Objeto[] = [];
    for (const capa of CAPAS) for (const [tipo, l] of Object.entries((capa === 'puestos' ? d.puestos : d[capa]?.puestos) ?? {})) for (const puesto of l) todos.push({ capa, tipo, puesto, en: [puesto[0] + ox, puesto[1] + oy] });
    const cosas = this.ed.cosas.filter((c) => c.clase === 'objeto'), t = emparejar(cosas.filter((c) => c.de && cercaDe(c.de, ox, oy, lado, TOLERANCIA)), todos), nuevos = cosas.filter((c) => c.a && this.cuadradoDe(c.a.en) === k);
    let corrio = false; const lista = todos.filter((_, i) => !t.has(i)).map((o): Objeto => {
      const q = this.correr.ir(o.en); if (q === o.en) return o; corrio = true; const [, , ...resto] = o.puesto; return { ...o, en: q, de: o.en, puesto: [redondo(q[0] - ox), redondo(q[1] - oy), ...resto] as unknown as Puesto };
    });
    for (const c of nuevos) { const { en, giro, escala = 1, datos } = c.a!; lista.push({ capa: c.capa!, tipo: c.tipo, en, puesto: [redondo(en[0] - ox), redondo(en[1] - oy), giro, escala, ...(datos ? [datos] : [])] as unknown as Puesto, cosa: c }); }
    return { lista, tocado: corrio || t.size + nuevos.length > 0, hallados: new Set([...t.values()].map((c) => c.id)), donde: new Map([...t].map(([i, c]) => [c.id, todos[i].en])) };
  }

  /** El piso con los cuadrados de tierra donde quedaron. Una vereda puede salirse de su cuadrado: se miran todos los de alrededor. */
  private piso(d: DatosChunk, donde: Map<string, Lugar>): DatosChunk {
    const [ox, oy] = d.origen, { lado } = this.d, cerca = (q: Lugar) => cercaDe(q, ox, oy, lado, lado), rel = (q: Lugar): Lugar => [redondo(q[0] - ox), redondo(q[1] - oy)], pies = this.ed.cosas.filter((c) => c.tipo === 'alcorque');
    const quitar = pies.filter((c) => c.de && cerca(c.de)).map((c) => rel(donde.get(c.id) ?? c.de!)), poner = pies.filter((c) => c.a && cerca(c.a.en)).map((c): Pie => ({ en: rel(this.correr.vuelta(c.a!.en)), giro: c.a!.giro, lado: c.a!.escala ?? 1, ...(c.de ? { de: rel(donde.get(c.id) ?? c.de) } : {}) }));
    if (!quitar.length && !poner.length) return d;
    const clave = JSON.stringify([quitar, poner]), ya = pisos.get(d); if (ya?.clave === clave) return ya.d;
    const n = mudarPies(d, quitar, poner); pisos.set(d, { clave, d: n }); return n;
  }

  /** Las sendas y marcas de un cuadrado: sin las que se sacaron y con las que le tocan. Si no cambia ninguna, las mismas. */
  private pintado(k: string, d: DatosChunk): number[] {
    const [ox, oy] = d.origen, l = this.ed.marcas ?? [], quitar = l.flatMap((m) => (m.de && cercaDe(m.de.en, ox, oy, this.d.lado, 40) ? [m.de] : [])), poner = l.flatMap((m) => (m.a && this.cuadradoDe(m.a.en) === k ? [m.a] : [])); if (!quitar.length && !poner.length) return d.cebra;
    const puntos = poner.flatMap((p) => triangulos(p, [ox, oy], this.suelo, (q) => this.correr.vuelta(q))), clave = JSON.stringify([quitar, puntos]), ya = pinturas.get(d); if (ya?.clave === clave) return ya.l; // se pinta donde estaría sin las calles corridas: después se corre con el resto del piso
    const n = [...despintar(d.cebra ?? [], [ox, oy], quitar), ...puntos]; pinturas.set(d, { clave, l: n }); return n;
  }

  /** Un cuadrado con los cambios puestos. Si no le toca ninguno, el mismo objeto. */
  chunk(k: string, d: DatosChunk): DatosChunk { return estaVacia(this.ed) ? d : correrPiso(this.cambiado(k, d), this.correr, this.d.lado, this.suelo); }
  private cambiado(k: string, d: DatosChunk): DatosChunk {
    const { ed } = this;
    let n = d; const cercadas = new Set(ed.cercos?.map((c) => c.casa));
    if (d.edificios.some((e) => cercadas.has(e.id) && (e.cerco || e.detalle?.cerco))) n = { ...d, edificios: d.edificios.map((e) => (cercadas.has(e.id) ? sinCerco(e) : e)) };
    const seFue = (e: Edificio) => { const c = ed.edificios[e.id]?.cambios; return !!(c?.lugar || c?.fuera); }; if (d.edificios.some(seFue)) n = { ...n, edificios: n.edificios.filter((e) => !seFue(e)) };
    if (n.edificios.some((e) => ed.edificios[e.id])) n = { ...n, edificios: n.edificios.map((e) => (ed.edificios[e.id] ? aplicarEdificio(e, ed.edificios[e.id].cambios, d.origen, this.enManzana) : e)) };
    const { lista, tocado, donde } = this.objetos(k, d), piso = this.piso(d, donde); if (piso !== d) n = { ...n, veredas: piso.veredas, pasto: piso.pasto, umbria: piso.umbria };
    const veredas = embaldosar(n.veredas, ed.veredas); if (veredas !== n.veredas) n = { ...n, veredas };
    const cebra = this.pintado(k, d); if (cebra !== d.cebra) n = { ...n, cebra };
    if (!tocado) return n;
    const por = (capa: Capa3) => { const r: Record<string, Puesto[]> = {}; for (const o of lista) if (o.capa === capa) (r[o.tipo] ??= []).push(o.puesto); return r; };
    n = { ...n, puestos: por('puestos') }; const calle = por('calle'), arbolado = por('arbolado');
    if (d.calle || Object.keys(calle).length) n.calle = { puestos: calle, cables: d.calle?.cables ?? [] };
    if (d.arbolado || Object.keys(arbolado).length) n.arbolado = { puestos: arbolado };
    return n;
  }

  /** Qué árboles de una tesela se sacan (por su número) y cuáles se ponen. `x0`, `z0`: su esquina noroeste. */
  arboles(a: Arbolado, tipos: string[], x0: number, z0: number, lado: number, hay: (k: string) => boolean, clave: string): { quitar: Map<number, Cosa>; poner: Cosa[] } | null {
    const cosas = this.ed.cosas.filter((c) => c.clase === 'arbol'); if (!cosas.length) return null;
    const suyas = cosas.filter((c) => c.de && cercaDe(c.de, x0, -z0, lado, TOLERANCIA)), quitar = new Map<number, Cosa>();
    if (suyas.length) {
      const cerca: number[] = [];
      for (let k = 0; k < a.n; k++) if (suyas.some((c) => Math.abs(x0 + a.este[k] - c.de![0]) <= TOLERANCIA && Math.abs(-z0 - a.sur[k] - c.de![1]) <= TOLERANCIA)) cerca.push(k);
      for (const [i, c] of emparejar(suyas, cerca.map((k) => ({ tipo: tipos[a.tipo[k]], en: [x0 + a.este[k], -z0 - a.sur[k]] as Lugar })))) quitar.set(cerca[i], c);
    }
    const [ci, cj] = clave.split('_').map(Number);
    const poner = cosas.filter((c) => { // donde no hay tesela, la dibuja la más cercana de alrededor
      if (!c.a || !tipos.includes(c.tipo)) return false;
      const i = ci + Math.floor((c.a.en[0] - x0) / lado), j = cj + Math.floor((-c.a.en[1] - z0) / lado); if (hay(`${i}_${j}`)) return i === ci && j === cj;
      for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) if (hay(`${i + u}_${j + v}`)) return i + u === ci && j + v === cj;
      return false;
    });
    return quitar.size || poner.length ? { quitar, poner } : null;
  }
}
