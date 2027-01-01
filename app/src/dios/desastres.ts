import * as T from 'three';
import { cotaAgua, type Lago, type Relieve } from '../relieve';
import { DANO_U, type Dano } from './dano';
import { Materiales, Relleno } from './fuego';
import { BOCA, nivelOla, perfil, radioDe, suave, type Alza, type Ola } from './formas';
import { Lava } from './lava';
import { Particulas } from './particulas';
import type { Sonido } from './sonido';

export type Poder = 'volcan' | 'meteorito' | 'lluvia' | 'tsunami' | 'terremoto' | 'tornado' | 'rayo';
export type Fuerza = 0 | 1 | 2;
/** Un edificio: contorno (este, norte) y centro (este, sur). */
export interface Huella { a: number[]; x: number; z: number; r: number; cayo?: boolean }
export const huella = (a: number[]): Huella => { let x = 0, y = 0, r = 0; const n = a.length / 2; for (let i = 0; i < n; i++) { x += a[i * 2] / n; y += a[i * 2 + 1] / n; } for (let i = 0; i < n; i++) r = Math.max(r, Math.hypot(a[i * 2] - x, a[i * 2 + 1] - y)); return { a, x, z: -y, r }; };
/** Metros que alcanza cada poder, para la mira. */
export const ALCANCE: Record<Poder, [number, number, number]> = { volcan: [170, 290, 440], meteorito: [85, 210, 420], lluvia: [220, 420, 750], tsunami: [60, 120, 200], terremoto: [350, 800, 1600], tornado: [14, 24, 42], rayo: [6, 9, 14] };

/** Hasta dónde llega la onda de fuego de un meteorito, en radios del cráter. */
export const ONDA = 3.8;

interface Incendio { x: number; z: number; y: number; r: number; fin: number; h?: Huella; nivel: number; debe: number }
type Acto = (dt: number) => boolean; // false: terminó
const azar = Math.random, entre = (a: number, b: number) => a + azar() * (b - a), TAU = Math.PI * 2, FUEGOS = 56;

export interface Lugar {
  relieve: Relieve; lagos: Lago[]; dano: Dano; sonido: Sonido; ruido: T.Texture; alturas: T.Texture; version: string;
  edificios(): Huella[]; ojo: T.Vector3; avisar(t: string): void; sombras(): void; nublar(si: boolean): void; destello(f: number): void; apoyar(): void;
  /** El cascote y el ruido de un edificio que cae cerca (derrumbe.ts). */ ruina(x: number, z: number, r: number): void;
}

/** Cada desastre es una lista de actos que avanzan con el reloj; lo que rompen pasa por Dano. Todo se corta y se borra con `reconstruir`. */
export class Desastres {
  readonly grupo = new T.Group(); readonly m: Materiales; readonly p: Particulas;
  /** Cuánto se sacude la cámara, de 0 a 1 y pico. */ sacude = 0;
  private actos: Acto[] = []; private fuegos: Incendio[] = []; private alzas: Alza[] = []; private rellenos: Relleno[] = []; private lavas: Lava[] = []; private sueltos: T.Mesh[] = []; private t = 0; private ola?: { o: Ola; x: number; z: number; cota: number; desde: number };

  constructor(private l: Lugar) {
    const { relieve: r } = l; this.p = new Particulas(l.ruido); this.m = new Materiales(l.ruido, l.alturas, new T.Vector4(r.x0, r.z0, r.lado, r.n), l.version); this.grupo.add(this.p.malla);
  }
  /** Una muestra de cada material, para prepararlos antes de que hagan falta. */
  muestras(): T.Object3D { const g = new T.Group(), una = new T.BoxGeometry(); una.setAttribute('color', new T.BufferAttribute(new Float32Array(72), 3)); for (const m of [this.m.roca, this.m.rayo, this.m.mira, this.m.bola, this.m.ola, this.m.manga, this.m.lava, this.m.onda, this.m.brasa()]) g.add(new T.Mesh(una, m)); g.children[0].receiveShadow = true; g.add(this.p.malla.clone()); return g; }
  get ocupado() { return this.actos.length > 0; }
  get hay() { return this.actos.length > 0 || this.l.dano.hay || this.alzas.length > 0; }

  cota(x: number, z: number) { return cotaAgua(this.l.lagos, x, z); }
  /** El piso o el agua, lo que esté más arriba. */
  piso = (x: number, z: number) => Math.max(this.l.relieve.altura(x, z), this.cota(x, z));

  lanzar(que: Poder, x: number, z: number, f: Fuerza, rumbo: number) {
    const r = ALCANCE[que][f];
    if (que === 'volcan') this.volcan(x, z, r, f);
    else if (que === 'meteorito') this.meteorito(x, z, r);
    else if (que === 'lluvia') this.lluvia(x, z, r, f);
    else if (que === 'tsunami') this.tsunami(x, z, f);
    else if (que === 'terremoto') this.terremoto(x, z, r, f);
    else if (que === 'tornado') this.tornado(x, z, r, rumbo);
    else this.rayo(x, z, r);
  }

  /** Una vez por cuadro. */
  paso(dt: number) {
    this.t += dt; this.m.t.value = this.t; const van = this.actos; this.actos = []; const quedan = van.filter((a) => a(dt)); this.actos = [...quedan, ...this.actos]; /* un acto puede empezar otros */ this.incendios(dt); this.sacude *= Math.exp(-dt * 1.6); this.p.paso(dt);
    if (this.l.dano.volcar(this.l.ojo.x, this.l.ojo.z)) this.l.sombras();
  }

