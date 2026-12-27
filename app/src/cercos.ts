import * as T from 'three';
import { CERCO, armarCerco } from './casas-rasgos';
import { cola } from './cola';
import { EXTRAS, aTinte, type Cara, type MaterialesEdificios } from './edificios';
import type { Cerco, Lugar } from './ediciones';

/*
 * Los cercos puestos con el editor (`cercos` en datos/ediciones.json). Van aparte de los cuadrados porque también rodean casas simples, que están
 * fuera de todos. De cerca, armados con las texturas de los edificios; de lejos y con la calidad baja, unos pocos paños de color.
 */
export type TipoCerco = 'tablas' | 'bajas' | 'testeros' | 'alambre' | 'tela' | 'ligustro' | 'reja' | 'piedra' | 'revoque' | 'chapa' | 'horizontales' | 'tapial';
export interface Clase { nombre: string; alto: number; min: number; max: number; colores: string[] }
const MADERAS = ['#8a6a4a', '#6e5138', '#a08060', '#5b4636', '#9a9184', '#3f5a48', '#e8e2d4'], METALES = ['#23272a', '#5a5c60', '#3f5a48', '#6b3d2c', '#e6e4dc'];
export const CLASES: Record<TipoCerco, Clase> = {
  horizontales: { nombre: 'Tablas acostadas', alto: 2, min: 1, max: 2.6, colores: MADERAS },
  tapial: { nombre: 'Paredón con tapa verde', alto: 2.4, min: 1.4, max: 3, colores: ['#e9e3cf', '#f1eee6'] },
  tablas: { nombre: 'Tablas altas', alto: 1.8, min: 1.2, max: 2.6, colores: MADERAS },
  testeros: { nombre: 'Testeros', alto: 1.9, min: 1, max: 2.6, colores: MADERAS },
  ligustro: { nombre: 'Ligustro', alto: 1.6, min: 0.6, max: 3, colores: ['#7ba84a', '#94cc66', '#5f8f42', '#a9b84e', '#4c7a45'] },
  piedra: { nombre: 'Muro de piedra', alto: 1.4, min: 0.4, max: 2.6, colores: ['#ffffff', '#d8cfc0', '#b9b9bd'] },
  revoque: { nombre: 'Muro revocado', alto: 1.8, min: 0.5, max: 3, colores: ['#e6ddcc', '#f1eee6', '#c9a878', '#b56f4c', '#8d9a86', '#9a9da0'] },
  reja: { nombre: 'Reja con murete', alto: 1.7, min: 1, max: 2.6, colores: METALES },
  chapa: { nombre: 'Chapa', alto: 1.9, min: 1.2, max: 2.6, colores: ['#8b9196', '#4a5358', '#3f5a48', '#7a3a2a', '#31506b'] },
  tela: { nombre: 'Tela metálica', alto: 1.8, min: 1, max: 3, colores: ['#9aa0a3', '#3f5a48', '#5a5c60'] },
  bajas: { nombre: 'Tablas bajas', alto: 0.95, min: 0.5, max: 1.3, colores: MADERAS },
  alambre: { nombre: 'Postes y alambre', alto: 1.15, min: 0.8, max: 1.8, colores: ['#5a4230', '#7b6a55', '#9a9184'] },
};
/** Desde qué alto no se puede pasar por arriba caminando. */
export const FRENA = 1.3;
const PASO = 2, CELDA = 100, CERCA = 110, SUELTA = 170, LEJOS = 900;

