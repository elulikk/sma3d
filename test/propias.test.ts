import { describe, expect, it } from 'vitest';
import { aCasa, aEdificio, aMundo, alNivel, contener, contorno, enMedida, paredes, planoDe, techar, type CasaPropia } from '../app/src/propias';
import { armarCaras } from '../app/src/edificios';

const c = (m: Partial<CasaPropia> = {}): CasaPropia => enMedida({ id: 'a', en: [100, 50], giro: 0.3, base: 'rect', largo: 12, fondo: 8, pisos: 2, techo: 'dos-aguas', muro: 'madera', color: '#a68260', cubierta: 'chapa', color_cubierta: '#7a2f2a', y: 700, ...m });
const todas = (['rect', 'L', 'T'] as const).flatMap((base) => (['plano', 'dos-aguas', 'faldones'] as const).flatMap((techo) => [[12, 8, 5, 4, 1], [30, 16, 16, 9, -1], [5, 4.5, 3.5, 2, 1], [9, 9, 9, 6, -1], [20, 6, 4, 14, 3]].map(([largo, fondo, ancho, sale, corre]) => c({ base, techo, largo, fondo, ala: { ancho, largo: sale, corre } }))));
const area = (l: number[][]) => l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + (p[0] * q[1] - q[0] * p[1]) / 2; }, 0), nombre = (q: CasaPropia) => `${q.base} ${q.techo} ${q.largo}x${q.fondo}`;

describe('casa propia', () => {
  it.each(todas.map((q) => [nombre(q), q] as const))('%s: el techo la tapa entera, sin huecos ni encimarse', (_, q) => {
    const t = techar(q), pts = contorno(q); expect(area(pts)).toBeGreaterThan(0);
    const plano = t.tejado.reduce((s, r) => s + area(r), 0), sale = q.techo === 'plano' ? 0.25 : 0.5, per = pts.reduce((s, p, i) => { const r = pts[(i + 1) % pts.length]; return s + Math.hypot(r[0] - p[0], r[1] - p[1]); }, 0); expect(plano).toBeCloseTo(area(pts) + per * sale + 4 * sale * sale, 1); // área del contorno corrido hacia afuera
    // Cada borde del techo lo comparten dos aguas o tiene su cenefa: si no, habría una rendija
    const bordes = new Map<string, number>(), k = (p: readonly number[]) => p.map((v) => Math.round(v * 50)).join(), suma = (a: readonly number[], b: readonly number[], n: number) => { const id = [k(a), k(b)].sort().join('|'); bordes.set(id, (bordes.get(id) ?? 0) + n); };
    const puntos = [...new Map(t.tejado.flat().map((p) => [k(p), p])).values()], partir = (a: readonly number[], b: readonly number[], n: number) => { const L = Math.hypot(...a.map((v, i) => b[i] - v)), en = puntos.map((p) => ({ p, s: a.reduce((s, v, i) => s + (p[i] - v) * (b[i] - v), 0) / L })).filter(({ p, s }) => s > 0.03 && s < L - 0.03 && Math.hypot(...a.map((v, i) => p[i] - v - ((b[i] - v) * s) / L)) < 0.02).sort((x, y) => x.s - y.s).map((x) => x.p); const l = [a, ...en, b]; for (let i = 0; i + 1 < l.length; i++) suma(l[i], l[i + 1], n); };
    for (const r of t.tejado) r.forEach((p, i) => partir(p, r[(i + 1) % 3], 1)); for (const [a, b] of t.filo) partir(a, b, 1); expect([...bordes].filter(([, n]) => n !== 2)).toEqual([]);
  });
  it('respeta las medidas y no se rompe con cualquier cosa', () => { for (const largo of [-5, 0, 7, 200]) for (const ancho of [0, 50]) { const q = c({ base: 'T', largo, fondo: 40, ala: { ancho, largo: 99, corre: 99 } }); expect(q.fondo).toBeLessThanOrEqual(q.largo); expect(q.ala!.ancho).toBeLessThanOrEqual(q.fondo); expect(q.ala!.ancho / 2 + Math.abs(q.ala!.corre)).toBeLessThan(q.largo / 2); expect(enMedida(q)).toEqual(q); } });
  it('más larga, más ventanas, y todo es un número', () => { const ancho = (l: number) => Math.max(...[...armarCaras({ origen: [0, 0], edificios: [aEdificio(c({ largo: l }))] })].filter(([k]) => k.endsWith('-ventana')).flatMap(([, q]) => q.uv.filter((_, i) => !(i % 2)))); expect(ancho(24) - ancho(9)).toBeGreaterThan(3); for (const q of todas) for (const l of armarCaras({ origen: [0, 0], edificios: [aEdificio(q)] }).values()) expect(l.pos.every(Number.isFinite)).toBe(true); });
  it('cada pared tiene su nombre, y lo que lleva la sigue al cambiar las medidas', () => {
    expect(paredes(c())).toEqual(['frente', 'derecha', 'atras', 'izquierda']); expect(paredes(c({ base: 'L' }))).toEqual(['frente-izquierda', 'ala-izquierda', 'ala', 'derecha', 'atras', 'izquierda']); expect(new Set(paredes(c({ base: 'T' }))).size).toBe(8); for (const q of todas) expect(new Set(paredes(q)).size).toBe(contorno(q).length);
    const f = { frentes: { atras: { cartel: 'La Casa', balcon: [1, 2] }, frente: { galeria: 2 } } }; for (const m of [{}, { largo: 25 }, { base: 'T' as const }, { base: 'L' as const, fondo: 6 }]) { const q = c({ ...f, ...m }), e = aEdificio(q); expect(paredes(q)[e.detalle!.cartel![0]]).toBe('atras'); expect(e.detalle!.balcon).toEqual([[e.detalle!.cartel![0], 1]]); expect(e.detalle!.galeria).toEqual([[e.casa![0], 2]]); expect(e.casa![2] & 1).toBe(0); }
    expect(aEdificio(c()).detalle).toBeUndefined(); expect(aEdificio(c()).casa![2] & 1).toBe(1);
  });
  it('va y vuelve del mundo a la casa', () => { const q = c(), [u, v] = aCasa(q, ...aMundo(q, 3, -2)); expect(u).toBeCloseTo(3); expect(v).toBeCloseTo(-2); });
  it('en ladera empinada pone muros arriba y abajo; en lo plano, ninguno', () => {
    const cuesta = (k: number) => (x: number) => 700 + (x - 100) * k, q = alNivel(c({ base: 'L' }), cuesta(0.5)), l = contener(planoDe(q), cuesta(0.5)); expect(l.some((m) => m[3] > q.y + 1)).toBe(true); expect(l.some((m) => m[2] < q.y - 1.5)).toBe(true); expect(contener(planoDe(alNivel(c(), cuesta(0.02))), cuesta(0.02))).toEqual([]);
  });
});
