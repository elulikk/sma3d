import * as T from 'three';
import { Auto, type Mando, type Redondo, type Rompible } from './auto';
import { SonidoAuto } from './autoSonido';
import { AutoVista, CamaraAuto, VISTAS } from './autoVista';
import type { Calzada } from './calzada';
import type { Pieza } from './muebles';
import { Marcas, Polvareda } from './polvareda';
import { Restos } from './restos';
import type { Golpe } from './derrumbe';
import { golpes } from './golpes';
import { BiciVista } from './biciVista';
import { VEHICULOS, type Vehiculo } from './vehiculos';

/** Todo lo de andar en un vehículo (auto o bici) junto: la física (auto.ts), lo que se ve, lo que se oye y lo que se rompe. main.ts solo le dice cuándo. */
interface Casa {
  suelo(x: number, z: number): number; liso(x: number, z: number): number; agua(x: number, z: number): number; adentro(x: number, z: number): boolean; calzada: Calzada; granito: T.Texture; mojado(): number;
  pared(x: number, z: number, deX: number, deZ: number): boolean; edificio(x: number, z: number): boolean; troncos(x: number, z: number, d: number): Redondo[];
  muebles(x: number, z: number, d: number): Pieza[]; romper(p: Pieza): void; cortar(x: number, z: number): boolean; cambioSombra(): void; avisar(t: string): void;
  /** Un golpe contra algo duro (derrumbe.ts): null si ahí no hay nada que se rompa. */ golpear(x: number, z: number, dx: number, dz: number, vel: number): Golpe | null;
  /** Un árbol o un mueble firme: true si cedió (derrumbe.ts). */ tumbar(x: number, z: number, dx: number, dz: number, vel: number): boolean; aguantaNo(p: Pieza, vel: number): boolean;
  /** Los pedazos y el ruido de un mueble golpeado (derrumbe.ts). */ trizas(tipo: string, x: number, y: number, z: number, vx: number, vz: number, fuerza: number): void;
}
/** Con esto se choca de verdad: piedra, hormigón, árboles y lo que sostiene un techo. Todo lo demás vuela. */
export const FIRMES = new Set(['fuente', 'monumento', 'monumento-esquina', 'monolito', 'cantero', 'piedra', 'penasco', 'paredon', 'tapia-piedra', 'murete', 'busto', 'ermita', 'ermita-a', 'casilla-madera', 'portico', 'porton-troncos', 'poste-galeria', 'pergola', 'auto', 'camioneta', 'camion-blindado', 'abeto', 'araucaria', 'cipres', 'tronco-banco', 'ciervo']);
/** Qué parte de la velocidad se come cada cosa. Lo que no está, casi nada. */
const FRENA: Record<string, number> = { poste: 0.12, 'poste-caja': 0.12, farola: 0.1, 'farola-led': 0.1, mastil: 0.08, antena: 0.08, 'poste-reflector': 0.1, 'farol-madera': 0.08, farol: 0.06, refugio: 0.14, contenedor: 0.1, 'cartel-parque': 0.12, 'cantero-calle': 0.07, 'cantero-madera': 0.08, 'puesto-feria': 0.08, 'puesto-feria-2': 0.08, surtidor: 0.12, bolardo: 0.05, 'bolardo-madera': 0.05, banco: 0.05, 'cartel-madera': 0.05, parada: 0.05, ligustro: 0.05, 'seto-variado': 0.06, moto: 0.06 };
const VERDE = new Set(['ligustro', 'seto-variado', 'arbusto', 'cantero-calle', 'cantero-madera', 'maceton', 'maceta-arbusto', 'cordilina']), METAL = new Set(['farola', 'farola-led', 'farol', 'tacho', 'parada', 'bolardo', 'cartel-poste', 'poste-bajo', 'cesto', 'mastil', 'antena', 'moto', 'bicicleta', 'contenedor', 'vallita-hierro', 'defensa-cano', 'reja-cantero']);
export const frenaDe = (tipo: string) => FRENA[tipo] ?? 0.025;
type Cosa = Rompible & { pieza: Pieza };
const HUMO = new T.Color(0.62, 0.62, 0.64), TIERRA = new T.Color(0.4, 0.31, 0.22), PASTO = new T.Color(0.26, 0.23, 0.13), MADERA = new T.Color(0.3, 0.2, 0.11), HOJA = new T.Color(0.12, 0.22, 0.06), CHISPA = new T.Color(2.6, 1.5, 0.5), GRIS = new T.Color(0.35, 0.36, 0.38), POLVO = new T.Color(0.5, 0.46, 0.4);

