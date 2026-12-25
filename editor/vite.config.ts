import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { defineConfig } from 'vite';
import { Archivo, atender } from './servidor';

const raiz = resolve(import.meta.dirname, '..'), version: string = JSON.parse(readFileSync(join(raiz, 'package.json'), 'utf-8')).version;
const deThree = dirname(createRequire(import.meta.url).resolve('three'));
const PUERTO = Number(process.env.EDITOR_PUERTO) || 5203; // otro solo para probar, con el del usuario abierto
const MINUTOS = 10; // abierto desde el ícono, el servidor se cierra solo cuando no queda ninguna ventana

/** El editor y el juego local, en el mismo servidor: http://127.0.0.1:5203/editor.html y http://127.0.0.1:5203/ */
export default defineConfig({
  root: join(raiz, 'app'), base: './', cacheDir: join(raiz, 'node_modules/.vite-editor'),
  define: { __VERSION__: JSON.stringify(version) },
  // Sin recarga automática: que alguien toque el código o los datos no puede hacer perder lo que se está editando
  server: { host: '127.0.0.1', port: PUERTO, strictPort: true, hmr: false, watch: null, fs: { allow: [raiz, resolve(deThree, '../..')] } },
  plugins: [{
    name: 'editor', apply: 'serve',
    configureServer(s) {
      let visto = Date.now();
      s.middlewares.use(atender(new Archivo(join(raiz, 'app/public/datos/ediciones.json'), join(raiz, 'datos/respaldos')), () => { visto = Date.now(); }, raiz));
      if (process.env.EDITOR_SE_CIERRA) setInterval(() => { if (Date.now() - visto > MINUTOS * 60000) process.exit(0); }, 30000).unref();
    },
  }],
});
