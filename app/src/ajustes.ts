/**
 * Ajustes gráficos: valores, preajustes y guardado. No sabe nada de three.js ni de la página.
 * Para sumar uno: agregarlo a `Valores`, a los preajustes y a `CONTROLES`, y que el módulo que lo usa llame a `ajustes.registrar(clave, fn)`.
 * Hasta que alguien lo registra, el panel no lo muestra.
 */
export interface Valores {
  /** Parte de los píxeles de la pantalla que se dibujan, 0 a 1. */ resolucion: number;
  /** Lado del mapa de sombras en píxeles, 0 = apagadas. */ sombras: number;
  /** Metros a la redonda con sombras. */ alcanceSombras: number;
  /** Metros con edificios completos. */ edificios: number;
  /** Alcance de los árboles: 1 = modelos hasta 260 m y copas hasta 2.200. */ arboles: number;
  /** Cantidad de pasto, 0 a 1. */ pasto: number;
  /** Cantidad de arbustos, yuyos y piedras, 0 a 1. */ arbustos: number;
  /** Relieve en paredes y pisos (mapas de normales). */ relieve: boolean;
  /** Agua del arroyo. */ agua: 'baja' | 'alta';
  /** Campo visual vertical, en grados. */ campo: number;
  /** Nombres de cerros y barrios. */ nombres: boolean;
  /** Contador de cuadros por segundo. */ cuadros: boolean;
}
export type Clave = keyof Valores;
export type Preajuste = 'baja' | 'media' | 'alta' | 'automatica' | 'propia';
type Calidad = Omit<Valores, 'campo' | 'nombres' | 'cuadros'>;

const PREAJUSTES: Record<'baja' | 'media' | 'alta', Calidad> = {
  baja: { resolucion: 0.65, sombras: 0, alcanceSombras: 120, edificios: 160, arboles: 0.4, pasto: 0, arbustos: 0, relieve: false, agua: 'baja' },
  media: { resolucion: 0.85, sombras: 2048, alcanceSombras: 200, edificios: 240, arboles: 0.6, pasto: 0.5, arbustos: 0.5, relieve: true, agua: 'baja' },
  alta: { resolucion: 1, sombras: 4096, alcanceSombras: 260, edificios: 360, arboles: 1, pasto: 1, arbustos: 1, relieve: true, agua: 'alta' },
};
const PERSONALES = { campo: 68, nombres: true, cuadros: false };

/** Lo que fija cada preajuste. En automática la resolución es la de partida: después la maneja el `Regulador`. */
export const calidadDe = (p: Exclude<Preajuste, 'propia'>, tactil: boolean): Calidad =>
  p === 'automatica' ? { ...PREAJUSTES[tactil ? 'media' : 'alta'], resolucion: 1 } : { ...PREAJUSTES[p] };

export type Control = { clave: Clave; grupo: string; nombre: string; ayuda?: string } & (
  | { tipo: 'opciones'; opciones: [valor: string | number, nombre: string][] }
  | { tipo: 'rango'; min: number; max: number; paso: number; decir: (v: number) => string }
  | { tipo: 'si' });
