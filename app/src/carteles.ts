import * as T from 'three';
import { ALTO_POSTE as ALTO, ALTURAS, FLECHA, TABLA, conCarteles, postesDe, type CartelEsquina, type DatosCarteles, type Esquina, type Tabla } from './esquinas';
export type { DatosCarteles } from './esquinas';

const CERCA = 170, MAXIMO = 90; // de más lejos un cartel no llega a verse

const CORTAS: [RegExp, string][] = [
  [/\bAvenida\b/, 'Av.'], [/\bTeniente\b/, 'Tte.'], [/\bGeneral\b/, 'Gral.'], [/\bCoronel\b/, 'Cnel.'], [/\bCapitán\b/, 'Cap.'], [/\bBrigadier\b/, 'Brig.'],
  [/\bPresidente\b/, 'Pte.'], [/\bGobernador\b/, 'Gdor.'], [/\bSenador\b/, 'Sen.'], [/\bDoctor\b/, 'Dr.'], [/\bDoctora\b/, 'Dra.'], [/\bIngeniero\b/, 'Ing.'],
  [/\bComandante\b/, 'Cte.'], [/\bSargento\b/, 'Sgto.'], [/\bAlmirante\b/, 'Alte.'], [/\bPasaje\b/, 'Pje.'], [/\bProfesora?\b/, 'Prof.'],
];
/** Nombre como se pinta en el cartel: abreviado y en una o dos líneas parejas. */
export function renglones(nombre: string): string[] {
  const n = CORTAS.reduce((s, [a, b]) => s.replace(a, b), nombre);
  if (n.length <= 13) return [n];
  let corte = -1;
  for (let i = n.indexOf(' '); i >= 0; i = n.indexOf(' ', i + 1)) if (corte < 0 || Math.abs(i - n.length / 2) < Math.abs(corte - n.length / 2)) corte = i;
  return corte < 0 ? [n] : [n.slice(0, corte), n.slice(corte + 1)];
}

/** Postes de madera con las calles de la esquina. Solo existen los que están cerca del jugador. */
export class Carteles {
  readonly grupo = new T.Group();
  private madera: T.InstancedMesh;
  private textos = new Map<string, T.Material>();
  private tablas = new Map<string, T.InstancedMesh>(); // una por dibujo: cantos, cada flecha y cada nombre
  private puestas = new Map<string, T.Matrix4[]>();
  private ux = NaN; private uz = NaN;
  private canto = new T.BoxGeometry(1, TABLA.alto, 0.045);
  private frente = new T.PlaneGeometry(1, TABLA.alto);

  /** Los que trae el mapa, y los que quedan con los cambios del editor. */
  readonly vienen: Esquina[]; todos: ReturnType<typeof conCarteles>;

  constructor(d: DatosCarteles, private piso: (x: number, z: number) => number, version: string, private cambios: readonly CartelEsquina[] = []) {
    this.vienen = postesDe(d); this.todos = conCarteles(this.vienen, cambios);
    const map = new T.TextureLoader().load(`./texturas/edificios/madera.jpg?v=${version}`);
    map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(0.25, 0.4); map.rotation = Math.PI / 2;
    this.madera = new T.InstancedMesh(poste(), new T.MeshLambertMaterial({ map, color: 0xd9ab84 }), MAXIMO);
    this.madera.count = 0; this.madera.castShadow = this.madera.receiveShadow = true; this.madera.frustumCulled = false;
    this.grupo.add(this.madera);
  }

  /** Pone otros cambios. Devuelve si hubo alguno. */
  editar(l: readonly CartelEsquina[] = []): boolean {
    if (l.length === this.cambios.length && l.every((c, i) => c === this.cambios[i])) return false;
    this.cambios = l; this.todos = conCarteles(this.vienen, l); this.ux = NaN; return true;
  }
  /** Rehace los carteles cercanos cuando el jugador se movió lo suficiente. */
  actualizar(x: number, z: number, sobreSuelo: number) {
    this.grupo.visible = sobreSuelo < 150;
    if (!this.grupo.visible || Math.hypot(x - this.ux, z - this.uz) < 20) return;
    this.ux = x; this.uz = z; this.puestas.clear();
    const cerca = this.todos.map(({ e }) => ({ p: e, d: Math.hypot(e.en[0] - x, -e.en[1] - z) })).filter((c) => c.d < CERCA).sort((a, b) => a.d - b.d).slice(0, MAXIMO);
    const m = new T.Matrix4();
    cerca.forEach(({ p }, i) => {
      const px = p.en[0], pz = -p.en[1], y = this.piso(px, pz);
      this.madera.setMatrixAt(i, m.makeRotationY(p.tablas[0].giro).setPosition(px, y, pz));
      p.tablas.forEach((t, k) => { if (t.nombre) this.calle(px, y + ALTURAS[k], pz, t); });
    });
    this.madera.count = cerca.length; this.madera.instanceMatrix.needsUpdate = true;
    for (const [clave, m] of this.tablas) if (!this.puestas.has(clave)) { this.grupo.remove(m); m.dispose(); this.tablas.delete(clave); }
    for (const [clave, l] of this.puestas) {
      let m = this.tablas.get(clave);
      if (!m || m.instanceMatrix.count < l.length) {
        if (m) { this.grupo.remove(m); m.dispose(); }
        m = new T.InstancedMesh(clave === 'canto' ? this.canto : this.frente, this.material(clave), l.length + 4); m.matrixAutoUpdate = false; m.castShadow = clave === 'canto'; this.tablas.set(clave, m); this.grupo.add(m);
      }
      l.forEach((q, i) => m.setMatrixAt(i, q)); m.count = l.length; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere();
    }
  }

