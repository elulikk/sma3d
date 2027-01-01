import * as T from 'three';

/**
 * Lo que se ve del cordón de cerca: el canto con volumen, en piezas sueltas de un metro, y las hojas de otoño que se juntan contra él.
 * Sale de las caras verticales del cordón que ya trae cada cuadrado (herramientas/5_centro.py). Se arma recién al acercarse (ver `acercar` en
 * normales.ts) y va con el ajuste de relieve. Sin texturas: son colores por vértice, no se baja nada.
 */
const PIEZA = 1, JUNTA = 0.012; // metros
const ASOMA = 0.028, VUELA = 0.022, CHAFLAN = 0.028, TAPA = 0.15; // cuánto sube sobre la vereda, cuánto sale hacia la calle, el canto biselado y el ancho de arriba

/** Un borde de cordón: de a hasta b (x, z del mundo), el alto del canto en cada punta, el piso de la calle y hacia dónde mira la calle. */
export interface Borde { ax: number; az: number; bx: number; bz: number; ay: number; by: number; ap: number; bp: number; nx: number; nz: number }

/** Repartidos en cuadros de `lado` metros, cada uno con su medio: así lo que queda atrás o lejos no se dibuja. */
export function porCuadros(bordes: Borde[], lado = 24): { x: number; y: number; z: number; bordes: Borde[] }[] {
  const cuadros = new Map<string, { x: number; y: number; z: number; bordes: Borde[] }>();
  for (const q of bordes) {
    const i = Math.floor((q.ax + q.bx) / 2 / lado), j = Math.floor((q.az + q.bz) / 2 / lado), k = `${i},${j}`;
    let c = cuadros.get(k); if (!c) cuadros.set(k, (c = { x: (i + 0.5) * lado, y: q.ay, z: (j + 0.5) * lado, bordes: [] }));
    c.bordes.push(q);
  }
  return [...cuadros.values()];
}

/** De los triángulos del cordón (ternas este, norte, altura), los bordes de arriba de sus caras verticales. */
export function bordesDe(v: number[], [ox, oy]: [number, number]): Borde[] {
  const alto = new Map<string, [number, number]>(), clave = (i: number) => `${v[i].toFixed(2)},${v[i + 1].toFixed(2)}`, caras: number[] = [];
  for (let t = 0; t + 8 < v.length; t += 9) {
    const ux = v[t + 3] - v[t], uy = v[t + 4] - v[t + 1], uz = v[t + 5] - v[t + 2], wx = v[t + 6] - v[t], wy = v[t + 7] - v[t + 1], wz = v[t + 8] - v[t + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz);
    if (!l || Math.abs(nz) / l > 0.3) continue; // las tapas no
    caras.push(t);
    for (const i of [t, t + 3, t + 6]) { const k = clave(i), a = alto.get(k); if (!a) alto.set(k, [v[i + 2], v[i + 2]]); else { a[0] = Math.min(a[0], v[i + 2]); a[1] = Math.max(a[1], v[i + 2]); } }
  }
  const bordes: Borde[] = [], vistos = new Set<string>();
  for (const t of caras) for (const [i, j] of [[t, t + 3], [t + 3, t + 6], [t + 6, t]]) {
    const ki = clave(i), kj = clave(j), a = alto.get(ki)!, b = alto.get(kj)!;
    if (ki === kj || v[i + 2] < a[1] - 0.005 || v[j + 2] < b[1] - 0.005) continue; // solo los de arriba
    const k = ki < kj ? ki + kj : kj + ki; if (vistos.has(k)) continue; vistos.add(k);
    // hacia dónde mira la cara (x, z del mundo): la normal del triángulo, con norte = -z
    const ux = v[t + 3] - v[t], uy = v[t + 4] - v[t + 1], uz = v[t + 5] - v[t + 2], wx = v[t + 6] - v[t], wy = v[t + 7] - v[t + 1], wz = v[t + 8] - v[t + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, l = Math.hypot(nx, ny); if (!l) continue;
    bordes.push({ ax: v[i] + ox, az: -v[i + 1] - oy, bx: v[j] + ox, bz: -v[j + 1] - oy, ay: a[1], by: b[1], ap: a[0], bp: b[0], nx: nx / l, nz: -ny / l });
  }
  return bordes;
}

const azar = (n: number) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };

