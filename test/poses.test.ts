import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Ajustes, calidadDe } from '../app/src/ajustes';
import { Jugador, type Entrada } from '../app/src/jugador';
import { EN, POSES, QUIETO, campoVolando, empujeDe, espejo, estelaDe, mezclar, pesosDe, repartir, sinPesos } from '../app/src/poses';
import { Relieve } from '../app/src/relieve';
import { crearTrajeVuelo } from '../app/src/vuelo';

const mov = (avance: number, costado = 0, vertical = 0, freno = 0, giro = 0) => pesosDe({ avance, costado, vertical, freno, giro });
const nada: Entrada = { adelante: 0, costado: 0, vertical: 0, rapido: false, saltar: false };

describe('mezcla de poses', () => {
  it('reparte la velocidad según para dónde mira', () => {
    const a = repartir(-60, 0, 0, Math.PI / 2, 0); expect(a.avance).toBeCloseTo(60); expect(a.costado).toBeCloseTo(0); // mira al oeste y va al oeste
    expect(repartir(60, 0, 0, 0, 0).costado).toBeCloseTo(60);
    const picada = repartir(0, -60 * Math.sin(1), -60 * Math.cos(1), 0, -1); expect(picada.avance).toBeCloseTo(60); expect(picada.vertical).toBeCloseTo(-60 * Math.sin(1) * (1 - 1));
    const sube = repartir(0, 60, 0, 0, -1); expect(sube.avance).toBeCloseTo(0); expect(sube.vertical).toBeCloseTo(60); // subir mirando abajo no es marcha atrás
  });
  it('cada dirección llega a su pose, y quieto queda flotando', () => {
    expect(mezclar(sinPesos())).toEqual(QUIETO);
    for (const [p, k] of [[mov(60), 'avance'], [mov(-60), 'atras'], [mov(60, 0, 0, 1), 'atras'], [mov(0, 60), 'derecha'], [mov(0, -60), 'izquierda'], [mov(0, 0, 60), 'subir'], [mov(0, 0, -60), 'bajar']] as const)
      mezclar(p).forEach((v, i) => expect(v, `${k} ${i}`).toBeCloseTo(POSES[k][i]));
  });
  it('las diagonales son mezcla y nunca suman más de uno', () => {
    const p = mov(60, 60); expect(p.avance).toBeCloseTo(0.5); expect(p.derecha).toBeCloseTo(0.5);
    const m = mezclar(p); m.forEach((v, i) => expect(v).toBeCloseTo((POSES.avance[i] + POSES.derecha[i]) / 2));
    for (let a = 0; a < 6.3; a += 0.1) for (const v of [0, 5, 20, 90, 500]) { const { giroIzq: _, giroDer: __, ...q } = mov(v * Math.cos(a), v * Math.sin(a), v * Math.sin(a * 2), 0.4); expect(Object.values(q).reduce((s, x) => s + x, 0)).toBeLessThanOrEqual(1 + 1e-9); }
  });
  it('girando la dirección de a poco, la pose cambia de a poco', () => {
    let antes = mezclar(mov(60));
    for (let a = 0.01; a < 6.3; a += 0.01) { const p = mezclar(mov(60 * Math.cos(a), 60 * Math.sin(a))); p.forEach((v, i) => expect(Math.abs(v - antes[i])).toBeLessThan(0.04)); antes = p; }
  });
  it('la izquierda es el espejo de la derecha', () => {
    expect(espejo(espejo(POSES.derecha))).toEqual(POSES.derecha); expect(POSES.izquierda[EN.ladeo]).toBe(-POSES.derecha[EN.ladeo]);
    expect(POSES.izquierda[EN.der + 1]).toBe(POSES.derecha[EN.izq + 1]); expect(mov(0, 0, 0, 0, 1).giroIzq).toBeGreaterThan(0); expect(mov(0, 0, 0, 0, -1).giroDer).toBeGreaterThan(0);
  });
});