  /** Tabla con el nombre de un lado del poste y la de las flechas del otro, las dos a lo largo de su calle. */
  private calle(x: number, y: number, z: number, { giro, nombre, sentido, altura }: Tabla) {
    const lugar = new T.Matrix4().makeRotationY(giro).setPosition(x, y, z); // +x local = se aleja de la esquina por la calle
    const poner = (clave: string, centro: number, ancho: number, cara = 0) => {
      const l = this.puestas.get(clave) ?? []; if (!l.length) this.puestas.set(clave, l);
      l.push(new T.Matrix4().makeRotationY(cara < 0 ? Math.PI : 0).scale(new T.Vector3(ancho, 1, 1)).setPosition(centro, 0, 0.024 * cara).premultiply(lugar));
    };
    const a = 0.1 + TABLA.ancho / 2, b = -0.1 - FLECHA / 2;
    poner('canto', a, TABLA.ancho); poner('canto', b, FLECHA);
    for (const cara of [1, -1]) { poner(`n:${nombre}|${altura}`, a, TABLA.ancho, cara); poner(`f:${sentido * cara}`, b, FLECHA, cara); }
  }

  /** Pinta una tabla una sola vez y la comparte entre todos los carteles que la usan. */
  private material(clave: string): T.Material {
    let m = this.textos.get(clave);
    if (m) return m;
    if (clave === 'canto') m = new T.MeshLambertMaterial({ color: 0x8a5230 });
    else {
      const esFlecha = clave[0] === 'f', c = document.createElement('canvas'); c.width = esFlecha ? 128 : 512; c.height = esFlecha ? 160 : 220;
      const k = c.getContext('2d')!, w = c.width, h = c.height;
      k.fillStyle = '#a5643a'; k.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) { // veta
        k.fillStyle = `rgba(${y % 2 ? '60,28,10' : '225,160,105'},${0.05 + 0.1 * Math.abs(Math.sin(y * 12.9 + clave.length * 7))})`; k.fillRect(0, y + Math.sin(y) * 2, w, 2);
      }
      k.strokeStyle = k.fillStyle = '#f4f1e8'; k.lineCap = k.lineJoin = 'round'; k.textAlign = 'center'; k.textBaseline = 'middle';
      if (esFlecha) {
        const s = +clave.slice(2), flecha = (y: number, dir: number) => {
          k.lineWidth = 11; k.beginPath(); k.moveTo(w / 2 - 34, y); k.lineTo(w / 2 + 34, y);
          k.moveTo(w / 2 + dir * 12, y - 22); k.lineTo(w / 2 + dir * 36, y); k.lineTo(w / 2 + dir * 12, y + 22); k.stroke();
        };
        if (s) flecha(h / 2, s); else { flecha(h * 0.3, -1); flecha(h * 0.7, 1); }
      } else {
        k.lineWidth = 6; k.beginPath(); k.roundRect(16, 16, w - 32, h - 32, 34); k.stroke();
        const corte = clave.lastIndexOf('|'), nombre = clave.slice(2, corte), altura = clave.slice(corte + 1), r = renglones(nombre), medio = +altura < 0 ? h / 2 + 5 : h / 2 - 20;
        let t = (r.length > 1 ? 74 : 92) - (+altura < 0 ? 0 : 16);
        const fuente = () => (k.font = `600 ${t}px "Trebuchet MS", "Segoe UI", sans-serif`);
        for (fuente(); t > 24 && r.some((l) => k.measureText(l).width > w - 72); fuente()) t -= 3;
        r.forEach((l, i) => k.fillText(l, w / 2, medio + (i - (r.length - 1) / 2) * t * 1.02));
        if (+altura >= 0) { k.font = '600 40px "Trebuchet MS", "Segoe UI", sans-serif'; k.fillText(altura, w * 0.24, h - 48); k.fillText(`${+altura + 100}`, w * 0.76, h - 48); }
      }
      const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
      m = new T.MeshLambertMaterial({ map });
    }
    this.textos.set(clave, m);
    return m;
  }
}

/** Poste cuadrado con cuello y remate, en pocas caras. */
function poste(): T.BufferGeometry {
  const partes: [number, number, number][] = [[0.17, 0, ALTO - 0.34], [0.11, ALTO - 0.34, ALTO - 0.28], [0.21, ALTO - 0.28, ALTO - 0.22], [0.17, ALTO - 0.22, ALTO], [0.24, 2.76, 2.8]];
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const [l, y0, y1] of partes) {
    const g = new T.BoxGeometry(l, y1 - y0, l).translate(0, (y0 + y1) / 2, 0), b = pos.length / 3, p = g.getAttribute('position'), u = g.getAttribute('uv');
    pos.push(...p.array); nor.push(...g.getAttribute('normal').array);
    for (let i = 0; i < p.count; i++) uv.push(u.getX(i) * l * 2, p.getY(i));
    idx.push(...[...g.index!.array].map((i) => i + b));
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
