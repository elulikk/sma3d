import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { aGeo, aLocal, leerCoordenadas } from '../app/src/geo';
import { Relieve, calleCercana, cotaAgua, dentroDe, type Mundo } from '../app/src/relieve';
import { Centro, texturaDe, type CatalogoVeredas, type DatosCentro } from '../app/src/centro';
import { Texture, TextureLoader } from 'three';
import { Edificios, armarCaras, type CatalogoEdificios, type DatosEdificios } from '../app/src/edificios';
import { renglones, type DatosCarteles } from '../app/src/carteles';
import { aGiro, aRumbo, leerVista, textoVista } from '../app/src/vista';
import { MUEBLES, type DatosMuebles } from '../app/src/muebles';
import { anchoDe, chocaTronco, leerTesela, muestra, type CatalogoArboles, type IndiceArboles } from '../app/src/arboles';
import { Jugador, type Entrada } from '../app/src/jugador';
import { esMayor } from '../app/src/actualizar';

const ruta = (f: string) => new URL(`../app/public/datos/${f}`, import.meta.url);
const mundo: Mundo = JSON.parse(readFileSync(ruta('mundo.json'), 'utf-8'));
const crudo = readFileSync(ruta('terreno.bin'));
const alturas = Float32Array.from(new Uint16Array(crudo.buffer.slice(crudo.byteOffset, crudo.byteOffset + crudo.length)), (v) => v / 20);
const r = new Relieve(alturas, mundo.n, mundo.paso, mundo.x0, mundo.y1);
const nada: Entrada = { adelante: 0, costado: 0, vertical: 0, rapido: false, saltar: false };
const correr = (j: Jugador, e: Partial<Entrada>, s: number) => { for (let i = 0; i < s * 60; i++) j.paso({ ...nada, ...e }, 1 / 60); };

describe('coordenadas', () => {
  // Valores de referencia calculados con pyproj
  it.each([[-40.25, -71.22, 11358.398, -10279.616], [-40.09, -71.47, -9935.312, 7488.493], [-40.0772, -71.2012, 12990.829, 8905.146]])(
    'coincide con pyproj en %f, %f', (lat, lon, x, y) => {
      const [a, z] = aLocal(lat, lon);
      expect(a).toBeCloseTo(x, 1); expect(-z).toBeCloseTo(y, 1);
      const [la, lo] = aGeo(a, z);
      expect(la).toBeCloseTo(lat, 7); expect(lo).toBeCloseTo(lon, 7);
    });
  it('lee lo que se pega de un mapa', () => {
    expect(leerCoordenadas('(-40.1575, -71.3535)')).toEqual([-40.1575, -71.3535]);
    expect(leerCoordenadas('plaza')).toBeNull();
  });
});

describe('relieve real', () => {
  it('tiene alturas creíbles en lugares conocidos', () => {
    expect(alturas.length).toBe(mundo.n ** 2);
    expect(r.altura(80, -72)).toBeGreaterThan(640); expect(r.altura(80, -72)).toBeLessThan(660);
    // Alturas según OSM. Los picos filosos quedan más bajos: el modelo es de 30 m y los redondea.
    for (const [nombre, metros, margen] of [['Cerro Negro', 1284, 15], ['Cerro Mirador', 1020, 15], ['Cerro El Quemado', 1093, 15],
      ['Cerro de la Cortadera', 1171, 15], ['Cerro Colorado', 1784, 20], ['Cerro Chapelco Grande', 2394, 50]] as const) {
      const c = mundo.lugares.find((l) => l[1] === nombre)!;
      expect(Math.abs(r.altura(c[2], -c[3]) - metros), nombre).toBeLessThan(margen);
    }
  });
  it('el Lácar está a su cota y tiene fondo', () => {
    const c = cotaAgua(mundo.lagos, -5200, 600);
    expect(c).toBeGreaterThan(625); expect(c).toBeLessThan(645);
    expect(r.altura(-5200, 600)).toBeLessThan(c - 5);
    expect(cotaAgua(mundo.lagos, 80, -72)).toBe(-Infinity);
  });
  it('respeta los puntos de la grilla', () => {
    expect(r.altura(mundo.x0 + 100 * 20, -mundo.y1 + 50 * 20)).toBeCloseTo(alturas[50 * mundo.n + 100], 3);
  });
});

