import * as T from 'three';
import { Caidos } from './caidos';
import { Escombros, TOPES, type Clase } from './escombros';
import { golpes } from './golpes';
import { Polvareda } from './polvareda';
import { CELDA, Rotura } from './rotura';

/** Lo que se sabe de algo duro que se puede ir rompiendo: su alto y el color de sus pedazos. */
export interface Duro { alto: number; color?: string; /** Un cerco: cede al primer golpe y suelta poca cosa. */ blando?: boolean; /** El edificio, para saber cuántas veces se lo abrió: con varias se viene abajo entero. */ de?: object }
/** Qué pasó con un golpe: se abrió un boquete (`roto`), se vino abajo entero (`cayo`) o solo quedó marcado. */
export interface Golpe { roto: boolean; x: number; z: number; blando?: boolean; cayo?: boolean }

/** Cuánto aguanta: la suma de lo que cada golpe pasa de AMORTIGUA (m/s) tiene que llegar a AGUANTE. A fondo se rompe de una; despacio, a la cuarta o quinta. */
const AMORTIGUA = 1.5, AGUANTE = 9, JUNTOS = 2.8;
/** Un edificio cae al tercer boquete, y uno grande aguanta uno más cada HOLGURA m². Más de ENORME m² no cae entero: solo se agujerea. */
const BOQUETES = 3, HOLGURA = 220, ENORME = 1400;
/** Segundos y escalones de un derrumbe, de arriba hacia abajo. */
const DURA = 1.4, ESCALONES = 7, ALERO = 4;
const COMUN = new T.Color(0xcfc6b4), POLVO = new T.Color(0.5, 0.46, 0.4), CLARO = new T.Color(0.62, 0.58, 0.52), HOJA = new T.Color(0.12, 0.22, 0.06), MADERA = new T.Color(0.3, 0.2, 0.11), BRASA = new T.Color(2.6, 1.5, 0.5), VIOLETA = new T.Color(1.9, 0.8, 2.8);
const azar = <V>(l: V[]) => l[(Math.random() * l.length) | 0];
/** De qué es cada mueble que se rompe, por su nombre. */
const DE: [RegExp, Clase, number][] = [
  [/parada|refugio|farol|surtidor|auto|camion|cartel-luz|telefono/, 'vidrio', 0.09],
  [/poste|farola|mastil|antena|auto|camion|moto|bici|tacho|contenedor|bolardo|reja|defensa|vallita|parada|refugio|surtidor/, 'chapa', 0.12],
  [/madera|banco|cartel|puesto|tronco|portico|porton|pergola|cesto|abeto|araucaria|cipres|porton/, 'tabla', 0.13],
  [/fuente|monument|monolito|cantero|piedra|penasco|paredon|tapia|murete|busto|ermita|maceta|maceton|poste$|poste-caja/, 'piedra', 0.24],
];
interface Columna { x: number; z: number; piso: number; queda: number }
interface Colapso { columnas: Columna[]; borde: Columna[]; que: Duro; t: number; van: number; x: number; z: number }

export class Derrumbe {
  readonly rotura = new Rotura(); readonly escombros: Escombros; readonly polvo = new Polvareda();
  readonly caidos = new Caidos(); private arboles = new Map<string, number>(); private muebles = new WeakMap<object, number>();
  private zonas: { x: number; z: number; dano: number; veces: number }[] = [];
  private boquetes = new Map<object, number>(); private plantas = new Map<object, { columnas: Columna[]; borde: Columna[]; area: number } | null>(); private colapsos: Colapso[] = []; private cayendo: { falta: number; soltar: () => void }[] = []; private polvoResta = 0;
  /** 0: celular o calidad baja; 1: normal; 2: Superultra. Cambia cuántos pedazos y cuánto polvo. */
  private mucho = 1;
  constructor(private piso: (x: number, z: number) => number, private duro: (x: number, z: number, margen: number) => Duro | null) { this.escombros = new Escombros(piso); this.polvo.malla.visible = false; }

  nivel(n: 0 | 1 | 2) { this.mucho = [0.55, 1, 1.9][n]; this.escombros.tope = TOPES[n]; }

