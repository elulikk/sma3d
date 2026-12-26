import * as T from 'three';
import { tendido, type Pano } from './hospital';
import { Pared, banar, laminas } from './jumbo';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// El local rojo de Roca, pegado a Jumbo: frente bajo con vidriera, puerta, una columna de piedra con su cartel ovalado y otra vidriera angosta; al lado, un
// cuerpo gris más bajo y retirado, y un cerco de tablas. Sale del borde de una foto que pasó el usuario (±15 %); la planta es la de OpenStreetMap (836638797).
// Qué vende no se lee: los afiches son inventados y sin marcas. El techo de atrás y las paredes que dan al fondo son supuestos.
// Desde la esquina con Jumbo: el frente va hacia -x y mira a +z (Roca).
export const ROJO: Lugar = { en: [372.44, 272.56], frente: 157 };
type P = [x: number, z: number];
export const LARGO = 11.6, ANCHO = 15.2, FONDO = 32.4, RETIRO = 1;
export const PLANTA: P[] = [[0, -FONDO], [0, 0], [-LARGO, 0], [-LARGO, -RETIRO], [-ANCHO, -RETIRO], [-ANCHO, -FONDO]];
const FRENTE = new Pared([-LARGO, 0], [0, 0]), GRIS = new Pared([-ANCHO, -RETIRO], [-LARGO, -RETIRO]);

const ALTO = 3.05, DINTEL = 2.2, HONDO = 0.4, HUECO = 0.3;
/** Vanos del frente, de izquierda a derecha: dónde empieza, dónde termina y desde qué altura. */
export const VANOS = [{ a: 1.45, b: 3.5, h: 0.3, que: 'angosta' }, { a: 6.3, b: 8.45, h: 0.04, que: 'puerta' }, { a: 9.12, b: 11.36, h: 0.3, que: 'vidriera' }] as const;
const PILAR: P = [3.62, 5.3], LAMPARAS = [1.5, 5.8, 10.2], VENTANA = { a: 0.9, b: 2.5, h0: 0.95, h1: 2.05 };
const COLOR = '#b52b35', CANTO = 0xc3303a, CHAPA = '#4c5a5c', FILO = 0x2a3436, NEGRO = 0x1d2022;