it('se arranca sobre una calle junto a la plaza, mirando al oeste', () => {
  const s = calleCercana(mundo, 80, -72);
  expect(Math.hypot(s.x - 80, s.z + 72)).toBeLessThan(120);
  expect(-Math.sin(s.giro)).toBeLessThan(0);
});

describe('moverse', () => {
  const nuevo = (modo: 'caminar' | 'bici' | 'volar') => { const j = new Jugador(r, mundo.lagos); [j.x, j.z] = [80, -72]; j.cambiar(modo); return j; };
  it('caminar avanza pegado al suelo', () => {
    const j = nuevo('caminar'); correr(j, { adelante: 1 }, 10);
    expect(j.recorrido).toBeGreaterThan(12); expect(j.recorrido).toBeLessThan(24);
    expect(j.y - j.suelo()).toBeCloseTo(1.7, 5);
  });
  it('al saltar vuelve al suelo', () => {
    const j = nuevo('caminar'); correr(j, { saltar: true }, 0.2); expect(j.y - j.suelo()).toBeGreaterThan(2);
    correr(j, {}, 2); expect(j.y - j.suelo()).toBeCloseTo(1.7, 5);
  });
  it('la bici va más rápido que caminando y frena', () => {
    const j = nuevo('bici'); correr(j, { adelante: 1 }, 20); expect(j.vel).toBeGreaterThan(3); expect(j.vel).toBeLessThan(23);
    correr(j, { adelante: -1 }, 6); expect(j.vel).toBeLessThan(0.2);
  });
  it('no se camina por el medio del lago ni fuera del mapa', () => {
    const j = nuevo('volar'); j.ir(-5200, 600); j.cambiar('caminar');
    expect(cotaAgua(mundo.lagos, j.x, j.z) - j.suelo()).toBeLessThanOrEqual(1.1);
    expect(j.ir(20000, 0)).toBe(false);
  });
  it('volando no atraviesa el suelo', () => {
    const j = nuevo('volar'); j.cabeceo = -1.5; correr(j, { adelante: 1, rapido: true }, 5);
    expect(j.sobreSuelo()).toBeGreaterThanOrEqual(1.99);
  });
});

describe('centro', () => {
  const datos: DatosCentro = JSON.parse(readFileSync(ruta('centro.json'), 'utf-8'));
  const catalogo: CatalogoVeredas = JSON.parse(readFileSync(ruta('../texturas/veredas.json'), 'utf-8'));
  TextureLoader.prototype.load = () => new Texture();
  const centro = new Centro(datos, catalogo, new Texture(), 'x');

  it('las veredas apoyan justo 15 cm sobre el relieve', () => {
    for (const { v } of datos.veredas) for (let i = 0; i < v.length; i += 3)
      expect(Math.abs(v[i + 2] - 0.15 - r.altura(v[i] + datos.origen[0], -v[i + 1] - datos.origen[1]))).toBeLessThan(0.03);
  });
  it('en la calle no hay escalón y en la vereda sí, con su nombre', () => {
    const s = calleCercana(mundo, 80, -72); expect(centro.escalon(s.x, s.z)).toBe(0); expect(centro.veredaEn(s.x, s.z)).toBeNull();
    const u = datos.veredas[0], m = [0, 1].map((k) => (u.v[k] + u.v[k + 3] + u.v[k + 6]) / 3 + datos.origen[k]);
    expect(centro.escalon(m[0], -m[1])).toBe(0.15); expect(centro.veredaEn(m[0], -m[1])).toBe(u.id);
  });
  it('el catálogo solo nombra veredas, texturas y archivos que existen', () => {
    const ids = new Set(datos.veredas.map((v) => v.id)); expect(ids.size).toBe(datos.veredas.length);
    for (const [id, t] of Object.entries(catalogo.veredas)) { expect(ids, id).toContain(id); expect(catalogo.texturas, id).toHaveProperty([t]); }
    for (const t of Object.values(catalogo.texturas)) { expect(t.metros).toBeGreaterThan(0); expect(existsSync(ruta(`../texturas/veredas/${t.archivo}`)), t.archivo).toBe(true); }
  });
  it('una vereda puede llevar otra textura sin tocar a las demás', () => {
    const c = { texturas: { ...catalogo.texturas, laja: { archivo: 'laja.jpg', metros: 2 } }, veredas: { [datos.veredas[0].id]: 'laja', [datos.veredas[2].id]: 'no-existe' } };
    expect(datos.veredas.slice(0, 3).map((v) => texturaDe(c, v.id))).toEqual(['laja', 'comun', 'comun']);
  });
});

