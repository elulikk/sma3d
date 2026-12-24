import type { Material, WebGLProgramParametersWithUniforms } from 'three';

/** Retoques de shader que se suman a un material sin pisar los que ya tiene, y que pasan a sus copias (la del relieve). */
type Retoque = (s: WebGLProgramParametersWithUniforms) => void;
const parches = new WeakMap<Material, [string, Retoque][]>();

export function parchar(m: Material, clave: string, retoque: Retoque) {
  const antes = m.onBeforeCompile, previa = parches.has(m) || Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (s, r) => { antes.call(m, s, r); retoque(s); };
  m.customProgramCacheKey = () => `${previa} ${clave}`;
  parches.set(m, [...(parches.get(m) ?? []), [clave, retoque]]);
}
export function copiarParches(de: Material, a: Material) { for (const [clave, retoque] of parches.get(de) ?? []) parchar(a, clave, retoque); }
