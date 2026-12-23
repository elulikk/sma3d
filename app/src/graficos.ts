import * as T from 'three';
import { ajustes, Regulador } from './ajustes';
import { SOL } from './ambiente';
import { ponerRadio } from './chunks';

/** Aplica en vivo los ajustes de resolución, sombras y distancia de edificios. */
export function engancharGraficos(render: T.WebGLRenderer, luz: T.DirectionalLight) {
  const s = luz.shadow; let regulador = new Regulador(), pixeles = 0;
  render.shadowMap.enabled = true; render.shadowMap.type = T.PCFShadowMap;
  render.shadowMap.autoUpdate = false; // nada se mueve: se recalcula solo al desplazarse
  s.bias = -0.0002; Object.assign(s.camera, { near: 1, far: 1600 });

  const sombras = () => {
    const { sombras: lado, alcanceSombras: a } = ajustes.valores, l = Math.min(lado, render.capabilities.maxTextureSize);
    luz.castShadow = l > 0;
    if (s.mapSize.x !== l || !l) { s.map?.dispose(); s.map = null; }
    if (!l) return;
    s.mapSize.setScalar(l);
    Object.assign(s.camera, { left: -a, right: a, top: a, bottom: -a }); s.camera.updateProjectionMatrix();
    s.normalBias = Math.max(0.12, a / l); // medio píxel de sombra: con menos aparecen rayas
    render.shadowMap.needsUpdate = true;
  };
  ajustes.registrar('resolucion', () => {}); // se lee en cada cuadro
  ajustes.registrar('sombras', sombras); ajustes.registrar('alcanceSombras', sombras); ajustes.registrar('edificios', ponerRadio);
  ajustes.alCambiar(() => { if (ajustes.preajuste !== 'automatica') regulador = new Regulador(); });

  return {
    /** Parte de la resolución de la pantalla que se está usando. */
    get escala() { return ajustes.preajuste === 'automatica' ? regulador.escala : ajustes.valores.resolucion; },
    /** Justo antes de dibujar: `ms` desde el cuadro anterior, o 0 si no hay que medir. */
    paso(ms: number) {
      if (ms && ajustes.preajuste === 'automatica') regulador.cuadro(ms);
      const p = Math.min(devicePixelRatio, 2) * this.escala;
      if (p !== pixeles) render.setPixelRatio(pixeles = p);
    },
    /** La sombra acompaña al que mira, a saltos de 20 m para que los bordes no tiemblen al caminar. */
    sombrear(x: number, z: number, y: number) {
      const X = Math.round(x / 20) * 20, Z = Math.round(z / 20) * 20, { target } = luz;
      if (target.position.x === X && target.position.z === Z) return;
      target.position.set(X, y, Z); luz.position.copy(target.position).addScaledVector(SOL, 800); target.updateMatrixWorld(); render.shadowMap.needsUpdate = true;
    },
  };
}
