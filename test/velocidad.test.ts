import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { AFUERA, CELDA, abrirCordillera, colorDe } from '../app/src/cordillera';
import { Jugador, type Entrada } from '../app/src/jugador';
import { crearParca } from '../app/src/parca';
import { Relieve } from '../app/src/relieve';
import { Barrera, ENTRE_CASAS, PLANEO, SONIDO, planear, senda, topeDe } from '../app/src/velocidad';
import { crearTrajeVuelo } from '../app/src/vuelo';

const nada: Entrada = { adelante: 0, costado: 0, vertical: 0, rapido: false, saltar: false };
const nuevo = (alto: number, estilo: Jugador['estilo'] = 'traje') => { const j = new Jugador(new Relieve(new Float32Array(10201).fill(100), 101, 1000, -50000, 50000), []); j.estilo = estilo; j.modo = 'volar'; j.y = 100 + alto; j.cambiar('volar'); return j; };
const correr = (j: Jugador, e: Partial<Entrada>, s: number, dt = 1 / 60) => { for (let t = 0; t < s; t += dt) j.paso({ ...nada, ...e }, dt); return j; };

describe('velocidad de vuelo', () => {
  it('más alto, más rápido, y entre casas 100 km/h', () => {
    for (let a = 0, v = 0; a < 6000; a += 50) { expect(topeDe(a)).toBeGreaterThan(v); v = topeDe(a); }
    expect(topeDe(3, 1) * 3.6).toBeCloseTo(100); expect(topeDe(200, 1)).toBe(topeDe(200)); expect(topeDe(5)).toBeGreaterThan(ENTRE_CASAS * 1.8); expect(topeDe(600)).toBeLessThan(SONIDO); expect(topeDe(1500)).toBeGreaterThan(SONIDO);
  });
  it('entre casas frena solo, y nunca de un cuadro al otro', () => {
    const j = nuevo(10); correr(j, { adelante: 1, rapido: true }, 12); expect(j.vel).toBeGreaterThan(50); j.cercania = () => 1; let antes = j.vel;
    for (let i = 0; i < 180; i++) { j.paso({ ...nada, adelante: 1, rapido: true }, 1 / 60); expect(antes - j.vel).toBeLessThan(4); antes = j.vel; } expect(j.vel * 3.6).toBeGreaterThan(90); expect(j.vel * 3.6).toBeLessThan(105);
  });
  it('llegar al sonido lleva su tiempo, igual a 30 que a 120 cuadros', () => {
    const tarda = (dt: number) => { const j = nuevo(3000); let t = 0; while (j.vel < SONIDO && t < 60) { j.paso({ ...nada, adelante: 1, rapido: true }, dt); t += dt; } return t; };
    const a = tarda(1 / 30), b = tarda(1 / 120); expect(a).toBeGreaterThan(10); expect(a).toBeLessThan(22); expect(Math.abs(a - b)).toBeLessThan(1);
  });
  it('la barrera se rompe una vez, y de nuevo solo después de bajar', () => {
    const b = new Barrera(); let n = 0; const ir = (v: number, s: number) => { for (let i = 0; i < s * 60; i++) if (b.paso(v, 1 / 60)) n++; };
    ir(200, 1); expect(b.cono).toBeLessThan(0.01); ir(335, 1); expect(b.cono).toBeGreaterThan(0.9); ir(345, 2); ir(330, 1); ir(350, 1); expect(n).toBe(1); ir(250, 1); ir(360, 0.1); expect(n).toBe(2); expect(b.sacude).toBeGreaterThan(0.5);
  });
});