export class Manejo {
  readonly grupo = new T.Group(); readonly auto: Auto<Cosa>; readonly vista: AutoVista | BiciVista; readonly camara = new CamaraAuto(); readonly sonido = new SonidoAuto(); readonly restos: Restos; private polvo = new Polvareda(); private marcas: Marcas;
  /** Si hay un auto en el mundo, manejado o estacionado. */ puesto = false; /** Partículas: 0 a 1. */ detalle = 1;
  apartar: (x: number, z: number, vx: number, vz: number) => void = () => {};
  private bueno: { x: number; z: number; giro: number } | null = null; private reloj = 0; private cosas = new WeakMap<Pieza, Cosa>(); private cerca: Cosa[] = []; private duros: Redondo[] = []; private deben = [0, 0, 0, 0]; private hundido = 0;
  constructor(private c: Casa, ficha: Vehiculo = VEHICULOS.rally) {
    this.auto = new Auto<Cosa>({ suelo: c.suelo, liso: c.liso, agua: c.agua, adentro: c.adentro, mojado: c.mojado, pared: c.pared, superficie: (x, z) => c.calzada.en(x, z), troncos: () => this.duros, rompibles: () => this.cerca }, ficha);
    if (ficha.pedales) this.sonido.activo = false; // la bici no hace ruido de motor
    this.vista = ficha.pedales ? new BiciVista(c.suelo) : new AutoVista(c.suelo); this.restos = new Restos(c.suelo, c.granito); this.marcas = new Marcas(c.suelo); this.grupo.add(this.vista.grupo, this.vista.suelto, this.restos.grupo, this.polvo.malla, this.marcas.malla);
  }
  private cargar() { void this.vista.cargar(this.auto.ficha).then(() => { if (this.puesto) this.vista.ver(true); }, (e) => { console.warn('vehículo', e); this.c.avisar('No se pudo cargar el vehículo: revisá la conexión'); }); }
  /** Baja el modelo antes de que haga falta. */
  precargar() { this.cargar(); }
  /** Queda estacionado sin nadie arriba: en la calle más cercana, o con `aca`, justo en ese punto (la bici, en la plaza). */
  estacionar(x: number, z: number, giro: number, aca = false) {
    if (aca) this.auto.poner(x, z, giro); else this.traer(x, z, giro); this.puesto = true;
    void this.vista.cargar(this.auto.ficha).then(() => { if (this.vista instanceof BiciVista) this.vista.dejar(this.auto); else this.vista.poner(this.auto); this.vista.ver(true); }, (e) => console.warn('vehículo', e));
  }
  /** Se sube: al que quedó cerca, o a uno nuevo en la calle más próxima. */
  subir(x: number, z: number, giro: number) {
    this.sonido.abrir(); golpes.abrir(); this.cargar();
    if (!this.puesto || Math.hypot(this.auto.x - x, this.auto.z - z) > 45) this.traer(x, z, giro); this.puesto = true; this.vista.ver(true); this.camara.saltar(); this.marcas.cortar();
  }
  /** Pone el auto derecho en la calle más cercana, donde entre. */
  traer(x: number, z: number, giro: number) {
    const { auto } = this, via = this.c.calzada.carril(x, z, giro); this.juntar(x, z, 40); let va = via ?? { x, z, giro };
    if (!auto.entra(va.x, va.z, va.giro)) busca: for (let d = 2; d <= 60; d += 2) for (let k = 0; k < 16; k++) { const X = va.x + Math.cos(k * 0.393) * d, Z = va.z + Math.sin(k * 0.393) * d, q = this.c.calzada.carril(X, Z, giro, 12) ?? { x: X, z: Z, giro }; if (auto.entra(q.x, q.z, q.giro)) { va = q; break busca; } }
    // En las calles angostas o partidas el carril cae contra el cordón: se corre hacia el medio hasta que las cuatro ruedas quedan abajo
    for (let k = 0; via && k < 12; k++) { const c = Math.cos(va.giro), s = Math.sin(va.giro), sube = (l: number) => [-1.6, 0, 1.6].some((d) => this.c.calzada.en(va.x - s * d + c * l, va.z - c * d - s * l) === 'vereda'), a = sube(this.auto.ficha.medidas.ancho + 0.2), b = sube(-this.auto.ficha.medidas.ancho - 0.2); if (a === b) break; const q = { x: va.x + c * (a ? -0.3 : 0.3), z: va.z - s * (a ? -0.3 : 0.3), giro: va.giro }; if (!auto.entra(q.x, q.z, q.giro)) break; va = q; }
    auto.poner(va.x, va.z, va.giro); this.bueno = null; this.hundido = 0; this.camara.saltar(); this.marcas.cortar();
  }
  /** La tecla R: donde está, pero derecho y en la calle. */
  enderezar() { const { x, z, giro } = this.bueno ?? this.auto; this.traer(x, z, giro); }
  /** Dónde queda parado el que se baja: del lado del volante. */
  bajar(): [number, number] { if (this.vista instanceof BiciVista) this.vista.dejar(this.auto); this.sonido.paso(false, 0, 0, 0, 0, false, false); this.auto.vx = this.auto.vz = this.auto.vira = 0; return this.auto.punto(0.2, -this.auto.ficha.medidas.ancho - 0.8); }
  otraVista() { const i = VISTAS.findIndex(([v]) => v === this.camara.cual), [v, nombre] = VISTAS[(i + 1) % VISTAS.length]; this.camara.cual = v; this.camara.saltar(); return v === 'capot' && this.auto.ficha.pedales ? 'Desde los ojos' : nombre; }
  /** Para el que camina: el auto estacionado también ocupa lugar. */
  ocupa(x: number, z: number) { if (!this.puesto) return false; const { auto } = this, { ancho, punta, cola } = auto.ficha.medidas, dx = x - auto.x, dz = z - auto.z, s = Math.sin(auto.giro), c = Math.cos(auto.giro); return Math.abs(-s * dx - c * dz) < Math.max(punta, cola) + 0.24 && Math.abs(c * dx - s * dz) < ancho + 0.25; }