export interface Tramo { a: Lugar; b: Lugar; lado: number; desde: number; hasta: number; /** La hoja del portón. */ hoja?: boolean }
export const lados = (c: Pick<Cerco, 'puntos' | 'cerrado'>) => Math.max(0, c.puntos.length - (c.cerrado ? 0 : 1));
export function lado(c: Pick<Cerco, 'puntos'>, k: number) {
  const a = c.puntos[k], b = c.puntos[(k + 1) % c.puntos.length], largo = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, u: Lugar = [(b[0] - a[0]) / largo, (b[1] - a[1]) / largo];
  return { a, b, largo, u, en: (s: number): Lugar => [a[0] + u[0] * s, a[1] + u[1] * s] };
}
/** De dónde a dónde va el portón en su lado, siempre adentro. Si justo ahí hay un hueco, no hay portón. */
export function vano(c: Cerco): [number, number] | null {
  const p = c.porton; if (!p || p.lado >= lados(c) || c.sin?.includes(p.lado)) return null;
  const { largo } = lado(c, p.lado), ancho = Math.min(p.ancho, largo - 0.3); if (ancho < 0.7) return null; const s = Math.min(largo - ancho / 2, Math.max(ancho / 2, p.en)); if (c.huecos?.some((h) => h[0] === p.lado && h[1] < s && h[2] > s)) return null; return [s - ancho / 2, s + ancho / 2];
}
/** Los pedazos que se levantan: los lados, menos los apagados, los huecos y el portón. Un retazo de medio metro entre dos huecos, no. */
export function tramos(c: Cerco): Tramo[] {
  const sale: Tramo[] = [], v = vano(c);
  for (let k = 0; k < lados(c); k++) {
    if (c.sin?.includes(k)) continue;
    const l = lado(c, k), saca = (c.huecos ?? []).filter((h) => h[0] === k).map((h) => [h[1], h[2]]); if (v && c.porton!.lado === k) saca.push(v);
    let s = 0; for (const [p, q] of [...saca.sort((x, y) => x[0] - y[0]), [l.largo, l.largo]]) { const entero = !s && p >= l.largo; if (p - s > (entero ? 0.25 : 0.6)) sale.push({ a: l.en(s), b: l.en(p), lado: k, desde: s, hasta: p }); s = Math.max(s, q); }
    if (v && c.porton!.lado === k && c.porton!.hoja) sale.push({ a: l.en(v[0]), b: l.en(v[1]), lado: k, desde: v[0], hasta: v[1], hoja: true });
  }
  return sale;
}

type P3 = [number, number, number];
const azar = (x: number, y: number, k = 0) => { const s = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };
const tono = (h: string, f: number) => `#${new T.Color(h).multiplyScalar(f).getHexString()}`;

