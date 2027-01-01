import { createHash, randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { Actualizaciones } from './actualizaciones';
import type { Publicador } from './publicar';
import { resumir } from './resumir';
import { VACIAS, validar, type Ediciones } from '../app/src/ediciones';

/*
 * Lo único que el editor puede escribir en la compu: el archivo de ediciones. Antes de pisarlo deja una copia, y si alguien lo cambió desde que se
 * abrió, no lo pisa. Va enganchado al servidor de Vite del editor, que escucha solo en 127.0.0.1.
 */
const COPIAS = 40, TOPE = 8e6;
export const huella = (texto: string) => createHash('sha256').update(texto).digest('hex').slice(0, 16);
/** Si algo tiene un borde movido de un solo lado. */
const deUnLado = (e: Ediciones) => Object.values(e.calles ?? {}).some((c) => c.veredaIzq !== undefined || c.veredaDer !== undefined || c.corre !== undefined || c.nodos?.some((n) => n.corre !== undefined)) || Object.values(e.cauces ?? {}).some((c) => c.nodos.some((n) => n.lados)) || [...(e.caminos ?? []), ...(e.arroyos ?? [])].some((c) => c.puntos.some((p) => p.length > 3));
/** Una línea por cambio: así se leen las diferencias en git. */
export function escribir(e: Ediciones): string {
  const lista = (l: string[], a: string, b: string) => (l.length ? `${a}\n${l.map((x) => `    ${x}`).join(',\n')}\n  ${b}` : a + b);
  const { cercos = [], casas = [], caminos = [], pegados = [], veredas = {}, calles = {}, cauces = {}, arroyos = [], marcas = [], carteles = [], inicio, recogibles } = e, tramos = Object.entries(cauces), pisos = Object.entries(veredas), cuadras = Object.entries(calles), mudado = Object.values(e.edificios).some(({ cambios: c }) => c.lugar || c.fuera); // 2: tiene cercos; 3: casas; 4: edificios movidos o borrados; 5: duplicados; 6: caminos; 7: cosas pegadas a las paredes; 8: baldosas; 9: calles; 10: arroyos; 11: calles que cambian de ancho a lo largo; 12: punto de inicio; 13: marcas de la calle; 14: carteles de esquina; 15: calles con otra vereda; 16: bordes de un lado; 17: pickups. Así un editor viejo, que no los conoce, no abre el archivo en vez de borrarlos al guardar
  return `{\n  "formato": ${recogibles ? 17 : deUnLado(e) ? 16 : cuadras.some(([, c]) => c.vereda !== undefined) ? 15 : carteles.length ? 14 : marcas.length ? 13 : inicio ? 12 : cuadras.some(([, c]) => c.nodos) ? 11 : tramos.length || arroyos.length ? 10 : cuadras.length ? 9 : pisos.length ? 8 : pegados.length ? 7 : caminos.length ? 6 : Object.values(e.edificios).some((q) => q.copia) ? 5 : mudado ? 4 : casas.length ? 3 : cercos.length ? 2 : 1},\n  "edificios": ${lista(Object.entries(e.edificios).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`), '{', '}')},\n  "cosas": ${lista(e.cosas.map((c) => JSON.stringify(c)), '[', ']')}${cercos.length ? `,\n  "cercos": ${lista(cercos.map((c) => JSON.stringify(c)), '[', ']')}` : ''}${casas.length ? `,\n  "casas": ${lista(casas.map((c) => JSON.stringify(c)), '[', ']')}` : ''}${caminos.length ? `,\n  "caminos": ${lista(caminos.map((c) => JSON.stringify(c)), '[', ']')}` : ''}${pegados.length ? `,\n  "pegados": ${lista(pegados.map((c) => JSON.stringify(c)), '[', ']')}` : ''}${pisos.length ? `,\n  "veredas": ${lista(pisos.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`), '{', '}')}` : ''}${cuadras.length ? `,\n  "calles": ${lista(cuadras.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`), '{', '}')}` : ''}${tramos.length ? `,\n  "cauces": ${lista(tramos.map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`), '{', '}')}` : ''}${arroyos.length ? `,\n  "arroyos": ${lista(arroyos.map((c) => JSON.stringify(c)), '[', ']')}` : ''}${marcas.length ? `,\n  "marcas": ${lista(marcas.map((c) => JSON.stringify(c)), '[', ']')}` : ''}${carteles.length ? `,\n  "carteles": ${lista(carteles.map((c) => JSON.stringify(c)), '[', ']')}` : ''}${inicio ? `,\n  "inicio": ${JSON.stringify(inicio)}` : ''}${recogibles ? `,\n  "recogibles": ${lista(recogibles.map((c) => JSON.stringify(c)), '[', ']')}` : ''}\n}\n`;
}

export class Archivo {
  constructor(private ruta: string, private respaldos: string) {}
  /** Lo guardado, tal cual está en el disco. */
  crudo() { return existsSync(this.ruta) ? readFileSync(this.ruta, 'utf-8') : null; }
  leer(): { ediciones: Ediciones; huella: string } {
    if (!existsSync(this.ruta)) return { ediciones: VACIAS, huella: '' };
    const t = readFileSync(this.ruta, 'utf-8'); return { ediciones: validar(JSON.parse(t)), huella: huella(t) };
  }
  /** Las copias que hay, de la más nueva a la más vieja. */
  copias() {
    return (existsSync(this.respaldos) ? readdirSync(this.respaldos) : []).filter((f) => RESPALDO.test(f)).sort().reverse().flatMap((nombre) => { const e = this.copia(nombre); return e ? [{ nombre, cuando: nombre.replace(RESPALDO, '$1T$2:$3:$4.$5'), tiene: resumir(VACIAS, e) }] : []; });
  }
  copia(nombre: string): Ediciones | null { if (!RESPALDO.test(nombre)) return null; try { return validar(JSON.parse(readFileSync(join(this.respaldos, nombre), 'utf-8'))); } catch { return null; } }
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

const RESPALDO = /^ediciones-(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3}Z)\.json$/;

