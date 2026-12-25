import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ARCHIVO, Publicador, paginaDe } from '../editor/publicar';
import { resumir } from '../editor/resumir';
import { Archivo, atender, escribir } from '../editor/servidor';
import { VACIAS, type Ediciones } from '../app/src/ediciones';

const git = (d: string, ...a: string[]) => execFileSync('git', ['-C', d, '-c', 'user.name=Prueba', '-c', 'user.email=prueba@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const pon = (d: string, f: string, t: string) => { mkdirSync(join(d, f, '..'), { recursive: true }); writeFileSync(join(d, f), t); };
const cerco = (id: string) => ({ id, puntos: [[0, 0], [5, 0]] as [number, number][], tipo: 'tablas' as const, alto: 1.8, color: '#8a6a4a' }), con = (...ids: string[]): Ediciones => ({ ...VACIAS, cercos: ids.map(cerco) });
const T = mkdtempSync(join(tmpdir(), 'publicar-')), lento = 60000; let n = 0, origen = '', otro = '', proyecto = '', casa = '', antes = '', web: Server, servido = '', base = '';
const enMain = (f = ARCHIVO) => git(origen, 'show', `main:${f}`), foto = () => `${git(proyecto, 'status', '--porcelain')}|${git(proyecto, 'for-each-ref')}|${git(proyecto, 'ls-files', '-s')}|${readFileSync(join(proyecto, ARCHIVO), 'utf-8')}`;
/** Otra compu sube algo a main. */
const avanza = (f: string, t: string) => { git(otro, 'pull', '-q', 'origin', 'main'); pon(otro, f, t); git(otro, 'add', '-A'); git(otro, 'commit', '-qm', 'otro'); git(otro, 'push', '-q', 'origin', 'HEAD:main'); };
const guarda = (e: Ediciones) => { pon(proyecto, ARCHIVO, escribir(e)); antes = foto(); };
const nuevo = (o = {}) => new Publicador(proyecto, proyecto, casa, { web: '', api: '', ...o });
const hasta = async (p: Publicador, listo = (f: string) => f !== 'trabajando') => { for (let i = 0; !listo(p.estado().fase); i++) { if (i > 500) throw new Error('no pasó'); await new Promise((r) => setTimeout(r, 50)); } return p.estado(); };

beforeEach(async () => {
  const d = join(T, String(n++)); origen = join(d, 'origen.git'); otro = join(d, 'otro'); proyecto = join(d, 'proyecto con ñ'); casa = join(d, 'casa'); mkdirSync(origen, { recursive: true }); git(origen, 'init', '-q', '--bare', '-b', 'main'); git(origen, 'config', 'uploadpack.allowFilter', 'true');
  execFileSync('git', ['clone', '-q', origen, otro], { stdio: 'ignore' }); pon(otro, ARCHIVO, escribir(VACIAS)); pon(otro, 'editor/cambios.json', '[{"version":"0.5.0"}]'); pon(otro, 'app/a.ts', 'uno'); git(otro, 'add', '-A'); git(otro, 'commit', '-qm', 'uno'); git(otro, 'push', '-q', 'origin', 'HEAD:main');
  execFileSync('git', ['clone', '-q', origen, proyecto], { stdio: 'ignore' }); pon(proyecto, 'app/a.ts', 'a medio escribir'); git(proyecto, 'checkout', '-q', '-b', 'otra-rama'); guarda(con('a', 'b'));
  servido = escribir(VACIAS); web = createServer((q, r) => { if (q.url!.includes('/datos/ediciones.json')) r.end(servido); else { r.statusCode = 404; r.end(); } }); await new Promise<void>((r) => web.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${(web.address() as AddressInfo).port}/`;
}, lento);
afterEach(() => { web.close(); web.closeAllConnections(); expect(foto()).toBe(antes); expect(existsSync(join(casa, 'publicar.git')) ? git(join(casa, 'publicar.git'), 'worktree', 'list').split('\n').length : 1).toBe(1); });
afterAll(() => rm(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

it('cuenta los cambios en palabras', () => {
  const arbol = { clase: 'arbol' as const, tipo: 'pino' }, e: Ediciones = { ...con('a'), edificios: { 1: { en: [0, 0], cambios: { pisos: 2 } } }, cosas: [{ id: 'x', ...arbol, a: null, de: [1, 2] }] };
  expect(resumir(VACIAS, e)).toEqual(['1 edificio cambiado', '1 árbol u objeto sacado', '1 cerco nuevo']); expect(resumir(e, VACIAS)).toEqual(['3 cambios que hoy están en la web se sacan']); expect(resumir(e, e)).toEqual([]);
});
it('sabe cuál es la página, y solo si es de GitHub', () => { expect(paginaDe('https://github.com/Alguien/mapa.git').web).toBe('https://alguien.github.io/mapa/'); expect(paginaDe('git@github.com:alguien/mapa.git').web).toBe('https://alguien.github.io/mapa/'); expect(paginaDe('C:/repos/mapa').web).toBe(''); });

describe('publicar', () => {
  it('sube solo el archivo, sin tocar el proyecto, y espera a que la web lo muestre', async () => {
    const p = nuevo({ web: base, cada: 50 }), padre = git(origen, 'rev-parse', 'main'); await p.mirar(); expect(p.estado()).toMatchObject({ fase: 'lista', resumen: ['2 cercos nuevos'] }); expect(git(origen, 'rev-parse', 'main')).toBe(padre);
    expect(p.empezar('otro')).toBe(false); expect(p.empezar(p.estado().sello)).toBe(true); expect(p.empezar(p.estado().sello)).toBe(false); for (let i = 0; p.estado().paso < 2 && i < 400; i++) await new Promise((r) => setTimeout(r, 50));
    expect(p.estado()).toMatchObject({ fase: 'trabajando', paso: 2 }); servido = readFileSync(join(proyecto, ARCHIVO), 'utf-8'); expect(await hasta(p)).toMatchObject({ fase: 'publicado', error: '' });
    expect(`${enMain()}\n`).toBe(servido); expect(git(origen, 'rev-parse', 'main^')).toBe(padre); expect(git(origen, 'diff', '--name-only', padre, 'main')).toBe(ARCHIVO); expect(enMain('app/a.ts')).toBe('uno'); expect(git(origen, 'fsck', '--connectivity-only')).toBe('');
    await p.mirar(); expect(p.estado().fase).toBe('igual');
  }, lento);
  it('si main avanzó con otra cosa, publica encima sin perderla', async () => {
    const p = nuevo(); await p.mirar(); avanza('app/a.ts', 'dos'); p.empezar(p.estado().sello); expect((await hasta(p)).fase).toBe('publicado'); expect(enMain('app/a.ts')).toBe('dos'); expect(JSON.parse(enMain()).cercos).toHaveLength(2);
  }, lento);
  it('si main avanza justo al subir, lo trae y reintenta', async () => {
    const p = nuevo(), armar = (p as any).armar.bind(p); let veces = 0; (p as any).armar = async (...a: unknown[]) => { const c = await armar(...a); if (!veces++) avanza('app/a.ts', 'tres'); return c; };
    await p.mirar(); p.empezar(p.estado().sello); expect(await hasta(p)).toMatchObject({ fase: 'publicado', error: '' }); expect(veces).toBe(2); expect(enMain('app/a.ts')).toBe('tres'); expect(JSON.parse(enMain()).cercos).toHaveLength(2);
  }, lento);
  it('si el mapa cambió después de confirmar, en la web o acá, no sube', async () => {
    const p = nuevo(); await p.mirar(); avanza(ARCHIVO, escribir(con('z'))); p.empezar(p.estado().sello); expect(await hasta(p)).toMatchObject({ fase: 'nada', error: expect.stringMatching(/cambió el mapa/) }); expect(JSON.parse(enMain()).cercos[0].id).toBe('z');
    await p.mirar(); expect(p.estado().resumen).toEqual(['2 cercos nuevos', '1 cambio que hoy está en la web se saca']); guarda(con('a')); p.empezar(p.estado().sello); expect((await hasta(p)).error).toMatch(/cambió el mapa/); expect(JSON.parse(enMain()).cercos[0].id).toBe('z');
  }, lento);
  it('sin internet, si no aceptan el cambio o si el archivo está roto, lo dice y no cambia nada', async () => {
    const p = nuevo(), main = git(origen, 'rev-parse', 'main'); await p.mirar(); writeFileSync(join(origen, 'hooks/pre-receive'), '#!/bin/sh\nexit 1\n', { mode: 0o755 }); p.empezar(p.estado().sello); expect(await hasta(p)).toMatchObject({ fase: 'nada', error: expect.stringMatching(/no aceptó el cambio/) }); expect(git(origen, 'rev-parse', 'main')).toBe(main);
    git(proyecto, 'remote', 'set-url', 'origin', 'http://127.0.0.1:1/nada'); antes = foto(); await p.mirar(); expect(p.estado()).toMatchObject({ fase: 'nada', error: expect.stringMatching(/No se pudo llegar a GitHub/) });
    pon(proyecto, ARCHIVO, '{"formato":7}'); antes = foto(); await p.mirar(); expect(p.estado().error).toMatch(/tiene un error/);
  }, lento);
  it('no publica si el juego de la web es anterior a este editor', async () => { pon(proyecto, 'editor/cambios.json', '[{"version":"0.6.0"}]'); antes = foto(); const p = nuevo(); await p.mirar(); expect(p.estado()).toMatchObject({ fase: 'nada', error: expect.stringMatching(/todavía no entiende/) }); }, lento);
  it('si la web tarda, avisa que ya está subido', async () => { const p = nuevo({ web: base, cada: 20, tope: 100 }); await p.mirar(); p.empezar(p.estado().sello); expect(await hasta(p)).toMatchObject({ fase: 'demora', error: expect.stringMatching(/quedaron subidos/) }); expect(JSON.parse(enMain()).cercos).toHaveLength(2); }, lento);
  it('solo lo pide la página del editor, y con lo que confirmó', async () => {
    const p = nuevo(), s = createServer((q, r) => void atender(new Archivo(join(casa, 'e.json'), casa), { publicador: p })(q, r, () => r.end())); await new Promise<void>((r) => s.listen(0, '127.0.0.1', r)); const u = `http://127.0.0.1:${(s.address() as AddressInfo).port}`, json = { 'content-type': 'application/json' };
    const manda = async (que: string, h: Record<string, string>, x: unknown = {}) => (await fetch(`${u}/api/publicar/${que}`, { method: 'POST', headers: h, body: JSON.stringify(x) })).status;
    try {
      expect(await manda('mirar', { ...json, origin: 'http://malo.example' })).toBe(403); expect(await manda('empezar', json)).toBe(403); expect(p.estado().fase).toBe('nada'); expect(await manda('mirar', { ...json, origin: u })).toBe(200); await hasta(p, (f) => f !== 'mirando');
      expect(await manda('empezar', { ...json, origin: u }, { sello: 'x', repo: 'http://malo.example' })).toBe(409); expect(await manda('forzar', { ...json, origin: u })).toBe(404); expect(JSON.parse(enMain()).cercos).toBeUndefined();
    } finally { s.close(); s.closeAllConnections(); }
  }, lento);
});