/** Las caras de un cerco. `suelo(este, norte)`: altura del piso. `simple`: lo justo para verlo de lejos, con el color puesto y sin texturas. */
export function armar(c: Cerco, suelo: (e: number, n: number) => number, cara: Cara, simple = false) {
  const { tipo, alto, color } = c, METAL = '#4b4f52', L = lados(c), l = tramos(c), v = vano(c);
  const cuatro = (t: string, k: string, q: P3[], u: number, v: number, parado = false) => { const w = parado ? [[0, 0], [0, u], [v, u], [v, 0]] : [[0, 0], [u, 0], [u, v], [0, v]]; cara(t, k, [q[0], q[1], q[2], q[0], q[2], q[3]], [0, 1, 2, 0, 2, 3].map((i) => w[i])); };
  const rumbo = (t: Tramo): Lugar => { const d = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]); return [(t.b[0] - t.a[0]) / d, (t.b[1] - t.a[1]) / d]; }, punta = (t: Tramo) => t.hasta > lado(c, t.lado).largo - 0.01;
  /** El tramo que sigue doblando la esquina, o el que viene antes. */
  const sigue = (t: Tramo) => (punta(t) && (c.cerrado || t.lado < L - 1) ? l.find((q) => !q.hoja && q.lado === (t.lado + 1) % L && q.desde < 0.01) : undefined), previo = (t: Tramo) => (t.desde < 0.01 && (c.cerrado || t.lado > 0) ? l.find((q) => !q.hoja && q.lado === (t.lado + L - 1) % L && punta(q)) : undefined);
  const enVano = (t: Tramo, s: number) => !!v && c.porton!.lado === t.lado && v.some((q) => Math.abs(q - s) < 0.01);
  for (const t of l) {
    const largo = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]), [ux, uy] = rumbo(t), n = Math.max(1, Math.ceil(largo / PASO - 0.1)), h = t.hoja ? alto * 0.94 : alto;
    const pie = Array.from({ length: n + 1 }, (_, i): P3 => { const e = t.a[0] + ux * largo * i / n, m = t.a[1] + uy * largo * i / n; return [e, m, suelo(e, m)]; });
    /** Un punto a `s` metros del comienzo, corrido `o` hacia un lado y a `z` del piso. */
    const en = (s: number, o: number, z: number): P3 => { const f = Math.min(n - 1, Math.max(0, Math.floor(s / largo * n))), r = s / largo * n - f; return [t.a[0] + ux * s + uy * o, t.a[1] + uy * s - ux * o, pie[f][2] + (pie[f + 1][2] - pie[f][2]) * r + z]; };
    const antes = t.hoja ? undefined : previo(t), luego = t.hoja ? undefined : sigue(t);
    /** Cuánto se corre una punta, por metro de ancho, para cortar a inglete con el tramo de la vuelta. */
    const corte = (q: Tramo | undefined) => { if (!q) return 0; const [a, b] = rumbo(q), cos = a * ux + b * uy; return cos < -0.6 ? 0 : (b * ux - a * uy) / (1 + cos); }, c0 = corte(antes), c1 = corte(luego);
    const panio = (m: string, k: string, s0: number, s1: number, z0: number, z1: number, o = 0, u = (s1 - s0) / 3, w = (z1 - z0) / 3, parado = false) => cuatro(m, k, [en(s0, o, z0), en(s1, o, z0), en(s1, o, z1), en(s0, o, z1)], u, w, parado);
    /** Un listón o un poste: cuatro caras y la tapa. De lejos, dos láminas en cruz. */
    const poste = (s: number, z: number, m: string, k: string, g = 0.05, o = 0, z0 = -0.15) => {
      const u = 0.1, w = (z - z0) / 1.8; if (simple) { panio(m, k, s - g, s + g, z0, z, o, w, u, true); cuatro(m, k, [en(s, o - g, z0), en(s, o + g, z0), en(s, o + g, z), en(s, o - g, z)], w, u, true); return; }
      for (const q of [g, -g]) { panio(m, k, s - g, s + g, z0, z, o + q, w, u, true); cuatro(m, k, [en(s + q, o - g, z0), en(s + q, o + g, z0), en(s + q, o + g, z), en(s + q, o - g, z)], w, u, true); }
      cuatro(m, tono(k, 1.12), [en(s - g, o - g, z), en(s + g, o - g, z), en(s + g, o + g, z), en(s - g, o + g, z)], u, u);
    };
    /** Una tira a lo largo, de a un paño por paso para seguir el terreno, y cortada a inglete en las esquinas. */
    const tira = (m: string, k: string, o0: number, z0: number, o1: number, z1: number, u = 3, parado = false) => { const p = (i: number, o: number) => (i === 0 ? c0 * o : i === n ? largo + c1 * o : largo * i / n); for (let i = 0; i < n; i++) cuatro(m, k, [en(p(i, o0), o0, z0), en(p(i + 1, o0), o0, z0), en(p(i + 1, o1), o1, z1), en(p(i, o1), o1, z1)], largo / n / u, Math.hypot(o1 - o0, z1 - z0) / u, parado); };
    const corrido = (m: string, k: string, z0: number, z1: number, o = 0, u = 3, parado = false) => tira(m, k, o, z0, o, z1, u, parado);
    /** Una viga a lo largo: las dos caras, y la de arriba. */
    const viga = (m: string, k: string, z: number, a: number, o: number, g: number) => { if (simple) return corrido(m, k, z, z + a, o); corrido(m, k, z, z + a, o + g); corrido(m, k, z, z + a, o - g); tira(m, tono(k, 1.12), o - g, z + a, o + g, z + a); };
    const muro = (m: string, k: string, z: number, g: number, tapa: string) => { // con su remate, que vuela un poco
      const r = simple ? 0 : Math.min(0.07, z * 0.15), w = g / 2 + (simple ? 0 : 0.035); corrido(m, k, -0.3, z - r, g / 2); corrido(m, k, -0.3, z - r, -g / 2); tira(m, tapa, -w, z, w, z); if (r) { corrido(m, tapa, z - r, z, w); corrido(m, tapa, z - r, z, -w); tira(m, tono(tapa, 0.7), -w, z - r, w, z - r); }
      for (const [s, q] of [[0, antes], [largo, luego]] as const) if (!q) { cuatro(m, k, [en(s, -g / 2, -0.3), en(s, g / 2, -0.3), en(s, g / 2, z - r), en(s, -g / 2, z - r)], g / 3, z / 3); if (r) cuatro(m, tapa, [en(s, -w, z - r), en(s, w, z - r), en(s, w, z), en(s, -w, z)], g / 3, r / 3); }
    };
    /** Tablas paradas, una por una, cada una con su tono. `luz`: lo que queda entre dos. */
    const tablas = (s0: number, s1: number, ancho: number, luz: number, z0: number, z1: number, k: string, como: 'parejas' | 'rusticas' | 'punta', o = 0) => {
      const m = Math.max(1, Math.round((s1 - s0) / (ancho + luz))), w0 = ((s1 - s0) / m - luz) / 2;
      for (let i = 0; i < m; i++) {
        const s = s0 + (s1 - s0) * (i + 0.5) / m, [x, y] = en(s, 0, 0), r = azar(x, y), rus = como === 'rusticas', w = rus ? w0 * (0.88 + 0.3 * azar(x, y, 1)) : w0, z = rus ? z1 * (0.9 + 0.1 * r) : z1, kk = tono(k, rus ? 0.72 + 0.5 * azar(x, y, 2) : 0.88 + 0.22 * r), a = Math.max(s0, s - w), b = Math.min(s1, s + w), oo = o + (rus ? (i % 2) * 0.03 : 0);
        if (como !== 'punta') { panio('madera', kk, a, b, z0, z, oo, z / 1.8, (b - a) / 1.8, true); continue; }
        const q = z - w * 0.9; panio('madera', kk, a, b, z0, q, oo, q / 1.8, (b - a) / 1.8, true); cara('madera', kk, [en(a, oo, q), en(b, oo, q), en(s, oo, z)], [[q / 1.8, 0], [q / 1.8, 0.06], [z / 1.8, 0.03]]);
      }
    };
    if (t.hoja) { // dos hojas: marco y tablas, o barras si el cerco es de metal
      const metal = ['reja', 'tela', 'chapa'].includes(tipo), k = ['ligustro', 'piedra', 'revoque', 'tapial'].includes(tipo) ? '#6e5138' : color, m = metal ? 'chapa' : 'madera';
      for (const [p, q] of [[0.07, largo / 2 - 0.02], [largo / 2 + 0.02, largo - 0.07]]) {
        if (simple) { panio(m, k, p, q, 0.08, h, 0, h / 1.8, (q - p) / 1.8, !metal); continue; }
        if (metal) { const j = Math.max(1, Math.round((q - p) / 0.12)); for (let i = 1; i < j; i++) { const s = p + (q - p) * i / j; panio(m, k, s - 0.011, s + 0.011, 0.1, h - 0.05, 0, 0.1, 0.5); } for (const s of [p + 0.025, q - 0.025]) poste(s, h, m, k, 0.025, 0, 0.08); } else tablas(p, q, 0.13, 0.008, 0.08, h, k, 'parejas');
        for (const z of [0.2, h - 0.16]) for (const o of metal ? [0.02, -0.02] : [0.03, -0.03]) panio(m, tono(k, metal ? 1 : 0.8), p, q, z, z + (metal ? 0.045 : 0.1), o, (q - p) / 1.8, 0.05);
      }
      for (const s of [0, largo]) poste(s, alto + 0.1, m, tono(k, 0.75), 0.07); continue;
    }
    switch (tipo) {
      case 'tablas': if (simple) corrido('madera', color, 0.04, h, 0, 1.8); else { tablas(0, largo, 0.14, 0.008, 0.05, h - 0.03, color, 'parejas'); for (const z of [0.3, h - 0.42]) corrido('madera', tono(color, 0.7), z, z + 0.09, -0.025, 1.8); viga('madera', tono(color, 0.82), h - 0.04, 0.04, -0.02, 0.06); } break;
      case 'horizontales': { const paso = (h - 0.08) / (simple ? 1 : 8); for (let i = 0; i < (simple ? 1 : 8); i++) corrido('madera', tono(color, i % 2 ? 0.86 : 1.06), 0.08 + i * paso, 0.08 + i * paso + paso - (simple ? 0 : 0.035), 0, 1.8); break; }
      case 'tapial': muro('revoque', color, h, 0.2, color); corrido('chapa', '#4f7a63', h + 0.02, h + 0.2, 0.2); corrido('chapa', '#4f7a63', h + 0.02, h + 0.2, -0.2); tira('chapa', '#5f8a72', -0.22, h + 0.2, 0.22, h + 0.2); break;
      case 'chapa': corrido('chapa', color, 0.04, h - (simple ? 0 : 0.03)); if (!simple) { viga('chapa', tono(color, 0.75), h - 0.04, 0.04, -0.01, 0.035); corrido('chapa', tono(color, 0.7), 0.35, 0.4, -0.03); } break;
      case 'testeros': if (simple) corrido('madera', color, 0.04, h * 0.95); else { tablas(0, largo, 0.19, 0.004, 0.04, h, color, 'rusticas'); for (const z of [h * 0.25, h * 0.72]) corrido('madera', tono(color, 0.7), z, z + 0.08, -0.02); } break;
      case 'bajas': if (simple) corrido('madera', color, 0.3, h * 0.97); else { tablas(0, largo, 0.09, 0.07, 0.06, h, color, 'punta', 0.03); for (const z of [h * 0.24, h * 0.68]) viga('madera', tono(color, 0.85), z, 0.07, 0, 0.02); } break;
      case 'ligustro':
        if (simple) { muro('tejuela', color, h * 0.95, 0.4, tono(color, 1.15)); break; }
        for (let i = 0; i < n; i++) { // el seto de las casas, estirado al alto pedido
          const k = h / 0.98, gris = new T.Color(color); armarCerco([CERCO.ligustro, [...pie[i], ...pie[i + 1]]], (m, verde, p, uv) => cara(m, `#${new T.Color(verde).lerp(gris, 0.6).getHexString()}`, p.map((q) => { const z = suelo(q[0], q[1]); return [q[0], q[1], z + (q[2] - z) * k]; }), uv));
        }
        break;
      case 'piedra': muro('piedra', color, h, 0.34, tono(color, 0.9)); break;
      case 'revoque': muro('revoque', color, h, 0.18, tono(color, 0.8)); break;
      case 'reja': {
        const z = Math.min(0.5, h * 0.3); muro('piedra', '#ffffff', z, 0.26, '#d8d4cc'); const m = Math.max(1, Math.round(largo / (simple ? 0.6 : 0.13)));
        for (let i = 1; i < m; i++) { const s = largo * i / m; panio('chapa', color, s - 0.012, s + 0.012, z, h - (simple ? 0 : 0.05), 0, 0.1, 0.5); if (!simple) cara('chapa', color, [en(s - 0.024, 0, h - 0.05), en(s + 0.024, 0, h - 0.05), en(s, 0, h + 0.05)], [[0, 0], [0.1, 0], [0.05, 0.1]]); }
        for (const q of [z + 0.1, h - 0.16]) viga('chapa', color, q, 0.035, 0, 0.018); break;
      }
      case 'tela': if (!simple) corrido('tela', color, 0.04, h, 0, 1); viga('chapa', METAL, h - 0.04, 0.04, 0, 0.02); if (!simple) corrido('chapa', METAL, 0.05, 0.065); break;
      case 'alambre': for (const z of simple ? [0.8] : [0.25, 0.48, 0.71, 0.93]) corrido('chapa', '#5a5c60', z * h, z * h + 0.018); break;
    }
    if (['ligustro', 'piedra', 'revoque', 'tapial'].includes(tipo)) continue;
    const metal = ['chapa', 'tela', 'reja'].includes(tipo), m = metal ? 'chapa' : 'madera', k = tipo === 'alambre' ? color : tipo === 'tela' ? METAL : tono(color, 0.7), g = { tela: 0.028, reja: 0.03, chapa: 0.04, alambre: 0.055, bajas: 0.045 }[tipo as string] ?? 0.05;
    const atras = { tablas: -0.08, testeros: -0.075, chapa: -0.055, bajas: -0.02 }[tipo as string] ?? 0, z0 = tipo === 'reja' ? Math.min(0.5, h * 0.3) - 0.05 : -0.15; // los postes van del lado de adentro
    const pilar = tipo !== 'reja' || simple ? [false, false] : [!!antes || t.desde < 0.01 || enVano(t, t.desde) && !c.porton!.hoja, !luego && (punta(t) || enVano(t, t.hasta) && !c.porton!.hoja)]; // de piedra, en las puntas y en la entrada
    pilar.forEach((si, i) => { if (si) { poste(i * largo, h + 0.02, 'piedra', '#ffffff', 0.17); poste(i * largo, h + 0.08, 'piedra', '#d8d4cc', 0.2, 0, h + 0.02); } });
    for (let i = 0; i <= n; i++) {
      if (i === 0 && pilar[0] || i === n && pilar[1]) continue; if (simple && i % 2 && i !== n) continue; if (i === n && luego || i === 0 && enVano(t, t.desde) && c.porton!.hoja || i === n && enVano(t, t.hasta) && c.porton!.hoja) continue; // la esquina la pone el tramo que sigue, y la entrada, el portón
      const s = i === 0 ? (antes ? c0 * atras : g) : i === n ? largo - g : largo * i / n, [x, y] = en(s, 0, 0), z = tipo === 'alambre' && !simple ? h * (0.98 + 0.1 * azar(x, y, 4)) : tipo === 'testeros' ? h * 0.86 : tipo === 'tablas' ? h - 0.05 : tipo === 'chapa' ? h - 0.04 : h + (tipo === 'reja' ? 0.09 : 0.03);
      poste(s, z, m, k, g, atras, z0);
    }
  }
}