  reconstruir() {
    this.actos = []; this.fuegos = []; this.ola = undefined; this.sacude = 0; for (const h of this.l.edificios()) h.cayo = false; for (const r of this.rellenos) { this.grupo.remove(r.grupo); r.soltar(); } for (const s of this.sueltos) { this.grupo.remove(s); s.geometry.dispose(); }
    for (const v of this.lavas) { this.grupo.remove(v.malla); v.soltar(); } this.lavas = []; this.rellenos = []; this.sueltos = []; this.alzas = []; this.l.relieve.alza = undefined; this.p.borrar(); this.l.dano.borrar(); this.l.sonido.callar(); this.l.nublar(false); this.l.apoyar(); this.l.sombras();
  }

  /** Metros sobre el mar a los que llega la ola en un punto, o -Infinity. */
  aguaEn(x: number, z: number) { const o = this.ola; if (!o) return -Infinity; const n = nivelOla(o.o, Math.hypot(x - o.x, z - o.z), this.t - o.desde); return n > 0.05 ? o.cota + n : -Infinity; }
  /** Hacia dónde empuja la ola, y con cuánta fuerza. */
  empuje(x: number, z: number): [number, number] { const o = this.ola; if (!o) return [0, 0]; const d = Math.hypot(x - o.x, z - o.z) || 1, q = o.o.vel * (this.t - o.desde) - d, v = 11 * Math.exp(-Math.max(q, 0) / 420); return [((x - o.x) / d) * v, ((z - o.z) / d) * v]; }

  // ---------- lo que comparten

  private lejos(x: number, z: number) { return Math.hypot(this.l.ojo.x - x, this.l.ojo.z - z); }
  private temblar(x: number, z: number, f: number, alcance: number) { this.sacude = Math.min(1.6, Math.max(this.sacude, f * Math.max(0, 1 - this.lejos(x, z) / alcance))); }
  private *cerca(x: number, z: number, r: number) { for (const h of this.l.edificios()) if (!h.cayo && Math.hypot(h.x - x, h.z - z) < r + h.r * 0.6) yield h; }
  private derrumbar(h: Huella, polvo = true) {
    if (h.cayo) return; h.cayo = true; this.l.dano.edificio(h.a); const lejos = this.lejos(h.x, h.z); if (lejos < 300) this.l.ruina(h.x, h.z, h.r); if (!polvo || lejos > 2500) return;
    const y = this.piso(h.x, h.z), n = Math.min(7, 3 + h.r / 4); for (let i = 0; i < n; i++) { const a = azar() * TAU; this.p.una('polvo', h.x + Math.cos(a) * h.r * 0.5, y + entre(1, 5), h.z + Math.sin(a) * h.r * 0.5, Math.cos(a) * 4, entre(1, 5), Math.sin(a) * 4, entre(2.5, 5), h.r * 0.4, h.r * 1.3); }
  }
  /** Todo lo que está en pie en un círculo desaparece; los edificios, enteros. */
  private arrasar(x: number, z: number, r: number, quema = 0, polvo = false) { this.l.dano.circulo(x, z, r, quema); for (const h of this.cerca(x, z, r)) this.derrumbar(h, polvo); }

  /** Prende fuego un edificio, o un pedazo de monte. Al apagarse no queda nada. */
  private prender(x: number, z: number, r: number, h?: Huella, nivel = 0, igual = false) {
    if (this.fuegos.length >= FUEGOS || h?.cayo || this.cota(x, z) > this.l.relieve.altura(x, z) || (!igual && this.l.dano.celdas.tiene(x, z)) || this.fuegos.some((f) => (h ? f.h === h : Math.hypot(f.x - x, f.z - z) < r))) return;
    this.fuegos.push({ x, z, y: this.l.relieve.altura(x, z), r, fin: this.t + entre(9, 17), h, nivel, debe: 0 });
  }
  private prenderCerca(x: number, z: number, r: number, casas: number, montes: number) {
    let n = 0; for (const h of this.cerca(x, z, r)) { if (n >= casas) break; if (azar() < 0.7) { this.prender(h.x, h.z, h.r, h); n++; } }
    for (let i = 0; i < montes; i++) { const a = azar() * TAU, d = r * Math.sqrt(azar()); this.prender(x + Math.cos(a) * d, z + Math.sin(a) * d, entre(7, 13)); }
  }
  private incendios(dt: number) {
    const ardiendo = this.fuegos; if (!ardiendo.length) return; const quedan: Incendio[] = []; this.fuegos = quedan;
    for (const f of ardiendo) {
      const s = Math.min(1, f.r / 9), lejos = this.lejos(f.x, f.z), ahorro = lejos > 1500 ? 0.35 : 1; f.debe += dt * 13 * ahorro;
      for (; f.debe >= 1; f.debe--) {
        const a = azar() * TAU, d = f.r * (f.h ? 0.85 : 0.7) * Math.sqrt(azar()), alto = f.h ? 9 : 5, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; this.p.una('fuego', x, f.y + entre(0.5, alto) * s, z, 0, entre(3, 7), 0, entre(0.7, 1.4), entre(1.2, 2.4) * s + 0.6, entre(2.5, 4.5) * s / Math.sqrt(ahorro));
        if (azar() < 0.27) this.p.una('humo', x, f.y + (alto + 2) * s, z, 0, entre(5, 9), 0, entre(6, 11), 3 * s + 1, entre(9, 16) * s / Math.sqrt(ahorro));
      }
      if (this.t < f.fin) { quedan.push(f); continue; }
      if (f.h) { this.derrumbar(f.h); this.l.dano.circulo(f.x, f.z, 0, f.r * 1.5); } else this.l.dano.circulo(f.x, f.z, f.r, f.r * 1.5);
      if (f.nivel < 3 && azar() < 0.42) { const a = azar() * TAU, h = [...this.cerca(f.x, f.z, f.r + 16)].find(() => azar() < 0.5); if (h) this.prender(h.x, h.z, h.r, h, f.nivel + 1); else this.prender(f.x + Math.cos(a) * f.r * 1.9, f.z + Math.sin(a) * f.r * 1.9, f.r, undefined, f.nivel + 1); }
    }
  }

