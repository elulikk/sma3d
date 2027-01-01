/**
 * El sonido del lugar: pájaros de día, grillos de noche, viento en la altura, el agua del lago y de los arroyos, la lluvia y el murmullo del centro.
 * Son grabaciones CC0 en vueltas sin fin (herramientas/sonidos.py); cada una se baja recién cuando le toca sonar, y sube y baja de a poco.
 */
export const CAPAS = ['pajaros', 'grillos', 'viento', 'lago', 'arroyo', 'lluvia', 'pueblo'] as const;
export type Capa = (typeof CAPAS)[number];
export type Mezcla = Record<Capa, number>;

export interface Donde {
  /** Altura del sol en grados. */ sol: number;
  /** Metros sobre el piso, y del piso sobre el mar. */ alto: number; msnm: number;
  /** m/s. */ vel: number;
  /** Cuánto llueve, 0 a 1. */ lluvia: number;
  /** Fuerza del viento: 1 = lo normal. */ viento: number;
  /** Metros hasta el lago y hasta el arroyo más cercano. */ lago: number; arroyo: number;
  /** Metros hasta la plaza San Martín. */ centro: number;
  /** Adentro del auto: lo de afuera llega apagado. */ enAuto: boolean;
}

const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Cuánto suena cada cosa, de 0 a 1. */
export function mezcla(d: Donde): Mezcla {
  const dia = suave(-4, 6, d.sol), noche = 1 - suave(-9, -2, d.sol), abajo = 1 - suave(15, 140, d.alto), pueblo = 1 - suave(150, 750, d.centro), seco = 1 - suave(0.02, 0.5, d.lluvia);
  const adentro = d.enAuto ? 0.5 : 1;
  const altura = Math.max(suave(30, 300, d.alto), suave(900, 1500, d.msnm) * 0.8), rapido = suave(12, 120, d.vel) * (d.enAuto ? 0.3 : 1);
  return {
    pajaros: dia * abajo * seco * (1 - 0.45 * pueblo) * adentro,
    grillos: noche * abajo * seco * (1 - 0.6 * pueblo) * (1 - suave(900, 1300, d.msnm)) * 0.7 * adentro,
    viento: Math.min(1, (0.06 * Math.min(2, d.viento) + altura * 0.75 * (0.5 + 0.5 * Math.min(1.5, d.viento)) + rapido * 0.7) * adentro),
    lago: (1 - suave(8, 140, d.lago)) * (1 - suave(20, 200, d.alto)) * adentro,
    arroyo: (1 - suave(4, 45, d.arroyo)) * (1 - suave(8, 70, d.alto)) * adentro,
    lluvia: suave(0, 0.8, d.lluvia) * (1 - suave(200, 700, d.alto)) * (d.enAuto ? 0.7 : 1),
    pueblo: pueblo * abajo * (0.25 + 0.75 * suave(-10, 4, d.sol)) * (1 - 0.5 * d.lluvia) * adentro,
  };
}

/** Metros hasta el agua, mirando en ocho rumbos a distancias cada vez mayores. */
export function distanciaAlAgua(x: number, z: number, hay: (x: number, z: number) => boolean): number {
  if (hay(x, z)) return 0;
  for (const r of [12, 30, 55, 90, 140]) for (let i = 0; i < 8; i++) if (hay(x + Math.cos((i * Math.PI) / 4) * r, z + Math.sin((i * Math.PI) / 4) * r)) return r;
  return Infinity;
}
/** Metros hasta el arroyo más cercano. `e`: de a siete por estación, con las dos orillas en (este, norte): ver arroyo.ts. */
export function distanciaAlArroyo(x: number, z: number, cauces: { e: number[] }[]): number {
  let cerca = Infinity;
  for (const { e } of cauces) for (let i = 0; i < e.length; i += 35) cerca = Math.min(cerca, (x - (e[i] + e[i + 2]) / 2) ** 2 + (z + (e[i + 1] + e[i + 3]) / 2) ** 2);
  return Math.sqrt(cerca);
}

/** El volumen de cada capa con la mezcla a pleno: las grabaciones vienen todas a la misma sonoridad. */
const FUERZA: Mezcla = { pajaros: 0.55, grillos: 0.4, viento: 0.9, lago: 0.85, arroyo: 0.75, lluvia: 0.9, pueblo: 0.55 };
/** Segundos de más que trae cada archivo en las dos puntas, para que la vuelta no se note aunque el MP3 corra el comienzo. */
export const MARGEN = 0.5;

export class SonidoAmbiente {
  /** 0 = apagado. */ volumen = 0.5;
  private c?: AudioContext; private sale?: GainNode;
  private capas: Partial<Record<Capa, GainNode | 'pidiendo'>> = {};
  constructor(private ruta: (capa: Capa) => string) {}

  /** Desde un clic o una tecla: antes, el navegador no deja sonar. */
  abrir() {
    if (!this.volumen || document.hidden) return; if (this.c) { if (this.c.state === 'suspended') void this.c.resume(); return; }
    try { const c = (this.c = new AudioContext()); this.sale = c.createGain(); this.sale.gain.value = 0; this.sale.connect(c.destination); } catch { this.c = undefined; }
  }
  /** Con la pestaña tapada no suena nada. */
  pausar() { void this.c?.suspend(); }

  paso(m: Mezcla) {
    const { c, sale } = this; if (!c || !sale || c.state !== 'running') return;
    sale.gain.setTargetAtTime(this.volumen * 0.8, c.currentTime, 0.15);
    for (const capa of CAPAS) {
      const g = this.capas[capa];
      if (g === undefined) { if (this.volumen && m[capa] > 0.02) void this.traer(capa); }
      else if (g !== 'pidiendo') g.gain.setTargetAtTime(m[capa] * FUERZA[capa], c.currentTime, 1.2);
    }
  }

  private async traer(capa: Capa) {
    const c = this.c!; this.capas[capa] = 'pidiendo';
    try {
      const r = await fetch(this.ruta(capa)); if (!r.ok) throw new Error(`${r.status}`);
      const b = await c.decodeAudioData(await r.arrayBuffer()), s = c.createBufferSource(), g = c.createGain();
      s.buffer = b; s.loop = true; s.loopStart = MARGEN; s.loopEnd = b.duration - MARGEN; g.gain.value = 0; s.connect(g).connect(this.sale!); s.start(0, MARGEN + Math.random() * (b.duration - 2 * MARGEN));
      this.capas[capa] = g;
    } catch (e) { console.warn('ambiente', capa, e); setTimeout(() => delete this.capas[capa], 30000); } // sin señal: se prueba más tarde
  }
}
