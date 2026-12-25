import * as T from 'three';
import { Pintor, type DatosCalles, type Hoja, type Tablero } from './calles';
import { cola } from './cola';
import type { Mundo } from './relieve';
import type { DatosRutas } from './rutasDatos';
export { TIERRA, huellas, parches } from './calles';

/** Pide una hoja pintada. Va en un hilo aparte; si el navegador no puede, se pinta acá mismo, como antes. */
class Imprenta {
  private hilo?: Worker; private pintor?: Pintor; private n = 0; private esperan = new Map<number, { h: Hoja; bien: (i: TexImageSource) => void }>();
  /** Otras calles: lo que se pida desde ahora sale con ellas. */
  cambiar(datos: DatosCalles) { this.datos = datos; this.pintor = undefined; this.hilo?.postMessage({ datos }); }
  constructor(private datos: DatosCalles) {
    try {
      if (typeof OffscreenCanvas === 'undefined') return;
      this.hilo = new Worker(new URL('./calles.worker.ts', import.meta.url), { type: 'module' });
      this.hilo.onmessage = ({ data }) => { this.esperan.get(data.n)?.bien(data.i); this.esperan.delete(data.n); };
      this.hilo.onerror = (e) => { console.warn('calles', e.message); this.hilo?.terminate(); this.hilo = undefined; for (const { h, bien } of this.esperan.values()) bien(this.aca(h)); this.esperan.clear(); };
      this.hilo.postMessage({ datos });
    } catch (e) { console.warn('calles', e); this.hilo = undefined; }
  }
  pedir(h: Hoja): Promise<TexImageSource> {
    if (!this.hilo) return Promise.resolve(this.aca(h));
    return new Promise((bien) => { this.esperan.set(++this.n, { h, bien }); this.hilo!.postMessage({ hoja: h, n: this.n }); });
  }
  private aca(h: Hoja) {
    const l = document.createElement('canvas'); l.width = l.height = h.px;
    (this.pintor ??= new Pintor(this.datos)).pintar(l.getContext('2d', { alpha: false })!, h); return l;
  }
}

/** Un pedazo de mapa pintado que acompaña al jugador. Mientras se pinta el que sigue vale el anterior, que sobra para los dos lados. */
class Ventana {
  readonly textura = new T.Texture<any>();
  readonly caja = new T.Vector3(0, 0, 1); // esquina noroeste (x, z) y lado
  private cx = NaN; private cz = NaN; private ocupada = false;
  private vacia = true;
  /** Se pidió y todavía no hay nada para mostrar. */
  get falta() { return this.vacia && this.ocupada; }
  /** Se está pintando de nuevo. */
  get pinta() { return this.ocupada; }
  private vieja = false; private donde: [number, number] | null = null;
  /** Cambiaron las calles: se pinta otra vez donde está. */
  repintar() { if (!this.donde) return; if (this.ocupada) { this.vieja = true; return; } this.cx = NaN; this.centrar(...this.donde); }
  constructor(private imprenta: Imprenta, private lado: number, private px: number, private minPx: number, aniso: number, private fina = false) {
    this.textura.flipY = false; this.textura.anisotropy = aniso;
  }
  centrar(x: number, z: number) {
    this.donde = [x, z]; if (this.ocupada || Math.max(Math.abs(x - this.cx), Math.abs(z - this.cz)) < this.lado * 0.15) return;
    this.cx = x; this.cz = z; this.ocupada = true;
    const { lado, px, minPx, fina } = this, ox = x - lado / 2, oz = z - lado / 2;
    void this.imprenta.pedir({ ox, oz, lado, px, minPx, fina }).then((i) => cola.hacer(-1, () => {
      const antes = this.textura.image; this.textura.image = i; this.textura.needsUpdate = true; this.caja.set(ox, oz, lado);
      this.vacia = this.ocupada = false; if (this.vieja) { this.vieja = false; this.repintar(); } if (typeof ImageBitmap !== 'undefined' && antes instanceof ImageBitmap) antes.close();
    }));
  }
}

export class Vias {
  readonly lejos: Ventana; readonly medio: Ventana; readonly cerca: Ventana;
  constructor(m: Mundo, asfalto: number[][][], hormigon: number[][], cauces: number[][][], aniso: number, tableros: Tablero[] = [], rutas?: DatosRutas) {
    const imprenta = this.imprenta = new Imprenta(this.datos = { vias: m.vias, rios: m.rios, asfalto, hormigon, cauces, tableros, rutas });
    const lado = (m.n - 1) * m.paso;
    this.lejos = new Ventana(imprenta, lado, 4096, 1, aniso);
    this.lejos.centrar(m.x0 + lado / 2, -m.y1 + lado / 2);
    this.medio = new Ventana(imprenta, 4000, 2048, 1, aniso);
    this.cerca = new Ventana(imprenta, 520, 2048, 1, aniso, true);
  }
  private imprenta: Imprenta; private datos: DatosCalles;
  /** Pinta otras calles y otros tableros (editor). */
  cambiar(vias: Mundo['vias'], tableros: Tablero[], hormigon = this.datos.hormigon, rutas = this.datos.rutas, agua: Partial<Pick<DatosCalles, 'rios' | 'cauces'>> = {}) { this.imprenta.cambiar(this.datos = { ...this.datos, vias, tableros, hormigon, rutas, ...agua }); for (const v of [this.cerca, this.medio, this.lejos]) v.repintar(); }
  /** Cuántas se están pintando de nuevo. */
  get pintando() { return +this.lejos.pinta + +this.medio.pinta + +this.cerca.pinta; }
  /** Cuántas no tienen nada que mostrar todavía. */
  get faltan() { return +this.lejos.falta + +this.medio.falta + +this.cerca.falta; }
  seguir(x: number, z: number, sobreSuelo: number) {
    if (sobreSuelo < 2500) this.medio.centrar(x, z);
    if (sobreSuelo < 260) this.cerca.centrar(x, z);
  }
}
