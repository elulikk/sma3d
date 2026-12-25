/**
 * Todo lo que se arma sobre la marcha (cuadrados, árboles, casas, texturas, sombreadores) pasa por acá: una sola cola, con unos pocos ms
 * por cuadro y lo más cercano primero. Sin three.js ni página: se prueba sola.
 */
interface Tarea { d: () => number; hacer: () => void; n: number }

export class Cola {
  private tareas: Tarea[] = []; private fin = Infinity; private n = 0; private hizo = false;
  /** Mientras tapa la pantalla de carga: no hay imagen que cuidar, y conviene ir de a pedazos grandes. */
  cargando = false;
  constructor(private ahora = () => performance.now()) {}

  /** Anota un trabajo. `d`: metros hasta el que mira, o su lugar en la fila (menos, antes). La promesa trae lo que devuelve `fn`. */
  hacer<T>(d: number | (() => number), fn: () => T): Promise<T> {
    return new Promise((bien, mal) => {
      this.tareas.push({ d: typeof d === 'number' ? () => d : d, n: this.n++, hacer: () => { try { bien(fn()); } catch (e) { mal(e); } } });
    });
  }
  get faltan() { return this.tareas.length; }

  /** Empieza el tiempo de este cuadro. */
  empezar(ms: number) { this.fin = this.ahora() + ms; this.hizo = false; }
  /** Ms que quedan en este cuadro, para el que trabaja de a pedacitos por su cuenta (pasto, arbustos): `normal` es lo que gasta como mucho jugando. */
  resto(normal: number) { return this.cargando ? 25 : Math.max(0.1, Math.min(normal, this.fin - this.ahora())); }
  /** Si a alguien le toca hacer algo más en este cuadro. El primero siempre puede, así nadie espera para siempre. */
  turno() { if (this.hizo && this.ahora() >= this.fin) return false; this.hizo = true; return true; }
  /** Hace lo anotado, lo más cercano primero, hasta que se acaba el tiempo. */
  correr() {
    while (this.tareas.length && this.turno()) {
      let k = 0, mejor = Infinity; this.tareas.forEach((t, i) => { const d = t.d(); if (d < mejor) { mejor = d; k = i; } });
      this.tareas.splice(k, 1)[0].hacer();
    }
  }
}
export const cola = new Cola();

const canal = typeof MessageChannel === 'undefined' ? undefined : new MessageChannel(), esperan: (() => void)[] = [];
if (canal) canal.port1.onmessage = () => esperan.shift()?.();
/** Suelta el hilo un instante para que el navegador pinte y atienda. No usa cuadros ni relojes: con la pestaña tapada esos casi se detienen. */
export const respirar = () => new Promise<void>((r) => { if (canal) { esperan.push(r); canal.port2.postMessage(0); } else setTimeout(r); });

/** Lo que se está bajando o armando y conviene esperar antes de entrar. */
class Pedidos {
  private vivos = new Set<Promise<unknown>>(); total = 0;
  seguir<P extends Promise<unknown>>(p: P): P { this.vivos.add(p); this.total++; const fin = () => { this.vivos.delete(p); }; p.then(fin, fin); return p; }
  get faltan() { return this.vivos.size; }
}
export const pedidos = new Pedidos();

/** `fetch` que no se cuelga: si pasan `quieto` ms sin que llegue nada, corta y prueba de nuevo. `alLlegar` recibe los bytes que van; al reintentar vuelve a 0. */
export async function traer(url: string, { veces = 3, quieto = 10000, alLlegar = (_: number) => {}, cache = 'default' as RequestCache } = {}): Promise<Blob> {
  for (let v = 1; ; v++) {
    const corte = new AbortController(); let reloj = setTimeout(() => corte.abort(), quieto); alLlegar(0);
    try {
      const r = await fetch(url, { signal: corte.signal, cache }); if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`);
      const partes: BlobPart[] = [], l = r.body.getReader(); let n = 0;
      for (;;) {
        const { done, value } = await l.read(); clearTimeout(reloj);
        if (done) return new Blob(partes, { type: r.headers.get('content-type') ?? '' });
        partes.push(value); alLlegar(n += value.length); reloj = setTimeout(() => corte.abort(), quieto);
      }
    } catch (e) {
      clearTimeout(reloj); if (v >= veces) throw e;
      await new Promise((r) => setTimeout(r, 400 * v));
    }
  }
}