describe('edificios', () => {
  const datos: DatosEdificios = JSON.parse(readFileSync(ruta('edificios.json'), 'utf-8'));
  const catalogo: CatalogoEdificios = JSON.parse(readFileSync(ruta('../texturas/edificios.json'), 'utf-8'));
  TextureLoader.prototype.load = () => new Texture();
  const edificios = new Edificios(datos, catalogo, 'x');
  it('cada cara tiene textura en el catálogo y ningún número roto', () => {
    for (const [t, l] of armarCaras(datos)) {
      expect(existsSync(ruta(`../texturas/edificios/${catalogo.texturas[t]}`)), t).toBe(true);
      expect(l.pos.length / 3).toBe(l.uv.length / 2); expect([...l.pos, ...l.uv, ...l.col].every(Number.isFinite), t).toBe(true);
    }
  });
  it('el catálogo a mano solo nombra edificios que existen', () => {
    const ids = new Set(datos.edificios.map((e) => e.id)); expect(ids.size).toBe(datos.edificios.length);
    for (const id of Object.keys(catalogo.edificios)) expect(ids, id).toContain(id);
  });
  it('no se atraviesan las paredes, y si se aterriza adentro se sale afuera', () => {
    const m = datos.edificios.find((e) => e.nombre.startsWith('Municipalidad'))!, a = m.anillos[0];
    const pared = (x: number, z: number) => !!edificios.en(x, z, 0.35), j = new Jugador(r, mundo.lagos, () => 0, pared);
    const cx = a.filter((_, i) => !(i % 2)).reduce((s, v) => s + v, 0) / (a.length / 2), cy = a.filter((_, i) => i % 2).reduce((s, v) => s + v, 0) / (a.length / 2);
    j.x = cx + datos.origen[0]; j.z = -(cy + datos.origen[1]); expect(edificios.en(j.x, j.z)?.id).toBe(m.id);
    j.cambiar('caminar'); expect(pared(j.x, j.z)).toBe(false);
    for (let g = 0; g < 8; g++) { j.giro = (g * Math.PI) / 4; correr(j, { adelante: 1, rapido: true }, 6); expect(edificios.en(j.x, j.z)).toBeNull(); }
  });
});

describe('carteles', () => {
  const d: DatosCarteles = JSON.parse(readFileSync(ruta('carteles.json'), 'utf-8'));
  const centro: DatosCentro = JSON.parse(readFileSync(ruta('centro.json'), 'utf-8'));
  it('están completos, con dos calles distintas, y en el centro pisan la vereda', () => {
    const [ox, oy] = centro.origen; let enCentro = 0;
    for (const p of d.postes) {
      expect(p).toHaveLength(12); expect(p[4]).not.toBe(p[8]); expect(d.nombres[p[4]] && d.nombres[p[8]]).toBeTruthy();
      expect(centro.asfalto.some((a) => dentroDe(a, p[0], p[1])), `${p}`).toBe(false);
      if (Math.hypot(p[0] - ox, p[1] - oy) < 120) enCentro++;
    }
    expect(enCentro).toBeGreaterThan(6);
  });
  it('abrevia como en los carteles', () => {
    expect(renglones('Teniente General Roca')).toEqual(['Tte. Gral.', 'Roca']); expect(renglones('Belgrano')).toEqual(['Belgrano']);
  });
});