/** Los rombos de la tela metálica: un metro de lado, dibujado acá para no sumar una imagen. */
export function tela(): T.Material {
  const l = document.createElement('canvas'); l.width = l.height = 256; const g = l.getContext('2d')!; g.strokeStyle = '#fff'; g.lineWidth = 4.5;
  for (let i = -8; i <= 16; i++) for (const s of [1, -1]) { g.beginPath(); g.moveTo(i * 32, s > 0 ? 0 : 256); g.lineTo(i * 32 + 256, s > 0 ? 256 : 0); g.stroke(); }
  const map = new T.CanvasTexture(l); map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  return new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true }); // de una pasada: en dos, three lo da por cambiado en cada cuadro y el portero no lo deja ver
}
const PROMEDIO: Record<string, string> = { piedra: '#8f897d', tejuela: '#746c5a' }; // de lejos: el color de la foto de la piedra, y el de las hojas, que sin su dibujo quedaba flúo

function malla(l: { pos: number[]; uv: number[]; col: number[] }, m: T.Material) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(l.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(l.uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(l.col, 3)); g.computeVertexNormals();
  const o = new T.Mesh(g, m); o.receiveShadow = true; o.castShadow = !m.transparent; o.matrixAutoUpdate = false; return o;
}

interface Celda { x: number; z: number; suyos: Cerco[]; fino?: T.Group; simple?: T.Group; armando: boolean; vez: number }
interface Pared { ax: number; az: number; bx: number; bz: number }

