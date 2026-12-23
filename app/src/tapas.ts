import * as T from 'three';
import { hayRelieve } from './normales';
import { dentroDe, type Mundo, type Relieve } from './relieve';
import type { IndiceChunks } from './chunks';

/** Un lugar: x, z y giro. */
type Lugar = [x: number, z: number, giro: number];
const ALCANCE = 90, SALTO = 15; // metros a la redonda, y cada cuánto se vuelven a elegir

/** Dónde irían las tapas de registro y las bocas de tormenta. Son supuestas: no hay datos de dónde están las de verdad. */
export function ubicarTapas(m: Pick<Mundo, 'vias'>, d: Pick<IndiceChunks, 'manzanas' | 'tierra' | 'asfalto'>): { tapas: Lugar[]; bocas: Lugar[] } {
  const tapas: Lugar[] = [], bocas: Lugar[] = [], enAsfalto = (x: number, y: number) => d.asfalto.some((a) => dentroDe(a, x, y));
  for (const [tipo, ancho, , p] of m.vias) if (tipo === 0 && ancho >= 7) for (let i = 0, falta = 18; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], l = Math.hypot(dx, dy);
    for (; falta < l; falta += 75) { const x = p[i] + (dx * falta - dy * 1.1) / l, y = p[i + 1] + (dy * falta + dx * 1.1) / l; if (enAsfalto(x, y)) tapas.push([x, -y, falta]); }
    falta -= l;
  }
  // Una boca cerca de cada esquina, contra el cordón: a 5 m de donde empieza cada lado largo de la manzana
  d.manzanas.forEach((a, k) => {
    if (d.tierra[k]) return;
    for (let i = 0; i < a.length; i += 2) {
      const j = (i + 2) % a.length, dx = a[j] - a[i], dy = a[j + 1] - a[i + 1], l = Math.hypot(dx, dy); if (l < 40) continue;
      for (const s of [1, -1]) { const x = a[i] + (dx * 5 + dy * 0.27 * s) / l, y = a[i + 1] + (dy * 5 - dx * 0.27 * s) / l; if (!dentroDe([a], x, y) && enAsfalto(x, y)) { bocas.push([x, -y, Math.atan2(dy, dx)]); break; } }
    }
  });
  return { tapas, bocas };
}

/** Hierro fundido dibujado en un lienzo: a la izquierda la tapa redonda, a la derecha la reja. */
function dibujo() {
  const c = document.createElement('canvas'), x = c.getContext('2d')!, S = 256; c.width = S * 2; c.height = S;
  x.fillStyle = '#77787a'; x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 1, 0, 7); x.fill();
  x.strokeStyle = '#1b1b1c'; x.lineWidth = 6; x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 16, 0, 7); x.stroke();
  x.save(); x.beginPath(); x.arc(S / 2, S / 2, S / 2 - 24, 0, 7); x.clip(); x.fillStyle = '#4b4b4d'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) { const h = (i + j) % 2; x.fillStyle = '#7d7d7f'; x.fillRect(i * 20 + (h ? 2 : 6), j * 20 + (h ? 6 : 2), h ? 16 : 7, h ? 7 : 16); }
  x.restore(); x.fillStyle = '#161617'; for (const o of [-1, 1]) x.fillRect(S / 2 + o * 74 - 9, S / 2 - 5, 18, 10);
  x.fillStyle = '#6d6c69'; x.fillRect(S, 0, S, S); x.fillStyle = '#0c0c0d'; x.fillRect(S + 12, 22, S - 24, S - 44);
  x.fillStyle = '#5c5a57'; for (let i = 1; i < 11; i++) x.fillRect(S + 12 + i * 21 - 5, 22, 9, S - 44); x.fillRect(S + 12, S / 2 - 7, S - 24, 14);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Tapas y rejas al ras del asfalto: dos dibujos en total, solo las cercanas y solo con el relieve prendido. */
export class Tapas {
  readonly grupo = new T.Group();
  private mallas: { m: T.InstancedMesh; l: Lugar[] }[] = []; private x = NaN; private z = NaN;
  constructor(private r: Relieve, private lugares: ReturnType<typeof ubicarTapas>) {}
  private armar() {
    const material = new T.MeshLambertMaterial({ map: dibujo(), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    const parte = (g: T.BufferGeometry, desde: number, l: Lugar[]) => {
      const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, desde + u.getX(i) / 2);
      const m = new T.InstancedMesh(g.rotateX(-Math.PI / 2), material, 48); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; this.mallas.push({ m, l }); this.grupo.add(m);
    };
    parte(new T.CircleGeometry(0.33, 28), 0, this.lugares.tapas); parte(new T.PlaneGeometry(0.95, 0.42), 0.5, this.lugares.bocas);
  }
  actualizar(x: number, z: number, alto: number) {
    this.grupo.visible = hayRelieve() && alto < 40; if (!this.grupo.visible || Math.hypot(x - this.x, z - this.z) < SALTO) return;
    if (!this.mallas.length) this.armar();
    this.x = x; this.z = z; const m4 = new T.Matrix4(), q = new T.Quaternion(), g = new T.Quaternion(), arriba = new T.Vector3(0, 1, 0), n = new T.Vector3(), uno = new T.Vector3(1, 1, 1);
    for (const { m, l } of this.mallas) {
      let i = 0;
      for (const [a, b, giro] of l) {
        if (i >= 48 || Math.hypot(a - x, b - z) > ALCANCE) continue;
        const [px, pz] = this.r.pendiente(a, b, 0.3); n.set(-px, 1, -pz).normalize();
        m.setMatrixAt(i++, m4.compose(new T.Vector3(a, this.r.altura(a, b) + 0.004, b), q.setFromUnitVectors(arriba, n).multiply(g.setFromAxisAngle(arriba, giro)), uno));
      }
      m.count = i; m.instanceMatrix.needsUpdate = true;
    }
  }
}
