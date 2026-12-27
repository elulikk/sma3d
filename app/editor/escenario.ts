import * as T from 'three';
import { Edificios, type Edificio } from '../src/edificios';
import type { Cerco, Lugar, Objeto } from '../src/ediciones';
import { DE_OBRA } from '../src/deObra';
import { dibujado } from '../src/reemplazos';
import { juntasDe } from '../src/muebles';
import { materialDe } from '../src/piezas';
import { dentroDe } from '../src/relieve';
import type { Obra } from '../src/pegado';
import type { Mundo } from './mundo';

/*
 * Lo que se ve «en limpio» mientras se edita un edificio: el mapa queda oscurecido y esto se dibuja de nuevo encima, así que nada lo tapa.
 * Devuelve grupos: los que el mapa ya tiene aparte (casas propias, mudados, cosas en las paredes) sirven tal cual; lo demás se arma acá una
 * copia, porque el mapa junta los edificios y los cercos de a muchos.
 */
export interface Pedido { id: string; obra: Obra | null; e: { e: Edificio; origen: Lugar } | null; cercos: Cerco[]; previas: (T.Object3D | null)[] }

export class Escenario {
  private edificio: { de: unknown; grupo: T.Object3D; soltar: () => void } | null = null;
  private cercos = new Map<Cerco, T.Group>();
  private cosas: { clave: unknown[]; grupo: T.Group } | null = null;
  constructor(private mundo: Mundo) {}

  partes({ id, obra, e, cercos, previas }: Pedido): T.Object3D[] {
    const { mundo } = this, l: T.Object3D[] = [], previa = previas.find((g) => g), suma = (g?: T.Object3D | null) => { if (g) l.push(g); };
    const propia = mundo.propias.de(id), mudado = mundo.mudados.de(id), hito = mundo.hito(id) ?? (obra && !dibujado(id) ? this.singular(id, obra) : undefined);
    if (previa) suma(previa); // se está arrastrando: se ve dónde va, y el original queda atenuado
    else if (propia) suma(propia.grupo);
    else if (mudado) suma(mudado.grupo);
    else { suma(hito); suma(this.delMapa(id, e)); } // de los hechos a mano, el mapa puede dibujar una parte (el techo)
    suma(mundo.pegados.de(id));
    for (const [c, g] of this.cercos) if (!cercos.includes(c)) { this.tirar(g); this.cercos.delete(c); }
    for (const c of cercos) { let g = this.cercos.get(c); if (!g) this.cercos.set(c, (g = this.puesto(mundo.cercos.solo(c)))); l.push(g); }
    if (!previa && obra) suma(this.sueltas(id, obra));
    return l;
  }
  /** Lo arma de nuevo la próxima vez: cambió el suelo, o se salió. */
  vaciar() {
    if (this.edificio) { this.mundo.escena.remove(this.edificio.grupo); this.edificio.soltar(); this.edificio = null; }
    for (const g of this.cercos.values()) this.tirar(g); this.cercos.clear();
    if (this.cosas) { this.mundo.escena.remove(this.cosas.grupo); this.cosas = null; }
  }
  private hallado: { id: string; g?: T.Object3D } = { id: '' };
  private singular(id: string, { anillos: [a], origen: [ox, oy] }: Obra) {
    if (this.hallado.id !== id) { const xs = a.filter((_, i) => !(i % 2)), ys = a.filter((_, i) => i % 2); this.hallado = { id, g: this.mundo.singular([(Math.min(...xs) + Math.max(...xs)) / 2 + ox, (Math.min(...ys) + Math.max(...ys)) / 2 + oy]) }; }
    return this.hallado.g;
  }
  /** Las copias no salen en el dibujo normal del mapa. */
  private puesto<G extends T.Object3D>(g: G): G { g.traverse((o) => o.layers.disableAll()); this.mundo.escena.add(g); return g; }
  private tirar(g: T.Group) { this.mundo.escena.remove(g); g.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); }); }
  private delMapa(id: string, q: Pedido['e']): T.Object3D | null {
    const casas = q ? undefined : this.mundo.casas, casa = casas?.todas.find((c) => c.id === id), de = q?.e ?? (casa && JSON.stringify(casa));
    if (this.edificio && this.edificio.de === de) return this.edificio.grupo;
    if (this.edificio) { this.mundo.escena.remove(this.edificio.grupo); this.edificio.soltar(); this.edificio = null; }
    if (q) { const obra = new Edificios({ origen: q.origen, edificios: [q.e] }, this.mundo.materiales); this.edificio = { de, grupo: this.puesto(obra.grupo), soltar: () => obra.soltar() }; }
    else if (casa && casas) { const forma = casas.mallaDe(casa), m = new T.Mesh(forma, (casas.grupo.children[0] as T.Mesh).material); this.edificio = { de, grupo: this.puesto(m), soltar: () => forma.dispose() }; }
    return this.edificio?.grupo ?? null;
  }
  /** Las piezas que van con el edificio: las de su modelo hecho a mano, y lo que tiene encima o pegado a la planta. */
  private sueltas(id: string, obra: Obra): T.Group {
    const { mundo } = this, a = obra.anillos[0], [ox, oy] = obra.origen, xs = a.filter((_, i) => !(i % 2)), ys = a.filter((_, i) => i % 2);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2 + ox, cy = (Math.min(...ys) + Math.max(...ys)) / 2 + oy, radio = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
    const armados = mundo.chunks.armados, clave = [id, mundo.capa, armados.length, a[0] + ox, a[1] + oy];
    if (this.cosas && this.cosas.clave.every((v, i) => v === clave[i])) return this.cosas.grupo;
    if (this.cosas) mundo.escena.remove(this.cosas.grupo);
    const adentro = ([x, y]: Lugar) => [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].some(([u, v]) => dentroDe(obra.anillos, x - ox + u, y - oy + v));
    const va = (o: Objeto) => (DE_OBRA.has(o.tipo) ? Math.hypot(o.en[0] - cx, o.en[1] - cy) < radio + 1 : (o.capa === 'puestos' || !!o.cosa) && adentro(o.en));
    const g = new T.Group();
    for (const [k] of armados) for (const o of mundo.objetos(k)) {
      if (!va(o)) continue; const [, , giro, escala, datos] = o.puesto;
      const p = new T.Group(); p.position.set(o.en[0], mundo.suelo(o.en[0], -o.en[1]) + (datos?.sube ?? 0), -o.en[1]); p.rotation.y = giro; p.scale.setScalar(escala);
      for (const [material, forma] of juntasDe(o.tipo, datos)) p.add(new T.Mesh(forma, materialDe(material, mundo.granito)));
      g.add(p);
    }
    this.cosas = { clave, grupo: this.puesto(g) }; return g;
  }
}