it('los muebles tienen modelo, están dentro de la plaza y no pisan la calle', () => {
  const d: DatosMuebles = JSON.parse(readFileSync(ruta('muebles.json'), 'utf-8')), c: DatosCentro = JSON.parse(readFileSync(ruta('centro.json'), 'utf-8'));
  for (const [tipo, puestos] of Object.entries(d.puestos)) {
    expect(MUEBLES[tipo], tipo).toBeTruthy(); expect(MUEBLES[tipo].modelo().juntas().length).toBeGreaterThan(0);
    for (const p of puestos) expect(c.asfalto.some((a) => dentroDe(a, p[0] + d.origen[0], p[1] + d.origen[1])), `${tipo} ${p}`).toBe(false);
  }
});

it('lee puntos de vista: el que copia la app, Street View y coordenadas sueltas', () => {
  const v = { lat: -40.15702, lon: -71.353, rumbo: 247.5, inclinacion: -3.2, ojo: 1.7, campo: 68 };
  expect(leerVista(textoVista(v) + ' · edificio 451972974 (Parques)')).toEqual(v);
  expect(leerVista('https://www.google.com/maps/@-40.1561026,-71.3520924,3a,75y,182.23h,105.87t/data=!3m7!1e1')).toMatchObject({ lat: -40.1561026, lon: -71.3520924, rumbo: 182.23, campo: 75 });
  expect(leerVista('https://www.google.com/maps/@-40.1561026,-71.3520924,3a,75y,182.23h,105.87t/data=!3m7!1e1')!.inclinacion).toBeCloseTo(15.87);
  expect(leerVista('https://www.google.com/maps/@-40.156,-71.352,17z')).toEqual({ lat: -40.156, lon: -71.352 });
  expect(leerVista('-40.1575, -71.3535')).toMatchObject({ lat: -40.1575, lon: -71.3535 }); expect(leerVista('hola')).toBeNull();
  expect(aRumbo(aGiro(247.5))).toBeCloseTo(247.5); expect(aRumbo(-Math.PI / 2)).toBeCloseTo(90);
});

