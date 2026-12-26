import { CLASES, lado, lados, tramos, vano, type TipoCerco } from '../src/cercos';
import type { Cerco, Lugar } from '../src/ediciones';
import { rectangulo } from '../src/casas';
import { dentroDe } from '../src/relieve';

/*
 * Por dónde va el cerco de un edificio. En los datos no hay lotes: sale del rectángulo del edificio, con cada lado corrido hacia afuera hasta la vereda
 * o la calle, hasta la mitad de lo que hay al vecino, o hasta un tope. Lo que igual pise algo queda como hueco.
 */
/** Qué hay en un punto que un cerco no puede pisar, o vacío. `casa` es el propio edificio. */
export type Pisa = (x: number, y: number) => '' | 'casa' | 'vecino' | 'vereda' | 'calle' | 'agua' | 'cerco';
const PASO = 0.25, FRENTE = 14, FONDO = 5, COSTADO = 3, MINIMO = 0.5, TORCIDO = (15 * Math.PI) / 180, r2 = (v: number) => Math.round(v * 100) / 100;
const deCalle = (q: string) => q === 'vereda' || q === 'calle';

export interface Lote { puntos: Lugar[]; sin: number[]; /** El lado que da a la calle, si alguno da. */ frente: number | null }
/** El rectángulo del edificio. Si está casi a escuadra con la calle, se endereza: así el frente sigue la vereda y las medianeras de la cuadra van parejas. */
function rectanguloDe(a: number[], calle?: number) {
  const r = rectangulo(a); if (calle === undefined) return r; const eje = Math.atan2(r.n, r.e), d = eje - calle, tuerce = d - Math.round(d / (Math.PI / 2)) * (Math.PI / 2); if (Math.abs(tuerce) > TORCIDO) return r;
  const e = Math.cos(eje - tuerce), n = Math.sin(eje - tuerce); let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity; for (let k = 0; k < a.length; k += 2) { const u = a[k] - a[0], v = a[k + 1] - a[1], s = u * e + v * n, t = v * e - u * n; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
  return { e, n, s0, s1, t0, t1 };
}
/** `anillo`: el contorno del edificio, en metros del mundo. `calle`: para dónde va la más cercana, en radianes. */
export function lotear(anillo: number[], pisa: Pisa, calle?: number): Lote {
  const r = rectanguloDe(anillo, calle), sale = [0, 0, 0, 0], largos = [r.s1 - r.s0, r.t1 - r.t0];
  const P = (s: number, t: number): Lugar => [anillo[0] + r.e * s - r.n * t, anillo[1] + r.n * s + r.e * t];
  // lados: 0 abajo (t0), 1 derecha (s1), 2 arriba (t1), 3 izquierda (s0); en ese orden dan la vuelta para el mismo lado
  const esquinas = (g: number[]): Lugar[] => [P(r.s0 - g[3], r.t0 - g[0]), P(r.s1 + g[1], r.t0 - g[0]), P(r.s1 + g[1], r.t1 + g[2]), P(r.s0 - g[3], r.t1 + g[2])];
  const afuera: Lugar[] = [[r.n, -r.e], [r.e, r.n], [-r.n, r.e], [-r.e, -r.n]];
  const topes = [0, 1, 2, 3].map((k) => {
    const q = esquinas([0, 0, 0, 0]), a = q[k], b = q[(k + 1) % 4]; let cerca = Infinity, vecino = Infinity;
    for (const f of [0.15, 0.5, 0.85]) for (let d = 0.1; d <= FRENTE; d += PASO) {
      const que = pisa(a[0] + (b[0] - a[0]) * f + afuera[k][0] * d, a[1] + (b[1] - a[1]) * f + afuera[k][1] * d); if (!que || que === 'casa' || que === 'cerco') continue;
      if (deCalle(que)) cerca = Math.min(cerca, d); else if (que === 'vecino') vecino = Math.min(vecino, d); break;
    }
    return { calle: cerca, tope: cerca < Infinity ? Math.min(cerca, vecino / 2) : Math.min(vecino / 2, largos[k % 2] >= largos[(k + 1) % 2] ? FONDO : COSTADO) };
  });
  const traba = (a: Lugar, b: Lugar) => { // si una línea pisa algo; un cerco ajeno se comparte
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 0.5)); let de = 0, borde = false;
    for (let i = 0; i <= n; i++) { const q = pisa(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); if (q === 'cerco') { de++; if (i < 2 || i > n - 2) borde = true; } else if (q && q !== 'casa') return 'pisa'; }
    return de > n / 2 || de >= 6 ? 'cerco' : de && !borde ? 'pisa' : ''; // con tres metros en común ya es medianera; cortarlo por el medio, en cruz, no
  };
  const vivos = new Set([0, 1, 2, 3]);
  while (vivos.size) for (const k of [...vivos]) {
    const g = [...sale]; g[k] += PASO; if (g[k] > topes[k].tope) { vivos.delete(k); continue; }
    const q = esquinas(g), t = traba(q[k], q[(k + 1) % 4]) || (traba(q[k], esquinas(sale)[k]) === 'pisa' || traba(q[(k + 1) % 4], esquinas(sale)[(k + 1) % 4]) === 'pisa' ? 'pisa' : '');
    if (t !== 'pisa') sale[k] = g[k]; if (t) vivos.delete(k);
  }
  for (const k of [0, 1, 2, 3]) { // si a un paso hay un cerco ajeno, justo sobre él: uno solo entre los dos vecinos, no dos pegados
    const que = (d: number) => { const h = [...sale]; h[k] = d; const u = esquinas(h); return traba(u[k], u[(k + 1) % 4]); }; let a = Math.max(0, sale[k] - 0.3), b = 0; const tope = sale[k] + 1.2;
    while (a < tope && que(a) !== 'cerco' && (a <= sale[k] || que(a) !== 'pisa')) a += 0.05; if (que(a) !== 'cerco') continue; for (b = a; b < a + 0.7 && que(b + 0.05) === 'cerco'; ) b += 0.05; sale[k] = (a + b) / 2;
  }
  const p = esquinas(sale);
  for (const k of [0, 1, 2, 3]) if (topes[k].calle < Infinity && sale[k] >= PASO) for (const j of [k, (k + 1) % 4]) { // cada esquina del frente avanza sola hasta la vereda: así sigue su línea
    const era = p[j]; let d = 0; for (; d < Math.min(6, largos[k % 2] * 0.3); d += PASO) { // poco, que no quede un frente torcido
      const n: Lugar = [p[j][0] + afuera[k][0] * PASO, p[j][1] + afuera[k][1] * PASO], otra = p[j === k ? (k + 1) % 4 : k], costado = p[j === k ? (k + 3) % 4 : (k + 2) % 4];
      if (traba(n, otra) || traba(n, costado) === 'pisa') break; p[j] = n;
    }
    if (d < 0.8) p[j] = era; // por tan poco, mejor derecho
  }
  const sin = [0, 1, 2, 3].filter((k) => sale[k] < (topes[k].calle < Infinity ? PASO : MINIMO)), daCalle = [0, 1, 2, 3].filter((k) => topes[k].calle < Infinity && !sin.includes(k)).sort((a, b) => topes[a].calle - topes[b].calle);
  return { puntos: p.map(([x, y]) => [r2(x), r2(y)]), sin, frente: daCalle[0] ?? null };
}