/** Lo que hace falta además del archivo. `soloLeer`: se está revisando si esta versión arranca, y no puede guardar ni actualizar. */
export interface Servicio { alPedir?: () => void; carpeta?: string; version?: string; /** Por qué no se puede abrir el mapa, o vacío. */ mapa?: () => string; soloLeer?: boolean; actualizaciones?: Actualizaciones; publicador?: Publicador }
/** Atiende /api/. */
export function atender(archivo: Archivo, { alPedir = () => {}, carpeta = '', version = '', mapa = () => '', soloLeer = false, actualizaciones, publicador }: Servicio = {}) {
  const arranque = randomUUID(); // cambia cada vez que se abre: así la página sabe que ya contesta el nuevo
  return async (q: IncomingMessage, r: ServerResponse, seguir: () => void) => {
    alPedir();
    const url = q.url?.split('?')[0]; // el mapa puede ser una copia, pero los cambios son siempre los del proyecto: así el juego local los ve
    if (url === '/datos/ediciones.json' && (q.method === 'GET' || q.method === 'HEAD')) { const t = archivo.crudo(); if (t === null) return seguir(); r.statusCode = 200; r.setHeader('content-type', 'application/json; charset=utf-8'); r.setHeader('cache-control', 'no-store'); return void r.end(t); }
    if (!url?.startsWith('/api/')) return seguir();
    const decir = (estado: number, x: unknown) => { r.statusCode = estado; r.setHeader('content-type', 'application/json; charset=utf-8'); r.setHeader('cache-control', 'no-store'); r.end(JSON.stringify(x)); };
    const host = q.headers.host ?? ''; if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return decir(403, { error: 'solo desde esta compu' });
    try {
      if (url === '/api/quien') return decir(200, { app: 'sma3d-editor', carpeta: huella(carpeta.toLowerCase()), version, arranque, mapa: mapa() });
      const propia = q.headers.origin === `http://${host}` && !!q.headers['content-type']?.startsWith('application/json'); // que otra página abierta no pueda escribir ni actualizar
      if (url === '/api/actualizar' && q.method === 'GET') return actualizaciones ? decir(200, actualizaciones.estado()) : decir(404, { error: 'no existe' });
      const pide = url.match(/^\/api\/actualizar\/(buscar|empezar|cancelar|reiniciar|volver|copiar)$/)?.[1] as 'buscar' | undefined;
      if (pide && actualizaciones) {
        if (q.method !== 'POST') return decir(405, { error: 'no se puede' }); if (!propia) return decir(403, { error: 'solo desde el editor' });
        const r = await actualizaciones[pide](); return (r as unknown) === false ? decir(409, { ...actualizaciones.estado(), error: 'Ahora no se puede.' }) : decir(200, actualizaciones.estado()); // lo que venga en el pedido ni se lee
      }
      if (url.startsWith('/api/publicar') && publicador) {
        if (url === '/api/publicar' && q.method === 'GET') return decir(200, publicador.estado()); const que = url.slice(14); if (que !== 'mirar' && que !== 'empezar') return decir(404, { error: 'no existe' });
        if (q.method !== 'POST') return decir(405, { error: 'no se puede' }); if (!propia || soloLeer) return decir(403, { error: 'solo desde el editor' });
        let t = ''; for await (const p of q) if ((t += p).length > 1000) return decir(413, { error: 'demasiado grande' }); // solo trae el sello de lo que se confirmó: qué se sube y adónde no sale de la página
        if (que === 'mirar') void publicador.mirar(); else if (!publicador.empezar(JSON.parse(t).sello)) return decir(409, publicador.estado());
        return decir(200, publicador.estado());
      }
      if (url.startsWith('/api/respaldos') && q.method === 'GET') { const que = url.slice(15), x = que ? archivo.copia(que) : archivo.copias(); return x ? decir(200, x) : decir(404, { error: 'no existe' }); }
      if (url !== '/api/ediciones') return decir(404, { error: 'no existe' });
      if (q.method === 'GET') return decir(200, archivo.leer());
      if (q.method !== 'PUT') return decir(405, { error: 'no se puede' });
      if (!propia || soloLeer) return decir(403, { error: 'solo desde el editor' });
      const partes: Buffer[] = []; let n = 0; for await (const p of q) { n += (p as Buffer).length; if (n > TOPE) return decir(413, { error: 'demasiado grande' }); partes.push(p as Buffer); }
      const { base, ediciones } = JSON.parse(Buffer.concat(partes).toString('utf-8')), h = archivo.guardar(ediciones, base);
      return h === null ? decir(409, { error: 'el archivo cambió en el disco desde que se abrió' }) : decir(200, { huella: h });
    } catch (e) { return decir(400, { error: e instanceof Error ? e.message : String(e) }); }
  };
}
