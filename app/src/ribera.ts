import { ARBOLEDAS, PLANTADOS, enClaro } from './plantados';
import type { Arbolado } from './arboles';
import type { DatosArroyos } from './arroyo';
import { dentroDe, type Mundo } from './relieve';
import { azarDe, manchon, suave } from './suelos';

/**
 * Los árboles de las orillas. No salen de un relevamiento: se plantan por regla a los dos lados de cada arroyo, siempre iguales en cada lugar, así que
 * también salen en los que se corren o se dibujan con el editor. Las copas de la primera fila se tocan arriba del agua. Sin three.js: se prueba solo.
 */
export interface Terreno { altura(x: number, z: number): number; pendiente(x: number, z: number, d: number): [number, number] | number[] }
/** Un árbol de orilla: este, norte, alto, radio de copa, especie, y si lleva el tronco limpio. */
export interface DeOrilla { en: [number, number]; alto: number; copa: number; tipo: string; podado: boolean }

/** datos/ocupado.bin ya descomprimido (herramientas/17_ocupado.py): edificios, veredas y pasto cuidado, en celdas de 2 m. */
export class Ocupado {
  private m = new Map<string, number>();
  constructor(private b: Uint8Array) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint32(0, true); if (b.length !== 4 + n * CUADRO) throw new Error('ocupado.bin: largo raro');
    for (let k = 0, o = 4; k < n; k++, o += CUADRO) this.m.set(`${v.getInt16(o, true)}_${v.getInt16(o + 2, true)}`, o + 4);
  }
  en(x: number, y: number): boolean {
    const i = Math.floor(x / 256), j = Math.floor(y / 256), o = this.m.get(`${i}_${j}`); if (o === undefined) return false;
    const a = Math.floor((x - i * 256) / 2), c = Math.floor((y - j * 256) / 2); return !!(this.b[o + c * 16 + (a >> 3)] & (128 >> (a & 7)));
  }
}
const CUADRO = 4 + 2048;

const VECINO = 2.4; // metros entre troncos, contando los que ya estaban
/** Abajo y cerca del pueblo hay de todo, sobre todo maitenes; arriba, el monte de siempre. */
const ABAJO = ['maiten', 'maiten', 'maiten', 'nire', 'ornamental', 'maiten', 'coihue', 'lenga', 'maiten', 'ornamental'], ARRIBA = ['lenga', 'coihue', 'lenga', 'nire', 'coihue'];
const LIMITE = 1600; // metros sobre el mar: arriba de eso no hay árboles

