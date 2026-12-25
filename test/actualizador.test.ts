import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, unlinkSync, writeFileSync, renameSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Actualizaciones } from '../editor/actualizaciones';
import { Cancelada, descartar, editorEn, esMayor, copiarMapa, instaladaEn, leerActual, mapaPara, preparar, primeraCopia, traer, type Publicada } from '../editor/actualizador';
import { carpetaDelMapa, revisarMapa, sinCopia } from '../editor/mapa';
import mapa from '../editor/mapa.json';
import { Archivo, atender } from '../editor/servidor';

/*
 * Un repositorio de mentira con un programa mínimo: git, carpetas, procesos y puertos son de verdad; Vite es un servidor de veinte renglones.
 * Todo pasa en una carpeta temporal.
 */
const raiz = resolve(import.meta.dirname, '..'), T = mkdtempSync(join(tmpdir(), 'sma-act-')), lento = 60000;
const VITE = `import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { createHash, randomUUID } from 'node:crypto'; import { join } from 'node:path';
const cfg = process.argv[process.argv.indexOf('--config') + 1], raiz = join(cfg, '../..'), proyecto = process.env.EDITOR_PROYECTO || raiz, id = randomUUID();
if (existsSync(join(raiz, 'editor/rota'))) { console.error('Error: esto no compila'); process.exit(1); }
if (existsSync(join(raiz, 'editor/rota-de-verdad')) && !process.env.EDITOR_REVISION) { console.error('Error: se cae al abrir'); process.exit(1); }
const version = JSON.parse(readFileSync(join(raiz, 'editor/cambios.json'), 'utf8'))[0].version, carpeta = createHash('sha256').update(proyecto.toLowerCase()).digest('hex').slice(0, 16);
createServer((q, r) => { const u = q.url.split('?')[0];
  if (u === '/fin') { r.end(); process.exit(0); }
  if (u === '/api/quien') return r.end(JSON.stringify({ app: 'sma3d-editor', carpeta, version, arranque: id, pid: process.pid, raiz, mira: process.env.EDITOR_MAPA || '', mapa: '' }));
  if (u === '/api/ediciones') return r.end(readFileSync(join(proyecto, 'app/public/datos/ediciones.json')));
  const f = join(raiz, 'app', u); if (!existsSync(f)) { r.statusCode = 500; return r.end('"message":"no existe ' + u + '"'); } r.end(readFileSync(f));
}).listen(Number(process.env.EDITOR_PUERTO), '127.0.0.1');`;
const EDICIONES = '{"formato":1,"edificios":{},"cosas":[{"id":"x","clase":"arbol","tipo":"pino","a":null,"de":[1,2]}]}\r\n';
const git = (d: string, ...a: string[]) => execFileSync('git', ['-C', d, '-c', 'user.name=Prueba', '-c', 'user.email=prueba@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', ...a], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const pon = (d: string, f: Record<string, string | Buffer>) => { for (const [k, v] of Object.entries(f)) { mkdirSync(join(d, k, '..'), { recursive: true }); writeFileSync(join(d, k), v); } };
const cambios = (v: string) => JSON.stringify([{ version: v, fecha: '2026-01-01', titulo: `La ${v}`, cambios: ['Algo'] }, { version: '0.1.0', fecha: '2025-01-01', titulo: 'Primera', cambios: ['Eso'] }]);
let n = 0, origen = '', proyecto = '', casa = '', antes = '';
function publicar(v: string, mas: Record<string, string | Buffer> = {}) { pon(origen, { 'editor/cambios.json': cambios(v), ...mas }); git(origen, 'add', '-A'); git(origen, 'commit', '-qm', v); }
/** Todo lo que no se puede tocar: la carpeta de trabajo con lo que tenga a medio hacer, la rama y el índice. */
const foto = () => { const h = createHash('sha256'); for (const f of readdirSync(proyecto, { recursive: true, encoding: 'utf-8' }).filter((f) => !/^(\.git|node_modules)([\\/]|$)/.test(f)).sort()) { h.update(f); try { h.update(readFileSync(join(proyecto, f))); } catch { /* carpeta */ } } h.update(readFileSync(join(proyecto, '.git/index'))); h.update(git(proyecto, 'rev-parse', 'HEAD') + git(proyecto, 'symbolic-ref', 'HEAD')); return h.digest('hex'); };
const publicada = async (): Promise<Publicada> => { await traer(proyecto); return (await editorEn(proyecto))!; };

// El lanzador y sus procesos son de Windows. En GitHub se corre en Linux, y ahí no pueden frenar que se publique el juego
describe.runIf(process.platform === 'win32')('en Windows', () => {
beforeEach(() => {
  const d = join(T, String(n++)); origen = join(d, 'origen'); proyecto = join(d, 'proyecto con espacios'); casa = join(d, 'casa ñ'); mkdirSync(origen, { recursive: true }); git(origen, 'init', '-q', '-b', 'main');
  const lock = JSON.stringify({ packages: { '': {}, 'node_modules/vite': { version: '1.0.0' } } });
  pon(origen, { '.gitignore': 'node_modules\n', 'package.json': '{"type":"module","version":"1.0.0"}', 'package-lock.json': lock, 'app/editor.html': 'hola', 'app/editor/main.ts': 'import { a } from "/src/a.ts";', 'app/src/a.ts': 'export const a = 1;', 'app/src/main.ts': 'import "/src/a.ts";', 'app/public/datos/ediciones.json': EDICIONES, 'app/public/datos/grande.bin': 'mapa', 'editor/vite.config.ts': '', 'editor/actualizador.ts': readFileSync(join(raiz, 'editor/actualizador.ts')), 'editor/abrir.mjs': readFileSync(join(raiz, 'editor/abrir.mjs')) });
  publicar('0.3.0'); execFileSync('git', ['clone', '-q', origen, proyecto], { stdio: 'ignore' });
  pon(proyecto, { 'node_modules/vite/bin/vite.js': VITE, 'node_modules/vite/package.json': '{"type":"module"}', 'node_modules/.package-lock.json': lock, 'app/src/a.ts': 'esto está a medio escribir', 'app/public/datos/ediciones.json': EDICIONES }); git(proyecto, 'add', 'app/src/a.ts'); antes = foto();
});
afterEach(() => { expect(readFileSync(join(proyecto, 'app/public/datos/ediciones.json'), 'utf-8')).toBe(EDICIONES); expect(foto()).toBe(antes); });
afterAll(() => rm(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

describe('preparar una versión', () => {
  it('compara versiones por número', () => { expect(esMayor('0.10.0', '0.9.9')).toBe(true); expect(esMayor('0.3.0', '0.3.0')).toBe(false); });
  it('arma la primera copia con lo que ya está en git, sin el mapa ni lo que está a medio hacer', async () => {
    expect(await primeraCopia(casa, proyecto)).toBe('0.3.0'); const v = join(casa, 'versiones/0.3.0'); expect(leerActual(casa)).toEqual({ actual: '0.3.0' }); expect(readFileSync(join(v, 'app/src/a.ts'), 'utf-8')).toBe('export const a = 1;'); expect(existsSync(join(v, 'app/public'))).toBe(false); expect(existsSync(join(v, '.indice'))).toBe(false);
  }, lento);
  it('actualiza, guarda la anterior y borra las más viejas', async () => {
    await primeraCopia(casa, proyecto); publicar('0.4.0'); const pasos = new Set<number>(); let avance = 0;
    await preparar({ casa, proyecto, publicada: await publicada(), enUso: '0.3.0', avisar: (p, a) => { pasos.add(p); expect(a).toBeGreaterThanOrEqual(avance); avance = a; } }); expect([...pasos]).toEqual([0, 1, 2, 3]); expect(avance).toBe(1); expect(leerActual(casa)).toEqual({ actual: '0.4.0', anterior: '0.3.0' });
    publicar('0.5.0'); await preparar({ casa, proyecto, publicada: await publicada(), enUso: '0.4.0' }); expect(leerActual(casa)).toEqual({ actual: '0.5.0', anterior: '0.4.0' }); expect(readdirSync(join(casa, 'versiones')).sort()).toEqual(['0.4.0', '0.5.0']);
    expect(existsSync(join(casa, 'versiones/0.4.0/node_modules/vite/bin/vite.js'))).toBe(true); expect(readdirSync(join(casa, 'dependencias'))).toHaveLength(1); // borrar la vieja no se lleva las dependencias de todas
  }, lento);
  it.each([['no compila', { 'editor/rota': '' }, /no arranca.*esto no compila/], ['le falta un archivo', { 'app/src/main.ts': 'import "/src/falta.ts";' }, /\/src\/falta\.ts/]])('si %s, no la instala', async (_, mas, dice) => {
    await primeraCopia(casa, proyecto); publicar('0.4.0', mas); await expect(preparar({ casa, proyecto, publicada: await publicada(), enUso: '0.3.0' })).rejects.toThrow(dice); expect(leerActual(casa)).toEqual({ actual: '0.3.0' }); expect(readdirSync(join(casa, 'versiones'))).toEqual(['0.3.0']); expect(existsSync(join(casa, 'preparando'))).toBe(false);
  }, lento);
  it('si cambiaron las dependencias, corre npm ci en la copia y no en el proyecto', async () => {
    await primeraCopia(casa, proyecto); publicar('0.4.0', { 'package-lock.json': JSON.stringify({ packages: { '': {}, 'node_modules/vite': { version: '2.0.0' } } }) });
    const npm = join(casa, 'npm.mjs'), donde = join(casa, 'donde.txt'); writeFileSync(npm, `import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs'; mkdirSync('node_modules/vite/bin', { recursive: true }); for (const f of ['vite/bin/vite.js', 'vite/package.json']) copyFileSync(${JSON.stringify(join(proyecto, 'node_modules'))} + '/' + f, 'node_modules/' + f); writeFileSync(${JSON.stringify(donde)}, process.cwd() + '|' + process.argv.slice(2).join(' '));`);
    process.env.EDITOR_NPM = npm; try { await preparar({ casa, proyecto, publicada: await publicada(), enUso: '0.3.0' }); } finally { delete process.env.EDITOR_NPM; }
    const [d, args] = readFileSync(donde, 'utf-8').split('|'); expect(resolve(d).startsWith(resolve(casa, 'dependencias'))).toBe(true); expect(args).toMatch(/^ci --ignore-scripts/); expect(readdirSync(join(casa, 'dependencias'))).toHaveLength(2);
  }, lento);
  it('se puede cancelar', async () => { await primeraCopia(casa, proyecto); publicar('0.4.0'); const c = new AbortController(), p = preparar({ casa, proyecto, publicada: await publicada(), enUso: '0.3.0', cancelar: c.signal, avisar: (paso) => { if (paso === 2) c.abort(); } }); await expect(p).rejects.toThrow(Cancelada); expect(leerActual(casa)).toEqual({ actual: '0.3.0' }); }, lento);
  it('una versión con un nombre raro no llega a ser una carpeta', async () => { await primeraCopia(casa, proyecto); publicar('../../afuera'); await traer(proyecto); expect(await editorEn(proyecto)).toBeNull(); }, lento);
});

/** git por http, con la posibilidad de cortar la bajada por la mitad. */
async function porHttp(cortar: () => boolean): Promise<{ url: string; s: Server; cortadas: () => number }> {
  let c = 0; const s = createServer((q, r) => {
    const u = new URL(q.url!, 'http://x'), p = spawn('git', ['http-backend'], { env: { ...process.env, GIT_PROJECT_ROOT: join(origen, '..'), GIT_HTTP_EXPORT_ALL: '1', PATH_INFO: u.pathname, QUERY_STRING: u.search.slice(1), REQUEST_METHOD: q.method!, CONTENT_TYPE: q.headers['content-type'] ?? '', HTTP_CONTENT_ENCODING: q.headers['content-encoding'] as string ?? '', GIT_PROTOCOL: q.headers['git-protocol'] as string ?? '' }, stdio: ['pipe', 'pipe', 'ignore'] });
    q.pipe(p.stdin); p.stdin.on('error', () => {}); let cabeza = Buffer.alloc(0), dentro = false, van = 0;
    p.stdout.on('data', (b: Buffer) => {
      if (r.destroyed) return; if (!dentro) { cabeza = Buffer.concat([cabeza, b]); const i = cabeza.indexOf('\r\n\r\n'); if (i < 0) return; dentro = true; for (const l of cabeza.subarray(0, i).toString().split('\r\n')) { const [k, v] = l.split(': '); if (k === 'Status') r.statusCode = parseInt(v); else r.setHeader(k, v); } b = cabeza.subarray(i + 4); }
      r.write(b); van += b.length; if (van > 1e6 && cortar()) { c++; r.destroy(); p.kill(); }
    }); p.on('close', () => r.end());
  }); await new Promise<void>((r) => s.listen(0, '127.0.0.1', r)); return { url: `http://127.0.0.1:${(s.address() as AddressInfo).port}/origen/.git`, s, cortadas: () => c };
}
const hasta = async (f: () => boolean) => { for (let i = 0; !f(); i++) { if (i > 400) throw new Error('no pasó'); await new Promise((r) => setTimeout(r, 100)); } };

describe('desde el servidor', () => {
  const abrir = () => new Actualizaciones(join(casa, 'versiones/0.3.0'), proyecto, casa, () => {});
  it('sin internet no dice nada y sigue igual', async () => {
    await primeraCopia(casa, proyecto); git(proyecto, 'remote', 'set-url', 'origin', 'http://127.0.0.1:1/nada'); const a = abrir(); await a.buscar(); expect(a.estado()).toMatchObject({ fase: 'nada', error: '', instalada: '0.3.0', sinRespuesta: true }); expect(a.empezar()).toBe(false); expect(readFileSync(join(casa, 'actualizar.log'), 'utf-8')).toMatch(/buscar:/);
  }, lento);
  it('busca, prepara y queda lista para reiniciar', async () => {
    await primeraCopia(casa, proyecto); const a = abrir(); await a.buscar(); expect(a.estado().fase).toBe('nada'); expect(a.reiniciar()).toBe(false);
    publicar('0.4.0'); await a.buscar(); expect(a.estado()).toMatchObject({ fase: 'hay', nueva: '0.4.0' }); expect(a.estado().novedades.map((q) => q.version)).toEqual(['0.4.0']); expect(a.empezar()).toBe(true); expect(a.empezar()).toBe(false); await hasta(() => a.estado().fase !== 'trabajando'); expect(a.estado()).toMatchObject({ fase: 'lista', error: '' });
    const otra = abrir(); await otra.buscar(); expect(otra.estado().fase).toBe('lista'); // otra ventana, o se abrió de nuevo sin reiniciar
  }, lento);
  it('si la bajada se corta a la mitad sigue la de siempre, y al reintentar termina', async () => {
    await primeraCopia(casa, proyecto); publicar('0.4.0'); await publicada(); let corta = true; const h = await porHttp(() => corta); // se sabe que está la 0.4.0, y al bajar hay algo más grande
    try {
      const a = abrir(); await a.buscar(); expect(a.estado().fase).toBe('hay'); publicar('0.5.0', { 'app/editor/foto.bin': randomBytes(6e6) }); git(proyecto, 'remote', 'set-url', 'origin', h.url); const ref = git(proyecto, 'rev-parse', 'origin/main');
      a.empezar(); await hasta(() => a.estado().fase !== 'trabajando'); expect(h.cortadas()).toBe(1); expect(a.estado()).toMatchObject({ fase: 'hay', error: expect.stringMatching(/No se pudo bajar/) }); expect(git(proyecto, 'rev-parse', 'origin/main')).toBe(ref); expect(leerActual(casa)).toEqual({ actual: '0.3.0' });
      corta = false; a.empezar(); await hasta(() => a.estado().fase !== 'trabajando'); expect(a.estado()).toMatchObject({ fase: 'lista', nueva: '0.5.0', error: '' });
    } finally { h.s.close(); h.s.closeAllConnections(); }
  }, lento);
  it('una que falló no se vuelve a ofrecer hasta que se publique otra cosa', async () => {
    await primeraCopia(casa, proyecto); publicar('0.4.0'); await preparar({ casa, proyecto, publicada: await publicada(), enUso: '0.3.0' }); await descartar(casa, '0.4.0', 'porque sí'); expect(leerActual(casa)).toMatchObject({ actual: '0.3.0', fallida: { version: '0.4.0', motivo: 'porque sí' } });
    const a = abrir(); await a.buscar(); expect(a.estado()).toMatchObject({ fase: 'nada', fallida: { version: '0.4.0' } }); publicar('0.4.1'); await a.buscar(); expect(a.estado().fase).toBe('hay');
  }, lento);
  it('solo acepta pedidos de su propia página', async () => {
    await primeraCopia(casa, proyecto); const a = abrir(), s = createServer((q, r) => void atender(new Archivo(join(proyecto, 'nada.json'), casa), { actualizaciones: a, soloLeer: true })(q, r, () => r.end())); await new Promise<void>((r) => s.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}`, json = { 'content-type': 'application/json' };
    const manda = async (que: string, headers: Record<string, string>, method = 'POST') => (await fetch(`${base}/api/actualizar${que}`, { method, headers, ...(method === 'GET' ? {} : { body: '{"version":"9.9.9","url":"http://otro"}' }) })).status;
    try {
      expect(await manda('', {}, 'GET')).toBe(200); for (const q of ['/buscar', '/empezar', '/cancelar', '/reiniciar', '/volver']) { expect(await manda(q, json)).toBe(403); expect(await manda(q, { ...json, origin: 'http://malo.example' })).toBe(403); expect(await manda(q, { origin: base, 'content-type': 'text/plain' })).toBe(403); expect(await manda(q, {}, 'GET')).toBe(405); }
      expect(await manda('/empezar', { ...json, origin: base })).toBe(409); expect(await manda('/otra', { ...json, origin: base })).toBe(404); expect((await fetch(`${base}/api/ediciones`, { method: 'PUT', headers: { ...json, origin: base }, body: '{}' })).status).toBe(403); // en revisión no se guarda
    } finally { s.close(); s.closeAllConnections(); }
  }, lento);
});

describe('la copia del mapa', () => {
  const conMapa = (v: string, dato: string, formato = 1) => publicar(v, { 'editor/mapa.json': JSON.stringify({ formato, piezas: {} }), 'app/public/datos/mundo.json': `{"dato":"${dato}"}` }), programa = () => join(casa, 'versiones/0.4.0'), lee = (d: string) => readFileSync(join(d, 'app/public/datos/mundo.json'), 'utf-8');
  const listo = async () => { conMapa('0.4.0', 'uno'); await traer(proyecto); await primeraCopia(casa, proyecto); };
  it('es el mapa publicado entero, sin los cambios del usuario, y no se repite si solo se publicaron cambios', async () => {
    await listo(); const d = await copiarMapa(casa, proyecto); expect(lee(d)).toContain('uno'); expect(readFileSync(join(d, 'app/public/datos/grande.bin'), 'utf-8')).toBe('mapa'); expect(existsSync(join(d, 'app/public/datos/ediciones.json'))).toBe(false); expect(existsSync(join(d, '.indice'))).toBe(false);
    publicar('0.4.0', { 'app/public/datos/ediciones.json': '{"otra":1}' }); await traer(proyecto); expect(await copiarMapa(casa, proyecto)).toBe(d); expect(readdirSync(join(casa, 'mapas'))).toHaveLength(1);
  }, lento);
  it('al publicar otro mapa, el que se está mirando no cambia; al abrir se pasa al nuevo y queda uno de antes', async () => {
    await listo(); const uno = await mapaPara(casa, proyecto, programa()); conMapa('0.4.0', 'dos'); await new Actualizaciones(programa(), proyecto, casa, () => {}).buscar(); expect(lee(uno)).toContain('uno'); expect(readdirSync(join(casa, 'mapas'))).toHaveLength(2);
    const dos = await mapaPara(casa, proyecto, programa()); expect(lee(dos)).toContain('dos'); conMapa('0.4.0', 'tres'); await traer(proyecto); const tres = await mapaPara(casa, proyecto, programa()); expect(lee(tres)).toContain('tres'); expect(existsSync(uno)).toBe(false); expect(existsSync(dos)).toBe(true);
  }, lento);
  it('una copia rota o cortada a la mitad no se usa', async () => {
    await listo(); const d = await mapaPara(casa, proyecto, programa()); unlinkSync(join(d, 'app/public/datos/grande.bin')); pon(casa, { 'mapas/.nueva-999999999/app/public/datos/mundo.json': '{' }); expect(await mapaPara(casa, proyecto, programa())).toBe(d); expect(existsSync(join(d, 'app/public/datos/grande.bin'))).toBe(true); expect(readdirSync(join(casa, 'mapas'))).toHaveLength(1);
  }, lento);
  it('si el publicado es de otro formato o no se puede copiar, sigue con la última buena; sin ninguna, la carpeta del proyecto', async () => {
    await listo(); const d = await mapaPara(casa, proyecto, programa()); conMapa('0.5.0', 'raro', 2); await traer(proyecto); expect(await mapaPara(casa, proyecto, programa())).toBe(d); expect(await mapaPara(casa, join(casa, 'no está'), programa())).toBe(d);
    writeFileSync(join(casa, 'nada'), ''); expect(await mapaPara(join(casa, 'nada'), proyecto, programa())).toBe(''); expect(carpetaDelMapa(proyecto, '', mapa)).toBe(proyecto); expect(carpetaDelMapa(proyecto, 'proyecto', mapa)).toBe(proyecto); expect(carpetaDelMapa(proyecto, d, { formato: 1, piezas: {} })).toBe(d); expect(carpetaDelMapa(proyecto, d, { formato: 2, piezas: {} })).toBe(proyecto);
  }, lento);
  it('una versión con otro formato de mapa se revisa con su propio mapa, y volver a la de antes encuentra el suyo', async () => {
    await listo(); const viejo = await mapaPara(casa, proyecto, programa()); conMapa('0.5.0', 'nuevo', 2); await preparar({ casa, proyecto, publicada: await publicada(), enUso: '0.4.0' }); const nuevo = await mapaPara(casa, proyecto, join(casa, 'versiones/0.5.0')); expect(lee(nuevo)).toContain('nuevo'); expect(await mapaPara(casa, proyecto, programa())).toBe(viejo);
  }, lento);
  it('si abrió sin copia lo dice, la prepara, y al reiniciar la usa', async () => {
    await listo(); let salio = 0; const con = (v: boolean) => new Actualizaciones(programa(), proyecto, casa, () => { salio++; }, v); expect(con(false).estado().mapa).toBe(''); expect(con(false).copiar()).toBe(false);
    const a = con(true); expect(a.estado().mapa).toBe('falta'); expect(a.reiniciar()).toBe(false); expect(a.copiar()).toBe(true); expect(a.copiar()).toBe(false); expect(a.estado().mapa).toBe('copiando'); await hasta(() => a.estado().mapa !== 'copiando'); expect(a.estado().mapa).toBe('lista'); expect(readdirSync(join(casa, 'mapas'))).toHaveLength(1); expect(salio).toBe(0);
    const sola = con(true); await sola.buscar(); await hasta(() => sola.estado().mapa === 'lista'); // sin que nadie la pida
  }, lento);
  it('si no se puede preparar, lo dice y se puede probar de nuevo', async () => {
    await listo(); if (existsSync(join(casa, 'mapas'))) renameSync(join(casa, 'mapas'), join(casa, 'otros')); writeFileSync(join(casa, 'mapas'), 'acá no se puede crear una carpeta'); const a = new Actualizaciones(programa(), proyecto, casa, () => {}, true); a.copiar(); await hasta(() => a.estado().mapa !== 'copiando'); expect(a.estado().mapa).toBe('fallo'); expect(a.reiniciar()).toBe(false);
    unlinkSync(join(casa, 'mapas')); a.copiar(); await hasta(() => a.estado().mapa !== 'copiando'); expect(a.estado().mapa).toBe('lista'); expect(sinCopia(proyecto, proyecto, undefined, true)).toBe(true); expect(sinCopia(proyecto, proyecto, 'proyecto', true)).toBe(false); expect(sinCopia(proyecto, proyecto, undefined, false)).toBe(false); expect(sinCopia(casa, proyecto, casa, true)).toBe(false);
  }, lento);
  it('los cambios del usuario salen siempre de su carpeta', async () => {
    const s = createServer((q, r) => void atender(new Archivo(join(proyecto, 'app/public/datos/ediciones.json'), casa))(q, r, () => { r.statusCode = 404; r.end(); })); await new Promise<void>((r) => s.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
    try { expect(await (await fetch(`${base}/datos/ediciones.json?v=1`)).text()).toBe(EDICIONES); expect((await fetch(`${base}/datos/ediciones.json`, { method: 'PUT', body: '{}' })).status).toBe(404); expect((await fetch(`${base}/datos/mundo.json`)).status).toBe(404); } finally { s.close(); s.closeAllConnections(); }
  }, lento);
});

describe('el ícono', () => {
  const abre = async (...mas: string[]) => { const s = createServer(); await new Promise<void>((r) => s.listen(0, '127.0.0.1', r)); const p = (s.address() as AddressInfo).port; await new Promise((r) => s.close(r)); return { p, lanza: () => spawnSync(process.execPath, [join(proyecto, 'editor/abrir.mjs'), '--sin-ventana', ...mas], { env: { ...process.env, EDITOR_PUERTO: String(p), EDITOR_CASA: casa }, encoding: 'utf-8' }) }; };
  const quien = async (p: number) => await (await fetch(`http://127.0.0.1:${p}/api/quien`)).json() as { version: string; raiz: string }, fin = async (p: number) => { await fetch(`http://127.0.0.1:${p}/fin`).catch(() => {}); };
  it('arma la copia la primera vez y abre desde ahí', async () => { const { p, lanza } = await abre(); try { const r = lanza(); expect(r.stderr).toBe(''); expect(r.status).toBe(0); expect(await quien(p)).toMatchObject({ version: '0.3.0', raiz: join(casa, 'versiones', '0.3.0') }); expect(lanza().status).toBe(0); } finally { await fin(p); } }, lento);
  it('abre mirando la copia del mapa, y con EDITOR_MAPA=proyecto la carpeta', async () => {
    publicar('0.4.0', { 'editor/mapa.json': '{"formato":1,"piezas":{}}', 'app/public/datos/mundo.json': '{}' }); await traer(proyecto); const { p, lanza } = await abre(), mira = async () => (await (await fetch(`http://127.0.0.1:${p}/api/quien`, { headers: { connection: 'close' } })).json() as { mira: string }).mira;
    try { expect(lanza().status).toBe(0); expect(resolve(await mira(), '..')).toBe(join(casa, 'mapas')); await fin(p); process.env.EDITOR_MAPA = 'proyecto'; expect(lanza().status).toBe(0); expect(await mira()).toBe('proyecto'); } finally { delete process.env.EDITOR_MAPA; await fin(p); }
  }, lento);
  it('si la nueva no abre, vuelve sola a la anterior y lo anota', async () => {
    await primeraCopia(casa, proyecto); publicar('0.4.0', { 'editor/rota-de-verdad': '' }); await preparar({ casa, proyecto, publicada: await publicada(), enUso: '0.3.0' }); expect(leerActual(casa).actual).toBe('0.4.0');
    const { p, lanza } = await abre(); try { expect(lanza().status).toBe(0); expect((await quien(p)).version).toBe('0.3.0'); expect(leerActual(casa)).toMatchObject({ actual: '0.3.0', fallida: { version: '0.4.0', motivo: expect.stringMatching(/se cae al abrir/) } }); } finally { await fin(p); }
  }, lento);
  it('sin ninguna copia posible abre el de la carpeta del proyecto', async () => { writeFileSync(casa, 'acá no se puede crear una carpeta'); const { p, lanza } = await abre(); try { expect(lanza().status).toBe(0); expect((await quien(p)).raiz).toBe(proyecto); } finally { await fin(p); } }, lento);
  it('una copia a medio hacer no se usa', async () => { await primeraCopia(casa, proyecto); unlinkSync(join(casa, 'versiones/0.3.0/instalado.json')); expect(instaladaEn(casa, '0.3.0')).toBeNull(); const { p, lanza } = await abre(); try { expect(lanza().status).toBe(0); expect((await quien(p)).version).toBe('0.3.0'); expect(instaladaEn(casa, '0.3.0')).not.toBeNull(); } finally { await fin(p); } }, lento);
});

});

it('el mapa del proyecto es el que entiende este editor, y si no, lo dice', () => {
  expect(revisarMapa(raiz, mapa)).toBe(''); expect(revisarMapa(raiz, { ...mapa, formato: mapa.formato - 1 })).toMatch(/más nuevo que este editor/); expect(revisarMapa(raiz, { ...mapa, formato: mapa.formato + 1 })).toMatch(/más viejo/); // si esto falla porque cambió el mapa: sumar 1 a `formato` en editor/mapa.json y corregir `piezas`
  expect(revisarMapa(raiz, { ...mapa, piezas: { 'datos/mundo.json': ['otra'] } })).toMatch(/no entiende datos\/mundo\.json/); expect(revisarMapa(raiz, { ...mapa, piezas: { 'datos/falta.bin': [] } })).toMatch(/Falta/);
});
