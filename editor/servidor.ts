import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { VACIAS, validar, type Ediciones } from '../app/src/ediciones';

/*
 * Lo único que el editor puede escribir en la compu: el archivo de ediciones. Antes de pisarlo deja una copia, y si alguien lo cambió desde que se
 * abrió, no lo pisa. Va enganchado al servidor de Vite del editor, que escucha solo en 127.0.0.1.
 */
const COPIAS = 40, TOPE = 8e6;
export const huella = (texto: string) => createHash('sha256').update(texto).digest('hex').slice(0, 16);
/** Una línea por cambio: así se leen las diferencias en git. */
export function escribir(e: Ediciones): string {
  const lista = (l: string[], a: string, b: string) => (l.length ? `${a}\n${l.map((x) => `    ${x}`).join(',\n')}\n  ${b}` : a + b);
  return `{\n  "formato": 1,\n  "edificios": ${lista(Object.entries(e.edificios).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`), '{', '}')},\n  "cosas": ${lista(e.cosas.map((c) => JSON.stringify(c)), '[', ']')}\n}\n`;
}

export class Archivo {
  constructor(private ruta: string, private respaldos: string) {}
  leer(): { ediciones: Ediciones; huella: string } {
    if (!existsSync(this.ruta)) return { ediciones: VACIAS, huella: '' };
    const t = readFileSync(this.ruta, 'utf-8'); return { ediciones: validar(JSON.parse(t)), huella: huella(t) };
  }
  /** `base`: la huella de lo que se abrió. Devuelve la nueva, o null si en el disco hay otra cosa. */
  guardar(nuevas: unknown, base: string): string | null {
    const e = validar(nuevas), hay = existsSync(this.ruta) ? readFileSync(this.ruta, 'utf-8') : null, texto = escribir(e);
    if ((hay === null ? '' : huella(hay)) !== base) return null;
    if (hay !== null && hay !== texto) {
      mkdirSync(this.respaldos, { recursive: true });
      copyFileSync(this.ruta, join(this.respaldos, `ediciones-${new Date().toISOString().replace(/[:.]/g, '-')}.json`));
      const viejas = readdirSync(this.respaldos).filter((f) => /^ediciones-[\dTZ-]+\.json$/.test(f)).sort().slice(0, -COPIAS); for (const f of viejas) unlinkSync(join(this.respaldos, f));
    }
    writeFileSync(`${this.ruta}.nuevo`, texto); renameSync(`${this.ruta}.nuevo`, this.ruta); // nunca queda a medio escribir
    return huella(texto);
  }
}

/** Atiende /api/ediciones. `alPedir` avisa que hay alguien usando el editor. */
export function atender(archivo: Archivo, alPedir = () => {}, carpeta = '') {
  return async (q: IncomingMessage, r: ServerResponse, seguir: () => void) => {
    alPedir();
    const url = q.url?.split('?')[0]; if (!url?.startsWith('/api/')) return seguir();
    const decir = (estado: number, x: unknown) => { r.statusCode = estado; r.setHeader('content-type', 'application/json; charset=utf-8'); r.setHeader('cache-control', 'no-store'); r.end(JSON.stringify(x)); };
    const host = q.headers.host ?? ''; if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return decir(403, { error: 'solo desde esta compu' });
    try {
      if (url === '/api/quien') return decir(200, { app: 'sma3d-editor', carpeta: huella(carpeta.toLowerCase()) });
      if (url !== '/api/ediciones') return decir(404, { error: 'no existe' });
      if (q.method === 'GET') return decir(200, archivo.leer());
      if (q.method !== 'PUT') return decir(405, { error: 'no se puede' });
      if (q.headers.origin !== `http://${host}` || !q.headers['content-type']?.startsWith('application/json')) return decir(403, { error: 'solo desde el editor' }); // que otra página abierta no pueda escribir
      const partes: Buffer[] = []; let n = 0; for await (const p of q) { n += (p as Buffer).length; if (n > TOPE) return decir(413, { error: 'demasiado grande' }); partes.push(p as Buffer); }
      const { base, ediciones } = JSON.parse(Buffer.concat(partes).toString('utf-8')), h = archivo.guardar(ediciones, base);
      return h === null ? decir(409, { error: 'el archivo cambió en el disco desde que se abrió' }) : decir(200, { huella: h });
    } catch (e) { return decir(400, { error: e instanceof Error ? e.message : String(e) }); }
  };
}
