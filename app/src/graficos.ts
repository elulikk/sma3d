import * as T from 'three';
import { ajustes, Regulador, type Clave } from './ajustes';
import { ponerRadio } from './chunks';
import { calidadRender, efectosRender, type Motor } from './render';
import { EXTRAS } from './edificios';

const DE_LUZ: Clave[] = ['calidadRender', 'sombras', 'alcanceSombras', 'reflejos', 'oclusion', 'brillo', 'bruma', 'nubes'];

/** Aplica en vivo los ajustes de resolución, iluminación (la hace render.ts) y distancia de edificios. */
export function engancharGraficos(render: T.WebGLRenderer, motor: Motor) {
  let regulador = new Regulador(), pixeles = 0;
  const luz = () => {
    const { calidadRender: nivel, sombras: lado, alcanceSombras: alcance, reflejos, oclusion, brillo, bruma, nubes } = ajustes.valores;
    EXTRAS.ver = nivel !== 'baja'; calidadRender(nivel); efectosRender({ sombras: lado > 0, reflejos, oclusion, brillo, bruma, nubes }); motor.ajustarSombras({ lado, alcance });
  };
  luz(); for (const k of DE_LUZ) ajustes.registrar(k, () => {}); // un preajuste cambia varias juntas: se aplican todas de una vez
  ajustes.alCambiar((_, cambiadas) => { if (DE_LUZ.some((k) => cambiadas.includes(k))) luz(); });
  ajustes.registrar('resolucion', () => {}); // se lee en cada cuadro
  ajustes.registrar('edificios', ponerRadio);
  ajustes.alCambiar(() => { if (ajustes.preajuste !== 'automatica') regulador = new Regulador(); });

  return {
    /** Parte de la resolución de la pantalla que se está usando. */
    get escala() { return ajustes.preajuste === 'automatica' ? regulador.escala : ajustes.valores.resolucion; },
    /** Justo antes de dibujar: `ms` desde el cuadro anterior, o 0 si no hay que medir. `borrador`: nadie lo ve, alcanza con pocos píxeles. */
    paso(ms: number, borrador = false) {
      if (ms && ajustes.preajuste === 'automatica') regulador.cuadro(ms);
      const p = Math.min(devicePixelRatio, 2) * (borrador ? 0.2 : this.escala);
      if (p !== pixeles) render.setPixelRatio(pixeles = p);
    },
  };
}
