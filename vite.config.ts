import { defineConfig } from 'vitest/config';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

const leer = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf-8'));
const version: string = leer('./package.json').version;

export default defineConfig({
  root: 'app',
  base: './',
  define: { __VERSION__: JSON.stringify(version) },
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 900 },
  server: { port: 5190, strictPort: true },
  plugins: [{
    // version.json: lo que consulta la app para saber si hay versión nueva y qué archivos bajar
    name: 'version',
    apply: 'build',
    generateBundle(_, paquete) {
      const datos = ['datos', 'texturas', 'texturas/veredas', 'texturas/suelos', 'texturas/edificios', 'texturas/arboles', 'texturas/patio'].flatMap((d) => readdirSync(new URL(`./app/public/${d}`, import.meta.url), { withFileTypes: true })
        .filter((f) => f.isFile() && !/\.md$|-n\.jpg$|^terreno\.bin$/.test(f.name)).map((f) => `./${d}/${f.name}?v=${version}`));
      // terreno.bin es para las herramientas: la app baja terreno.z.
      // Los mapas de normales (-n.jpg) se bajan solos al acercarse (ver normales.ts).
      // Los cuadrados se bajan solos al acercarse, por su huella (ver chunks.ts): acá va solo lo que está siempre cargado
      datos.push(...['indice.json', 'lejos.bin'].map((f) => `./datos/chunks/${f}?v=${version}`));
      const ediciones = createHash('sha256').update(readFileSync(new URL('./app/public/datos/ediciones.json', import.meta.url))).digest('hex'); // el editor publica sin cambiar la versión: así se nota igual
      this.emitFile({
        type: 'asset', fileName: 'version.json',
        source: JSON.stringify({ version, ediciones, cambios: leer('./app/cambios.json'), archivos: [...Object.keys(paquete).filter((f) => f !== 'index.html').map((f) => './' + f), ...datos, './'] }),
      });
    },
  }],
  test: { root: import.meta.dirname, include: ['test/**/*.test.ts'] },
});