type Linea = { x0: number; y0: number; x1: number; y1: number };
const caja = (p: readonly number[]): Linea => { const q = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }; for (let i = 0; i < p.length; i += 2) { q.x0 = Math.min(q.x0, p[i]); q.x1 = Math.max(q.x1, p[i]); q.y0 = Math.min(q.y0, p[i + 1]); q.y1 = Math.max(q.y1, p[i + 1]); } return q; };
const toca = (a: Linea, b: Linea, m: number) => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.y0 < b.y1 + m && a.y1 > b.y0 - m;
const aTramo = (p: readonly number[], k: number, x: number, y: number) => { const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], t = Math.min(1, Math.max(0, ((x - p[k]) * dx + (y - p[k + 1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[k] + dx * t - x, p[k + 1] + dy * t - y); };

export class Ribera {
  ocupado: Ocupado | null = null;
  private calles: (Linea & { p: number[]; medio: number })[]; private hilos: (Linea & { p: number[]; medio: number })[]; private rios: (Linea & { a: number[][] })[]; private lagos: (Linea & { a: number[][]; cota: number })[];
  private cauces: (Linea & { e: number[]; orillas: number[] })[];
  constructor(m: Pick<Mundo, 'vias' | 'rios' | 'lagos'>, cauces: DatosArroyos['cauces'], private r: Terreno) {
    const l = m.vias.map(([tipo, ancho, , p]) => ({ tipo, medio: ancho / 2, p, ...caja(p) }));
    this.calles = l.filter((v) => v.tipo !== 2); this.hilos = l.filter((v) => v.tipo === 2);
    this.rios = m.rios.map((a) => ({ a, ...caja(a[0]) })); this.lagos = m.lagos.flatMap((q) => q.area.map((a) => ({ a, cota: q.cota, ...caja(a[0]) })));
    this.cauces = cauces.map(({ e }) => { const orillas: number[] = []; for (let k = 0; k < e.length; k += 7) orillas.push(e[k], e[k + 1], e[k + 2], e[k + 3]); return { e, orillas, ...caja(orillas) }; });
  }

  /** Los que tocan en una tesela. `hay`: los que ya estaban, de a pares (este, norte). `no`: donde no puede haber un tronco. */
  de(x0: number, y0: number, lado: number, hay: Iterable<readonly [number, number]>, no: (x: number, y: number) => boolean): DeOrilla[] {
    if (!this.ocupado) return []; // sin saber dónde están las casas, mejor ninguno
    const zona = { x0, y0, x1: x0 + lado, y1: y0 + lado }, l: DeOrilla[] = [], celdas = new Map<string, number[]>(), C = 6;
    const anotar = (x: number, y: number) => { const k = `${Math.floor(x / C)}_${Math.floor(y / C)}`, q = celdas.get(k); q ? q.push(x, y) : celdas.set(k, [x, y]); };
    for (const [x, y] of hay) anotar(x, y);
    for (const q of PLANTADOS) if (q.en[0] >= x0 && q.en[0] < x0 + lado && q.en[1] >= y0 && q.en[1] < y0 + lado && !no(...q.en) && ![...hay].some(([x, y]) => Math.hypot(x - q.en[0], y - q.en[1]) < 2.4)) { l.push({ ...q, podado: false }); anotar(...q.en); } // los de las fotos, a mano
    const libre = (x: number, y: number, d: number) => { const i = Math.floor(x / C), j = Math.floor(y / C); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const q = celdas.get(`${a}_${b}`); if (q) for (let k = 0; k < q.length; k += 2) if (Math.hypot(q[k] - x, q[k + 1] - y) < d) return false; } return true; };
    const calles = this.calles.filter((v) => toca(v, zona, 10)), hilos = this.hilos.filter((v) => toca(v, zona, 20)), cauces = this.cauces.filter((v) => toca(v, zona, 20)), rios = this.rios.filter((v) => toca(v, zona, 0)), lagos = this.lagos.filter((v) => toca(v, zona, 0));
    const pisaCalle = (x: number, y: number) => calles.some((v) => { if (x < v.x0 - v.medio - 2 || x > v.x1 + v.medio + 2 || y < v.y0 - v.medio - 2 || y > v.y1 + v.medio + 2) return false; for (let k = 0; k + 3 < v.p.length; k += 2) if (aTramo(v.p, k, x, y) < v.medio + 1.4) return true; return false; });
    /** Un lugar de la orilla: `u`, `v`, hacia afuera del agua; `s`, un número propio del lugar. */
    const probar = (ox: number, oy: number, u: number, v: number, s: number, fila: number, pueblo: boolean) => {
      const a = azarDe(s, fila * 13.7 + 1.3), b = azarDe(s + 0.37, fila * 5.1 + ox * 0.01), c = azarDe(b * 91, a * 57); if (c > (fila ? 0.72 : 0.94)) return;
      const lejos = fila ? 4.6 + 4.5 * a : 0.9 + 1.7 * a, corre = (b - 0.5) * 2.4, x = ox + u * lejos - v * corre, y = oy + v * lejos + u * corre;
      if (x < zona.x0 || x >= zona.x1 || y < zona.y0 || y >= zona.y1 || !libre(x, y, fila ? VECINO * 1.4 : VECINO) || this.ocupado!.en(x, y) || enClaro(x, y) || pisaCalle(x, y) || no(x, y)) return;
      if (rios.some((q) => dentroDe(q.a, x, y))) return; const piso = this.r.altura(x, -y); if (piso > LIMITE || lagos.some((q) => piso < q.cota + 0.3 && dentroDe(q.a, x, y))) return;
      const [px, pz] = this.r.pendiente(x, -y, 2); if (Math.hypot(px, pz) > 1) return;
      const alta = suave(850, 1050, piso) > azarDe(a * 31, b * 17), tipos = alta ? ARRIBA : ABAJO; let tipo = tipos[Math.floor(azarDe(b * 53, c * 29) * tipos.length)];
      if (fila && pueblo && azarDe(c * 71, a * 11) < 0.07) tipo = 'ciruelo'; // alguno morado, atrás
      const m = manchon(x / 3, y / 3), baja = tipo === 'nire' || tipo === 'ciruelo' ? 0.62 : 1, frio = 1 - 0.55 * suave(1250, LIMITE, piso), alto = (8 + 5.5 * b + 2.5 * m + (fila ? 1.5 : 0)) * baja * frio;
      l.push({ en: [x, y], alto, copa: Math.min(6, alto * (0.34 + 0.1 * a)), tipo, podado: false }); anotar(x, y);
    };
    for (const { borde, cada, alto, tipos } of ARBOLEDAS) { // una grilla corrida al azar, recortada por el contorno
      const aro = [borde.flat()], c = caja(aro[0]); if (!toca(c, zona, 0)) continue;
      for (let i = Math.floor(c.x0 / cada); i * cada < c.x1; i++) for (let j = Math.floor(c.y0 / cada); j * cada < c.y1; j++) {
        const a = azarDe(i, j * 1.7), b = azarDe(j, i * 2.3), x = (i + 0.1 + 0.8 * a) * cada, y = (j + 0.1 + 0.8 * b) * cada;
        if (x < zona.x0 || x >= zona.x1 || y < zona.y0 || y >= zona.y1 || !dentroDe(aro, x, y) || !libre(x, y, cada * 0.55) || this.ocupado.en(x, y) || enClaro(x, y) || pisaCalle(x, y) || no(x, y)) continue;
        const k = azarDe(a * 71, b * 37), tipo = tipos[Math.floor(k * tipos.length)], h = (alto[0] + (alto[1] - alto[0]) * azarDe(b * 53, a * 29)) * (tipo === 'ciruelo' ? 0.6 : 1); l.push({ en: [x, y], alto: h, copa: Math.min(6, h * (0.32 + 0.1 * a)), tipo, podado: false }); anotar(x, y);
      }
    }
    for (const fila of [0, 1]) {
      const cada = fila ? 4 : 2; // estaciones de 2 m
      cauces.forEach(({ e }) => { for (let k = 0; k + 7 < e.length; k += 7 * cada) {
        const dx = e[k] - e[k + 2], dy = e[k + 1] - e[k + 3], w = Math.hypot(dx, dy) || 1; if (e[k] < zona.x0 - 20 || e[k] > zona.x1 + 20 || e[k + 1] < zona.y0 - 20 || e[k + 1] > zona.y1 + 20) continue;
        probar(e[k], e[k + 1], dx / w, dy / w, k + 0.1, fila, true); probar(e[k + 2], e[k + 3], -dx / w, -dy / w, k + 0.6, fila, true);
      } });
      for (const { p, medio } of hilos) for (let q = 0, s = 0; q + 3 < p.length; q += 2) {
        const dx = p[q + 2] - p[q], dy = p[q + 3] - p[q + 1], largo = Math.hypot(dx, dy); if (largo < 0.1) continue; const paso = fila ? 9 : 4.5;
        for (; s < largo; s += paso) { const x = p[q] + (dx * s) / largo, y = p[q + 1] + (dy * s) / largo; if (x < zona.x0 - 20 || x > zona.x1 + 20 || y < zona.y0 - 20 || y > zona.y1 + 20 || cauces.some((c) => pegado(c.orillas, x, y))) continue; for (const k of [1, -1]) probar(x - (dy / largo) * k * medio, y + (dx / largo) * k * medio, (-dy / largo) * k, (dx / largo) * k, q * 3 + s + k * 0.31, fila, false); }
        s -= largo;
      }
    }
    return l;
  }
}
/** Si un lugar está sobre un cauce que ya tiene sus orillas: ahí la línea del mapa no cuenta. */
function pegado(o: readonly number[], x: number, y: number) { for (let k = 0; k < o.length; k += 4) if (Math.abs(o[k] - x) < 14 && Math.abs(o[k + 1] - y) < 14) return true; return false; }

/** Los de la orilla, sumados al final de los de la tesela. `x0`, `z0`: su esquina noroeste. */
export function sumar(a: Arbolado, l: DeOrilla[], tipos: string[], x0: number, z0: number): Arbolado {
  if (!l.length) return a; const n = a.n + l.length, F = (v: Float32Array, de: (q: DeOrilla) => number) => { const r = new Float32Array(n); r.set(v); l.forEach((q, i) => { r[a.n + i] = de(q); }); return r; }, U = (v: Uint8Array, de: (q: DeOrilla) => number) => { const r = new Uint8Array(n); r.set(v); l.forEach((q, i) => { r[a.n + i] = de(q); }); return r; };
  return { n, este: F(a.este, (q) => Math.min(q.en[0] - x0, 999.9)), sur: F(a.sur, (q) => Math.min(-q.en[1] - z0, 999.9)), alto: F(a.alto, (q) => q.alto), copa: F(a.copa, (q) => q.copa), tipo: U(a.tipo, (q) => Math.max(0, tipos.indexOf(q.tipo))), relleno: U(a.relleno, () => 1), podado: U(a.podado, (q) => +q.podado) };
}