export function rojo(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, barra, dosAguas, muro } = maqueta(suelo, { alero: FILO, canto: FILO, techo: CHAPA }), y = nivel([-LARGO, 0, -9, 0]) - 0.1;
  const caja = (p: Pared, u: number, h: number, w: number, alto: number, sale: number, desde = 0) => new T.BoxGeometry(w, alto, sale).translate(u, y + h + alto / 2, desde + sale / 2).applyMatrix4(p.en);
  const pon = (q: Piezas, color: T.ColorRepresentation, ...c: Parameters<typeof caja>) => q.suma('pintado', caja(...c), color);
  const calada = (p: Pared, alto: number, vanos: { a: number; b: number; h0: number; h1: number }[], color: string) => {
    const s = new T.Shape([[0, -1.2], [p.largo, -1.2], [p.largo, alto], [0, alto]].map(([u, h]) => new T.Vector2(u, h))); for (const v of vanos) s.holes.push(new T.Path([[v.a, v.h0], [v.a, v.h1], [v.b, v.h1], [v.b, v.h0]].map(([u, h]) => new T.Vector2(u, h))));
    m.suma('revoque', new T.ExtrudeGeometry(s, { depth: HONDO, bevelEnabled: false }).translate(0, y, -HONDO).applyMatrix4(p.en), color);
  };

  // ---------- el frente rojo
  calada(FRENTE, ALTO, VANOS.map((v) => ({ a: v.a, b: v.b, h0: v.h, h1: DINTEL })), COLOR);
  for (const v of VANOS) {
    const u = (v.a + v.b) / 2, w = v.b - v.a, d = -HUECO, puerta = v.que === 'puerta';
    for (const s of [-1, 1]) pon(g, 0x8f2029, FRENTE, u + s * (w / 2 - 0.035), v.h, 0.07, DINTEL - v.h, 0.07, d); for (const h of [v.h, DINTEL - 0.07]) pon(g, 0x8f2029, FRENTE, u, h, w, 0.07, 0.07, d);
    if (!puerta) pon(g, CANTO, FRENTE, u, v.h - 0.07, w + 0.1, 0.08, 0.44, -0.36);
    else { pon(g, 0xa7a196, FRENTE, u, -0.5, w + 0.1, 0.54, 0.55, -0.3); for (const k of [-0.24, 0.24]) pon(f, 0xa9adab, FRENTE, u + k * w, 0.08, 0.05, 2.06, 0.05, d); pon(f, 0xd2d5d2, FRENTE, u + 0.16 * w, 0.8, 0.035, 0.6, 0.05, d + 0.06); }
  }
  for (const u of [0.07, LARGO - 0.07]) pon(g, CANTO, FRENTE, u, -0.6, 0.14, ALTO + 0.6, 0.06); // el filo de cada punta
  // la columna de piedra: laja oscura arriba, granito claro abajo y su repisa
  { const u = (PILAR[0] + PILAR[1]) / 2, w = PILAR[1] - PILAR[0]; m.suma('piedra', caja(FRENTE, u, 0.8, w, ALTO - 0.8, 0.07), '#6d6860'); m.suma('piedra', caja(FRENTE, u, -1.2, w, 1.92, 0.13), '#a09a8c'); pon(g, 0xb5ab97, FRENTE, u, 0.72, w + 0.04, 0.12, 0.19); }

  // ---------- el cuerpo gris, retirado, con su ventana oscura
  calada(GRIS, 2.65, [VENTANA], '#8d8f8c'); { const u = (VENTANA.a + VENTANA.b) / 2, w = VENTANA.b - VENTANA.a; pon(g, 0x23282b, GRIS, u, VENTANA.h0, w, VENTANA.h1 - VENTANA.h0, 0.02, -0.25); for (const k of [-0.5, 0, 0.5]) pon(g, 0x3b3733, GRIS, u + k * (w - 0.07), VENTANA.h0, 0.07, VENTANA.h1 - VENTANA.h0, 0.06, -0.24); pon(f, 0x3b3733, GRIS, u, VENTANA.h0, w, 0.07, 0.06, -0.24); pon(f, 0x3b3733, GRIS, u, VENTANA.h1 - 0.07, w, 0.07, 0.06, -0.24); }
  m.suma('piedra', caja(GRIS, GRIS.largo / 2, -1.2, GRIS.largo, 1.92, 0.08), '#a09a8c'); pon(g, 0xb5ab97, GRIS, GRIS.largo / 2, 0.72, GRIS.largo, 0.1, 0.13);
  pon(g, FILO, GRIS, 0.18, -0.4, 0.09, 2.95, 0.09, 0.1);

  // ---------- paredes que no se ven en la foto, y techos: el de adelante cae a la calle; el de atrás, a los costados
  const zf = -9.4; muro('revoque', '#cfcbc2', [-0.35, -0.03, zf, -0.41], y - 1.2, y + ALTO); muro('revoque', COLOR, [-LARGO + 0.01, -LARGO + 0.35, zf, -0.41], y - 1.2, y + ALTO); muro('revoque', '#cfcbc2', [-LARGO, -0.03, zf, zf + 0.3], y - 1.2, y + ALTO);
  muro('revoque', '#8d8f8c', [-ANCHO, -LARGO, -8.4, -RETIRO - 0.41], y - 1.2, y + 2.65);
  muro('revoque', '#cfcbc2', [-ANCHO, -0.03, -FONDO, zf], y - 1.2, y + 2.8);
  dosAguas([-LARGO, 0, zf, 0], 'x', y + ALTO, 0.48, 0.32, 'revoque', COLOR); dosAguas([-ANCHO, -LARGO - 0.34, -8.4, -RETIRO], 'x', y + 2.65, 0.4, 0.28, 'revoque', '#8d8f8c'); dosAguas([-ANCHO + 0.1, -0.35, -FONDO, zf - 0.35], 'z', y + 2.8, 0.24, 0.25, 'revoque', '#cfcbc2');
  pon(g, FILO, FRENTE, LARGO / 2, ALTO - 0.16, LARGO, 0.13, 0.12, 0.3);

  // ---------- tres lámparas de brazo largo sobre el alero, y el cartel ovalado
  for (const u of LAMPARAS) {
    const q = (h: number, d: number) => FRENTE.punto(u, y + h, d); barra(f, NEGRO, q(ALTO - 0.3, 0.02), q(ALTO + 0.02, 0.5), 0.04); barra(f, NEGRO, q(ALTO + 0.02, 0.5), q(ALTO + 0.12, 1.15), 0.04); barra(f, NEGRO, q(ALTO + 0.12, 1.15), q(ALTO + 0.02, 1.27), 0.05);
    g.suma('pintado', new T.CylinderGeometry(0.06, 0.25, 0.26, 12, 1, true).rotateX(0.35).translate(...q(ALTO - 0.08, 1.24)), NEGRO); g.suma('pintado', new T.CylinderGeometry(0.235, 0.235, 0.02, 12).rotateX(0.35).translate(...q(ALTO - 0.19, 1.2)), 0xf4e6c4); g.suma('pintado', new T.CylinderGeometry(0.06, 0.06, 0.03, 8).rotateX(0.35).translate(...q(ALTO + 0.05, 1.28)), NEGRO);
  }
  const uo = (PILAR[0] + PILAR[1]) / 2; g.suma('pintado', new T.CylinderGeometry(1, 1, 0.07, 28).rotateX(Math.PI / 2).scale(0.5, 0.78, 1).translate(uo, y + 1.95, 0.15).applyMatrix4(FRENTE.en), NEGRO);

  // ---------- el cerco de tablas grises, con pasto al pie
  const zc = -0.75, x1 = -ANCHO - 0.02, x0 = x1 - 5.8; for (let i = 0; i < 26; i++) { const w = 5.8 / 26, x = x0 + (i + 0.5) * w, h = suelo(x, zc) + 0.1; g.caja('pintado', w - 0.015, 1.85 + 0.1 * azarDe(i, 4), 0.035, x, h, zc, new T.Color(0x57514b).multiplyScalar(0.8 + 0.4 * azarDe(i, 9))); }
  for (const x of [x0 + 0.05, (x0 + x1) / 2, x1 - 0.1]) g.caja('pintado', 0.11, 2.05, 0.11, x, suelo(x, zc), zc - 0.08, 0x45403b); for (const h of [0.45, 1.5]) barra(f, 0x4b4640, [x0, suelo(x0, zc) + h + 0.1, zc - 0.05], [x1, suelo(x1, zc) + h + 0.1, zc - 0.05], 0.07);
  for (let i = 0; i < 90; i++) { const x = x0 + (LARGO - 6 + 3.6 + 0.2) * azarDe(i, 21), z = -0.62 + 0.5 * azarDe(i, 22), r = 0.1 + 0.12 * azarDe(i, 23); f.suma('pintado', new T.ConeGeometry(0.06, r * 2, 4).translate(x, suelo(x, z) + 0.15 + r, z), [0x5f8a34, 0x6f9440, 0x4f7a30][i % 3]); }

  const p = new Piezas(); vereda(p, suelo, x0);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Losas oscuras con juntas claras que corren a lo largo de la calle, y la tierra con pasto delante del cerco y del cuerpo gris. */