/** Dónde cae de verdad un punto de un cerco a mano: sobre otro cerco si hay uno al lado, a escuadra con la calle o con el tramo anterior, y al borde de la vereda, no arriba. */
export function imantar(q: Lugar, puntos: readonly Lugar[], cercos: readonly Cerco[], pisa: Pisa, calle: number | null): Lugar {
  const lejos = (p: Lugar, o = q) => Math.hypot(p[0] - o[0], p[1] - o[1]), red = (p: Lugar): Lugar => [r2(p[0]), r2(p[1])]; let mejor: Lugar | null = null, d = 0.9; const inicio = puntos[0]; if (puntos.length > 2 && lejos(inicio) < 1) return red(inicio); // cierra la vuelta
  for (const c of cercos) if (Math.abs(c.puntos[0]?.[0] - q[0]) < 200) for (const p of c.puntos) if (lejos(p) < d) { d = lejos(p); mejor = p; } if (mejor) return red(mejor); // una esquina o una punta
  const u = puntos.at(-1), v = puntos.at(-2); let p = q, eje: Lugar | null = null;
  if (u && lejos(u) > 0.5) {
    const g = Math.atan2(q[1] - u[1], q[0] - u[0]), CUARTO = Math.PI / 2; let falta = (8 * Math.PI) / 180;
    for (const base of [v ? Math.atan2(u[1] - v[1], u[0] - v[0]) : null, calle]) { if (base === null) continue; const n = base + Math.round((g - base) / CUARTO) * CUARTO, k = Math.abs(g - n); if (k < falta) { falta = k; eje = [Math.cos(n), Math.sin(n)]; } }
    if (eje) { let s = (q[0] - u[0]) * eje[0] + (q[1] - u[1]) * eje[1]; const s0 = (inicio[0] - u[0]) * eje[0] + (inicio[1] - u[1]) * eje[1]; if (puntos.length > 1 && Math.abs(s0) > 0.5 && Math.abs(s - s0) < 0.7) s = s0; /* a la par del primer punto: así la vuelta cierra a escuadra */ p = [u[0] + eje[0] * s, u[1] + eje[1] * s]; }
  }
  for (const c of cercos) for (const t of tramos(c)) { // sobre la línea de otro, sin perder la escuadra
    const l = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]), a: Lugar = [(t.b[0] - t.a[0]) / l, (t.b[1] - t.a[1]) / l], s = (p[0] - t.a[0]) * a[0] + (p[1] - t.a[1]) * a[1], o = (p[1] - t.a[1]) * a[0] - (p[0] - t.a[0]) * a[1]; if (s < 0 || s > l || Math.abs(o) > 0.7) continue;
    const cruza = eje ? eje[1] * a[0] - eje[0] * a[1] : 0; return red(eje && Math.abs(cruza) > 0.5 ? [p[0] - eje[0] * o / cruza, p[1] - eje[1] * o / cruza] : [t.a[0] + a[0] * s, t.a[1] + a[1] * s]);
  }
  if (deCalle(pisa(p[0], p[1]))) { // en la vereda: al borde de adentro, si está a un paso
    const l: Lugar[] = eje ? [eje, [-eje[0], -eje[1]]] : Array.from({ length: 16 }, (_, i): Lugar => { const g = (calle ?? 0) + (i * Math.PI) / 8; return [Math.cos(g), Math.sin(g)]; });
    for (let m = 0.1; m <= 1.5; m += 0.1) for (const [x, y] of l) { const n: Lugar = [p[0] + x * m, p[1] + y * m]; if (!pisa(...n)) return red(n); }
  }
  return red(p);
}