  private juntar(x: number, z: number, d: number) {
    this.duros = this.c.troncos(x, z, d); this.cerca = [];
    for (const p of this.c.muebles(x, z, d)) if (FIRMES.has(p.tipo)) this.duros.push(...p.bultos); else { let q = this.cosas.get(p); if (!q) this.cosas.set(p, (q = { pieza: p, bultos: p.bultos, frena: frenaDe(p.tipo) })); this.cerca.push(q); }
  }

  /** Un cuadro manejando. */
  paso(m: Mando, dt: number) {
    const { auto, camara, c } = this; this.juntar(auto.x, auto.z, 7 + auto.vel * 0.12); const vx = auto.vx, vz = auto.vz; auto.paso(m, dt);
    const rotos = new Set<Pieza>(); for (const s of auto.sucesos) {
      if (s.que === 'rompe') { if (!rotos.has(s.cosa.pieza)) { rotos.add(s.cosa.pieza); this.romper(s.cosa.pieza, s.x, s.z, s.vx, s.vz, s.fuerza); } }
      else if (s.que === 'choque') { if (auto.ficha.liviano) { camara.sacudir(s.fuerza * 0.7); continue; } camara.sacudir(s.fuerza * 1.1); golpes.sonar('pared', 0.3 + s.fuerza, undefined, 1.25); this.astillas(s.x, auto.y + 0.5, s.z, 4 + 14 * s.fuerza, CHISPA, 0.05); this.demoler(s.x, s.z, s.fuerza, vx, vz); }
      else if (s.que === 'cordon') { camara.sacudir(0.16 + 0.3 * s.fuerza); this.sonido.golpe(0.25 + 0.4 * s.fuerza, 330, 0.16); }
      else { camara.sacudir(0.25 + 0.6 * s.fuerza); this.sonido.golpe(0.4 + 0.5 * s.fuerza, 420, 0.3); for (const [l, d] of [[1.2, -0.8], [1.2, 0.8], [-1.2, -0.8], [-1.2, 0.8]]) { const [x, z] = auto.punto(l, d); this.nube(x, z, 3, 0.6); } }
    }
    this.restos.apartar(auto.x, auto.z, auto.vx, auto.vz); this.apartar(auto.x, auto.z, auto.vx, auto.vz); if (!auto.ficha.liviano) this.gomas(dt);
    if ((this.reloj += dt) > 0.5) { this.reloj = 0; if (!auto.volando && auto.agua < 0.1 && auto.vel < 60 && auto.ruedas.every((r) => r.superficie !== 'pasto') && auto.entra(auto.x, auto.z, auto.giro)) this.bueno = { x: auto.x, z: auto.z, giro: auto.giro }; }
    this.hundido = auto.agua > 0.95 ? this.hundido + dt : 0; if (this.hundido > 0.7) { c.avisar(auto.ficha.liviano ? 'Al agua no: de vuelta a la calle' : 'El auto no flota: de vuelta a la calle'); this.enderezar(); }
    const patina = Math.max(...auto.ruedas.map((r) => r.patina)), suelto = auto.ruedas[2].superficie === 'tierra' || auto.ruedas[2].superficie === 'pasto'; this.sonido.paso(true, auto.vueltas, auto.gas, auto.vel, patina, suelto, !auto.volando, auto.ficha.motor.corte, auto.ficha.sonido); this.vista.poner(auto, dt);
  }
  /** Un cuadro, se maneje o no: lo que quedó en el aire sigue. `px`: tamaño de un píxel a un metro. */
  siempre(dt: number, px: number) { if (!this.puesto) return; this.restos.paso(dt); this.polvo.paso(dt, px); }
  seguir(camara: T.PerspectiveCamera, dt: number, sacudon: number) { if (this.vista instanceof BiciVista) this.vista.desdeArriba(this.camara.cual === 'capot'); else this.vista.grupo.visible = this.vista.hay && this.camara.cual !== 'capot'; this.camara.seguir(camara, this.auto, dt, sacudon, (x, z) => !this.c.edificio(x, z), this.c.suelo); }
  callar() { this.sonido.paso(false, 0, 0, 0, 0, false, false); }
  /** Lo que aparece más tarde, para dejar listos sus sombreadores. */ get preparar(): T.Object3D[] { return [this.grupo]; }
  get marcha() { return this.auto.marcha < 0 && this.auto.avance < 0.5 && this.auto.avance > -this.auto.ficha.motor.reversa - 1 ? 'R' : String(this.auto.cambio + 1); }