function vereda(p: Piezas, suelo: Suelo, x0: number) {
  const SUBE = 0.17, Z = 2.05, pano = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]], n = Math.round(-x0 / 1.2), w = -x0 / n;
  tendido(p, 0xa9a59b, suelo, pano(x0, 0, 0, Z), SUBE - 0.006, 1.6);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) tendido(p, new T.Color((i + k) % 2 ? 0x74716c : 0x6c6965).multiplyScalar(0.92 + 0.16 * azarDe(i * 3, k * 7 + 1)).getHex(), suelo, pano(x0 + i * w + 0.004, x0 + (i + 1) * w - 0.004, (k * Z) / 4 + 0.018, ((k + 1) * Z) / 4 - 0.018), SUBE, 2);
  tendido(p, 0x5f7438, suelo, pano(x0, -LARGO, -RETIRO, 0), SUBE - 0.03, 1.6);
}

/** Vidrieras, el cartel ovalado y la luz de las lámparas. En la foto no se lee el nombre: el óvalo lleva solo un adorno. */
export function cartelesRojo(y: number): T.Group {
  const g = new T.Group(), hoja = laminas(g, y);
  VANOS.forEach((v, n) => hoja(FRENTE, (v.a + v.b) / 2, v.h, v.b - v.a, DINTEL - v.h, -HUECO + 0.02, 0.6, 512, (c, w, h) => {
    const k = w / (v.b - v.a), caja = (color: string, x: number, alto: number, an: number, al: number) => { c.fillStyle = color; c.fillRect(x * w, h - (alto + al - v.h) * k, an * w, al * k); }, luz = c.createLinearGradient(0, 0, 0, h);
    luz.addColorStop(0, '#5b3a30'); luz.addColorStop(0.35, '#8a7463'); luz.addColorStop(1, '#39322f'); c.fillStyle = luz; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { c.fillStyle = ['#d8d2c4', '#4f8a94', '#c9a24a', '#5d6f86', '#b9574e', '#e7e4da'][i % 6]; const x = azarDe(i, n + 3), a = 0.5 + 1.2 * azarDe(i, n + 9); c.globalAlpha = 0.75; c.fillRect(x * w * 0.94, h - (a + 0.3 - v.h) * k, (0.05 + 0.06 * azarDe(n, i)) * w, (0.14 + 0.28 * azarDe(i, 7)) * k); } c.globalAlpha = 1;
    if (v.que === 'vidriera') { caja('#efeae0', 0.1, 0.42, 0.42, 1.25); c.fillStyle = '#c62f3a'; c.textAlign = 'center'; c.font = `800 ${0.2 * k}px Arial, sans-serif`; c.fillText('OFERTAS', 0.31 * w, h - (1.25 - v.h) * k, 0.36 * w); caja('#c62f3a', 0.16, 0.55, 0.3, 0.42); caja('#f0c62e', 0.6, 1.75, 0.32, 0.2); caja('#c62f3a', 0.6, 0.95, 0.32, 0.78); caja('#f0c62e', 0.6, 0.72, 0.32, 0.22); caja('#e9eef2', 0.58, 0.32, 0.36, 0.34); }
    if (v.que === 'angosta') { caja('#f1eef4', 0.3, 0.4, 0.4, 1.3); caja('#6a3fa0', 0.3, 1.35, 0.4, 0.38); caja('#6a3fa0', 0.36, 0.5, 0.28, 0.16); }
    if (v.que === 'puerta') { for (const [x, a] of [[0.3, 1.5], [0.62, 1.3], [0.34, 1.1], [0.58, 1.65]]) caja('#eef0ec', x, a, 0.09, 0.14); caja('#c4d3d6', 0.27, 0.1, 0.46, 0.5); }
    const brillo = c.createLinearGradient(0, h, w, 0); brillo.addColorStop(0.3, 'rgba(210,230,240,0)'); brillo.addColorStop(0.47, 'rgba(210,230,240,.2)'); brillo.addColorStop(0.6, 'rgba(210,230,240,0)'); c.fillStyle = brillo; c.fillRect(0, 0, w, h);
  }));
  hoja(FRENTE, (PILAR[0] + PILAR[1]) / 2, 1.2, 0.96, 1.5, 0.19, 0.2, 256, (c, w, h) => {
    c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.47, h * 0.47, 0, 0, 7); c.fillStyle = '#26292b'; c.fill(); c.strokeStyle = '#d9d5c8'; c.lineWidth = 9; c.stroke(); c.lineWidth = 11; c.lineCap = 'round';
    for (const s of [1, -1]) { c.save(); c.translate(w / 2, h / 2); c.scale(s, s); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(w * 0.34, -h * 0.05, w * 0.28, -h * 0.34, 0, -h * 0.31); c.bezierCurveTo(-w * 0.2, -h * 0.28, -w * 0.12, -h * 0.14, w * 0.03, -h * 0.18); c.stroke(); c.restore(); }
  });
  banar(g, y, LAMPARAS.map((u) => [FRENTE, u]), 2.1, 2.2, 2.6);
  return g;
}
