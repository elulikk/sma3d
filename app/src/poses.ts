/**
 * Cómo se acomoda el traje al volar: pesos según el movimiento real, y la mezcla de poses que sale de ellos. Solo números, sin three.js, así se puede probar.
 * Todo son ángulos en radianes: 0 es colgando derecho hacia abajo, y para adelante es positivo.
 */

/** Lo que se está moviendo, en m/s y respecto de adonde mira; `freno` de 0 a 1, `giro` en rad/s (positivo a la izquierda). */
export interface Movimiento { avance: number; costado: number; vertical: number; freno: number; giro: number }
export const PESOS = ['avance', 'atras', 'derecha', 'izquierda', 'subir', 'bajar', 'giroIzq', 'giroDer'] as const;
export type Pesos = Record<(typeof PESOS)[number], number>;
export const sinPesos = (): Pesos => ({ avance: 0, atras: 0, derecha: 0, izquierda: 0, subir: 0, bajar: 0, giroIzq: 0, giroDer: 0 });

const tope = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Reparte la velocidad en las tres direcciones que puede tener: `rumbo` y `cabeceo` son los de la mirada. */
export function repartir(vx: number, vy: number, vz: number, rumbo: number, cabeceo: number) {
  const c = Math.cos(cabeceo), plano = -Math.sin(rumbo) * vx - Math.cos(rumbo) * vz, mirada = plano * c + vy * Math.sin(cabeceo);
  // Subir mirando para abajo no es ir marcha atrás: para atrás cuenta solo lo que retrocede en el plano
  return { avance: mirada > 0 ? mirada : Math.max(mirada, Math.min(0, plano)), costado: Math.cos(rumbo) * vx - Math.sin(rumbo) * vz, vertical: vy - Math.max(0, mirada) * Math.sin(cabeceo) };
}

/** Cuánto entra cada pose. Las de desplazarse suman 1 como mucho (lo que falta es quedarse flotando); las de girar se agregan encima. */
export function pesosDe(m: Movimiento): Pesos {
  const p = sinPesos(), a = m.avance * m.avance, s = m.costado * m.costado, v = m.vertical * m.vertical, total = a + s + v;
  if (total > 1e-6) {
    const k = Math.min(1, Math.sqrt(total) / 30) ** 0.7 / total, freno = tope(m.freno, 0, 1);
    if (m.avance > 0) { p.avance = a * k * (1 - freno); p.atras = a * k * freno; } else p.atras = a * k;
    p[m.costado > 0 ? 'derecha' : 'izquierda'] = s * k; p[m.vertical > 0 ? 'subir' : 'bajar'] = v * k;
  }
  const g = tope(m.giro / 1.8, -1, 1); p.giroIzq = Math.max(0, g); p.giroDer = Math.max(0, -g);
  return p;
}

/** `brazo`: adelante, abre, codo, palma (1 = mano quebrada, de frente), muñeca. `pierna`: adelante, abre, rodilla, punta del pie. `fuerza`: de la mano y de la bota. */
interface Lado { brazo: [number, number, number, number, number]; pierna: [number, number, number, number]; fuerza: [number, number] }
/** `cuerpo`: inclinación (negativa = tendido hacia adelante) y cabeza arriba. `lateral`: ladeo (positivo a la izquierda), torsión y cabeza al costado. */
interface Figura { cuerpo: [number, number]; lateral: [number, number, number]; izq: Lado; der: Lado }
export type Pose = number[];
/** Dónde empieza cada parte en la lista de números. */
export const EN = { inclina: 0, cabeza: 1, ladeo: 2, torsion: 3, mira: 4, izq: 5, der: 16, brazo: 0, pierna: 5, fuerza: 9 } as const;
const plana = (f: Figura): Pose => [...f.cuerpo, ...f.lateral, ...[f.izq, f.der].flatMap((l) => [...l.brazo, ...l.pierna, ...l.fuerza])];
/** La misma pose para el otro lado. */
export const espejo = (p: Pose): Pose => [p[0], p[1], ...p.slice(2, EN.izq).map((v) => -v), ...p.slice(EN.der), ...p.slice(EN.izq, EN.der)];
const parejo = (cuerpo: [number, number], l: Lado): Pose => plana({ cuerpo, lateral: [0, 0, 0], izq: l, der: l });