describe('árboles', () => {
  const indice: IndiceArboles = JSON.parse(readFileSync(ruta('arboles/indice.json'), 'utf-8'));
  const catalogo: CatalogoArboles = JSON.parse(readFileSync(ruta('../texturas/arboles.json'), 'utf-8'));
  const leer = (k: string) => {
    const [i, j] = k.split('_').map(Number), a = leerTesela(new Uint8Array(inflateSync(readFileSync(ruta(`arboles/${k}.bin`)))), indice.lado, indice.celda);
    return { ...a, x: [...a.este].map((v) => mundo.x0 + i * indice.lado + v), z: [...a.sur].map((v) => -mundo.y1 + j * indice.lado + v) };
  };
  it('cada tipo tiene en el catálogo sus modelos, y los archivos existen y son glTF', () => {
    for (const t of indice.tipos) {
      const c = catalogo.tipos[t]; expect(c, t).toBeDefined(); expect(c.alto).toBeGreaterThan(0); expect(c.tronco).toBeGreaterThan(0);
      for (const f of [c.cerca, c.media]) { const u = ruta(`../texturas/arboles/${f}`); expect(existsSync(u), f).toBe(true); if (f.endsWith('.glb')) expect(readFileSync(u).toString('latin1', 0, 4)).toBe('glTF'); }
    }
  });
  it('no pisan los muebles de la plaza', () => {
    const d: DatosMuebles = JSON.parse(readFileSync(ruta('muebles.json'), 'utf-8')), [ox, oy] = d.origen, ps = Object.values(d.puestos).flat();
    const i = Math.floor((ox - mundo.x0) / indice.lado), j = Math.floor((mundo.y1 - oy) / indice.lado); let vistos = 0;
    for (let q = -1; q <= 1; q++) for (let w = -1; w <= 1; w++) {
      const a = leer(`${i + q}_${j + w}`);
      a.x.forEach((x, k) => { if (Math.hypot(x - ox, -a.z[k] - oy) > 150) return; vistos++; for (const m of ps) expect(Math.hypot(x - m[0] - ox, -a.z[k] - m[1] - oy)).toBeGreaterThan(0.6); });
    }
    expect(vistos).toBeGreaterThan(50);
  });
  it('están todas las teselas del índice, con la cantidad que dice', () => {
    expect(readdirSync(ruta('arboles/')).filter((f) => f.endsWith('.bin')).length).toBe(Object.keys(indice.teselas).length);
    for (const k of Object.keys(indice.teselas).filter((_, i) => i % 40 === 0).concat('11_8')) {
      const a = leer(k); expect(a.n, k).toBe(indice.teselas[k]);
      expect(a.este.every((v) => v > 0 && v < indice.lado) && a.sur.every((v) => v > 0 && v < indice.lado), k).toBe(true);
      expect(a.alto.every((v) => v >= 2.5 && v < 64) && a.copa.every((v) => v >= 0.75 && v <= 7.75) && a.tipo.every((v) => v < indice.tipos.length), k).toBe(true);
    }
  });
  it('en el pueblo no hay troncos en la calzada, adentro de una casa ni en el agua', () => {
    const c: DatosCentro = JSON.parse(readFileSync(ruta('centro.json'), 'utf-8')), casas = new Edificios(JSON.parse(readFileSync(ruta('edificios.json'), 'utf-8')), JSON.parse(readFileSync(ruta('../texturas/edificios.json'), 'utf-8')), 'x');
    for (const k of ['10_8', '11_8', '10_9', '11_9']) {
      const a = leer(k); let mal = 0;
      for (let i = 0; i < a.n; i++) if (c.asfalto.some((p) => dentroDe(p, a.x[i], -a.z[i])) || casas.en(a.x[i], a.z[i]) || cotaAgua(mundo.lagos, a.x[i], a.z[i]) > r.altura(a.x[i], a.z[i])) mal++;
      expect(mal, k).toBe(0);
    }
  });
  it('un tronco frena al que va hacia él, pero deja salir al que quedó adentro', () => {
    const c = { n: 1, pos: new Float32Array([10, 0, 10, 15]), dat: new Float32Array([3, 0, 0, 0]) }, tipos = indice.tipos.map((t) => catalogo.tipos[t]);
    expect(chocaTronco(c, tipos, 10.3, 10, 11, 10)).toBe(true); expect(chocaTronco(c, tipos, 10.3, 10, 10.1, 10)).toBe(false); expect(chocaTronco(c, tipos, 11, 10, 12, 10)).toBe(false);
  });
  it('de lejos se dibujan cada vez menos, sin saltos, y el modelo no se deforma de más', () => {
    expect(muestra(0.1)).toBe(1); expect(muestra(0.6)).toBeLessThan(1); expect(muestra(1)).toBe(0);
    expect(anchoDe(20, 3)).toBe(1.5); expect(anchoDe(1, 3)).toBe(0.7); expect(anchoDe(3, 3)).toBe(1);
  });
});

it('compara versiones por número, no por texto', () => {
  expect(esMayor('0.10.0', '0.9.9')).toBe(true); expect(esMayor('0.1.0', '0.1.0')).toBe(false); expect(esMayor('0.1.0', '0.2.0')).toBe(false);
});
