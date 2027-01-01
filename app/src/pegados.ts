import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Casa } from './casas';
import type { Edificio } from './edificios';
import type { Ediciones } from './ediciones';
import type { Mudados } from './mudados';
import { focosEn, juntasDe } from './muebles';
import { alumbrar, type Foco } from './faroles';
import { dondeVa, type Obra, type Pegado } from './pegado';
import { materialDe, type Material } from './piezas';
import { paredes, type Propias } from './propias';

type Lugar = [este: number, norte: number];
/** El edificio de algo pegado: null si no existe o se borró; undefined si todavía no se sabe. */
export type Buscar = (casa: string, en: Lugar) => Promise<Obra | null | undefined>;
export const deEdificio = (e: Pick<Edificio, 'anillos' | 'piso' | 'pisos' | 'alto'>, origen: Lugar): Obra => ({ anillos: e.anillos, origen, piso: e.piso, alto: e.pisos * e.alto });
export const deCasa = (c: Casa): Obra => ({ anillos: [c.anillo], origen: [0, 0], piso: c.piso, alto: c.alto });

/** Busca un edificio donde esté: casa propia, mudado, del centro o de las simples. `traer`: uno del centro como vino. `casas`: las simples, o undefined mientras no bajaron. */
export function buscador(q: { ed: () => Ediciones; propias: Propias; mudados: Mudados; traer: (id: string, en: Lugar) => Promise<{ e: Edificio; origen: Lugar } | null>; casas: () => { todas: Casa[] } | undefined }): Buscar {
  return async (id, en) => {
    const ed = q.ed(), propia = ed.casas?.find((c) => c.id === id); if (propia) { const h = q.propias.de(id); return h ? { ...deEdificio(h.e, h.c.en), nombres: paredes(h.c) } : undefined; }
    const cambio = ed.edificios[id], simple = () => { const l = q.casas(); if (!l) return undefined; const c = l.todas.find((v) => v.id === id); return c ? deCasa(c) : null; }; if (cambio?.cambios.fuera) return null;
    const m = q.mudados.de(id); if (m) return deEdificio(m.e, m.origen); const d = await q.traer(cambio?.copia ?? id, en); if (!d) return simple();
    return cambio?.cambios.lugar ? undefined : deEdificio({ ...d.e, pisos: cambio?.cambios.pisos ?? d.e.pisos }, d.origen); // mudado: todavía no se armó
  };
}

/** Metros desde los que se ven. */
const LEJOS = 280, REINTENTO = 500, INTENTOS = 40;
interface Lote { casa: string; en: Lugar; lista: Pegado[]; de: unknown[]; centro: Lugar; grupo?: T.Group; busca?: boolean; cuando: number; intentos: number }

/** Dibuja lo pegado a las paredes: un grupo por edificio, que se arma cuando uno se acerca. */
export class Pegados {
  readonly grupo = new T.Group(); private lotes = new Map<string, Lote>(); /** El edificio que se está arrastrando: lo suyo se esconde hasta soltarlo. */ oculto: string | null = null;
  /** Apareció o se fue algo que da sombra. */ alArmar: () => void = () => {};
  constructor(private buscar: Buscar, private granito: T.Texture) { this.grupo.name = 'pegados'; }
  /** Lo pegado a un edificio, si ya se armó (editor). */
  de(casa: string) { return this.lotes.get(casa)?.grupo; }
  /** Lo que todavía se está por armar cerca de la cámara. */
  get faltan() { let n = 0; for (const l of this.lotes.values()) if (l.busca) n++; return n; }
  editar(ed: Ediciones) {
    const por = new Map<string, Pegado[]>(); for (const p of ed.pegados ?? []) { const l = por.get(p.casa); l ? l.push(p) : por.set(p.casa, [p]); }
    for (const [casa, l] of this.lotes) if (!por.has(casa)) { this.lotes.delete(casa); this.soltar(l); }
    for (const [casa, lista] of por) {
      const propia = ed.casas?.find((c) => c.id === casa), cambio = ed.edificios[casa]?.cambios, de = [propia, cambio, ...lista], ya = this.lotes.get(casa); if (ya && ya.de.length === de.length && ya.de.every((v, i) => v === de[i])) continue;
      const en = lista[0].en, corre = cambio?.lugar?.corre ?? [0, 0]; if (ya) this.soltar(ya);
      this.lotes.set(casa, { casa, en, lista, de, centro: propia ? propia.en : [en[0] + corre[0], en[1] + corre[1]], cuando: -Infinity, intentos: 0 });
    }
  }
  /** Rehace todo: cambió la altura de algo. */
  apoyar() { for (const l of this.lotes.values()) { this.soltar(l); l.grupo = undefined; l.intentos = 0; l.cuando = -Infinity; } }
  /** Una vez por cuadro. */
  actualizar(x: number, z: number, ahora = performance.now()) {
    for (const l of this.lotes.values()) {
      const cerca = Math.hypot(l.centro[0] - x, l.centro[1] + z) < LEJOS; if (l.grupo) { l.grupo.visible = cerca && this.oculto !== l.casa; continue; }
      if (!cerca || l.busca || l.intentos >= INTENTOS || ahora - l.cuando < REINTENTO) continue; l.busca = true; l.cuando = ahora; l.intentos++;
      void this.buscar(l.casa, l.en).then((o) => { l.busca = false; if (o === undefined || this.lotes.get(l.casa) !== l) return; l.grupo = o ? this.armar(l.lista, o) : new T.Group(); this.grupo.add(l.grupo); this.alArmar(); }, (e) => { l.busca = false; console.warn('pegados', l.casa, e); });
    }
  }
  private armar(lista: readonly Pegado[], o: Obra): T.Group {
    const g = new T.Group(), juntos = new Map<Material, T.BufferGeometry[]>(), focos: Foco[] = [], m = new T.Matrix4(), arriba = new T.Vector3(0, 1, 0);
    for (const p of lista) {
      const d = dondeVa(o, p); if (!d) continue; m.compose(new T.Vector3(d.x, d.y, d.z), new T.Quaternion().setFromAxisAngle(arriba, d.giro), new T.Vector3().setScalar(p.escala ?? 1));
      const juntas = juntasDe(p.tipo, p.datos); focos.push(...focosEn(juntas, m));
      for (const [material, forma] of juntas) { const q = forma.clone().applyMatrix4(m), l = juntos.get(material); l ? l.push(q) : juntos.set(material, [q]); }
    }
    for (const [material, partes] of juntos) { const malla = new T.Mesh(mergeGeometries(partes), materialDe(material, this.granito)); for (const q of partes) q.dispose(); malla.castShadow = malla.receiveShadow = true; g.add(malla); }
    if (focos.length) g.add(...alumbrar(focos));
    return g;
  }
  private soltar(l: Lote) { if (!l.grupo) return; this.grupo.remove(l.grupo); l.grupo.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); }); this.alArmar(); }
}