/** El canto: cada metro una pieza, apenas distinta de alto y de tono, con su bisel. */
export function geometriaCanto(bordes: Borde[]): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (const q of bordes) {
    const dx = q.bx - q.ax, dz = q.bz - q.az, largo = Math.hypot(dx, dz);
    if (largo < 0.08 || q.ay - q.ap < 0.07 || q.by - q.bp < 0.07) continue; // en las rampas el cordón se pierde en la calle
    const ux = dx / largo, uz = dz / largo, n = Math.ceil(largo / PIEZA - 0.05) || 1;
    // qué lado queda a la izquierda de quien recorre el borde, para que las caras miren hacia afuera
    const vuelta = uz * q.nx - ux * q.nz < 0;
    for (let k = 0; k < n; k++) {
      const s0 = (largo * k) / n + JUNTA / 2, s1 = (largo * (k + 1)) / n - JUNTA / 2, semilla = q.ax * 3.1 + q.az * 7.7 + k;
      const sube = ASOMA + (azar(semilla) - 0.5) * 0.008, tono = 0.9 + azar(semilla + 1) * 0.2;
      // sección: de abajo en la calle, subir, biselar, tapa, y bajar a la vereda. [metros hacia la calle, altura sobre el canto, claridad]
      const seccion: [number, number | null, number][] = [[VUELA, null, 0.62], [VUELA, sube - CHAFLAN, 0.92], [VUELA - CHAFLAN, sube, 1.18], [-TAPA, sube, 1], [-TAPA - 0.008, -0.002, 0.7]];
      const punto = (s: number, [f, h]: (typeof seccion)[number]): [number, number, number] => {
        const t = s / largo, y = q.ay + (q.by - q.ay) * t, piso = q.ap + (q.bp - q.ap) * t;
        return [q.ax + ux * s + q.nx * f, h === null ? piso : y + h, q.az + uz * s + q.nz * f];
      };
      const tri = (a: number[], b: number[], c: number[], claridad: number) => {
        const p = vuelta ? [a, c, b] : [a, b, c];
        const ax = p[1][0] - p[0][0], ay = p[1][1] - p[0][1], az = p[1][2] - p[0][2], bx = p[2][0] - p[0][0], by = p[2][1] - p[0][1], bz = p[2][2] - p[0][2];
        const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1;
        for (const r of p) { pos.push(r[0], r[1], r[2]); nor.push(x / l, y / l, z / l); col.push(0.36 * tono * claridad, 0.36 * tono * claridad, 0.34 * tono * claridad); }
      };
      for (let i = 0; i + 1 < seccion.length; i++) {
        const a = punto(s0, seccion[i]), b = punto(s1, seccion[i]), c = punto(s1, seccion[i + 1]), d = punto(s0, seccion[i + 1]), claridad = (seccion[i][2] + seccion[i + 1][2]) / 2;
        tri(a, b, c, claridad); tri(a, c, d, claridad);
      }
      // las puntas: se ven en la junta
      for (const [s, al] of [[s0, true], [s1, false]] as const) {
        const p = seccion.map((e) => punto(s, e));
        for (let i = 1; i + 1 < p.length; i++) al ? tri(p[0], p[i], p[i + 1], 0.55) : tri(p[0], p[i + 1], p[i], 0.55);
      }
    }
  }
  return geometria(pos, nor, col);
}

/** Tonos de hoja caída (lineales): amarillo, ocre, naranja, rojo apagado y seca. */
const TONOS: [number, number, number][] = [[0.5, 0.3, 0.025], [0.36, 0.17, 0.02], [0.42, 0.12, 0.012], [0.2, 0.045, 0.015], [0.17, 0.09, 0.03]];
/** Contornos de hoja, de largo 1, con la punta hacia u: una de álamo, en punta, y una de arce, con cinco puntas. Las dos con cabo. */
const HOJAS: [number, number][][] = [
  [[0.62, 0], [0.24, 0.17], [-0.04, 0.27], [-0.28, 0.17], [-0.36, 0.025], [-0.66, 0.018], [-0.66, -0.018], [-0.36, -0.025], [-0.28, -0.17], [-0.04, -0.27], [0.24, -0.17]],
  [[0.56, 0], [0.18, 0.09], [0.24, 0.44], [-0.02, 0.2], [-0.3, 0.32], [-0.24, 0.06], [-0.62, 0.015], [-0.62, -0.015], [-0.24, -0.06], [-0.3, -0.32], [-0.02, -0.2], [0.24, -0.44], [0.18, -0.09]],
];

