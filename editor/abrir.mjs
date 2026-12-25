/*
 * Abre SMA 3D Editor en su propia ventana. Si ya está andando usa ese; si no, lo levanta escondido, y se cierra solo a los minutos de cerrar la
 * última ventana. El programa corre desde %USERPROFILE%/SMA3D-Editor (actualizador.ts); esta carpeta pone el mapa y guarda los cambios. Si la
 * versión que toca no abre, vuelve sola a la anterior, y en última instancia usa el programa de esta carpeta.
 * El mapa se mira desde una copia completa de lo publicado, en la misma carpeta; EDITOR_MAPA=proyecto mira el de esta, como esté.
 *   --sin-ventana       solo lo deja andando
 *   --preparar          arma la primera copia y termina, sin abrir nada
 *   --reinicio-de=PID   espera a que ese servidor termine y levanta el que quedó instalado (lo usa «Reiniciar»)
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, openSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const raiz = resolve(import.meta.dirname, '..'), puerto = Number(process.env.EDITOR_PUERTO) || 5203, base = `http://127.0.0.1:${puerto}`, registro = join(tmpdir(), 'sma3d-editor.log');
const carpeta = createHash('sha256').update(raiz.toLowerCase()).digest('hex').slice(0, 16), esperar = (ms) => new Promise((r) => setTimeout(r, ms));
function salir(motivo) { console.error(motivo); process.exit(1); }
let A; try { A = await import('./actualizador.ts'); } catch { salir('Hace falta Node 24 o más nuevo.'); }
const casa = A.casaDelEditor();

/** null: no hay nadie. true: el editor de esta carpeta. false: otra cosa ocupa el puerto. */
async function quien() {
  let r; try { r = await fetch(`${base}/api/quien`, { signal: AbortSignal.timeout(1500) }); } catch (e) { return e?.name === 'TimeoutError' ? false : null; }
  try { const q = await r.json(); return q.app === 'sma3d-editor' && q.carpeta === carpeta; } catch { return false; }
}
const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
/** Levanta el programa de una carpeta. Devuelve vacío si contestó, o por qué no. */
async function levantar(programa) {
  const log = openSync(registro, 'w'), copia = programa !== raiz, [vite, ...args] = A.orden(programa); if (!existsSync(vite)) return `Faltan las dependencias en ${programa}. Corré "npm install" ahí.`;
  const { EDITOR_REVISION: _, EDITOR_PROYECTO: __, EDITOR_MAPA: pedido, ...env } = process.env, mapa = pedido === 'proyecto' ? pedido : !copia ? '' : await A.mapaPara(casa, raiz, programa, A.instaladaEn(casa, basename(programa))?.commit).catch((e) => { A.anotar(casa, `mapa: ${e.message}`); return ''; }); // si algo falla, el de siempre
  const s = spawn(process.execPath, [vite, ...args], { cwd: programa, detached: true, windowsHide: true, stdio: ['ignore', log, log], env: { ...env, EDITOR_SE_CIERRA: '1', ...(copia ? { EDITOR_PROYECTO: raiz } : {}), ...(mapa ? { EDITOR_MAPA: mapa } : {}) } });
  let cayo = false; s.on('exit', () => { cayo = true; }); s.on('error', () => { cayo = true; }); s.unref();
  for (const fin = Date.now() + 45000; !(await quien()); await esperar(300)) {
    if (cayo) return `No arrancó. ${readFileSync(registro, 'utf-8').replace(/\x1b\[[\d;]*m/g, '').trim().split(/[\r\n]+/).slice(0, 3).join(' ').slice(0, 300)}`;
    if (Date.now() > fin) { s.kill(); await esperar(500); return 'No contestó a tiempo.'; }
  }
  return '';
}

if (process.argv.includes('--preparar')) {
  try { const v = await A.primeraCopia(casa, raiz); if (!v) salir('No hay de dónde sacar la copia: falta el editor en git.'); console.log(`Editor ${v} listo en ${A.carpetaDe(casa, v)}`); process.exit(0); } catch (e) { salir(e.message); }
}
const pid = Number(process.argv.find((a) => a.startsWith('--reinicio-de='))?.slice(14)) || 0; for (let i = 0; pid && vivo(pid) && i < 100; i++) await esperar(200);
const antes = await quien();
if (antes === false) salir(`El puerto ${puerto} está ocupado por otro programa o por el editor de otra carpeta. Cerralo y probá de nuevo.`);
if (antes === null) {
  if (!A.instaladaEn(casa, A.leerActual(casa).actual)) await A.primeraCopia(casa, raiz).catch((e) => A.anotar(casa, `primera copia: ${e.message}`)); // si no sale, se abre el de esta carpeta, como siempre
  let abierto = false;
  for (let i = 0; i < 2 && !abierto; i++) {
    const { actual, anterior } = A.leerActual(casa); if (!A.instaladaEn(casa, actual)) { if (!A.instaladaEn(casa, anterior)) break; await A.escribirActual(casa, { ...A.leerActual(casa), actual: anterior, anterior: undefined }); }
    const v = A.leerActual(casa).actual, porque = await levantar(A.carpetaDe(casa, v)); if (porque) await A.descartar(casa, v, porque); else abierto = true;
  }
  if (!abierto) { const porque = await levantar(raiz); if (porque) salir(`El editor no arrancó. ${porque} El detalle está en ${registro}`); }
}
if (!process.argv.includes('--sin-ventana') && !process.env.EDITOR_SIN_VENTANA) {
  const url = `${base}/editor.html`, de = (v, r) => (process.env[v] ? join(process.env[v], r) : '');
  const navegador = [de('ProgramFiles(x86)', 'Microsoft/Edge/Application/msedge.exe'), de('ProgramFiles', 'Microsoft/Edge/Application/msedge.exe'), de('ProgramFiles', 'Google/Chrome/Application/chrome.exe'), de('ProgramFiles(x86)', 'Google/Chrome/Application/chrome.exe')].find((r) => r && existsSync(r));
  const v = navegador ? spawn(navegador, [`--app=${url}`, '--start-maximized'], { detached: true, stdio: 'ignore' }) : spawn('explorer.exe', [url], { detached: true, stdio: 'ignore' });
  v.on('error', () => salir('No pude abrir el navegador.')); v.unref(); await esperar(400);
}
process.exit(0);