  /** Golpe en (x, z) yendo hacia (dx, dz), a `vel` m/s contra la pared. Null si ahí no hay nada que se rompa. */
  golpe(x: number, z: number, dx: number, dz: number, vel: number): Golpe | null {
    let que: Duro | null = null, px = x, pz = z;
    for (const s of [0.5, 0.1, 1, 1.5]) { px = x + dx * s; pz = z + dz * s; if (!this.rotura.roto(px, pz) && (que = this.duro(px, pz, 0.15))) break; }
    if (!que) return null;
    let zona = this.zonas.find((q) => Math.hypot(q.x - px, q.z - pz) < JUNTOS); if (!zona) this.zonas.push((zona = { x: px, z: pz, dano: 0, veces: 0 }));
    zona.dano += Math.max(0, vel - AMORTIGUA);
    const aca = { x: px, z: pz }, base = this.piso(px, pz);
    if (zona.dano < (que.blando ? 1 : AGUANTE)) {
      this.rotura.marcar(x, z, this.piso, 0.12 + vel * 0.03); this.llover(px, pz, base + 0.8, -dx, -dz, 1 + vel * 0.4, que, 0.14); this.nube(px, base + 0.9, pz, 2, 0.6);
      golpes.sonar('pared', 0.25 + vel / 30, aca, 1.2); return { roto: false, x: px, z: pz };
    }
    zona.dano = 0; const veces = zona.veces++, radio = 1.5 + Math.min(1.6, vel * 0.07) + veces * 0.45, alto = 2.3 + Math.min(1.5, vel * 0.06) + veces * 2.6;
    const celdas = this.rotura.abrir(px, pz, radio, Math.min(alto, que.alto + 7), this.piso, (X, Z) => !!this.duro(X, Z, 0.8));
    if (!celdas.length) return null;
    // los pedazos salen de donde estaban las paredes: salen empujados hacia adelante y caen
    const cuantos = Math.round((que.blando ? Math.min(30, 10 + celdas.length) : Math.min(130, 30 + celdas.length)) * this.mucho);
    for (let i = 0; i < cuantos; i++) {
      const [X, Z, y0, y1] = azar(celdas), y = y0 + Math.random() * Math.min(y1 - y0, que.alto + 1), atras = i % 3 ? 1 : -0.7, v = vel * (0.08 + Math.random() * 0.22) * atras;
      this.llover(X, Z, y, dx * v, dz * v, 1, que, que.blando ? 0.1 + Math.random() * 0.14 : i % 9 === 0 ? 0.55 : 0.14 + Math.random() * 0.22);
    }
    if (que.blando) { golpes.sonar('madera', 0.4 + vel / 40, aca); this.nube(px, base + 0.4, pz, 4, 0.9); return { roto: true, x: px, z: pz, blando: true }; }
    golpes.sonar('pared', 0.5 + vel / 25, aca); golpes.sonar('escombros', 0.3 + vel / 40, aca); golpes.sonar('vidrio', 0.25 + vel / 60, aca);
    for (let i = 0; i < 16 * this.mucho; i++) { const v = vel * (0.05 + Math.random() * 0.15); this.soltar(px - dx * 0.3, base + 1 + Math.random() * 1.6, pz - dz * 0.3, dx * v, dz * v, COMUN, 0.07 + Math.random() * 0.08, 'vidrio'); }
    this.nube(px, base + 0.5, pz, 10, 2); this.nube(px, base + Math.min(alto, que.alto), pz, 5, 1.6);
    // del borde de arriba siguen cayendo cosas un rato
    for (let i = 0; i < 24 * this.mucho; i++) { const [X, Z, , y1] = azar(celdas), y = Math.min(y1, base + que!.alto + 1), de = que; this.cayendo.push({ falta: 0.15 + Math.random() * 1.1, soltar: () => this.llover(X, Z, y, 0, 0, 1, de, 0.12 + Math.random() * 0.2) }); }
    const cayo = this.contar(que, px, pz);
    return { roto: true, x: px, z: pz, cayo };
  }