const metros = (v: number) => `${Math.round(v)} m`, porciento = (v: number) => `${Math.round(v * 100)} %`;
export const CONTROLES: Control[] = [
  { clave: 'resolucion', grupo: 'Imagen', nombre: 'Resolución', ayuda: 'Lo que más alivia a la placa de video', tipo: 'rango', min: 0.4, max: 1, paso: 0.05, decir: porciento },
  { clave: 'sombras', grupo: 'Imagen', nombre: 'Sombras', tipo: 'opciones', opciones: [[0, 'No'], [1024, 'Suaves'], [2048, 'Medias'], [4096, 'Nítidas']] },
  { clave: 'alcanceSombras', grupo: 'Imagen', nombre: 'Alcance de las sombras', ayuda: 'Más lejos, menos nítidas', tipo: 'rango', min: 80, max: 400, paso: 20, decir: metros },
  { clave: 'relieve', grupo: 'Imagen', nombre: 'Relieve en paredes y pisos', tipo: 'si' },
  { clave: 'agua', grupo: 'Imagen', nombre: 'Agua del arroyo', tipo: 'opciones', opciones: [['baja', 'Simple'], ['alta', 'Detallada']] },
  { clave: 'edificios', grupo: 'Distancia', nombre: 'Edificios con detalle', ayuda: 'Los demás se ven como volúmenes', tipo: 'rango', min: 120, max: 600, paso: 20, decir: metros },
  { clave: 'arboles', grupo: 'Distancia', nombre: 'Árboles', tipo: 'rango', min: 0.3, max: 1.6, paso: 0.1, decir: (v) => metros(v * 2200) },
  { clave: 'pasto', grupo: 'Distancia', nombre: 'Pasto', tipo: 'rango', min: 0, max: 1, paso: 0.1, decir: porciento },
  { clave: 'arbustos', grupo: 'Distancia', nombre: 'Arbustos, yuyos y piedras', tipo: 'rango', min: 0, max: 1, paso: 0.1, decir: porciento },
  { clave: 'campo', grupo: 'Pantalla', nombre: 'Campo visual', tipo: 'rango', min: 50, max: 95, paso: 1, decir: (v) => `${v}°` },
  { clave: 'nombres', grupo: 'Pantalla', nombre: 'Nombres de cerros y barrios', tipo: 'si' },
  { clave: 'cuadros', grupo: 'Pantalla', nombre: 'Contador de cuadros', tipo: 'si' },
];

/** El valor si sirve para ese control (los números, dentro de los límites); si no, undefined. */
export function limpio(c: Control, v: unknown): Valores[Clave] | undefined {
  if (c.tipo === 'si') return typeof v === 'boolean' ? v : undefined;
  if (c.tipo === 'opciones') return c.opciones.find(([o]) => o === v)?.[0] as Valores[Clave];
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(c.max, Math.max(c.min, v)) : undefined;
}

type Almacen = Pick<Storage, 'getItem' | 'setItem'>;
const GUARDADO = 'sma3d.ajustes';

export class Ajustes {
  preajuste: Preajuste = 'automatica';
  private v: Valores;
  private oyentes = new Set<(v: Readonly<Valores>, cambiadas: Clave[]) => void>();
  private registradas = new Set<Clave>();
  /** Avisa cuando un módulo registra una clave: el panel tiene un control más para mostrar. */
  alRegistrar: () => void = () => {};

  /** `almacen` puede faltar o fallar (navegación privada, cuota): se sigue igual, sin guardar. */
  constructor(private almacen: Almacen | undefined, private tactil: boolean) {
    this.v = { ...calidadDe('automatica', tactil), ...PERSONALES };
    try {
      const g = JSON.parse(almacen?.getItem(GUARDADO) ?? 'null');
      if (!g || typeof g !== 'object') return;
      for (const c of CONTROLES) { const v = limpio(c, g.valores?.[c.clave]); if (v !== undefined) Object.assign(this.v, { [c.clave]: v }); }
      if (g.preajuste === 'propia') this.preajuste = 'propia';
      else { // un preajuste vale por su nombre: si en otra versión cambian sus números, se toman los nuevos
        const p = (['baja', 'media', 'alta'] as const).find((n) => n === g.preajuste) ?? 'automatica';
        this.preajuste = p; Object.assign(this.v, calidadDe(p, tactil));
      }
    } catch { /* guardado roto o sin permiso: quedan los de fábrica */ }
  }

  get valores(): Readonly<Valores> { return this.v; }

  /** Cambia un valor. Si es de calidad, el preajuste pasa a "propia". */
  poner<K extends Clave>(clave: K, valor: Valores[K]) {
    const v = limpio(CONTROLES.find((c) => c.clave === clave)!, valor) as Valores[K] | undefined;
    if (v === undefined || v === this.v[clave]) return;
    if (!(clave in PERSONALES)) this.preajuste = 'propia';
    this.v = { ...this.v, [clave]: v }; this.avisar([clave]);
  }
  elegir(p: Exclude<Preajuste, 'propia'>) {
    const antes = this.v; this.preajuste = p; this.v = { ...antes, ...calidadDe(p, this.tactil) };
    this.avisar((Object.keys(this.v) as Clave[]).filter((k) => antes[k] !== this.v[k]));
  }