  private alzar(que: Alza['que'], x: number, z: number, r: number, h: number, g: number): Relleno {
    for (const v of this.lavas) v.remover(x, z, r); const { relieve } = this.l, a: Alza = { que, x, z, r, h, g }, nuevo = new Relleno(a, (u, v) => relieve.altura(u, v), this.m); this.alzas.push(a); this.rellenos.push(nuevo); this.grupo.add(nuevo.grupo);
    relieve.alza = (u, v, y) => { for (const q of this.alzas) { const d = Math.hypot(u - q.x, v - q.z); if (d < q.r) y += perfil(q, d, Math.atan2(v - q.z, u - q.x)); } for (const q of this.lavas) y += q.f.espesor(u, v); return y; }; if (que === 'crater') for (const v of this.lavas) v.remover(x, z, r); return nuevo; // la de al lado va a caer adentro
  }
  private suelta<M extends T.Material>(g: T.BufferGeometry, m: M, orden = 0) { const q = new T.Mesh(g, m); q.frustumCulled = false; q.renderOrder = orden; this.sueltos.push(q); this.grupo.add(q); return q; }
  private quitar(q: T.Mesh) { this.grupo.remove(q); q.geometry.dispose(); this.sueltos = this.sueltos.filter((s) => s !== q); }

  // ---------- meteoritos

