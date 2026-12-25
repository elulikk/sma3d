import * as T from 'three';
import { ANCHOS_PASARELA, clavePasarela, cruzar, type PasarelaMovida } from '../src/arroyosCambiados';
import type { DatosArroyos } from '../src/arroyo';
import type { Ediciones, Lugar } from '../src/ediciones';
import { dentroDe } from '../src/relieve';
import type { Mundo } from './mundo';

/*
 * Las pasarelas de madera del mapa: se corren a lo largo del arroyo y cambian de ancho. Los puentes de calle van con su calle y no se tocan.
 */
const r2 = (v: number) => Math.round(v * 100) / 100, L = Math.hypot;
const medio = (p: readonly number[]): Lugar => [(p[0] + p[2]) / 2, (p[1] + p[3]) / 2];
const lejos = (p: readonly number[], x: number, y: number) => { const u = p[2] - p[0], v = p[3] - p[1], t = Math.min(1, Math.max(0, ((x - p[0]) * u + (y - p[1]) * v) / (u * u + v * v || 1))); return L(p[0] + u * t - x, p[1] + v * t - y); };
export const quietaPasarela = (p: PasarelaMovida, ancho: number) => L(medio(p.era)[0] - p.en[0], medio(p.era)[1] - p.en[1]) < 0.3 && Math.abs(p.ancho - ancho) < 0.05;
/** Pone, cambia o saca (null) el cambio de una pasarela. `ancho`: el que traía. */
export function conPasarela(ed: Ediciones, clave: string, p: PasarelaMovida | null, ancho = 0): Ediciones { const { pasarelas = {}, ...n } = ed, l = { ...pasarelas }; if (p && !quietaPasarela(p, ancho)) l[clave] = p; else delete l[clave]; return Object.keys(l).length ? { ...n, pasarelas: l } : n; }
/** Por qué no se puede poner ahí, o nada. `otras`: las demás. */
export function fallaPasarela(p: readonly number[], d: Pick<DatosArroyos, 'puentes'>, otras: readonly (readonly number[])[], estorba: (x: number, y: number) => '' | 'casa' | 'calle'): string {
  const largo = L(p[2] - p[0], p[3] - p[1]), n = Math.ceil(largo); if (Math.abs(p[5] - p[6]) > largo * 0.2) return 'Ahí una orilla queda mucho más alta que la otra.';
  for (let i = 0; i <= n; i++) {
    const x = p[0] + ((p[2] - p[0]) * i) / n, y = p[1] + ((p[3] - p[1]) * i) / n, aire = p[4] / 2 + 1; if (otras.some((q) => lejos(q, x, y) < aire + q[4] / 2)) return 'Ahí ya hay otra pasarela.';
    for (const { piso } of d.puentes) for (let k = 0; k < piso.length; k += 6) { const t = piso.slice(k, k + 6); if (Math.abs(t[0] - x) < 90 && Math.abs(t[1] - y) < 90 && (dentroDe([t], x, y) || [0, 2, 4].some((o) => lejos([t[o], t[o + 1], t[(o + 2) % 6], t[(o + 3) % 6]], x, y) < aire))) return 'Ahí ya hay un puente.'; }
  }
  for (const o of [0, 2]) { const q = estorba(p[o], p[o + 1]); if (q) return q === 'casa' ? 'De un lado hay una casa.' : 'De un lado cae sobre una calle.'; } return '';
}