describe('empuje y campo visual', () => {
  it('casi apagados quieto, y crecen con la velocidad y al acelerar', () => {
    expect(empujeDe(0)).toBeLessThan(0.15); let antes = 0;
    for (const v of [0, 10, 60, 150, 300, 2000]) { expect(empujeDe(v)).toBeGreaterThan(antes); antes = empujeDe(v); expect(empujeDe(v, 1)).toBeGreaterThan(empujeDe(v)); expect(empujeDe(v, 9)).toBeLessThanOrEqual(1.2); }
    expect(estelaDe(60)).toBe(0); expect(estelaDe(300)).toBe(1);
  });
  it('el campo parte del elegido, se abre de a poco y tiene tope', () => {
    for (const base of [50, 68, 95]) { let antes = base; expect(campoVolando(base, 0)).toBe(base); for (let v = 0; v <= 2000; v += 5) { const c = campoVolando(base, v); expect(c).toBeGreaterThanOrEqual(antes); expect(c - antes).toBeLessThan(1); antes = c; } expect(antes).toBeLessThanOrEqual(Math.min(105, base + 18)); }
    expect(campoVolando(68, 60) - 68).toBeLessThan(6); expect(campoVolando(68, 300) - 68).toBeGreaterThan(14);
  });
  it('se puede apagar: propulsores simples en Papa y Baja, y el campo no toca el preajuste', () => {
    for (const p of ['papa', 'baja'] as const) expect(calidadDe(p, false).propulsores).toBe(false);
    for (const p of ['media', 'alta', 'automatica'] as const) expect(calidadDe(p, false).propulsores).toBe(true);
    const a = new Ajustes(undefined, false); expect(a.valores.campoVelocidad).toBe(true); a.poner('campoVelocidad', false); expect(a.preajuste).toBe('automatica'); expect(a.valores.campoVelocidad).toBe(false);
    expect(new Ajustes(undefined, false, true).valores.campoVelocidad).toBe(false); // el sistema pide menos movimiento
  });
});

