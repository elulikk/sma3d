import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { defineConfig } from 'vite';
import { Actualizaciones } from './actualizaciones';
import { casaDelEditor, versionEn } from './actualizador';
import { Publicador } from './publicar';
import { carpetaDelMapa, revisarMapa, sinCopia } from './mapa';
import mapa from './mapa.json';
import { Archivo, atender } from './servidor';

// `raiz`: este programa. `proyecto`: donde se guardan los cambios. `deMapa`: de dónde se lee el mapa, una copia que no cambia mientras se edita. Son la misma carpeta si no se abrió desde la copia de %USERPROFILE%/SMA3D-Editor
const raiz = resolve(import.meta.dirname, '..'), proyecto = resolve(process.env.EDITOR_PROYECTO || raiz), aparte = raiz !== proyecto, revisando = !!process.env.EDITOR_REVISION;
const deMapa = carpetaDelMapa(proyecto, process.env.EDITOR_MAPA, mapa), version: string = JSON.parse(readFileSync(join(deMapa, 'package.json'), 'utf-8')).version;
const deThree = dirname(createRequire(import.meta.url).resolve('three'));
const PUERTO = Number(process.env.EDITOR_PUERTO) || 5203; // otro solo para probar, con el del usuario abierto
const MINUTOS = 10; // abierto desde el ícono, el servidor se cierra solo cuando no queda ninguna ventana

/** El editor y el juego local, en el mismo servidor: http://127.0.0.1:5203/editor.html y http://127.0.0.1:5203/ */
export default defineConfig({
  root: join(raiz, 'app'), base: './', publicDir: join(deMapa, 'app/public'), cacheDir: join(raiz, aparte ? '.vite' : 'node_modules/.vite-editor'),
  define: { __VERSION__: JSON.stringify(version) },
  // Sin recarga automática: que alguien toque el código o los datos no puede hacer perder lo que se está editando
  server: { host: '127.0.0.1', port: PUERTO, strictPort: true, hmr: false, watch: null, fs: { allow: [raiz, resolve(deThree, '../..')] } },
  plugins: [{
    name: 'editor', apply: 'serve',
    configureServer(s) {
      let visto = Date.now(); const casa = casaDelEditor(), actualizaciones = revisando ? undefined : new Actualizaciones(raiz, proyecto, casa, undefined, sinCopia(deMapa, proyecto, process.env.EDITOR_MAPA, aparte || !!process.env.EDITOR_SE_CIERRA)); actualizaciones?.vigilar(Number(process.env.EDITOR_BUSCAR_MS) || undefined);
      s.middlewares.use(atender(new Archivo(join(proyecto, 'app/public/datos/ediciones.json'), join(proyecto, 'datos/respaldos')), { alPedir: () => { visto = Date.now(); }, carpeta: proyecto, version: versionEn(raiz), mapa: () => revisarMapa(deMapa, mapa), soloLeer: revisando, actualizaciones, publicador: revisando ? undefined : new Publicador(raiz, proyecto, casa, process.env.EDITOR_WEB ? { web: process.env.EDITOR_WEB, api: '' } : {}) }));
      if (process.env.EDITOR_SE_CIERRA) setInterval(() => { if (Date.now() - visto > MINUTOS * 60000) process.exit(0); }, 30000).unref();
    },
  }],
});