/** Marca los pedazos que pisan algo o chocan con un tronco. `troncos`: este, norte y radio. */
export function conHuecos(c: Cerco, pisa: Pisa, troncos: readonly [number, number, number][]): Cerco {
  const huecos: [number, number, number][] = [];
  for (let k = 0; k < lados(c); k++) {
    const l = lado(c, k), n = Math.max(1, Math.ceil(l.largo / 0.1)); let desde = -1, que = '';
    const cierra = (i: number) => { if (desde < 0) return; const a = Math.max(0, (desde - 1) / n * l.largo), b = Math.min(l.largo, i / n * l.largo); if (que !== 'cerco' || b - a >= 1.2) huecos.push([k, r2(a), r2(b)]); desde = -1; }; // cruzarse con otro cerco no corta nada
    for (let i = 0; i <= n; i++) { const [x, y] = l.en(l.largo * i / n), q = pisa(x, y); if (q !== que || !q) { cierra(i); que = q; } if (q && desde < 0) desde = i; }
    cierra(n + 1);
    for (const [x, y, r] of troncos) {
      const s = (x - l.a[0]) * l.u[0] + (y - l.a[1]) * l.u[1], d = Math.abs((y - l.a[1]) * l.u[0] - (x - l.a[0]) * l.u[1]);
      if (s > -r && s < l.largo + r && d < r + 0.05) huecos.push([k, r2(Math.max(0, s - r - 0.08)), r2(Math.min(l.largo, s + r + 0.08))]);
    }
  }
  const { huecos: _, ...n } = c; return huecos.length ? { ...n, huecos } : n;
}

/** Un portón en el pedazo libre más largo de un lado: ancho si entra un auto. `angosto`: solo para pasar a pie. */
export function conPorton(c: Cerco, k: number, hoja: boolean, angosto = false): Cerco {
  const { porton: _, ...sin } = c, l = tramos(sin).filter((t) => t.lado === k).sort((a, b) => (b.hasta - b.desde) - (a.hasta - a.desde))[0]; if (!l || l.hasta - l.desde < 1.6) return sin;
  const libre = l.hasta - l.desde, auto = libre > 7 && !angosto, ancho = auto ? 3 : 1.1; return { ...sin, porton: { lado: k, en: r2(l.desde + libre * (auto ? 0.3 : 0.5)), ancho, ...(hoja ? { hoja: true } : {}) } };
}