/**
 * Hojas sueltas: la mayoría en la calle, contra el cordón, juntadas en montoncitos; algunas más afuera y pocas en la vereda.
 * `densidad`: hojas por metro de cordón. `suelo`: por dónde va la calle, que no siempre es el pie del cordón. Siempre las mismas en el mismo lugar.
 */
export function geometriaHojas(bordes: Borde[], densidad: number, suelo: (x: number, z: number) => number): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (const q of bordes) {
    const dx = q.bx - q.ax, dz = q.bz - q.az, largo = Math.hypot(dx, dz);
    if (largo < 0.2 || q.ay - q.ap < 0.05) continue;
    const ux = dx / largo, uz = dz / largo, base = q.ax * 5.3 + q.az * 11.9;
    // de a tramos de medio metro: unos con montón y otros casi limpios
    for (let tramo = 0; tramo * 0.5 < largo; tramo++) {
      const medio = Math.min(0.5, largo - tramo * 0.5), x = q.ax + ux * tramo * 0.5, z = q.az + uz * tramo * 0.5;
      const monton = azar(Math.floor(x / 2.3) * 17.3 + Math.floor(z / 2.3) * 5.1) ** 2 * 2.6 + 0.12; // 0,1 a 2,7 veces la media (~1)
      const cuantas = densidad * medio * monton, n = Math.floor(cuantas + azar(base + tramo * 3.7));
      for (let h = 0; h < n; h++) {
        const s = (k: number) => azar(base + tramo * 13.1 + h * 1.7 + k * 31.7);
        const donde = s(0), avance = tramo * 0.5 + s(1) * medio, t = avance / largo;
        // metros hacia la calle (negativo: en la vereda)
        const afuera = donde < 0.72 ? VUELA + 0.02 + s(2) ** 2.2 * 0.28 : donde < 0.86 ? 0.3 + s(2) * 0.9 : -TAPA - 0.05 - s(2) ** 1.5 * 1.4;
        const cx = q.ax + ux * avance + q.nx * afuera, cz = q.az + uz * avance + q.nz * afuera;
        const enVereda = afuera < 0, y = (enVereda ? q.ay + (q.by - q.ay) * t : Math.max(q.ap + (q.bp - q.ap) * t, suelo(cx, cz))) + 0.012 + s(3) * (donde < 0.72 ? 0.025 : 0.004);
        const giro = s(4) * 6.283, tam = 0.095 + s(5) * 0.065, c = Math.cos(giro), sn = Math.sin(giro);
        const ladeo = (s(6) - 0.5) * 0.5, cabeceo = (s(7) - 0.5) * 0.5; // apenas levantada: toma la luz distinto
        const tono = TONOS[Math.floor(s(8) * TONOS.length)], claro = 0.8 + s(9) * 0.4;
        const punto = ([u, v]: [number, number]) => [cx + (u * c - v * sn) * tam, y + Math.max(-0.008, (u * ladeo + v * cabeceo) * tam) + Math.abs(v) * tam * 0.25, cz + (u * sn + v * c) * tam];
        const l = Math.hypot(ladeo, cabeceo, 1), normal = [-ladeo / l, 1 / l, -cabeceo / l];
        const medioP = [cx, y, cz], forma = HOJAS[s(10) < 0.55 ? 0 : 1];
        for (let i = 0; i < forma.length; i++) {
          for (const p of [medioP, punto(forma[(i + 1) % forma.length]), punto(forma[i])]) { pos.push(p[0], p[1], p[2]); nor.push(normal[0], normal[1], normal[2]); const k = p === medioP ? claro * 0.75 : claro; col.push(tono[0] * k, tono[1] * k, tono[2] * k); }
        }
      }
    }
  }
  return geometria(pos, nor, col);
}

function geometria(pos: number[], nor: number[], col: number[]) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
}
