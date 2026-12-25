/*
 * Abre SMA 3D Editor en su propia ventana. Si el servidor de esta carpeta ya está andando usa ese; si no, lo levanta escondido, y se cierra solo
 * a los minutos de cerrar la última ventana. `--sin-ventana` solo lo deja andando.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, openSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..'), base = 'http://127.0.0.1:5203', registro = join(tmpdir(), 'sma3d-editor.log');
const carpeta = createHash('sha256').update(raiz.toLowerCase()).digest('hex').slice(0, 16), esperar = (ms) => new Promise((r) => setTimeout(r, ms));
/** null: no hay nadie. true: el editor de esta carpeta. false: otra cosa ocupa el puerto. */
async function quien() {
  let r; try { r = await fetch(`${base}/api/quien`, { signal: AbortSignal.timeout(1500) }); } catch (e) { return e?.name === 'TimeoutError' ? false : null; }
  try { const q = await r.json(); return q.app === 'sma3d-editor' && q.carpeta === carpeta; } catch { return false; }
}
function salir(motivo) { console.error(motivo); process.exit(1); }

const antes = await quien();
if (antes === false) salir('El puerto 5203 está ocupado por otro programa o por el editor de otra carpeta. Cerralo y probá de nuevo.');
if (antes === null) {
  let vite; try { vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin/vite.js'); } catch { salir(`Faltan las dependencias. Corré "npm install" en ${raiz}.`); }
  const log = openSync(registro, 'w');
  const s = spawn(process.execPath, [vite, '--config', join(raiz, 'editor/vite.config.ts')], { cwd: raiz, detached: true, windowsHide: true, stdio: ['ignore', log, log], env: { ...process.env, EDITOR_SE_CIERRA: '1' } });
  let cayo = false; s.on('exit', () => { cayo = true; }); s.on('error', () => { cayo = true; }); s.unref();
  for (let i = 0; !(await quien()); i++) { if (cayo || i > 100) salir(`El editor no arrancó. El detalle está en ${registro}`); await esperar(300); }
}
if (!process.argv.includes('--sin-ventana') && !process.env.EDITOR_SIN_VENTANA) {
  const url = `${base}/editor.html`, de = (v, r) => (process.env[v] ? join(process.env[v], r) : '');
  const navegador = [de('ProgramFiles(x86)', 'Microsoft/Edge/Application/msedge.exe'), de('ProgramFiles', 'Microsoft/Edge/Application/msedge.exe'), de('ProgramFiles', 'Google/Chrome/Application/chrome.exe'), de('ProgramFiles(x86)', 'Google/Chrome/Application/chrome.exe')].find((r) => r && existsSync(r));
  const v = navegador ? spawn(navegador, [`--app=${url}`, '--start-maximized'], { detached: true, stdio: 'ignore' }) : spawn('explorer.exe', [url], { detached: true, stdio: 'ignore' });
  v.on('error', () => salir('No pude abrir el navegador.')); v.unref(); await esperar(400);
}
process.exit(0);
