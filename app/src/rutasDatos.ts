import type { Mundo } from './relieve';

/*
 * Las rutas asfaltadas de fuera del pueblo (datos/rutas.json, herramientas/16_rutas.py). Sin three.js: lo usan el que pinta las calles (en un hilo aparte),
 * el que siembra el pasto, el que arma las líneas (rutas.ts) y las pruebas.
 */
/** `p`: de a cinco, este, norte, medio asfalto y banquina a la izquierda y a la derecha. `lado`: 1 izquierda, -1 derecha, mirando hacia donde avanza. Las distancias son sobre esa quebrada. */
export interface TramoRuta {
  nombre: string; p: number[]; blancas: [lado: number, desde: number, hasta: number][];
  /** `modo`: 1 doble continua, 2 continua a la izquierda y cortada a la derecha, 3 al revés. */
  amarillas: [desde: number, hasta: number, modo: number][]; cerco: number[][];
}
/** `vias`: qué pedazos de cada calle de mundo.json pinta un tramo, en metros desde su comienzo. */
export interface DatosRutas { tramos: TramoRuta[]; vias: Record<string, [number, number][]> }

/** Metros del borde del asfalto a la línea blanca, medio ancho de cada línea, y del eje a cada amarilla. */
export const LINEA = { orilla: 0.35, medio: 0.06, amarilla: 0.12 };

type Via = Mundo['vias'][number];
/** Las calles sin los pedazos que son ruta, cada una con el número que tenía. */
export function sinRutas(vias: Mundo['vias'], d?: DatosRutas): [Via, number][] {
  return vias.flatMap((v, k): [Via, number][] => {
    const saca = d?.vias[k]; if (!saca) return [[v, k]];
    const p = v[3], s = [0]; for (let i = 2; i < p.length; i += 2) s.push(s[i / 2 - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
    const total = s[s.length - 1], sale: [Via, number][] = []; let desde = 0;
    for (const [a, b] of [...saca].sort((x, y) => x[0] - y[0]).concat([[total, total]])) {
      if (a - desde > 0.5) {
        const en = (q: number) => { let i = 1; while (i < s.length - 1 && s[i] < q) i++; const f = (q - s[i - 1]) / (s[i] - s[i - 1] || 1); return [p[i * 2 - 2] + (p[i * 2] - p[i * 2 - 2]) * f, p[i * 2 - 1] + (p[i * 2 + 1] - p[i * 2 - 1]) * f]; };
        const q = [...en(desde), ...s.flatMap((l, i) => (l > desde + 0.01 && l < a - 0.01 ? [p[i * 2], p[i * 2 + 1]] : [])), ...en(a)];
        sale.push([[v[0], v[1], v[2], q, v[4], v[5]], k]);
      }
      desde = Math.max(desde, b);
    }
    return sale;
  });
}

/** Un tramo para recorrer: `en(s, lado)` da el punto a `s` metros del comienzo y `lado` metros a la izquierda, con el rumbo de costado (unitario). */
export function recorrer(p: number[], paso = 5) {
  const n = p.length / paso, s = [0], nx: number[] = [], ny: number[] = [];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(p[i * paso] - p[(i - 1) * paso], p[i * paso + 1] - p[(i - 1) * paso + 1]));
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * paso, b = Math.min(n - 1, i + 1) * paso, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], l = Math.hypot(dx, dy) || 1; nx.push(-dy / l); ny.push(dx / l); }
  const tramo = (q: number) => { let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (s[m] <= q) a = m; else b = m; } return a; };
  return {
    s, largo: s[n - 1], nx, ny,
    en(q: number, lado = 0): [este: number, norte: number, nx: number, ny: number] {
      const i = tramo(q), j = i + 1, f = Math.min(1, Math.max(0, (q - s[i]) / (s[j] - s[i] || 1))), u = nx[i] + (nx[j] - nx[i]) * f, v = ny[i] + (ny[j] - ny[i]) * f, l = Math.hypot(u, v) || 1;
      return [p[i * paso] + (p[j * paso] - p[i * paso]) * f + (u / l) * lado, p[i * paso + 1] + (p[j * paso + 1] - p[i * paso + 1]) * f + (v / l) * lado, u / l, v / l];
    },
    /** Uno de los valores de más de cada punto (2 en adelante), a `q` metros. */
    valor(q: number, cual: number) { const i = tramo(q), f = Math.min(1, Math.max(0, (q - s[i]) / (s[i + 1] - s[i] || 1))); return p[i * paso + cual] + (p[(i + 1) * paso + cual] - p[i * paso + cual]) * f; },
  };
}