interface Con { mundo: Mundo; ed: () => Ediciones; cambiar: (n: Ediciones, clave?: string) => void; avisar: (t: string, ms?: number) => void; dibujar: () => void; suelo: (x: number, y: number) => T.Vector3 | null; vidrio: T.Material }
/** La pasarela elegida y su bolita. */
export class Pasarelas {
  readonly manijas = new T.Group(); readonly fantasma = new T.Group(); private que: string | null = null; private agarre: { desde: Lugar; movio: boolean; p?: PasarelaMovida } | null = null;
  private bola = new T.Mesh(new T.SphereGeometry(1, 16, 12), new T.MeshBasicMaterial({ color: 0xff7a3c, toneMapped: false, fog: false })); private caja = new T.BoxGeometry(1, 1, 1);
  constructor(private con: Con) { con.mundo.encima.add(this.fantasma, this.manijas); }
  private get crudas() { return this.con.mundo.pasarelas; }
  private indice(clave: string) { return this.crudas.findIndex((p) => clavePasarela(p) === clave); }
  /** Cómo está puesta ahora: dos puntas, ancho y la altura de cada una. */
  de(clave: string): number[] | undefined { return this.con.mundo.arroyosHoy?.pasarelas[this.indice(clave)]; }
  /** La que pasa por un lugar. */
  en(x: number, y: number): string | null { const i = this.con.mundo.arroyosHoy?.pasarelas.findIndex((p) => lejos(p, x, y) < p[4] / 2 + 0.7) ?? -1; return i < 0 ? null : clavePasarela(this.crudas[i]); }
  private cambio(clave: string): PasarelaMovida { const c = this.crudas[this.indice(clave)]; return this.con.ed().pasarelas?.[clave] ?? { era: c.slice(0, 4) as PasarelaMovida['era'], en: medio(c).map(r2) as Lugar, ancho: c[4] }; }
  marcar(clave: string | null) {
    this.manijas.clear(); this.fantasma.clear(); this.que = clave; const p = clave && this.de(clave); if (!p) return; this.ver(p); const [x, y] = medio(p); this.bola.position.set(x, Math.max((p[5] + p[6]) / 2, this.con.mundo.suelo(x, -y)) + 1.5, -y); this.manijas.add(this.bola); this.bola.visible = true; this.medir();
  }
  private ver(p: readonly number[]) { this.fantasma.clear(); const o = new T.Mesh(this.caja, this.con.vidrio), [x, y] = medio(p); o.position.set(x, Math.max((p[5] + p[6]) / 2, this.con.mundo.suelo(x, -y)) + 0.6, -y); o.scale.set(L(p[2] - p[0], p[3] - p[1]), 1.4, p[4] + 0.4); o.rotation.y = Math.atan2(p[3] - p[1], p[2] - p[0]); this.fantasma.add(o); }
  medir() { this.bola.scale.setScalar(Math.max(0.1, this.bola.position.distanceTo(this.con.mundo.camara.position) * 0.013)); }
  agarrar(r: T.Ray, x: number, y: number): boolean { const p = this.que && this.manijas.children.length && r.distanceToPoint(this.bola.position) < this.bola.scale.x * 1.7 && this.con.suelo(x, y); if (!p) return false; this.agarre = { desde: [p.x, -p.z], movio: false }; return true; }
  get arrastra() { return !!this.agarre; }
  /** Prueba un cambio: cómo quedaría y por qué no se puede. */
  private probar(clave: string, p: PasarelaMovida): { q: number[] | null; porque: string } {
    const { mundo } = this.con, d = mundo.arroyosHoy!, q = cruzar(p, d.cauces, mundo.alto), i = this.indice(clave); return q ? { q, porque: fallaPasarela(q, d, d.pasarelas.filter((_, j) => j !== i), (x, y) => mundo.estorbaPasarela(x, y)) } : { q, porque: 'Una pasarela va siempre sobre un arroyo.' };
  }
  arrastrar(x: number, y: number) {
    const g = this.agarre, clave = this.que, s = g && this.con.suelo(x, y); if (!g || !clave || !s) return; if (!g.movio && L(s.x - g.desde[0], -s.z - g.desde[1]) < 0.3) return; g.movio = true;
    const p = { ...this.cambio(clave), en: [r2(s.x), r2(-s.z)] as Lugar }, r = this.probar(clave, p); if (r.porque) this.con.avisar(r.porque, 1500); else { g.p = { ...p, en: medio(r.q!).map(r2) as Lugar }; this.con.avisar(''); this.ver(r.q!); this.bola.visible = false; } this.con.dibujar(); // donde no se puede queda en el último lugar bueno
  }
  soltar(cancela = false) { const g = this.agarre, clave = this.que; this.agarre = null; if (!g || !clave) return; if (cancela || !g.p) { this.marcar(clave); return this.con.dibujar(); } this.guardar(clave, g.p); }
  /** Cambia el ancho. Devuelve por qué no se pudo, o nada. */
  ancho(clave: string, v: number): string { const p = { ...this.cambio(clave), ancho: r2(Math.min(ANCHOS_PASARELA[1], Math.max(ANCHOS_PASARELA[0], v))) }, venia = !this.con.ed().pasarelas?.[clave], r = this.probar(clave, p); if (r.porque && !(venia && p.ancho < this.de(clave)![4])) return r.porque; this.guardar(clave, p, `${clave} ancho`); return ''; }
  private guardar(clave: string, p: PasarelaMovida, junto = '') { this.con.cambiar(conPasarela(this.con.ed(), clave, p, this.crudas[this.indice(clave)][4]), junto); }
}
