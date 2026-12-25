// Abre el juego sin placa de video (dibuja el procesador), va a cada vista en cada calidad, saca una captura y avisa si hubo errores.
// VISTAS="caminar,912,365,233,-3,0;volar,912,365,233,-3,3.3" CALIDADES="media,papa" node herramientas/mirar.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const vistas = (process.env.VISTAS || 'caminar,912,365,233,-3,0').split(';').filter(Boolean).map((v) => { const [modo, ...n] = v.trim().split(','); return [modo, ...n.map(Number)]; });
const calidades = (process.env.CALIDADES || 'media').split(',').map((c) => c.trim()).filter(Boolean);
if (vistas.some(([m, ...n]) => !['caminar', 'bici', 'volar'].includes(m) || n.length !== 5 || n.some(Number.isNaN)) || calidades.some((c) => !/^[a-z]+$/.test(c))) throw new Error('Vistas: modo,este,norte,rumbo,inclinación,alto; calidades: media,papa...');

const desde = Number(process.env.NUMERO || 1);
mkdirSync('capturas', { recursive: true });
const servidor = await createServer({ server: { port: 5299, strictPort: true, host: '127.0.0.1' } }); await servidor.listen();
const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pagina = await navegador.newPage({ viewport: { width: 960, height: 600 } }), errores = [], informe = []; pagina.setDefaultTimeout(300000);
pagina.on('pageerror', (e) => errores.push(e.message)); pagina.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
const reloj = (t0) => `${((performance.now() - t0) / 1000).toFixed(0)} s`;
let t0 = performance.now();
await pagina.goto('http://127.0.0.1:5299/', { waitUntil: 'domcontentloaded' }); await pagina.waitForFunction(() => window.sma, null, { timeout: 180000 });
await pagina.evaluate(async (calidad) => { window.dorm = (ms) => new Promise((r) => setTimeout(r, ms)); sma.ajustes.elegir(calidad); document.querySelector('#elegir [data-modo=caminar]').click(); while (document.body.classList.contains('inicio')) await dorm(100); sma.render.setAnimationLoop(null); window.reloj = performance.now(); }, calidades[0]);
console.log('abrió en', reloj(t0));
for (const calidad of calidades) {
  for (const [i, vista] of vistas.entries()) {
    t0 = performance.now();
    const r = await pagina.evaluate(async ([calidad, [modo, e, n, rumbo, inclina, alto]]) => {
      const S = sma; if (S.ajustes.preajuste !== calidad) { S.ajustes.elegir(calidad); S.render.setAnimationLoop((t) => S.carga.cuadro(t)); await dorm(1500); while (S.carga.tapado) await dorm(200); S.render.setAnimationLoop(null); reloj = performance.now(); }
      document.querySelector(`#barraModos [data-modo=${modo}]`).click(); document.getElementById('lienzo').style.transition = 'none';
      let k = 0; for (; k < 90; k++) { S.j.ir(e, -n); S.j.giro = (-rumbo * Math.PI) / 180; S.j.cabeceo = (inclina * Math.PI) / 180; if (modo === 'volar') S.j.y = S.j.suelo() + alto; S.dibujar((reloj += 16.7)); await dorm(20); if (k > 25 && !S.chunks.faltan) break; }
      const g = S.render.getContext(); return { cuadros: k, faltan: S.chunks.faltan, gl: g.getError(), rotos: S.render.info.programs.filter((p) => p.program && g.isProgram(p.program) && p.isReady() && !g.getProgramParameter(p.program, g.LINK_STATUS)).length, dibujos: S.render.info.render.calls, triangulos: S.render.info.render.triangles };
    }, [calidad, vista]);
    await pagina.evaluate(() => sma.dibujar((reloj += 16.7))); await pagina.screenshot({ path: `capturas/${calidad}-${i + desde}.jpg`, type: 'jpeg', quality: 88 });
    informe.push({ calidad, vista: vista.join(','), ...r }); console.log(calidad, vista.join(','), JSON.stringify(r), reloj(t0));
  }
}
writeFileSync(`capturas/informe-${desde}.json`, JSON.stringify({ informe, errores }, null, 1)); await navegador.close(); await servidor.close();
if (errores.length) console.log('errores:\n' + errores.join('\n'));
process.exit(errores.length || informe.some((r) => r.gl || r.rotos || r.faltan) ? 1 : 0);
