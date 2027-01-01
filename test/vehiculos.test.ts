import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Auto, type Lugar, type Mando } from '../app/src/auto';
import { VEHICULOS, type Vehiculo } from '../app/src/vehiculos';

const plano: Lugar = { suelo: () => 0, superficie: () => 'asfalto', agua: () => -99, adentro: () => true, pared: () => false, troncos: () => [], rompibles: () => [], mojado: () => 0 };
const nada: Mando = { gas: 0, freno: 0, volante: 0, mano: false }, base: Vehiculo = VEHICULOS.rally;
// Dos inventados, para que el sistema no quede a la medida del único que hay
const pesada: Vehiculo = { ...base, id: 'pesada', masa: 2400, gira: 4800, cabecea: 4300, rola: 1300, alto: 0.72, medidas: { delante: 1.6, detras: 1.6, trocha: 0.85, rueda: 0.41, ancho: 1.02, punta: 2.6, cola: 2.7 }, suspension: { resorte: 78000, amortigua: 6200, tope: 0.22 }, agarre: { tierra: 1.1 }, motor: { ...base.motor, par: 480, corte: 5000, ralenti: 750, adelante: 0.5 } };
const chico: Vehiculo = { ...base, id: 'chico', masa: 420, gira: 330, cabecea: 300, rola: 110, alto: 0.35, medidas: { delante: 0.85, detras: 0.8, trocha: 0.55, rueda: 0.24, ancho: 0.65, punta: 1.25, cola: 1.2 }, suspension: { resorte: 19000, amortigua: 1200, tope: 0.1 }, motor: { ...base.motor, par: 70, corte: 9000, ralenti: 1500, adelante: 0 } };
const a100 = (f: Vehiculo, superficie: Lugar['superficie'] = () => 'asfalto') => { const a = new Auto({ ...plano, superficie }, f); a.poner(0, 0, 0); let t = 0; while (a.vel < 27.8 && t < 60) { a.paso({ ...nada, gas: 1 }, 1 / 60); t += 1 / 60; } return t; };

describe('vehículos', () => {
  it('cada ficha está completa y su modelo existe', () => {
    for (const [id, f] of Object.entries(VEHICULOS)) { expect(f.id).toBe(id); expect(f.nombre).toBeTruthy(); const g = `app/public/texturas/auto/${f.modelo.archivo}`; expect(existsSync(g), g).toBe(true); const b = readFileSync(g), j = b.subarray(20, 20 + b.readUInt32LE(12)).toString(); for (const n of (f as Vehiculo).pedales ? ['Frame', 'Helm', 'Saddle', 'Wheel_a', 'Wheel_b', 'Pedal_a', 'Pedal_b', 'Pedal_c'] : ['carroceria', 'vidrios', 'rueda']) expect(j).toContain(`"${n}"`); }
  });
  it.each([base, pesada, chico])('$id: se queda quieto, anda derecho, dobla sin volcar y frena', (f) => {
    const a = new Auto(plano, f); a.poner(0, 0, 0); for (let i = 0; i < 120; i++) a.paso(nada, 1 / 60); expect(Math.abs(a.y)).toBeLessThan(0.02); expect(a.vel).toBeLessThan(0.05);
    for (let i = 0; i < 300; i++) a.paso({ ...nada, gas: 1 }, 1 / 60); expect(a.vel).toBeGreaterThan(10); expect(Math.abs(a.x)).toBeLessThan(0.1); expect(a.vueltas).toBeLessThanOrEqual(f.motor.corte);
    const g = a.giro; for (let i = 0; i < 60; i++) a.paso({ ...nada, volante: 1 }, 1 / 60); expect(a.giro).toBeLessThan(g - 0.15); expect(Math.abs(a.rolido)).toBeLessThan(0.35);
    for (let i = 0; i < 420; i++) a.paso({ ...nada, freno: a.avance > 0.5 ? 1 : 0 }, 1 / 60); expect(a.vel).toBeLessThan(1);
  });
  it('la ficha se siente: la pesada tarda más, y con mejor agarre en tierra sale mejor', () => {
    expect(a100(pesada)).toBeGreaterThan(a100(base) * 1.3); const tierra = () => 'tierra' as const, mala = { ...pesada, agarre: { tierra: 0.3 } }; expect(a100(pesada, tierra)).toBeLessThan(a100(mala, tierra));
  });
  it.each([base, pesada, chico])('$id: frenar a fondo saliendo de una curva no lo pone en trompo', (f) => {
    const a = new Auto(plano, f); a.poner(0, 0, 0); for (let i = 0; i < 300; i++) a.paso({ ...nada, gas: 1 }, 1 / 60); for (let i = 0; i < 60; i++) a.paso({ ...nada, volante: 1 }, 1 / 60);
    let peor = 0; for (let i = 0; i < 400 && a.vel > 3; i++) { a.paso({ ...nada, freno: 1 }, 1 / 60); peor = Math.max(peor, Math.abs(Math.atan2(a.deriva, a.avance))); } expect(peor).toBeLessThan(0.785); expect(a.vel).toBeLessThan(3.1);
  });
  it('la bici: queda quieta, anda a ritmo de paseo, apura con shift, dobla y frena', () => {
    const f = VEHICULOS.bici, a = new Auto(plano, f); a.poner(0, 0, 0); const andar = (m: Partial<Mando>, s: number) => { for (let i = 0; i < s * 60; i++) a.paso({ ...nada, ...m }, 1 / 60); };
    andar({}, 2); expect(Math.abs(a.y)).toBeLessThan(0.02); expect(a.vel).toBeLessThan(0.05);
    andar({ gas: 1 }, 6); expect(a.vel).toBeGreaterThan(5.5); expect(a.vel).toBeLessThan(8); expect(Math.abs(a.x)).toBeLessThan(0.1);
    andar({ gas: 1, rapido: true }, 6); expect(a.vel).toBeGreaterThan(10); expect(a.vel).toBeLessThan(13.5);
    const g = a.giro; andar({ gas: 1, volante: 1 }, 1); expect(g - a.giro).toBeGreaterThan(0.4); expect(g - a.giro).toBeLessThan(2); expect(Math.abs(a.rolido)).toBeLessThan(0.2);
    andar({ freno: 1 }, 1.5); expect(a.vel).toBeLessThan(1.2);
  });
  it('la bici sube una cuesta brava y el cordón', () => {
    const a = new Auto({ ...plano, suelo: (_, z) => (z > -5 ? 0 : z > -8 ? 0.15 : 0.15 + (-8 - z) * 0.18) }, VEHICULOS.bici); a.poner(0, 0, 0); for (let i = 0; i < 600; i++) a.paso({ ...nada, gas: 1 }, 1 / 60); expect(-a.z).toBeGreaterThan(30);
  });
  it('se cambia de vehículo sin rehacer nada', () => { const a = new Auto(plano, base); a.cambiar(chico); a.poner(5, 5, 1); expect(a.ficha.id).toBe('chico'); expect(a.vueltas).toBe(1500); for (let i = 0; i < 60; i++) a.paso({ ...nada, gas: 1 }, 1 / 60); expect(a.vel).toBeGreaterThan(2); });
});