  /** Un estallido en (x, y, z) que venía hacia (dx, dz): abre un boquete en lo que haya, sin importar cuánto aguante, o marca el piso. True si el edificio se vino abajo. */
  estallido(x: number, y: number, z: number, dx: number, dz: number): boolean {
    const que = this.duro(x, z, 0.3), base = this.piso(x, z), aca = { x, z };
    this.nube(x, y, z, 10, 1.8); this.astillas(x, y, z, 16, BRASA, 0.07); this.astillas(x, y, z, 12, VIOLETA, 0.09); this.escombros.apartar(x, z, dx * 14, dz * 14);
    if (!que || y > base + que.alto + 3) { if (y < base + 1) { this.rotura.marcar(x, z, this.piso, 0.5); for (let i = 0; i < 12 * this.mucho; i++) this.soltar(x, base + 0.2, z, (Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7, COMUN, 0.08 + Math.random() * 0.12, 'piedra'); } return false; }
    const celdas = this.rotura.bola(x, y, z, que.blando ? 1.6 : 2.2, this.piso, (X, Z) => !!this.duro(X, Z, 0.8));
    if (!celdas.length) return false;
    for (let i = 0; i < Math.min(60, 20 + celdas.length) * this.mucho; i++) { const [X, Z, y0, y1] = azar(celdas), v = -2 - Math.random() * 7; this.llover(X, Z, y0 + Math.random() * (y1 - y0), dx * v, dz * v, 1, que, i % 9 === 0 ? 0.55 : 0.14 + Math.random() * 0.22); }
    if (que.blando) { golpes.sonar('madera', 0.6, aca); return false; }
    golpes.sonar('escombros', 0.6, aca); golpes.sonar('vidrio', 0.35, aca);
    for (let i = 0; i < 10 * this.mucho; i++) this.soltar(x - dx * 0.4, y, z - dz * 0.4, -dx * (1 + Math.random() * 5), -dz * (1 + Math.random() * 5), COMUN, 0.07 + Math.random() * 0.08, 'vidrio');
    return this.contar(que, x, z, 0.5);
  }

  /** Suma un boquete (o medio, si es de un estallido) al edificio; con los que hagan falta, se viene abajo entero. */
  private contar(que: Duro, x: number, z: number, peso = 1): boolean {
    if (!que.de) return false; const n = (this.boquetes.get(que.de) ?? 0) + peso; this.boquetes.set(que.de, n); if (n < BOQUETES) return false;
    let planta = this.plantas.get(que.de); if (planta === undefined) this.plantas.set(que.de, (planta = this.planta(que.de, x, z)));
    if (!planta) return false; const { columnas, borde, area } = planta;
    if (n < BOQUETES + Math.floor(area / HOLGURA)) return false;
    this.boquetes.delete(que.de); this.plantas.delete(que.de); this.colapsos.push({ columnas, borde, que, t: 0, van: 0, x, z });
    golpes.sonar('derrumbe', 1, { x, z }); golpes.sonar('vidrio', 0.6, { x, z }, 0.85);
    return true;
  }

  /** La planta de un edificio, de a medio metro, juntando celdas desde un punto de adentro. Null si es demasiado grande. */
  private planta(de: object, x: number, z: number) {
    const clave = (i: number, j: number) => (i + 32768) * 65536 + j + 32768, es = new Map<number, boolean>(), columnas: Columna[] = [], borde: Columna[] = [], tope = ENORME / (CELDA * CELDA);
    const i0 = Math.floor(x / CELDA), j0 = Math.floor(z / CELDA), cola: [number, number][] = [[i0, j0]]; let afuera: [number, number][] = []; es.set(clave(i0, j0), true);
    for (let k = 0; k < cola.length; k++) {
      const [i, j] = cola[k], X = (i + 0.5) * CELDA, Z = (j + 0.5) * CELDA; let orilla = false;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c = clave(i + a, j + b); let si = es.get(c);
        if (si === undefined) { es.set(c, (si = this.duro((i + a + 0.5) * CELDA, (j + b + 0.5) * CELDA, 0.3)?.de === de)); if (si) cola.push([i + a, j + b]); else afuera.push([i + a, j + b]); }
        if (!si) orilla = true;
      }
      // en la orilla quedan pedazos de pared en pie, desparejos; adentro, casi nada
      const piso = this.piso(X, Z), columna = { x: X, z: Z, piso, queda: piso + 0.14 + (orilla ? Math.random() * Math.random() * 1.7 : Math.random() * 0.15) };
      columnas.push(columna); if (orilla) borde.push(columna); if (columnas.length > tope) return null;
    }
    const orillas = borde.length ? borde : [...columnas], area = columnas.length * CELDA * CELDA;
    // los aleros y los techos salen de la planta: alrededor, ALERO celdas más, se corta de la altura de una puerta para arriba
    for (let vuelta = 0; vuelta < ALERO; vuelta++) {
      const sigue: [number, number][] = [];
      for (const [i, j] of afuera) {
        const X = (i + 0.5) * CELDA, Z = (j + 0.5) * CELDA, otro = this.duro(X, Z, 0)?.de; if (otro && otro !== de) continue; // la casa pegada no se toca
        const piso = this.piso(X, Z); columnas.push({ x: X, z: Z, piso, queda: piso + 2 + Math.random() * 0.5 });
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = clave(i + a, j + b); if (!es.has(c)) { es.set(c, false); sigue.push([i + a, j + b]); } }
      }
      afuera = sigue;
    }
    return { columnas, borde: orillas, area };
  }

  private escalon(c: Colapso) {
    const k = ++c.van / ESCALONES, alto = c.que.alto;
    for (const q of c.columnas) this.rotura.columna(q.x, q.z, q.queda + Math.max(0, q.piso + alto + 3 - q.queda) * (1 - k), q.piso + alto + 9);
    this.rotura.subir();
    const frente = alto * (1 - k), n = Math.round(Math.min(60, 14 + c.columnas.length / 16) * this.mucho);
    for (let i = 0; i < n; i++) { const q = azar(c.columnas); this.llover(q.x, q.z, q.piso + 0.6 + frente + Math.random() * 1.5, (q.x - c.x) * 0.2, (q.z - c.z) * 0.2, 1, c.que, i % 5 === 0 ? 0.5 + Math.random() * 0.5 : 0.18 + Math.random() * 0.3, i % 5 === 0 ? 'losa' : undefined); }
    for (let i = 0; i < 5 * this.mucho; i++) { const q = azar(c.borde); this.nube(q.x, q.piso + 0.5 + frente * 0.7, q.z, 1, 2.8); }
    if (c.van === ESCALONES) { for (let i = 0; i < 26 * this.mucho; i++) { const q = azar(c.borde); this.nube(q.x, q.piso + 0.4, q.z, 1, 3.8); } golpes.sonar('escombros', 1, c, 0.8); }
  }

  /** Lo que tiró abajo el modo dios (dios/desastres.ts): además del polvo, queda el cascote. `r`: metros de medio ancho. */
  ruina(x: number, z: number, r: number) {
    const y = this.piso(x, z), que: Duro = { alto: 6 };
    for (let i = 0; i < Math.min(50, 10 + r * 3) * this.mucho; i++) { const a = Math.random() * 6.283, d = Math.random() * r * 0.8; this.llover(x + Math.cos(a) * d, z + Math.sin(a) * d, y + 1 + Math.random() * 5, Math.cos(a) * 2, Math.sin(a) * 2, 1, que, i % 5 === 0 ? 0.6 : 0.2 + Math.random() * 0.3, i % 5 === 0 ? 'losa' : undefined); }
    golpes.sonar('derrumbe', 0.9, { x, z }, 0.8 + Math.random() * 0.3);
  }

  /** Golpe contra un tronco: los gruesos aguantan más. Cuando cede, se cae hacia donde se venía. */
  arbol(t: { x: number; z: number; r: number; alto: number }, dx: number, dz: number, vel: number): boolean {
    const k = `${t.x.toFixed(1)}_${t.z.toFixed(1)}`, lleva = (this.arboles.get(k) ?? 0) + Math.max(0, vel - AMORTIGUA), y = this.piso(t.x, t.z);
    if (lleva < 5 + t.r * 24) { this.arboles.set(k, lleva); this.astillas(t.x, y + 0.9, t.z, 6, MADERA, 0.1); this.astillas(t.x, y + t.alto * 0.7, t.z, 10, HOJA, 0.13); golpes.sonar('madera', 0.3, t, 0.8); return false; }
    this.arboles.delete(k); this.rotura.quitar(t.x, t.z, this.piso); this.caidos.voltear(t.x, y, t.z, t.r, t.alto, dx, dz, vel);
    for (let i = 0; i < 16 * this.mucho; i++) this.soltar(t.x, y + 0.4 + Math.random() * 0.6, t.z, dx * vel * 0.15 + (Math.random() - 0.5) * 4, dz * vel * 0.15 + (Math.random() - 0.5) * 4, COMUN, 0.08 + Math.random() * 0.1, 'tabla');
    this.astillas(t.x, y + t.alto * 0.75, t.z, 40, HOJA, 0.15); golpes.sonar('arbol', 1, t); golpes.sonar('madera', 0.6, t);
    return true;
  }
  /** Golpe contra un mueble firme (piedra, monumento, auto estacionado): cuando junta bastante, sale volando. */
  mueble(p: object, vel: number): boolean { const lleva = (this.muebles.get(p) ?? 0) + Math.max(0, vel - AMORTIGUA); this.muebles.set(p, lleva); return lleva >= AGUANTE; }
  /** Los pedazos y el ruido de un mueble golpeado, según de qué es. `fuerza` 0 a 1. */
  trizas(tipo: string, x: number, y: number, z: number, vx: number, vz: number, fuerza: number) {
    const donde = { x, z };
    for (const [nombre, clase, tam] of DE) if (nombre.test(tipo)) {
      for (let i = 0; i < (3 + 12 * fuerza) * this.mucho; i++) this.soltar(x, y + (Math.random() - 0.4) * 0.8, z, vx * 0.35 * Math.random() + (Math.random() - 0.5) * 4, vz * 0.35 * Math.random() + (Math.random() - 0.5) * 4, COMUN, tam * (0.5 + Math.random() * 0.8), clase);
      golpes.sonar(clase === 'vidrio' ? 'vidrio' : clase === 'chapa' ? 'metal' : clase === 'tabla' ? 'madera' : 'escombros', 0.2 + fuerza * 0.6, donde, clase === 'piedra' ? 1.3 : 1);
    }
  }

  /** Una vez por cuadro. `px`: tamaño de un píxel a un metro. */
  paso(dt: number, px: number) {
    for (const c of this.colapsos) { c.t += Math.min(0.1, dt); while (c.van < ESCALONES && c.t >= (c.van * DURA) / ESCALONES) this.escalon(c); }
    if (this.colapsos.length) this.colapsos = this.colapsos.filter((c) => c.van < ESCALONES);
    if (this.cayendo.length) this.cayendo = this.cayendo.filter((c) => { if ((c.falta -= dt) > 0) return true; c.soltar(); return false; });
    this.escombros.paso(dt);
    for (const [x, z] of this.caidos.paso(dt)) { const y = this.piso(x, z); this.nube(x, y + 0.3, z, 10, 1.8); this.astillas(x, y + 0.8, z, 30, HOJA, 0.14); golpes.sonar('pared', 0.5, { x, z }, 0.6); }
    this.polvoResta = Math.max(0, this.polvoResta - dt); this.polvo.malla.visible = this.polvoResta > 0; this.polvo.paso(dt, px);
  }

  private color = new T.Color();
  private llover(x: number, z: number, y: number, vx: number, vz: number, n: number, que: Duro, tam: number, clase?: Clase) {
    const c = que.color ? this.color.set(que.color) : COMUN;
    for (let i = 0; i < n; i++) { const a = Math.random(); this.soltar(x, y, z, vx, vz, c, tam, clase ?? (que.blando ? 'tabla' : a < 0.55 ? 'piedra' : a < 0.75 ? 'ladrillo' : a < 0.9 ? 'losa' : 'tabla')); }
  }
  private soltar(x: number, y: number, z: number, vx: number, vz: number, c: T.Color, tam: number, clase: Clase) { this.escombros.soltar(x, y, z, vx + (Math.random() - 0.5) * 2.6, Math.random() * 2.2, vz + (Math.random() - 0.5) * 2.6, c, tam, clase); }
  /** Bocanadas de polvo alrededor de un punto. */
  private nube(x: number, y: number, z: number, n: number, tam: number) {
    for (let i = 0; i < n; i++) { const w = Math.random() * 6.283, v = Math.random() * tam, vive = 1.4 + Math.random() * (0.6 + tam * 0.7); this.polvo.echar(x + Math.cos(w) * 0.4, y + Math.random() * 0.4, z + Math.sin(w) * 0.4, Math.cos(w) * v, 0.3 + Math.random() * 0.9, Math.sin(w) * v, vive, Math.random() < 0.5 ? POLVO : CLARO, tam * (0.7 + Math.random() * 0.6)); this.polvoResta = Math.max(this.polvoResta, vive); }
  }
  /** Astillas y hojas que saltan. */
  private astillas(x: number, y: number, z: number, n: number, c: T.Color, tam: number) {
    for (let i = 0; i < n * this.mucho; i++) { const w = Math.random() * 6.283, v = 0.5 + Math.random() * 3; this.polvo.echar(x + (Math.random() - 0.5), y + (Math.random() - 0.5), z + (Math.random() - 0.5), Math.cos(w) * v, 0.5 + Math.random() * 3, Math.sin(w) * v, 0.9 + Math.random(), c, -tam * (0.6 + Math.random())); }
    this.polvoResta = Math.max(this.polvoResta, 2);
  }
  borrar() { this.zonas = []; this.arboles.clear(); this.muebles = new WeakMap(); this.boquetes.clear(); this.plantas.clear(); this.colapsos = []; this.cayendo = []; this.polvoResta = 0; this.polvo.malla.visible = false; this.rotura.borrar(); this.escombros.borrar(); this.caidos.borrar(); }
}