/** Flotando: brazos sueltos, palmas al piso, una pierna estirada y la otra con la rodilla levantada. */
export const QUIETO = plana({
  cuerpo: [-0.05, 0.03], lateral: [0, 0, 0],
  izq: { brazo: [0.05, 0.38, 0.3, 0.9, -0.3], pierna: [-0.06, 0.06, 0.1, 0.3], fuerza: [1, 1] },
  der: { brazo: [0.1, 0.38, 0.3, 0.9, -0.3], pierna: [0.95, 0.2, 1.3, 0.35], fuerza: [1, 1] },
});
/** Igual de los dos lados, pero con la rodilla derecha más levantada: `sube` y `dobla`, en radianes. */
const rodilla = (p: Pose, sube: number, dobla: number): Pose => p.map((v, i) => v + (i === EN.der + EN.pierna ? sube : i === EN.der + EN.pierna + 2 ? dobla : 0));
const DERECHA = plana({ // la mano izquierda empuja hacia afuera, la derecha compensa adelante y las piernas quedan atrás
  cuerpo: [-0.12, 0.05], lateral: [-0.34, -0.12, -0.3],
  izq: { brazo: [-0.05, 0.75, 0.1, 0.85, 0], pierna: [-0.12, 0.3, 0.2, 0.35], fuerza: [1.35, 1.1] },
  der: { brazo: [0.5, 0.5, 0.95, 0.8, -0.3], pierna: [0.12, -0.08, 0.55, 0.3], fuerza: [0.6, 1] },
});
const GIRO_IZQ = plana({ // se suma a lo que esté haciendo
  cuerpo: [0, 0], lateral: [0.3, 0.22, 0.45],
  izq: { brazo: [-0.25, 0.32, 0.1, 0, 0], pierna: [-0.08, -0.05, 0.1, 0], fuerza: [-0.2, 0] },
  der: { brazo: [0.38, 0.1, 0.22, 0, 0], pierna: [0.1, 0.16, 0.15, 0], fuerza: [0.25, 0.05] },
});
export const POSES: Record<keyof Pesos, Pose> = {
  avance: rodilla(parejo([-1.28, 0.9], { brazo: [-0.2, 0.24, 0.1, 0.45, 0], pierna: [-0.04, 0.05, 0.07, 0.4], fuerza: [0.95, 1.2] }), 0.3, 0.6),
  atras: rodilla(parejo([0.46, -0.3], { brazo: [0.95, 0.24, 0.2, 1, 0], pierna: [0.75, 0.12, 0.45, 0], fuerza: [1.4, 0.8] }), 0.25, 0.45),
  derecha: DERECHA, izquierda: espejo(DERECHA),
  subir: rodilla(parejo([0.02, 0.35], { brazo: [-0.08, 0.2, 0.06, 0.8, 0], pierna: [0, 0.03, 0.04, 0.4], fuerza: [1.15, 1.3] }), 0.75, 0.85),
  bajar: rodilla(parejo([-0.15, -0.4], { brazo: [0.15, 1.05, 0.35, 0.9, 0], pierna: [0.45, 0.13, 0.85, 0.1], fuerza: [0.55, 0.45] }), 0.35, 0.45),
  giroIzq: GIRO_IZQ, giroDer: espejo(GIRO_IZQ),
};

/** Wingsuit: tendido, con brazos y piernas abiertos para tensar las alas; y colgado del paracaídas, con las manos en los comandos. */
export const ABIERTO = parejo([-1.42, 1.05], { brazo: [-0.12, 1.18, 0.06, 0.1, 0], pierna: [-0.06, 0.42, 0.05, 0.4], fuerza: [0, 0] });
export const JUNTO = parejo([-1.5, 1], { brazo: [-0.18, 0.42, 0.04, 0.1, 0], pierna: [-0.04, 0.12, 0.03, 0.4], fuerza: [0, 0] });
export const COLGADO = parejo([-0.04, 0.05], { brazo: [2.5, 0.35, 0.55, 0, 0], pierna: [0.2, 0.1, 0.3, 0.2], fuerza: [0, 0] });

/** La pose que resulta de los pesos. Es una suma: si los pesos cambian de a poco, la pose también. */
export function mezclar(p: Pesos, en: Pose = []): Pose {
  const quieto = Math.max(0, 1 - p.avance - p.atras - p.derecha - p.izquierda - p.subir - p.bajar);
  for (let i = 0; i < QUIETO.length; i++) { let v = QUIETO[i] * quieto; for (const k of PESOS) v += POSES[k][i] * p[k]; en[i] = v; }
  return en;
}

/** Fuerza de los propulsores, de casi nada a 1,2: crece con la velocidad (m/s) y pega un golpe al acelerar o frenar (`esfuerzo`, de 0 a 1). */
export const empujeDe = (vel: number, esfuerzo = 0) => 0.1 + 0.75 * (1 - Math.exp(-Math.max(0, vel) / 90)) + 0.35 * tope(esfuerzo, 0, 1);
/** Qué tanto se ve la estela: nada a velocidad normal, entera desde unos 1.000 km/h. */
export const estelaDe = (vel: number) => { const k = tope((vel - 90) / 190, 0, 1); return k * k * (3 - 2 * k); };

const ABRE = 18, MAXIMO = 105;
/** Campo visual volando: parte del elegido y se abre con la velocidad, hasta 18° más. */
export const campoVolando = (base: number, vel: number) => Math.min(Math.max(base, MAXIMO), base + ABRE * (1 - Math.exp(-Math.max(0, vel - 25) / 110)));