describe('wingsuit', () => {
  it('sin altura lo lanzan para arriba, y después planea bajando', () => {
    const j = nuevo(2, 'wingsuit'); let max = 0; for (let i = 0; i < 60 * 14; i++) { j.paso(nada, 1 / 60); max = Math.max(max, j.sobreSuelo()); } expect(max).toBeGreaterThan(PLANEO.alto - 20);
    const y = j.y, z = j.z; correr(j, {}, 8); expect(j.y).toBeLessThan(y); const planeo = (z - j.z) / (y - j.y); expect(planeo).toBeGreaterThan(1.5); expect(planeo).toBeLessThan(5);
  });
  it('mirar abajo da velocidad, arriba la gasta, y no hay energía gratis', () => {
    const j = nuevo(4000, 'wingsuit'); correr(j, {}, 15); const v = j.vel; j.cabeceo = -0.9; correr(j, {}, 6); const picada = j.vel; expect(picada).toBeGreaterThan(v + 10); j.cabeceo = 0.6; const y = j.y, e = 9.81 * y + picada ** 2 / 2; correr(j, {}, 3); expect(j.vel).toBeLessThan(picada); expect(9.81 * j.y + j.vel ** 2 / 2).toBeLessThan(e); correr(j, {}, 20); expect(j.y).toBeLessThan(y + 200);
    expect(planear(60, -1, 0.1, true)).toBeGreaterThan(planear(60, -1, 0.1)); expect(senda(0, 15)).toBeLessThan(senda(0, 45));
  });
  it('con paracaídas baja despacio y avisa al tocar', () => {
    const j = nuevo(200, 'wingsuit'); correr(j, {}, 0.2); correr(j, { vertical: 1 }, 0.1); expect(j.paracaidas).toBe(true); correr(j, {}, 6); expect(j.vel).toBeLessThan(12); expect(-j.velocidad.y).toBeCloseTo(PLANEO.baja, 0); correr(j, {}, 60); expect(j.toco).toBe(true); expect(j.sobreSuelo()).toBeCloseTo(1.6);
  });
  it('las alas siguen a las manos y no llevan fuego', () => { const t = crearTrajeVuelo(true); for (let i = 0; i < 40; i++) { t.planear(i > 20, false, 1 / 60); t.actualizar(0, 500 - i * 0.2, -i, 0, -0.2, 0, 1 / 60); } t.grupo.traverse((o) => { const p = (o as any).geometry?.getAttribute?.('position'); if (p) expect([...p.array].every(Number.isFinite)).toBe(true); }); expect(t.estado.bocas.every((b) => !b.boca.visible)).toBe(true); });
});

describe('la parca', () => {
  /** Vuela y devuelve cuánto se estiró la túnica y hasta dónde llegó. */
  const volar = (vel: (t: number) => number, s: number, dt: number) => {
    const p = crearParca(), a = p.estado.tunica, q = new Vector3(), w = new Vector3(); let z = 0, lejos = 0, estira = 0;
    for (let t = 0; t < s; t += dt) { z -= vel(t) * dt; p.actualizar(8000, 900, z, Math.sin(t) * 0.5, 0, 0, dt); for (let i = 0; i < a.pos.length; i += 3) { lejos = Math.max(lejos, q.fromArray(a.pos, i).length()); if (t > 0.5 && i >= a.cols * 3) estira = Math.max(estira, q.distanceTo(w.fromArray(a.pos, i - a.cols * 3))); } }
    let atras = 0; for (let c = 0; c < a.cols; c++) atras += a.pos[((a.filas - 1) * a.cols + c) * 3 + 2] / a.cols; return { lejos, estira, atras, p };
  };
  it('la tela no explota ni se estira, ni a mil por hora ni frenando de golpe', () => {
    for (const dt of [1 / 144, 1 / 60, 1 / 25, 0.05]) for (const v of [() => 0, () => 40, () => 650, (t: number) => (t % 1 < 0.5 ? 300 : 0)]) { const r = volar(v, 3, dt); expect(Number.isFinite(r.lejos)).toBe(true); expect(r.lejos).toBeLessThan(2.6); expect(r.estira).toBeLessThan(0.24); }
  });
  it('quieta cuelga; volando la túnica se va para atrás', () => { const a = volar(() => 0, 3, 1 / 60), b = volar(() => 60, 3, 1 / 60); expect(Math.abs(a.atras)).toBeLessThan(0.4); expect(b.atras).toBeGreaterThan(0.6); });
  it('se posa y vuelve a salir', () => { const { p } = volar(() => 60, 1, 1 / 60); p.aterrizar(8000, 700, 0, 0, 0.5, -1, 1, 1, 1 / 60); p.aterrizar(8000, 700, 0, 0, 0, 0.1, 1, 1, 1 / 60); expect(p.estado.eje.visible).toBe(true); p.aterrizar(8000, 700, 0, 0, 0, 1.4, 0, 1, 1 / 60); expect(p.estado.eje.visible).toBe(false); p.volver(); expect(p.estado.eje.visible).toBe(true); });
});

describe('cordillera', () => {
  const { n, h } = abrirCordillera(inflateSync(readFileSync(new URL('../app/public/datos/cordillera.z', import.meta.url))));
  it('calza con el mapa y tiene al Lanín en su lugar', () => {
    expect((n - 1) * CELDA).toBe(24000 + 2 * AFUERA); let k = 0; h.forEach((v, i) => { if (v > h[k]) k = i; });
    const x = -11000 - AFUERA + (k % n) * CELDA, z = -9000 - AFUERA + Math.floor(k / n) * CELDA; expect(h[k]).toBeGreaterThan(3500); expect(h[k]).toBeLessThan(3800); expect(Math.hypot(x + 12600, z + 57800)).toBeLessThan(1500);
  });
  it('nieve arriba, estepa al este', () => { const cumbre = colorDe(-12000, 3500, 0.3, 0), este = colorDe(60000, 900, 0.05, 0), oeste = colorDe(-50000, 900, 0.05, 0); expect(cumbre.b).toBeGreaterThan(0.8); expect(este.r).toBeGreaterThan(oeste.r * 3); });
});