describe('el traje en movimiento', () => {
  /** Vuela de verdad con el jugador; `teclas` cambia según el segundo. Devuelve el estado y el salto más grande entre dos cuadros. */
  const volar = (teclas: (t: number) => Partial<Entrada>, s = 2, mover: (j: Jugador, dt: number) => void = () => {}, dt = 1 / 60) => {
    const j = new Jugador(new Relieve(new Float32Array(10201).fill(100), 101, 200, -10000, 10000), []), traje = crearTrajeVuelo(), { estado } = traje; j.x = 0; j.z = 0; j.y = 3000; j.modo = 'volar';
    let salto = 0, antes = [...estado.pose];
    for (let t = 0; t < s; t += dt) { mover(j, dt); j.paso({ ...nada, ...teclas(t) }, dt); traje.actualizar(j.x, j.y, j.z, j.giro, j.cabeceo, j.inclinacion, dt); estado.pose.forEach((v, i) => { salto = Math.max(salto, Math.abs(v - antes[i])); expect(Number.isFinite(v)).toBe(true); }); antes = [...estado.pose]; }
    traje.grupo.updateMatrixWorld(true); return { j, traje, salto, ...estado, empuje: estado.empuje };
  };
  /** Para dónde sale la llama de cada boca: mano izquierda, bota izquierda, mano derecha, bota derecha. */
  const salidas = (r: ReturnType<typeof volar>) => r.bocas.map(({ boca }) => new Vector3(0, -1, 0).transformDirection(boca.matrixWorld));

  it('las llamas empujan para el lado contrario del movimiento', () => {
    for (const d of salidas(volar(() => ({ adelante: 1 })))) expect(d.z).toBeGreaterThan(0.7);
    for (const d of salidas(volar(() => ({ vertical: 1 })))) expect(d.y).toBeLessThan(-0.8);
    for (const d of salidas(volar(() => ({})))) expect(d.y).toBeLessThan(-0.7);
    const atras = salidas(volar(() => ({ adelante: -1 }))); expect(atras[0].z).toBeLessThan(-0.7); expect(atras[2].z).toBeLessThan(-0.7);
    expect(salidas(volar(() => ({ costado: 1 })))[0].x).toBeLessThan(-0.8); expect(salidas(volar(() => ({ costado: -1 })))[2].x).toBeGreaterThan(0.8);
  });
  it('al soltar frena con las palmas adelante y después vuelve a flotar', () => {
    const r = volar((t) => ({ adelante: t < 2 ? 1 : 0 }), 2.35); expect(r.pesos.atras).toBeGreaterThan(0.4); expect(volar((t) => ({ adelante: t < 2 ? 1 : 0 }), 6).pesos.atras).toBeLessThan(0.05);
    expect(volar(() => ({ adelante: 1 }), 4).pesos.atras).toBeLessThan(0.02);
  });
  it('no salta al cambiar de golpe de dirección, ni a máxima velocidad', () => {
    const r = volar((t) => [{ adelante: 1 }, { costado: 1 }, { adelante: -1, vertical: 1 }, { costado: -1, adelante: 1, rapido: true }, {}][Math.floor(t)] ?? {}, 5, (j) => { j.crucero = 400; });
    expect(r.salto).toBeLessThan(0.3); expect(volar(() => ({ adelante: 1, rapido: true }), 3, (j) => { j.crucero = 400; }, 0.05).pesos.avance).toBeGreaterThan(0.9);
  });
  it('gira ladeándose para el lado del giro', () => {
    const giro = (s: number) => volar(() => ({}), 1.5, (j, dt) => { j.giro += s * 1.5 * dt; }); expect(giro(1).eje.rotation.z).toBeGreaterThan(0.1); expect(giro(-1).eje.rotation.z).toBeLessThan(-0.1);
  });
  it('los propulsores siguen la velocidad y se pueden dejar simples', () => {
    const quieto = volar(() => ({})), medio = volar(() => ({ adelante: 1 }), 4), rapido = volar(() => ({ adelante: 1, rapido: true }), 14);
    expect(quieto.empuje).toBeLessThan(0.15); expect(medio.empuje).toBeGreaterThan(quieto.empuje * 3); expect(rapido.empuje).toBeGreaterThan(medio.empuje * 1.5); expect(rapido.chorros.u.luz.value).toBeGreaterThan(0.9); expect(medio.chorros.u.luz.value).toBe(0);
    expect(volar((t) => ({ adelante: 1, rapido: t > 1 }), 1.25).empuje).toBeGreaterThan(medio.empuje * 1.2); // el golpe al acelerar
    // el sombreador recibe las bocas donde de verdad están
    rapido.bocas.forEach(({ boca }, i) => expect(boca.getWorldPosition(new Vector3()).sub(rapido.traje.grupo.position).distanceTo(rapido.chorros.u.boca.value[i])).toBeLessThan(1e-6));
    rapido.traje.propulsores(false); expect(rapido.chorros.malla.visible).toBe(false); expect(rapido.bocas.every((b) => b.simple.visible)).toBe(true);
    rapido.traje.aterrizar(0, 100, 0, 0, 0.5, -1, 1); rapido.traje.aterrizar(0, 100, 0, 0, 0, 0.1, 1); rapido.traje.volver(); expect(rapido.chorros.malla.visible).toBe(false);
  });
  it('en el aterrizaje llega parado, derecho y con las llamas bajas', () => {
    const r = volar(() => ({ adelante: 1, costado: 1 })), lleno = r.chorros.u.fuerza.value[1]; r.traje.aterrizar(0, 100, 0, 0.3, 0.001, -1, 1);
    expect(r.eje.rotation.x).toBeCloseTo(0, 2); expect(r.eje.rotation.z).toBeCloseTo(0, 2); expect(r.chorros.u.fuerza.value[1]).toBeLessThan(lleno * 0.5);
  });
});