/** Una entrada a pie en el pedazo más largo de todos. */
function conEntrada(c: Cerco, hoja: boolean): Cerco { const { porton: _, ...sin } = c; for (const t of tramos(sin).sort((a, b) => b.hasta - b.desde - (a.hasta - a.desde))) { const n = conPorton(c, t.lado, hoja, true); if (n.porton) return n; } return sin; }
/** Vuelve a marcar los huecos. Si uno cae sobre la entrada, la entrada pasa a donde haya lugar. `contorno`: dónde quedó el edificio, si se lo acaba de mover y `pisa` todavía lo ve donde estaba. */
export function repasar(c: Cerco, pisa: Pisa, troncos: readonly [number, number, number][], contorno?: number[]): Cerco {
  const n = conHuecos(c, contorno ? (x, y) => { const q = pisa(x, y); return q && q !== 'casa' ? q : dentroDe([contorno], x, y) ? 'casa' : ''; } : pisa, troncos); return n.porton && !vano(n) && vano({ ...n, huecos: undefined }) ? conEntrada(n, !!n.porton.hoja) : n;
}
/** Al cambiar, mover o sacar un cerco, los que comparten medianera con él se completan o se cortan de nuevo. Prender y apagar un lado no los toca. */
export function repasarVecinos(antes: readonly Cerco[] = [], ahora: readonly Cerco[] = [], repasa: (c: Cerco, otros: readonly Cerco[]) => Cerco): readonly Cerco[] {
  if (antes === ahora) return ahora; const A = new Map(antes.map((c) => [c.id, c])), B = new Map(ahora.map((c) => [c.id, c])), igual = (a?: Cerco, b?: Cerco) => a === b || !!a && !!b && JSON.stringify(a.puntos) === JSON.stringify(b.puntos);
  const caja = (c: Cerco) => { const xs = c.puntos.map((p) => p[0]), ys = c.puntos.map((p) => p[1]); return [Math.min(...xs) - 0.5, Math.min(...ys) - 0.5, Math.max(...xs) + 0.5, Math.max(...ys) + 0.5]; }, cambiados = new Set([...A.keys(), ...B.keys()].filter((id) => !igual(A.get(id), B.get(id)))), zonas = [...cambiados].flatMap((id) => [A.get(id), B.get(id)]).filter((c): c is Cerco => !!c?.puntos.length).map(caja);
  if (!zonas.length) return ahora; const l = [...ahora]; let toco = false;
  l.forEach((c, i) => {
    if (cambiados.has(c.id) || !c.puntos.length) return; const q = caja(c); if (!zonas.some((z) => z[0] < q[2] && z[2] > q[0] && z[1] < q[3] && z[3] > q[1])) return;
    const n = repasa(c, l.filter((o) => o.id !== c.id)); if (JSON.stringify([n.huecos, n.porton]) !== JSON.stringify([c.huecos, c.porton])) { l[i] = n; toco = true; }
  });
  return toco ? l : ahora;
}