  private meteorito(x: number, z: number, r: number, aviso = true) {
    const ang = azar() * TAU, dura = aviso ? 3.4 : 2.2, y = this.piso(x, z), de = new T.Vector3(x + Math.cos(ang) * 1500, y + 2100, z + Math.sin(ang) * 1500), a = new T.Vector3(x, y, z), bola = this.suelta(new T.IcosahedronGeometry(r * 0.13 + 1, 2), this.m.bola), v = new T.Vector3(); let k = 0, debe = 0;
    if (aviso) this.l.sonido.golpe(0.5, dura + 1, 900, 0, dura * 0.9);
    this.actos.push((dt) => {
      const antes = k; k += dt / dura; bola.position.lerpVectors(de, a, Math.min(1, k)); bola.rotation.set(k * 9, k * 7, 0); debe += dt * 130;
      for (; debe >= 1; debe--) { v.lerpVectors(de, a, antes + (k - antes) * azar()); const s = r * 0.13 + 1; this.p.una('fuego', v.x, v.y, v.z, entre(-4, 4), entre(-4, 4), entre(-4, 4), entre(0.4, 0.9), s * 1.5, s * 2.6); if (azar() < 0.4) this.p.una('humo', v.x, v.y, v.z, 0, 0, 0, entre(4, 8), s * 1.2, s * 5); }
      if (k < 1) return true; this.quitar(bola); this.impacto(x, z, r); return false;
    });
  }
  private impacto(x: number, z: number, r: number, conCrater = r > 12) {
    const { relieve, dano, sonido } = this.l, y = this.piso(x, z), lejos = this.lejos(x, z), cota = this.cota(x, z), agua = cota > -1e6 && cota >= relieve.altura(x, z); this.temblar(x, z, 0.35 + r / 130, 900 + r * 25); sonido.golpe(Math.min(1.4, 0.5 + r / 90), 2 + r / 40, 1400, lejos); this.l.destello(Math.min(0.85, r / 110) * Math.max(0, 1 - lejos / 5000));
    if (agua) {
      for (let i = 0; i < 160; i++) { const a = azar() * TAU, s = azar(); this.p.una('agua', x + Math.cos(a) * r * 0.5 * s, y, z + Math.sin(a) * r * 0.5 * s, Math.cos(a) * r * 0.35 * s, entre(0.5, 1) * Math.sqrt(r) * 6, Math.sin(a) * r * 0.35 * s, entre(4, 8), r * 0.12, r * 0.35); }
      if (r > 30) this.olear(x, z, r * 0.16, 30 + r / 8); return;
    }
    if (conCrater && !dano.lleno && !this.alzas.some((q) => q.que === 'volcan' && Math.hypot(q.x - x, q.z - z) < q.r + r)) {
      const nuevo = this.alzar('crater', x, z, r, r * (r > 60 ? 0.25 : 0.3), 1); dano.crater(x, z, r * 0.975); let q = 1; this.actos.push((dt) => { q = Math.max(0, q - dt / 55); nuevo.brasa.uniforms.calor.value = q; nuevo.grupo.children[1].visible = q > 0; return q > 0; });
    }
    this.arrasar(x, z, r * 1.2, r * 2.5); if (r > 18) { this.expandir(x, z, r, r * (r > 60 ? ONDA : 2.6)); if (r > 60) this.hongo(x, y, z, r); } else this.prenderCerca(x, z, r * 2.3, Math.min(14, 3 + r / 9), Math.min(10, 2 + r / 14));
    for (let i = 0; i < 46; i++) { const a = azar() * TAU, s = Math.sqrt(azar()); this.p.una('fuego', x + Math.cos(a) * r * 0.5 * s, y + r * 0.1, z + Math.sin(a) * r * 0.5 * s, Math.cos(a) * r * 0.5 * s, entre(0.2, 0.9) * r, Math.sin(a) * r * 0.5 * s, entre(0.9, 2.4), r * 0.22, r * entre(0.4, 0.7)); }
    for (let i = 0; i < 54; i++) { const a = (i / 54) * TAU; this.p.una('polvo', x + Math.cos(a) * r * 0.7, y + r * 0.06, z + Math.sin(a) * r * 0.7, Math.cos(a) * r * entre(0.9, 1.6), entre(1, r * 0.14), Math.sin(a) * r * entre(0.9, 1.6), entre(3, 6), r * 0.2, r * entre(0.45, 0.8)); }
    for (let i = 0; i < 70; i++) { const a = azar() * TAU, s = entre(0.3, 1) * Math.sqrt(r) * 3.4, t = Math.max(0.5, r / 60); this.p.una('piedra', x, y + 2, z, Math.cos(a) * s, s * entre(0.7, 1.8), Math.sin(a) * s, entre(3, 6), entre(0.4, 1.6) * t, entre(0.3, 1.2) * t); }
    for (let i = 0; i < 34; i++) this.p.una('humo', x + entre(-0.4, 0.4) * r, y + entre(0, r * 0.4), z + entre(-0.4, 0.4) * r, entre(-2, 2), entre(0.3, 1.1) * r, entre(-2, 2), entre(8, 18), r * 0.3, r * entre(0.8, 1.4));
  }
  /** La onda de fuego: un anillo que sale del impacto, borra lo que alcanza y deja incendios. Sobre el agua se apaga. */
  private expandir(x: number, z: number, r: number, hasta: number) {
    const { dano, relieve, sonido } = this.l, N = 180, M = 7, g = new T.BufferGeometry(), pos = new T.BufferAttribute(new Float32Array((N + 1) * (M + 1) * 3), 3).setUsage(T.DynamicDrawUsage), ao: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) for (let k = 0; k <= M; k++) { ao.push((i / N) * TAU, k / M); if (i && k) { const q = i * (M + 1) + k; idx.push(q, q - 1, q - M - 2, q, q - M - 2, q - M - 1); } }
    g.setAttribute('position', pos); g.setAttribute('aO', new T.Float32BufferAttribute(ao, 2)); g.setIndex(idx); const m = this.m.onda.clone(); for (const k of ['tRui', 't']) m.uniforms[k] = this.m.onda.uniforms[k]; const malla = this.suelta(g, m, 1045), forma = m.uniforms.forma.value as T.Vector3;
    const pisos = new Float32Array(N + 1), disco = dano.celdas.disco(x, z, r), van = [...this.cerca(x, z, hasta)].map((h) => ({ h, d: Math.hypot(h.x - x, h.z - z) })).sort((a, b) => a.d - b.d); let frente = r * 0.7, marcado = r, i = 0, prende = 0, debe = 0; const alto = Math.min(150, 10 + r * 0.32);
    this.actos.push((dt) => {
      const k = Math.min(1, frente / hasta), vel = (0.9 - 0.62 * k) * Math.min(260, 70 + hasta * 0.24); frente += vel * dt; const e = alto * suave(0, 0.12, k) * (1 - 0.4 * k); forma.set(frente, e, (1 - suave(0.82, 1, k)) * 0.96);
      for (let a = 0; a <= N; a++) {
        const w = ((a % N) / N) * TAU, c = Math.cos(w), s = Math.sin(w), y = (pisos[a] = this.piso(x + c * frente, z + s * frente)); // un rollo: se infla adelante y arriba cae para atrás
        for (let q = 0; q <= M; q++) { const v = q / M, d = Math.max(0, frente + e * (0.55 * Math.sin(v * Math.PI * 0.8) - 1.5 * v * v)); pos.setXYZ(a * (M + 1) + q, x + c * d, y - 2 + v * e * 1.35, z + s * d); }
      } pos.needsUpdate = true;
      const total = hasta * 0.82; if (frente - marcado > 16 || (k >= 1 && marcado < total)) { marcado = frente; const q = Math.min(frente, total); if (q > disco.r) { disco.r = q; dano.circulo(x, z, q, 0, false); } dano.circulo(x, z, 0, Math.min(frente * 1.1, hasta * 1.15)); }
      for (; i < van.length && van[i].d < frente; i++) { const { h, d } = van[i]; if (d < total || azar() < 0.4) this.derrumbar(h, azar() < 0.3); else if (azar() < 0.6) this.prender(h.x, h.z, h.r, h, 1); }
      if (frente > r * 1.3 && (prende -= dt) < 0) { prende = 0.09; const w = azar() * TAU, d = frente - entre(5, 30); this.prender(x + Math.cos(w) * d, z + Math.sin(w) * d, entre(8, 14), undefined, 2, true); }
      for (debe += dt * 420 * (1 - k); debe >= 1; debe--) { const a = Math.floor(azar() * N), w = (a / N) * TAU, c = Math.cos(w), s = Math.sin(w); this.p.una(azar() < 0.4 ? 'fuego' : azar() < 0.5 ? 'polvo' : 'humo', x + c * (frente - e * 0.5), pisos[a] + entre(0, e * 0.8), z + s * (frente - e * 0.5), c * vel * 0.35, entre(4, 16), s * vel * 0.35, entre(3, 7), e * 0.35, e * entre(0.8, 1.5)); }
      const lejos = Math.abs(this.lejos(x, z) - frente); this.sacude = Math.max(this.sacude, 1.1 * (1 - 0.6 * k) * Math.max(0, 1 - lejos / 260)); if (lejos < vel * dt * 2) sonido.golpe(1.1, 2.5, 900, 0);
      if (k < 1) return true; this.quitar(malla); m.dispose(); for (let q = 0; q < 14; q++) { const w = azar() * TAU, d = hasta * entre(0.84, 1); if (relieve.adentro(x, z, hasta)) this.prender(x + Math.cos(w) * d, z + Math.sin(w) * d, entre(8, 14)); } return false;
    });
  }
  /** La nube que sube del impacto y se abre arriba. */
  private hongo(x: number, y: number, z: number, r: number) {
    let t = 0, debe = 0; this.actos.push((dt) => {
      t += dt; for (debe += dt * 26 * (1 - t / 7); debe >= 1; debe--) { const w = azar() * TAU, c = Math.cos(w), s = Math.sin(w), arriba = azar() < 0.55, q = arriba ? r * entre(0.3, 0.75) : r * 0.12; this.p.una(t < 1.1 ? 'fuego' : 'humo', x + c * r * 0.2, y + r * 0.2, z + s * r * 0.2, c * q, r * (arriba ? entre(2.5, 3.1) : entre(0.3, 2.6)), s * q, t < 1.1 ? entre(2, 3.5) : entre(12, 20), r * 0.25, r * (arriba ? entre(0.65, 0.95) : entre(0.35, 0.5))); }
      return t < 7;
    });
  }
  private lluvia(x: number, z: number, r: number, f: Fuerza) {
    let faltan = [9, 14, 22][f], espera = 0; this.actos.push((dt) => {
      if ((espera -= dt) > 0) return true; espera = entre(0.35, 1.1); const a = azar() * TAU, d = r * Math.sqrt(azar()); this.meteorito(x + Math.cos(a) * d, z + Math.sin(a) * d, entre(14, [26, 42, 62][f]), false); return --faltan > 0;
    });
  }

  // ---------- volcán

  /** La tierra se rompe y crece un cono; cuando termina, sale la lava, que no para hasta que se reconstruya. */
  private volcan(x: number, z: number, r: number, f: Fuerza) {
    const { relieve, sonido } = this.l, h = r * 0.55, cono = this.alzar('volcan', x, z, r, h, 0.001), { a } = cono, CRECE = [13, 17, 22][f]; let t = 0, arrasado = 0, formado = 0, rayos = 0, debe = 0, humo = 0, bombas = 6, ruge = 0;
    const lava = new Lava(x, z, r, (u, v) => relieve.altura(u, v), (u, v) => this.cota(u, v), this.m.lava); this.lavas.push(lava); this.grupo.add(lava.malla); const cima = () => relieve.altura(x, z), fuerza = () => { const e = t - 1.5 - CRECE; return e < 70 ? 1 : 0.68 + 0.32 * Math.sin(e / 19) * Math.sin(e / 47 + 1); }; // a los empujones
    this.actos.push((dt) => {
      t += dt; const crece = Math.min(1, Math.max(0, (t - 1.5) / CRECE)), erupta = t - 1.5 - CRECE, n = (debe += dt);
      if (t < 1.5 + CRECE) this.temblar(x, z, 0.3 + 0.35 * Math.sin(crece * Math.PI), 900 + r * 6);
      if ((ruge -= dt) < 0) { ruge = entre(1.4, 2.6); sonido.golpe(erupta < 0 ? 0.75 : 0.55, 3.2, 380, this.lejos(x, z), 0.3); }
      if (a.g < 1) lava.medir();
      if (crece > 0 && a.g < 1) {
        a.g = Math.max(0.001, suave(0, 1, crece) * 0.6 + crece * 0.4); const R = radioDe(a);
        if (R > arrasado + 6 || a.g === 1) { arrasado = R; this.arrasar(x, z, R * 1.02, R * 1.35, true); }
        if (t - formado > 0.07 || a.g === 1) { formado = t; cono.formar(); this.l.sombras(); }
        for (let i = 0; i < 3 + f; i++) { // el borde que avanza rompe la tierra
          const w = azar() * TAU, c = Math.cos(w), s = Math.sin(w), px = x + c * R * 0.96, pz = z + s * R * 0.96, y = this.piso(px, pz);
          if (azar() < 0.5) this.p.una('polvo', px, y + 2, pz, c * 9, entre(4, 14), s * 9, entre(3, 6), r * 0.05, r * entre(0.13, 0.24)); this.p.una('piedra', px, y + 1, pz, c * entre(2, 14), entre(9, 24), s * entre(2, 14), entre(2.5, 4.5), entre(0.6, 2.4), entre(0.5, 2));
        }
        if (a.g === 1) { lava.medir(true); for (const v of this.lavas) v.remover(x, z, r * 1.03); this.correr(lava, x, z, r, f, fuerza); this.l.apoyar(); }
      }
      cono.brasa.uniforms.calor.value = Math.min(1, crece * 2);
      if (a.g > 0.25) { // chorro de lava y columna de ceniza
        const y = cima() + 2, boca = radioDe(a) * BOCA, b = Math.min(1, (a.g - 0.25) * 2) * fuerza(), pulso = 0.65 + 0.35 * Math.sin(t * 1.7) * Math.sin(t * 0.6);
        for (; debe >= 1 / 70; debe -= 1 / 70) if (azar() < b * pulso) { const w = azar() * TAU, s = entre(1, 9 + r / 26); this.p.una(azar() < 0.55 ? 'piedra' : 'fuego', x + Math.cos(w) * boca * 0.4, y, z + Math.sin(w) * boca * 0.4, Math.cos(w) * s, entre(0.5, 1) * Math.sqrt(r) * 3.4 * pulso, Math.sin(w) * s, entre(2, 5), entre(1, r / 90), entre(1, r / 55)); }
        for (humo += dt * 15; humo >= 1; humo--) { const w = azar() * TAU, d = boca * 0.6 * azar(), sube = 34 + r / 9; this.p.una('ceniza', x + Math.cos(w) * d, y + boca * 0.3, z + Math.sin(w) * d, Math.cos(w) * 5, sube * entre(0.85, 1.15), Math.sin(w) * 5, entre(38, 56), boca * 0.8, r * entre(0.75, 1.25)); }
        if ((rayos -= dt) < 0) { rayos = entre(4, 11); this.chispa(x + entre(-1, 1) * r * 0.25, y + entre(1.2, 2.6) * r, z + entre(-1, 1) * r * 0.25, r * 0.7); }
      } else debe = Math.min(n, 0.1);
      if (erupta > 0 && (bombas -= dt) < 0) { bombas = entre(2.5, 6); this.bomba(x, cima(), z, r); }
      return true; // sigue hasta que se reconstruya
    });
  }
  /** Una piedra encendida que sale de la boca y cae lejos. */
  private bomba(x: number, y: number, z: number, r: number) {
    const w = azar() * TAU, d = r * entre(1.2, 3), bx = x + Math.cos(w) * d, bz = z + Math.sin(w) * d, by = this.piso(bx, bz), T_ = entre(5, 7), vy = (by - y + 4.9 * T_ * T_) / T_, bola = this.suelta(new T.IcosahedronGeometry(2.6, 1), this.m.bola); let t = 0;
    this.actos.push((dt) => {
      t += dt; const k = t / T_; bola.position.set(x + (bx - x) * k, y + vy * t - 4.9 * t * t, z + (bz - z) * k); bola.rotation.x = t * 5; const q = bola.position; this.p.una('fuego', q.x, q.y, q.z, 0, 0, 0, 0.7, 3, 4); if (azar() < 0.4) this.p.una('humo', q.x, q.y, q.z, 0, 1, 0, 4, 2, 7);
      if (k < 1) return true; this.quitar(bola); this.impacto(bx, bz, 9, false); return false;
    });
  }
  /** La lava que sale por las bocas de la cima mientras el volcán viva: corre, se junta, se enfría y tapa. Cada tanto una boca se cierra y se abre otra. */
  private correr(lava: Lava, x: number, z: number, r: number, f: Fuerza, fuerza: () => number) {
    const { l } = this, fluido = lava.f, bocas = Array.from({ length: [3, 5, 7][f] }, (_, i) => ({ a: ((i + entre(-0.2, 0.2)) / [3, 5, 7][f]) * TAU, dura: entre(35, 80), x: 0, z: 0 })), ubicar = (b: (typeof bocas)[number]) => { b.x = x + Math.cos(b.a) * r * BOCA * 1.12; b.z = z + Math.sin(b.a) * r * BOCA * 1.12; }; bocas.forEach(ubicar); let mira = 0;
    this.actos.push((dt) => {
      for (const b of bocas) if ((b.dura -= dt) < 0) { b.dura = entre(35, 80); b.a = azar() * TAU; ubicar(b); }
      const sale = this.lavas.indexOf(lava) >= this.lavas.length - 2 ? bocas : []; if (sale.length || fluido.activas) lava.paso(dt, sale, (r * r * 0.13 * fuerza()) / bocas.length); // las más viejas se apagan
      if ((mira -= dt) > 0) return true; mira = 0.25;
      const nuevas = lava.llego(), monte = Math.min(0.12, 9 / (nuevas.length + 1)); for (const k of nuevas) {
        const px = fluido.x(k), pz = fluido.z(k), agua = this.cota(px, pz); l.dano.cuadrado(px, pz, fluido.lado * 1.15); if (Math.hypot(px - x, pz - z) < r) continue;
        if (agua > fluido.base[k]) { if (azar() < 0.4) this.p.una('vapor', px, agua + 2, pz, 0, entre(5, 11), 0, entre(5, 9), 4, entre(16, 30)); }
        else if (azar() < monte) { const a = azar() * TAU, d = fluido.lado + entre(6, 16); this.prender(px + Math.cos(a) * d, pz + Math.sin(a) * d, entre(6, 11)); } else if (azar() < 0.3) this.p.una(azar() < 0.4 ? 'fuego' : 'humo', px, fluido.suelo[k] + 2, pz, 0, entre(3, 7), 0, entre(1.5, 5), 3, 9);
      }
      const { i0, i1, j0, j1 } = fluido.caja, m = 40, ax = fluido.x0 + i0 * fluido.lado - m, bx = fluido.x0 + i1 * fluido.lado + m, az = fluido.z0 + j0 * fluido.lado - m, bz = fluido.z0 + j1 * fluido.lado + m;
      for (const h of l.edificios()) { // lo que toca desaparece; lo de al lado se prende
        if (h.cayo || h.x < ax || h.x > bx || h.z < az || h.z > bz) continue; let toca = lava.toca(h.x, h.z); for (let i = 0; !toca && i < h.a.length; i += 2) toca = lava.toca(h.a[i], -h.a[i + 1]); if (toca) { this.derrumbar(h); continue; }
        const a = azar() * TAU, d = h.r + entre(4, 18); if (azar() < 0.5 && lava.quema(h.x + Math.cos(a) * d, h.z + Math.sin(a) * d)) this.prender(h.x, h.z, h.r, h);
      }
      return true;
    });
  }

  // ---------- agua

  private tsunami(x: number, z: number, f: Fuerza) {
    const { lagos, relieve } = this.l, grande = lagos.reduce((a, b) => (b.area[0][0].length > a.area[0][0].length ? b : a)); let bx = x, bz = z; const lacar = lagos.find((l) => l.nombre.includes('Lácar')) ?? grande;
    if (this.cota(x, z) !== lacar.cota) { // el que apunta al pueblo quiere que la ola le llegue: nace en el lago, a unos 1.300 m
      let mejor = Infinity; for (let gx = Math.max(relieve.x0, x - 7000); gx < x + 7000; gx += 150) for (let gz = z - 7000; gz < z + 7000; gz += 150) { const d = Math.hypot(gx - x, gz - z), e = Math.abs(d - 1300) ; if (e < mejor && this.cota(gx, gz) === lacar.cota) { mejor = e; bx = gx; bz = gz; } }
      if (mejor === Infinity) { this.l.avisar('Muy lejos del lago Lácar: el tsunami no llega hasta ahí'); return; }
    }
    this.olear(bx, bz, [16, 32, 62][f], [55, 70, 90][f]);
  }
  private olear(x: number, z: number, alto: number, dura: number) {
    if (this.ola && this.ola.o.alto > alto) return; const cota = this.cota(x, z), o: Ola = { alto, vel: 52, dura }, ola = (this.ola = { o, x, z, cota, desde: this.t }), { relieve, dano, sonido } = this.l;
    const N = 130, M = 220, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= N; i++) for (let k = 0; k <= M; k++) { pos.push(i / N, (k / M) * TAU, 0); if (i && k) { const q = i * (M + 1) + k; idx.push(q, q - 1, q - M - 2, q, q - M - 2, q - M - 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const u = this.m.ola.uniforms, malla = this.suelta(g, this.m.ola, 6.5); u.nace.value.set(x, cota, z); u.ola.value.set(alto, o.vel, dura, 0);
    // Lo que se va a llevar, por orden de llegada. La cresta pasa a unos 60 m del frente
    const hasta = o.vel * dura, tope = (d: number) => (alto * 0.95) / (1 + d / 9000), van: { d: number; h?: Huella; x: number; z: number }[] = [];
    for (const h of this.l.edificios()) { const d = Math.hypot(h.x - x, h.z - z); if (h.cayo || d > hasta) continue; const hondo = cota + tope(d) - relieve.altura(h.x, h.z); if (hondo > 2.5 && azar() < 0.25 + hondo / 14) van.push({ d, h, x: h.x, z: h.z }); }
    for (let gx = -hasta; gx < hasta; gx += 42) for (let gz = -hasta; gz < hasta; gz += 42) { const d = Math.hypot(gx, gz); if (d > hasta) continue; const px = x + gx + entre(-16, 16), pz = z + gz + entre(-16, 16), y = relieve.altura(px, pz), hondo = cota + tope(d) - y; if (y > cota + 0.3 && hondo > 5 && azar() < hondo / 22) van.push({ d, x: px, z: pz }); }
    van.sort((a, b) => a.d - b.d); let i = 0, ruge = 0;
    this.actos.push((dt) => {
      const t = this.t - ola.desde, frente = o.vel * t; u.ola.value.w = t; if ((ruge -= dt) < 0 && t < dura) { ruge = 1.6; sonido.golpe(0.7, 3.5, 700, Math.abs(this.lejos(x, z) - frente), 0.5); } const q = Math.abs(this.lejos(x, z) - frente); if (t < dura) this.sacude = Math.max(this.sacude, 0.35 * Math.max(0, 1 - q / 500));
      for (; i < van.length && van[i].d + 60 < frente; i++) { const v = van[i]; if (v.h) this.derrumbar(v.h, false); else dano.circulo(v.x, v.z, entre(14, 25)); if (azar() < 0.3) this.p.una('agua', v.x, cota + tope(v.d) * 0.8, v.z, 0, entre(6, 14), 0, entre(1.5, 3), 3, 11); }
      if (t < dura && azar() < dt * 60) { const w = azar() * TAU, px = x + Math.cos(w) * (frente - 50), pz = z + Math.sin(w) * (frente - 50), n = cota + tope(frente); if (relieve.altura(px, pz) < n) this.p.una('agua', px, n, pz, Math.cos(w) * 20, entre(4, 12), Math.sin(w) * 20, entre(1.5, 3), 4, 16); }
      if (t < dura + 32 && this.ola === ola) return true; this.quitar(malla); if (this.ola === ola) this.ola = undefined; return false;
    });
  }

  // ---------- tierra y aire

  private terremoto(x: number, z: number, r: number, f: Fuerza) {
    const DURA = [8, 12, 17][f], caen = [...this.cerca(x, z, r)].map((h) => ({ h, d: Math.hypot(h.x - x, h.z - z) / r })).filter(({ d }) => azar() < [0.22, 0.35, 0.55][f] * (1.25 - d)).map(({ h, d }) => ({ h, en: 0.8 + d * DURA * 0.4 + azar() * DURA * 0.5 })).sort((a, b) => a.en - b.en); let t = 0, i = 0, ruge = 0;
    this.actos.push((dt) => {
      t += dt; const k = suave(0, 1.2, t) * (1 - suave(DURA - 3, DURA, t)); DANO_U.danoTiembla.value.set(x, z, [0.3, 0.6, 1.1][f] * k, t); this.temblar(x, z, [0.45, 0.8, 1.3][f] * k, r * 5); if ((ruge -= dt) < 0) { ruge = 1.2; this.l.sonido.golpe(0.8 * k, 2.6, 260, this.lejos(x, z) * 0.3, 0.3); }
      for (; i < caen.length && caen[i].en < t; i++) { this.derrumbar(caen[i].h); if (azar() < 0.06) this.prenderCerca(caen[i].h.x, caen[i].h.z, 25, 1, 0); }
      if (t < DURA) return true; DANO_U.danoTiembla.value.z = 0; return false;
    });
  }
  private tornado(x: number, z: number, r: number, rumbo: number) {
    const pos: number[] = [], idx: number[] = [], N = 44, M = 30; for (let i = 0; i <= N; i++) for (let k = 0; k <= M; k++) { pos.push((k / M) * TAU, i / N, 0); if (i && k) { const q = i * (M + 1) + k; idx.push(q, q - 1, q - M - 2, q, q - M - 2, q - M - 1); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const malla = this.suelta(g, this.m.manga, 1040), forma = this.m.manga.uniforms.forma.value as T.Vector3, DURA = 48; let t = 0, debe = 0, ax = 1e9, az = 0, ruge = 0; this.l.nublar(true);
    this.actos.push((dt) => {
      t += dt; const hay = suave(0, 3, t) * (1 - suave(DURA - 5, DURA, t)); rumbo += Math.sin(t * 0.31) * dt * 0.35 + entre(-0.3, 0.3) * dt; if (this.l.relieve.adentro(x, z, 300)) { x += Math.cos(rumbo) * dt * 15; z += Math.sin(rumbo) * dt * 15; }
      const y = this.piso(x, z), agua = this.cota(x, z) >= y; malla.position.set(x, y, z); forma.set(r, 380 + r * 5, hay); this.temblar(x, z, 0.5 * hay, 350 + r * 8); if ((ruge -= dt) < 0) { ruge = 1.3; this.l.sonido.golpe(0.8 * hay, 3, 520, this.lejos(x, z), 0.4); }
      if (hay > 0.6 && Math.hypot(x - ax, z - az) > r * 0.35) { ax = x; az = z; this.arrasar(x, z, r, 0, true); }
      for (debe += dt * 55 * hay; debe >= 1; debe--) { const a = azar() * TAU, d = r * entre(0.7, 1.7), v = entre(12, 22); this.p.una(agua ? 'agua' : azar() < 0.3 ? 'humo' : 'polvo', x + Math.cos(a) * d, y + entre(0, r), z + Math.sin(a) * d, -Math.sin(a) * v, entre(4, 16), Math.cos(a) * v, entre(1.6, 3.4), r * 0.2, r * 0.75); }
      if (t < DURA) return true; this.quitar(malla); this.l.nublar(false); return false;
    });
  }
  private rama(de: T.Vector3, a: T.Vector3, ancho: number) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], n = 26, l = de.distanceTo(a), v = new T.Vector3(); let sx = 0, sz = 0;
    for (let i = 0; i <= n; i++) { const k = i / n; if (i && i < n) { sx += entre(-1, 1) * l * 0.028; sz += entre(-1, 1) * l * 0.028; } v.lerpVectors(de, a, k); const c = Math.sin(k * Math.PI) ** 0.5; v.x += sx * c; v.z += sz * c; for (const [x, z] of [[1, 0], [0, 1]]) for (const s of [-1, 1]) { pos.push(v.x + x * s * ancho, v.y, v.z + z * s * ancho); uv.push(s, k); } if (i) { const o = i * 4; for (const q of [0, 2]) idx.push(o + q, o + q + 1, o + q - 4, o + q + 1, o + q - 3, o + q - 4); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const q = this.suelta(g, this.m.rayo, 1070); let t = 0;
    this.actos.push((dt) => { t += dt; this.m.rayo.uniforms.fuerza.value = t < 0.32 ? (Math.sin(t * 60) > -0.4 ? 1 : 0.25) : 0; if (t < 0.36) return true; this.quitar(q); return false; });
  }
  private chispa(x: number, y: number, z: number, l: number) { this.rama(new T.Vector3(x, y, z), new T.Vector3(x + entre(-1, 1) * l, y - entre(0.2, 0.7) * l, z + entre(-1, 1) * l), l / 160 + 0.8); this.l.sonido.golpe(0.4, 2, 1800, this.lejos(x, z)); }
  private rayo(x: number, z: number, r: number) {
    const y = this.piso(x, z), lejos = this.lejos(x, z); this.rama(new T.Vector3(x + entre(-120, 120), y + 900, z + entre(-120, 120)), new T.Vector3(x, y, z), 0.7 + lejos / 700); this.l.destello(0.55 * Math.max(0, 1 - lejos / 3000)); this.l.sonido.golpe(1.2, 3, 3500, lejos); this.temblar(x, z, 0.4, 500);
    if (this.cota(x, z) >= y) return; for (const h of this.cerca(x, z, 1)) this.prender(h.x, h.z, h.r, h); this.prender(x, z, r); this.l.dano.circulo(x, z, r * 0.5, r * 1.6);
    for (let i = 0; i < 24; i++) { const a = azar() * TAU; this.p.una('piedra', x, y + 1, z, Math.cos(a) * entre(2, 9), entre(4, 13), Math.sin(a) * entre(2, 9), entre(1, 2.4), 0.25, 0.15); }
  }
}