/** Contorno (este, norte) del asfalto; con `sobra`, el de asfalto y banquina más esos metros, que donde no hay banquina no se suman. */
export function contornoRuta(p: number[], sobra?: number): number[] {
  const { nx, ny } = recorrer(p), ida: number[] = [], vuelta: number[] = [], ancho = (i: number, cual: number) => p[i * 5 + 2] + (sobra === undefined ? 0 : p[i * 5 + cual] + sobra * Math.min(1, p[i * 5 + cual] / 0.6));
  for (let i = 0; i < nx.length; i++) {
    const x = p[i * 5], y = p[i * 5 + 1], a = ancho(i, 3), b = ancho(i, 4);
    ida.push(x + nx[i] * a, y + ny[i] * a); vuelta.unshift(x - nx[i] * b, y - ny[i] * b);
  }
  return [...ida, ...vuelta];
}

/** Asfalto y banquina de cada pedazo, como una calle de dos puntos: para que ahí no crezca nada. */
export function banquinas(d?: DatosRutas): { p: number[]; medio: number }[] {
  return (d?.tramos ?? []).flatMap(({ p }) => {
    const { nx, ny } = recorrer(p), l: { p: number[]; medio: number }[] = [];
    for (let i = 0; i + 1 < nx.length; i++) { // el eje se corre hacia el lado con más banquina
      const q = (k: number) => { const o = (p[k * 5 + 3] - p[k * 5 + 4]) / 2; return [p[k * 5] + nx[k] * o, p[k * 5 + 1] + ny[k] * o]; }, m = (k: number) => p[k * 5 + 2] + (p[k * 5 + 3] + p[k * 5 + 4]) / 2;
      l.push({ p: [...q(i), ...q(i + 1)], medio: (m(i) + m(i + 1)) / 2 });
    }
    return l;
  });
}

const PASO_LINEA = 2.5, FINO = 3;
export interface LineaRuta { lado: number; desde: number; hasta: number; amarilla: boolean; cortada: boolean }
/** Las líneas de un tramo, cada una a tantos metros del eje. La blanca sigue el borde del asfalto, que en las puntas se abre: por eso `lado` va aparte en `ladoDe`. */
export function lineas(t: TramoRuta): LineaRuta[] {
  return [
    ...t.blancas.map(([lado, desde, hasta]) => ({ lado, desde, hasta, amarilla: false, cortada: false })),
    ...t.amarillas.flatMap(([desde, hasta, modo]) => [1, -1].map((lado) => ({ lado, desde, hasta, amarilla: true, cortada: modo === (lado > 0 ? 3 : 2) }))),
  ];
}
/** Metros del eje a una línea en un punto del recorrido (positivo, a la izquierda). */
export const ladoDe = (l: LineaRuta, medioAsfalto: number) => l.lado * (l.amarilla ? LINEA.amarilla : medioAsfalto - LINEA.orilla);

/**
 * Dónde poner los puntos de una línea entre `a` y `b` para que quede apoyada: cada pocos metros y, además, donde cruza los lados de los triángulos del
 * terreno (`grilla`: esquina y lado de sus celdas), que es donde el suelo se quiebra. Donde un camino corta la ladera, los triángulos son chicos: van más juntos.
 */
export function apoyos(en: (s: number) => readonly number[], a: number, b: number, grilla: { x0: number; z0: number; paso: number; cortada?(x: number, z: number): number }): number[] {
  const n = Math.max(1, Math.ceil((b - a) / PASO_LINEA)), l = [a];
  for (let k = 0; k < n; k++) {
    const u = a + ((b - a) * k) / n, v = a + ((b - a) * (k + 1)) / n, [e1, n1] = en(u), [e2, n2] = en(v), cortes: number[] = [];
    if (grilla.cortada?.(e1, -n1) || grilla.cortada?.(e2, -n2)) for (let i = 1; i < FINO; i++) cortes.push(u + ((v - u) * i) / FINO);
    for (const f of [(e: number) => (e - grilla.x0) / grilla.paso, (_: number, m: number) => (-m - grilla.z0) / grilla.paso, (e: number, m: number) => (e - grilla.x0 - m - grilla.z0) / grilla.paso]) {
      const p = f(e1, n1), q = f(e2, n2), c = Math.ceil(Math.min(p, q)); if (c < Math.max(p, q) && Math.abs(q - p) > 1e-6) cortes.push(u + ((c - p) / (q - p)) * (v - u));
    }
    l.push(...cortes.filter((c) => c > u + 0.02 && c < v - 0.02).sort((x, y) => x - y), v);
  }
  return l;
}