const PARIENTES: Record<TipoCerco, TipoCerco[]> = {
  horizontales: ['tablas', 'testeros', 'horizontales'], tapial: ['revoque', 'piedra', 'tapial'],
  tablas: ['testeros', 'revoque', 'ligustro'], testeros: ['tablas', 'chapa', 'ligustro'], bajas: ['alambre', 'reja', 'ligustro'], alambre: ['bajas', 'tela', 'ligustro'], ligustro: ['tablas', 'reja', 'testeros'],
  reja: ['piedra', 'revoque', 'ligustro'], piedra: ['reja', 'ligustro', 'revoque'], revoque: ['reja', 'tablas', 'piedra'], chapa: ['tablas', 'testeros', 'tela'], tela: ['ligustro', 'alambre', 'chapa'],
};
export interface Estilo { tipo: TipoCerco; alto: number; color: string }
/** Para cercar varios: la mitad como el elegido y el resto parecidos, con otro alto y otro color. El mismo edificio sale siempre igual. */
export function variar(e: Estilo, id: string): Estilo {
  let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h >>>= 0;
  const otro = h % 2 ? PARIENTES[e.tipo][(h >>> 3) % 3] : e.tipo, c = CLASES[otro], base = otro === e.tipo ? e.alto : c.alto, alto = Math.min(c.max, Math.max(c.min, base * (0.92 + ((h >>> 6) % 5) * 0.04)));
  return { tipo: otro, alto: Math.round(alto * 20) / 20, color: (h >>> 9) % 3 || otro !== e.tipo ? c.colores[(h >>> 11) % c.colores.length] : e.color };
}
/** El cerco completo de un edificio. */
export function cercar(id: string, casa: { id: string; en: Lugar; anillo: number[] }, e: Estilo, pisa: Pisa, troncos: readonly [number, number, number][], hoja: boolean, calle?: number): Cerco | null {
  let l = lotear(casa.anillo, pisa, calle); if (calle !== undefined && l.sin.length > 2) { const q = lotear(casa.anillo, pisa); if (q.sin.length < l.sin.length) l = q; } if (l.sin.length === 4) return null;
  let c = conHuecos({ id, casa: casa.id, en: casa.en, cerrado: true, puntos: l.puntos, ...(l.sin.length ? { sin: l.sin } : {}), ...e }, pisa, troncos);
  if (!tramos(c).length) return null; if (l.frente !== null) c = conPorton(c, l.frente, hoja);
  return c.porton ? c : conEntrada(c, hoja); // sin frente a la calle igual hace falta una entrada, pero a pie: el portón de auto daba al vecino
}
/** El portón queda en el mismo lugar del mapa aunque se muevan las puntas de su lado. */
function fijarPorton(antes: Cerco, n: Cerco): Cerco {
  const p = antes.porton; if (!p || p.lado >= lados(antes)) return n; const [x, y] = lado(antes, p.lado).en(p.en), l = lado(n, p.lado), m = Math.min(p.ancho / 2, l.largo / 2);
  return { ...n, porton: { ...p, en: r2(Math.min(l.largo - m, Math.max(m, (x - l.a[0]) * l.u[0] + (y - l.a[1]) * l.u[1]))) } };
}
/** Ningún lado se dio vuelta ni quedó en nada. */
const sano = (antes: Cerco, n: Cerco) => Array.from({ length: lados(n) }, (_, k) => [lado(antes, k), lado(n, k)]).every(([a, b]) => (a.u[0] * b.u[0] + a.u[1] * b.u[1]) * b.largo >= Math.min(0.5, a.largo - 0.01));
/** Lleva un punto a otro lado. Si queda encima de uno de los de al lado, no se mueve. */
export function correrPunto(c: Cerco, i: number, a: Lugar): Cerco {
  const n: Cerco = { ...c, puntos: c.puntos.map((p, j) => (j === i ? [r2(a[0]), r2(a[1])] : p)) }, m = c.puntos.length; for (const k of c.cerrado ? [i, (i + m - 1) % m] : [i, i - 1]) if (k >= 0 && k < lados(c) && lado(n, k).largo < 0.4) return c; return fijarPorton(c, n);
}
/** Lleva el cerco entero, sin cambiarle la forma. */
export const correrTodo = (c: Cerco, x: number, y: number): Cerco => ({ ...c, puntos: c.puntos.map((p): Lugar => [r2(p[0] + x), r2(p[1] + y)]), ...(c.en ? { en: [r2(c.en[0] + x), r2(c.en[1] + y)] as Lugar } : {}) });
/** Corre un lado entero hacia afuera (o hacia adentro, con `d` negativo), hasta donde se pueda sin que el cerco se dé vuelta. Los de al lado se estiran. */
export function correrLado(c: Cerco, k: number, d: number): Cerco {
  let n = corrido(c, k, d); if (!sano(c, n)) { let a = 0, b = 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; sano(c, corrido(c, k, d * m)) ? (a = m) : (b = m); } n = corrido(c, k, d * a); } return fijarPorton(c, n);
}
function corrido(c: Cerco, k: number, d: number): Cerco {
  const n = c.puntos.length, l = lado(c, k), j = (k + 1) % n, puntos = [...c.puntos];
  const mover = (i: number, vecino: number | null): Lugar => { // por la línea del lado vecino, así no cambia de rumbo
    const p = c.puntos[i], q = vecino === null ? null : c.puntos[vecino], o: Lugar = [l.u[1], -l.u[0]]; if (!q) return [r2(p[0] + o[0] * d), r2(p[1] + o[1] * d)];
    const u = p[0] - q[0], v = p[1] - q[1], m = Math.hypot(u, v) || 1, cos = (u * o[0] + v * o[1]) / m; if (Math.abs(cos) < 0.35) return [r2(p[0] + o[0] * d), r2(p[1] + o[1] * d)];
    return [r2(p[0] + u / m * d / cos), r2(p[1] + v / m * d / cos)];
  };
  puntos[k] = mover(k, c.cerrado || k > 0 ? (k + n - 1) % n : null); puntos[j] = mover(j, c.cerrado || j < n - 1 ? (j + 1) % n : null); return { ...c, puntos };
}