/** Todos los cercos del mapa, por celdas de 100 m. */
export class Cercos {
  readonly grupo = new T.Group();
  private celdas = new Map<string, Celda>(); private paredes = new Map<string, Pared[]>(); private liso = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); private tela?: T.Material; private cambio = false;
  /** Deja lista en la placa una parte ya armada (portero.ts). */
  alistar: (g: T.Object3D[]) => boolean = () => true;
  /** `suelo(x, z)`: la altura del piso, con la vereda. */
  constructor(cercos: readonly Cerco[], private me: MaterialesEdificios, private suelo: (x: number, z: number) => number) { this.editar(cercos); }

  /** Pone otra lista: rehace solo las celdas donde cambió alguno. */
  editar(cercos: readonly Cerco[]) {
    const por = new Map<string, Cerco[]>();
    for (const c of cercos) if (c.puntos.length > 1) { const k = `${Math.floor(c.puntos[0][0] / CELDA)}_${Math.floor(c.puntos[0][1] / CELDA)}`, l = por.get(k); l ? l.push(c) : por.set(k, [c]); }
    for (const [k, q] of this.celdas) if (!por.has(k)) { this.quitar(q); this.celdas.delete(k); this.cambio = true; }
    for (const [k, l] of por) {
      let q = this.celdas.get(k); if (q && q.suyos.length === l.length && q.suyos.every((c, i) => c === l[i])) continue;
      const [i, j] = k.split('_').map(Number), viejas = q && [q.fino, q.simple]; q ??= { x: (i + 0.5) * CELDA, z: -(j + 0.5) * CELDA, suyos: l, armando: false, vez: 0 };
      q.suyos = l; q.vez++; q.armando = false; if (viejas) { this.quitar(q); if (viejas[0]) this.poner(q, 'fino'); } this.celdas.set(k, q); this.cambio = true; // lo que se está mirando, en el acto
    }
    this.paredes.clear();
    for (const c of cercos) if (c.alto >= FRENA) for (const t of tramos(c)) {
      const p: Pared = { ax: t.a[0], az: -t.a[1], bx: t.b[0], bz: -t.b[1] };
      for (let i = Math.floor((Math.min(p.ax, p.bx) - 1) / 16); i <= (Math.max(p.ax, p.bx) + 1) / 16; i++) for (let j = Math.floor((Math.min(p.az, p.bz) - 1) / 16); j <= (Math.max(p.az, p.bz) + 1) / 16; j++) { const k = `${i}_${j}`, l = this.paredes.get(k); l ? l.push(p) : this.paredes.set(k, [p]); }
    }
  }
  /** Se movió el suelo: los vuelve a apoyar. */
  apoyar() { for (const q of this.celdas.values()) { const fino = !!q.fino; q.vez++; q.armando = false; this.quitar(q); if (fino) this.poner(q, 'fino'); } this.cambio = true; }
  private armar(l: Cerco[], simple: boolean): T.Group {
    const lotes = new Map<string, { pos: number[]; uv: number[]; col: number[] }>(), c = new T.Color(), g = new T.Group();
    for (const q of l) armar(q, (e, n) => this.suelo(e, -n), (t, color, p, uv) => {
      const k = simple ? '' : t; let o = lotes.get(k); if (!o) lotes.set(k, (o = { pos: [], uv: [], col: [] }));
      c.set(color); if (simple) { if (PROMEDIO[t]) c.multiply(new T.Color(PROMEDIO[t])); } else if (t !== 'tela' && t !== 'tejuela' && color.toLowerCase() !== '#ffffff') aTinte(c, t);
      p.forEach((v, i) => { o.pos.push(v[0], v[2], -v[1]); o.uv.push(uv[i][0], uv[i][1]); o.col.push(c.r, c.g, c.b); });
    }, simple);
    for (const [t, o] of lotes) g.add(malla(o, simple ? this.liso : t === 'tela' ? (this.tela ??= tela()) : this.me.de(t)));
    return g;
  }
  /** Uno solo, aparte y con todo el detalle (editor). */
  solo(c: Cerco): T.Group { return this.armar([c], false); }
  private poner(q: Celda, cual: 'fino' | 'simple') { const g = this.armar(q.suyos, cual === 'simple'); g.visible = false; q[cual] = g; this.grupo.add(g); }
  private quitar(q: Celda, partes: ('fino' | 'simple')[] = ['fino', 'simple']) { for (const p of partes) { const g = q[p]; if (!g) continue; this.grupo.remove(g); for (const m of g.children) (m as T.Mesh).geometry.dispose(); q[p] = undefined; } }

  /** Una vez por cuadro, con el lugar de la cámara. Devuelve true si cambió algo que da sombra. */
  actualizar(x: number, z: number): boolean {
    let cambio = this.cambio; this.cambio = false;
    for (const q of this.celdas.values()) {
      const d = Math.hypot(Math.max(0, Math.abs(q.x - x) - CELDA / 2), Math.max(0, Math.abs(q.z - z) - CELDA / 2)), fino = EXTRAS.ver && d < CERCA, falta = fino ? 'fino' : 'simple';
      if (d < LEJOS && !q[falta] && !q.armando) { q.armando = true; const v = q.vez; void cola.hacer(d, () => { if (q.vez === v) { q.armando = false; if (!q[falta]) this.poner(q, falta); this.cambio = true; } }); }
      if (q.fino && (!EXTRAS.ver || d > SUELTA)) this.quitar(q, ['fino']);
      const ver = d >= LEJOS ? undefined : fino && q.fino && this.alistar([q.fino]) ? q.fino : q.simple && this.alistar([q.simple]) ? q.simple : q.fino;
      for (const g of [q.fino, q.simple]) if (g && g.visible !== (g === ver)) { g.visible = g === ver; cambio = true; }
    }
    return cambio;
  }
  /** ¿Hay un cerco de los que frenan a menos de `margen` metros? Para romperlo (derrumbe.ts). */
  hay(x: number, z: number, margen: number) {
    return !!this.paredes.get(`${Math.floor(x / 16)}_${Math.floor(z / 16)}`)?.some((p) => { const u = p.bx - p.ax, v = p.bz - p.az, f = Math.min(1, Math.max(0, ((x - p.ax) * u + (z - p.az) * v) / (u * u + v * v || 1))); return Math.hypot(p.ax + u * f - x, p.az + v * f - z) < margen; });
  }
  /** ¿Un paso choca? Solo frena al acercarse: si se aparece encima de uno, se puede salir. */
  choca(x: number, z: number, deX: number, deZ: number): boolean {
    const l = this.paredes.get(`${Math.floor(x / 16)}_${Math.floor(z / 16)}`); if (!l) return false;
    const d = (p: Pared, a: number, b: number) => { const u = p.bx - p.ax, v = p.bz - p.az, f = Math.min(1, Math.max(0, ((a - p.ax) * u + (b - p.az) * v) / (u * u + v * v || 1))); return Math.hypot(p.ax + u * f - a, p.az + v * f - b); };
    return l.some((p) => { const n = d(p, x, z); return n < 0.35 && n < d(p, deX, deZ); });
  }
}