  private romper(p: Pieza, x: number, z: number, vx: number, vz: number, fuerza: number) {
    const { c, auto } = this, frena = frenaDe(p.tipo), y = auto.y; c.romper(p); this.restos.lanzar(p, x, z, vx, vz); if (/^(poste|farola)/.test(p.tipo) && c.cortar(p.m.elements[12], p.m.elements[14])) { this.astillas(p.m.elements[12], c.suelo(x, z) + 7, p.m.elements[14], 22, CHISPA, 0.05); }
    const verde = VERDE.has(p.tipo), metal = METAL.has(p.tipo); this.camara.sacudir(fuerza * (0.12 + frena * 5)); c.trizas(p.tipo, x, y + 0.5, z, vx, vz, fuerza); if (verde || fuerza > 0.5) golpes.sonar(verde ? 'arbol' : 'pared', fuerza * (0.2 + frena * 3), undefined, verde ? 1.5 : 1.4);
    this.astillas(x, y + 0.45, z, 7 + frena * 130, verde ? HOJA : metal ? GRIS : MADERA, 0.1, vx, vz); if (metal && fuerza > 0.5) this.astillas(x, y + 0.4, z, 8, CHISPA, 0.045, vx, vz); if (frena > 0.05) this.nube(x, z, 5, 0.9); c.cambioSombra();
  }
  /** Un choque fuerte contra un edificio lo va rompiendo. Si se abre y se venía rápido, el auto se mete con lo que le queda. */
  private demoler(x: number, z: number, fuerza: number, vx: number, vz: number) {
    const { c, auto } = this, l = Math.hypot(vx, vz), [dx, dz] = l > 0.5 ? [vx / l, vz / l] : [(x - auto.x) / 2, (z - auto.z) / 2], g = c.golpear(x, z, dx, dz, fuerza * 16); if (!g) { this.voltear(x, z, dx, dz, fuerza, vx, vz); return; }
    if (!g.roto) { this.nube(x, z, 3, 0.7, POLVO); return; }
    this.camara.sacudir((g.cayo ? 1 : 0.5) + fuerza);
    this.nube(g.x, g.z, 14, 1.9, POLVO); this.nube(x, z, 8, 1.3, POLVO); this.astillas(g.x, auto.y + 1.4, g.z, 30, GRIS, 0.11, vx, vz);
    const queda = g.blando ? 0.75 : 0.42; if (l > (g.blando ? 3 : 9)) { auto.vx = vx * queda; auto.vz = vz * queda; }
    c.cambioSombra();
  }
  /** Lo firme que no es un edificio: monumentos, piedras, autos estacionados y árboles. */
  private voltear(x: number, z: number, dx: number, dz: number, fuerza: number, vx: number, vz: number) {
    const { c, auto } = this; let cedio = false;
    for (const p of c.muebles(x, z, 4)) if (FIRMES.has(p.tipo) && p.bultos.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 0.7)) { if (c.aguantaNo(p, fuerza * 16)) { this.romper(p, x, z, vx, vz, Math.min(1, 0.4 + fuerza)); this.nube(x, z, 8, 1.2, POLVO); cedio = true; } else c.trizas(p.tipo, x, auto.y + 0.7, z, -vx * 0.3, -vz * 0.3, fuerza * 0.4); break; }
    if (!cedio && c.tumbar(x, z, dx, dz, fuerza * 16)) { this.camara.sacudir(0.4 + fuerza); this.astillas(x, auto.y + 0.8, z, 30, HOJA, 0.14, vx, vz); this.astillas(x, auto.y + 0.5, z, 14, MADERA, 0.1, vx, vz); this.nube(x, z, 6, 1.1); c.cambioSombra(); cedio = true; }
    if (cedio && Math.hypot(vx, vz) > 9) { auto.vx = vx * 0.45; auto.vz = vz * 0.45; }
  }
  private astillas(x: number, y: number, z: number, n: number, c: T.Color, tam: number, vx = 0, vz = 0) { for (let i = 0; i < n * this.detalle; i++) { const w = Math.random() * 6.283, v = 1 + Math.random() * 3.6; this.polvo.echar(x, y + (Math.random() - 0.3) * 0.5, z, Math.cos(w) * v + vx * 0.55 * Math.random(), 1.2 + Math.random() * 3.4, Math.sin(w) * v + vz * 0.55 * Math.random(), 0.6 + Math.random() * 0.7, c, -tam * (0.6 + Math.random())); } }
  private nube(x: number, z: number, n: number, tam: number, c = TIERRA) { const y = this.c.suelo(x, z); for (let i = 0; i < n * this.detalle; i++) { const w = Math.random() * 6.283, v = Math.random() * 1.4; this.polvo.echar(x + Math.cos(w) * 0.2, y + 0.12, z + Math.sin(w) * 0.2, Math.cos(w) * v, 0.4 + Math.random() * 0.7, Math.sin(w) * v, 0.9 + Math.random() * 0.8, c, tam * (0.7 + Math.random() * 0.6)); } }
  /** Humo, polvo y marcas de cada rueda. */
  private gomas(dt: number) {
    const { auto } = this, vel = auto.vel, { delante, detras, trocha } = auto.ficha.medidas; auto.ruedas.forEach((r, i) => {
      const [x, z] = auto.punto(i < 2 ? delante : -detras, i % 2 ? trocha : -trocha), duro = r.superficie === 'asfalto' || r.superficie === 'vereda', toca = r.carga > 0; this.marcas.rueda(i, x, z, toca ? (duro ? (r.patina - 0.25) * 1.3 : r.superficie === 'tierra' ? r.patina * 0.8 : r.patina * 0.6) : 0, !duro);
      const cuanto = !toca ? 0 : duro ? Math.max(0, r.patina - 0.38) * 42 : i > 1 ? Math.min(1, vel / 16) * (r.superficie === 'tierra' ? 20 : 5) * (1 - this.c.mojado()) + r.patina * 24 : r.patina * 10; this.deben[i] = Math.min(4, this.deben[i] + cuanto * dt * this.detalle);
      for (; this.deben[i] >= 1; this.deben[i]--) this.polvo.echar(x + (Math.random() - 0.5) * 0.25, r.piso + 0.1, z + (Math.random() - 0.5) * 0.25, auto.vx * 0.22 + (Math.random() - 0.5) * 1.3, 0.5 + Math.random() * 0.8, auto.vz * 0.22 + (Math.random() - 0.5) * 1.3, duro ? 0.9 + Math.random() * 0.8 : 1.3 + Math.random(), duro ? HUMO : r.superficie === 'tierra' ? TIERRA : PASTO, duro ? 0.95 : 1.35);
    });
  }
}