  /** Llama a `fn` después de cada cambio, con todos los valores y qué claves cambiaron. Devuelve cómo dejar de escuchar. */
  alCambiar(fn: (v: Readonly<Valores>, cambiadas: Clave[]) => void): () => void { this.oyentes.add(fn); return () => { this.oyentes.delete(fn); }; }

  /** Un módulo se hace cargo de una clave: recibe el valor ya mismo y cada vez que cambie, y el control aparece en el panel. */
  registrar<K extends Clave>(clave: K, fn: (valor: Valores[K]) => void): () => void {
    this.registradas.add(clave); fn(this.v[clave]); this.alRegistrar();
    return this.alCambiar((v, c) => { if (c.includes(clave)) fn(v[clave]); });
  }
  visibles(): Control[] { return CONTROLES.filter((c) => this.registradas.has(c.clave)); }

  private avisar(cambiadas: Clave[]) {
    try { this.almacen?.setItem(GUARDADO, JSON.stringify({ preajuste: this.preajuste, valores: this.v })); } catch { /* no se pudo guardar: vale por esta vez */ }
    for (const fn of [...this.oyentes]) fn(this.v, cambiadas);
  }
}

const ESCALONES = [0.5, 0.6, 0.7, 0.85, 1];
const VENTANA = 1500, LENTO = 23, BIEN = 18.5; // ms: tanda que se mide junta; por encima se baja (menos de 43 cuadros), por debajo se puede subir
const ESPERA = 8000, ESPERA_MAX = 300000, ASIENTO = 400;

/**
 * Resolución automática. El navegador no dice cuánto margen queda, así que para subir hay que probar:
 * si una subida no se sostiene, la próxima prueba espera el doble. Entre BIEN y LENTO no se toca nada.
 * Si bajar no ayuda (el freno es el procesador, o el equipo está topeado a 30), vuelve adonde estaba y espera.
 */
export class Regulador {
  private i = ESCALONES.length - 1;
  private tanda: number[] = []; private suma = 0;
  private bien = 0; private espera = ESPERA; private desdeSubida = Infinity;
  private base: { i: number; ms: number } | null = null; private descanso = 0; private pausa = 60000; private asiento = ASIENTO;
  get escala() { return ESCALONES[this.i]; }

  /** Una vez por cuadro, con los ms desde el anterior. Devuelve true si cambió la escala. */
  cuadro(ms: number): boolean {
    if (ms > 250) { this.tanda = []; this.suma = 0; return false; } // pestaña tapada o un tirón de carga: no cuenta
    if (this.asiento > 0) { this.asiento -= ms; return false; } // justo después de un cambio
    this.tanda.push(ms); this.suma += ms; this.desdeSubida += ms; this.descanso -= ms;
    if (this.suma < VENTANA) return false;
    const m = this.tanda.sort((a, b) => a - b)[this.tanda.length >> 1], paso = this.suma, antes = this.i; this.tanda = []; this.suma = 0;
    if (m > LENTO) this.lento(m);
    else {
      this.base = null;
      if (m > BIEN) this.bien = 0;
      else if ((this.bien += paso) >= this.espera && this.i < ESCALONES.length - 1) { this.i++; this.bien = 0; this.desdeSubida = 0; }
    }
    if (this.i !== antes) this.asiento = ASIENTO;
    return this.i !== antes;
  }
  private lento(m: number) {
    this.bien = 0;
    if (this.descanso > 0) return;
    if (this.desdeSubida < 12000) { this.espera = Math.min(ESPERA_MAX, this.espera * 2); this.desdeSubida = Infinity; }
    this.base ??= { i: this.i, ms: m };
    if (this.base.i - this.i >= 2 || (this.i === 0 && this.base.i > 0)) {
      if (m > this.base.ms * 0.9) { this.i = this.base.i; this.base = null; this.descanso = this.pausa; this.pausa = Math.min(ESPERA_MAX, this.pausa * 2); return; }
      this.base = { i: this.i, ms: m };
    }
    if (this.i > 0) this.i--;
  }
}

const enNavegador = typeof window !== 'undefined';
const almacen = () => { try { return enNavegador ? window.localStorage : undefined; } catch { return undefined; } };
/** Los ajustes de la app, compartidos por todos los módulos. */
export const ajustes = new Ajustes(almacen(), enNavegador && matchMedia('(pointer:coarse)').matches);
