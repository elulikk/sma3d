import type { Lugar } from '../src/ediciones';

/** Algo a donde se puede ir. `clave`: por qué palabras se lo encuentra. `peso`: con igual parecido, primero los de menos peso. */
export interface Sitio { grupo: string; titulo: string; detalle: string; clave: string; en: Lugar; alto: number; lejos: number; peso: number; ir?: () => void }
/** Minúsculas, sin tildes ni signos. */
export const llano = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const SOBRAN = new Set(['y', 'de', 'del', 'la', 'el', 'los', 'las', 'en', 'sobre', 'calle', 'avenida', 'av']);
export const palabras = (s: string) => { const l = llano(s).split(' ').filter(Boolean), utiles = l.filter((p) => !SOBRAN.has(p)); return utiles.length ? utiles : l; };

/** La forma en singular, para que «bancos» o «faroles» encuentren lo mismo que «banco» y «farol». */
const singular = (p: string) => (p.length < 5 ? p : p.replace(/([lrndj])es$/, '$1').replace(/ces$/, 'z').replace(/([aeiou])s$/, '$1'));

/** Los que tienen todas las palabras: primero los que empiezan así, y entre iguales el más cercano a `desde`. */
export function buscar(sitios: Iterable<Sitio>, texto: string, [x, y]: Lugar): Sitio[] {
  const l = palabras(texto), todo = l.join(' '); if (!l.length) return [];
  const esta = (c: string, p: string) => c.includes(` ${p}`) || c.includes(` ${singular(p)}`);
  const nota = (s: Sitio) => { const t = palabras(s.titulo).join(' '); return t === todo ? 0 : t.startsWith(todo) ? 1 : l.every((p) => esta(` ${t}`, p)) ? 2 : 3; };
  return [...sitios].filter((s) => { const c = ` ${s.clave}`; return l.every((p) => esta(c, p)); })
    .map((s) => ({ s, n: nota(s) + s.peso, d: Math.hypot(s.en[0] - x, s.en[1] - y) })).sort((a, b) => a.n - b.n || a.d - b.d).map((q) => q.s);
}

const CELDA = 60;
/** Qué calle con nombre pasa cerca de un lugar. `vias`: las de mundo.json. */
export class Calles {
  private grilla = new Map<string, [number, number, number, number, string][]>();
  readonly nombres = new Map<string, [number, number, number, number][]>();
  constructor(vias: readonly (readonly unknown[])[]) {
    for (const v of vias) {
      const nombre = v[2] as string, l = v[3] as number[]; if (!nombre || /stream|river|canal/.test(v[4] as string)) continue;
      for (let i = 0; i + 3 < l.length; i += 2) {
        const [a, b, c, d] = l.slice(i, i + 4); let t = this.nombres.get(nombre); if (!t) this.nombres.set(nombre, (t = [])); t.push([a, b, c, d]);
        for (let p = Math.floor((Math.min(a, c) - 1) / CELDA); p <= (Math.max(a, c) + 1) / CELDA; p++) for (let q = Math.floor((Math.min(b, d) - 1) / CELDA); q <= (Math.max(b, d) + 1) / CELDA; q++) { const k = `${p}_${q}`, g = this.grilla.get(k); g ? g.push([a, b, c, d, nombre]) : this.grilla.set(k, [[a, b, c, d, nombre]]); }
      }
    }
  }
  /** La más cercana a menos de `tope` metros (hasta 60), o vacío. */
  de([x, y]: Lugar, tope = 45): string {
    const p = Math.floor(x / CELDA), q = Math.floor(y / CELDA); let mejor = '', d = tope;
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const s of this.grilla.get(`${p + i}_${q + j}`) ?? []) { const r = Math.hypot(...menos(cercano(s, x, y), [x, y])); if (r < d) { d = r; mejor = s[4]; } }
    return mejor;
  }
  /** El punto de una calle más cercano a un lugar. */
  punto(nombre: string, [x, y]: Lugar): Lugar {
    let mejor: Lugar = [x, y], d = Infinity; for (const s of this.nombres.get(nombre) ?? []) { const p = cercano(s, x, y), r = Math.hypot(p[0] - x, p[1] - y); if (r < d) { d = r; mejor = p; } }
    return mejor;
  }
}
const menos = (a: Lugar, b: Lugar): Lugar => [a[0] - b[0], a[1] - b[1]];
function cercano([a, b, c, d]: readonly [number, number, number, number, ...unknown[]], x: number, y: number): Lugar {
  const u = c - a, v = d - b, f = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return [a + u * f, b + v * f];
}
