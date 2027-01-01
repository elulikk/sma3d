import { cola } from '../app/src/cola';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { aGeo, aLocal, leerCoordenadas } from '../app/src/geo';
import { Relieve, abrirAlturas, calleCercana, bajoElLago, cotaAgua, dentroDe, type Mundo } from '../app/src/relieve';
import { Manzanas, MaterialesSuelo, Suelo, lejania, texturaDe, type CatalogoVeredas } from '../app/src/centro';
import { panos } from '../app/src/calles';
import { huellas, parches } from '../app/src/vias';
import { cantos } from '../app/src/asfalto';
import { ubicarTapas } from '../app/src/tapas';
import { BatchedMesh, BufferGeometry, Group, InstancedMesh, Mesh, MeshLambertMaterial, Texture, TextureLoader, Vector3 } from 'three';
import { factor } from '../app/src/fotos';
import { Edificios, MaterialesEdificios, armarCaras, ladoDe, type CatalogoEdificios } from '../app/src/edificios';
import { Chunks, RADIO, esquina, leerLejos, type DatosChunk, type IndiceChunks } from '../app/src/chunks';
import { HITOS } from '../app/src/hitos';
import { renglones, type DatosCarteles } from '../app/src/carteles';
import { aGiro, aRumbo, leerVista, textoVista } from '../app/src/vista';
import { CAPA_LUCES } from '../app/src/faroles';
import { MUEBLES, Muebles } from '../app/src/muebles';
import { usarArbolado, usarCalle } from '../app/src/calle';
import { calidadDe } from '../app/src/ajustes';
import { Mapa, acercar, darRelieve, shaderConRelieve, usarRelieve } from '../app/src/normales';
import { anchoDe, chocaTronco, cuantosHasta, leerTesela, limpioDe, muestra, varianteDe, type CatalogoArboles, type IndiceArboles } from '../app/src/arboles';
import { MANTO, MANTO_SUELO, alcanceManto, conManto, datosCopas, usarManto } from '../app/src/manto';
import { DESPEGUE, Jugador, OJOS, type Entrada } from '../app/src/jugador';
import { Arroyos, type DatosArroyos } from '../app/src/arroyo';
import { esMayor } from '../app/src/actualizar';

const ruta = (f: string) => new URL(`../app/public/datos/${f}`, import.meta.url);
const mundo: Mundo = JSON.parse(readFileSync(ruta('mundo.json'), 'utf-8'));
const crudo = readFileSync(ruta('terreno.bin'));
const alturas = Float32Array.from(new Uint16Array(crudo.buffer.slice(crudo.byteOffset, crudo.byteOffset + crudo.length)), (v) => v / 20);
const r = new Relieve(alturas, mundo.n, mundo.paso, mundo.x0, mundo.y1);
const json = (f: string) => JSON.parse(readFileSync(ruta(f), 'utf-8'));
const indiceChunks: IndiceChunks = json('chunks/indice.json');
const datosChunk = new Map<string, DatosChunk>(Object.keys(indiceChunks.chunks).map((k) => [k, json(`chunks/${k}.json`)]));
const lejos = new Uint8Array(inflateSync(readFileSync(ruta('chunks/lejos.bin'))));
const catVeredas: CatalogoVeredas = json('../texturas/veredas.json'), catEdificios: CatalogoEdificios = json('../texturas/edificios.json');
TextureLoader.prototype.load = () => new Texture();
const PLAZA = { x: 81, y: 650, z: -72 }, OJO = new Vector3(81, 650, -72);
const nuevoMundo = (pedir = async (k: string) => datosChunk.get(k)!) => new Chunks(indiceChunks, lejos, new MaterialesSuelo(catVeredas, new Texture(), new Texture(), 'x'), new MaterialesEdificios(catEdificios, 'x'), new Texture(), (x, z) => r.altura(x, z), pedir);
/** Avanza cuadros hasta que esté armado todo lo cercano a un punto. */
const cargarEn = async (c: Chunks, p = PLAZA) => { for (let i = 0; i < 2000; i++) { c.actualizar(p, OJO.set(p.x, p.y, p.z)); cola.correr(); if (c.listo) return; await Promise.resolve(); } throw new Error('no terminó de cargar'); };
const nada: Entrada = { adelante: 0, costado: 0, vertical: 0, rapido: false, saltar: false };
const correr = (j: Jugador, e: Partial<Entrada>, s: number) => { for (let i = 0; i < s * 60; i++) j.paso({ ...nada, ...e }, 1 / 60); };

describe('terreno.z', () => {
  it('tiene las mismas alturas que terreno.bin (si falla: node herramientas/comprimir-terreno.mjs)', () => {
    const h = abrirAlturas(new Uint8Array(inflateSync(readFileSync(ruta('terreno.z')))), mundo.n);
    expect(h.length).toBe(alturas.length); expect(h.findIndex((v, k) => v !== alturas[k])).toBe(-1);
  });
});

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
  const nuevo = (modo: 'caminar' | 'volar') => { const j = new Jugador(r, mundo.lagos); [j.x, j.z] = [80, -72]; j.cambiar(modo); return j; };
  it('caminar avanza pegado al suelo', () => {
    const j = nuevo('caminar'); correr(j, { adelante: 1 }, 10);
    expect(j.recorrido).toBeGreaterThan(12); expect(j.recorrido).toBeLessThan(24);
    expect(j.y - j.suelo()).toBeCloseTo(OJOS.caminar, 5);
  });
  it('al saltar vuelve al suelo', () => {
    const j = nuevo('caminar'); correr(j, { saltar: true }, 0.2); expect(j.y - j.suelo()).toBeGreaterThan(2);
    correr(j, {}, 2); expect(j.y - j.suelo()).toBeCloseTo(OJOS.caminar, 5);
  });
  it('no se camina por el medio del lago ni fuera del mapa', () => {
    const j = nuevo('volar'); j.ir(-5200, 600); j.cambiar('caminar');
    expect(cotaAgua(mundo.lagos, j.x, j.z) - j.suelo()).toBeLessThanOrEqual(1.1);
    expect(j.ir(20000, 0)).toBe(false);
  });
  it('al echar a volar sube apenas, de a poco, y ahí se queda', () => {
    const j = nuevo('caminar'), alto = () => j.y - j.suelo(); j.cambiar('volar'); expect(alto()).toBeCloseTo(OJOS.caminar, 5);
    let antes = alto(); for (let i = 0; i < 90; i++) { j.paso({ adelante: 0, costado: 0, vertical: 0, rapido: false, saltar: false }, 1 / 60); expect(alto() - antes).toBeLessThan(0.06); expect(alto()).toBeGreaterThanOrEqual(antes - 1e-6); antes = alto(); }
    expect(alto()).toBeCloseTo(DESPEGUE.alto, 5);
    j.y += 300; j.cambiar('volar'); expect(alto()).toBeCloseTo(DESPEGUE.alto + 300, 5);
  });
  it('al salir a volar toma velocidad de a poco, y después frena como siempre', () => {
    const j = nuevo('caminar'); j.cambiar('volar'); correr(j, { adelante: 1 }, 0.5); expect(j.vel).toBeLessThan(j.crucero * 0.15);
    correr(j, { adelante: 1 }, 1); expect(j.vel).toBeLessThan(j.crucero * 0.65); correr(j, { adelante: 1 }, 3); expect(j.vel).toBeGreaterThan(j.crucero * 0.95);
    correr(j, {}, 1.5); expect(j.vel).toBeLessThan(1);
  });
  it('volando no atraviesa el suelo', () => {
    const j = nuevo('volar'); j.cabeceo = -1.5; correr(j, { adelante: 1, rapido: true }, 5);
    expect(j.sobreSuelo()).toBeGreaterThanOrEqual(1.99);
  });
});

describe('cuadrados', () => {
  it('cada archivo está en el índice, en su lugar, y nada se repite', () => {
    expect(readdirSync(ruta('chunks/')).sort()).toEqual([...datosChunk.keys()].map((k) => `${k}.json`).concat('indice.json', 'lejos.bin').sort());
    const casas = new Set<string>(), veredas = new Set<string>(); let n = 0, m = 0;
    for (const [k, d] of datosChunk) {
      expect(d.origen).toEqual(esquina(indiceChunks, k));
      for (const e of d.edificios) { casas.add(e.id); n++; const x = e.anillos[0].filter((_, q) => !(q % 2)), c = (Math.min(...x) + Math.max(...x)) / 2; expect(c > -0.02 && c < indiceChunks.lado + 0.02, e.id).toBe(true); }
      for (const v of d.veredas) { veredas.add(v.id); m++; }
    }
    expect(casas.size).toBe(n); expect(veredas.size).toBe(m); expect(n).toBeGreaterThan(290);
  });
  it('en ladera ningún edificio queda con el alero bajo el terreno ni flota', () => {
    const mal: string[] = [];
    for (const d of datosChunk.values()) for (const e of d.edificios) {
      const c = e.anillos[0]; let alto = -Infinity, bajo = Infinity;
      for (let i = 0; i < c.length; i += 2) {
        const j = (i + 2) % c.length, n = Math.ceil(Math.hypot(c[j] - c[i], c[j + 1] - c[i + 1]) / 2) || 1;
        for (let q = 0; q <= n; q++) {
          const h = r.altura(d.origen[0] + c[i] + ((c[j] - c[i]) * q) / n, -(d.origen[1] + c[i + 1] + ((c[j + 1] - c[i + 1]) * q) / n));
          alto = Math.max(alto, h); bajo = Math.min(bajo, h);
        }
      }
      const alero = e.piso + e.pisos * e.alto;
      if (alero < alto + 0.5 || e.fondo > bajo) mal.push(e.id);
      else if (e.detalle?.base && e.piso - bajo > 5 && alero - alto > 1.6 && e.id !== '1336898899') mal.push(`${e.id} basamento`); // más de 4 m solo si lo pide el alero
    }
    expect(mal).toEqual([]);
  });
  it('lo lejano trae todos los cuadrados, sin números rotos, y a la misma altura que lo completo', () => {
    const l = leerLejos(lejos, indiceChunks); expect(l.size).toBe(datosChunk.size);
    for (const [k, v] of l) for (const p of [v.casas, v.suelo]) {
      expect(p.indice.every((q) => q < p.pos.length / 3), k).toBe(true); expect(p.color.every((q) => q >= 0 && q <= 1), k).toBe(true);
      for (let i = 0; i < p.pos.length; i += 300) expect(Math.abs(p.pos[i + 1] - r.altura(p.pos[i], p.pos[i + 2])), k).toBeLessThan(p === v.suelo ? 0.3 : 35);
    }
    const [k, d] = [...datosChunk][0], alto = Math.max(...d.edificios.map((e) => e.piso + e.pisos * e.alto + Math.max(0, ...e.tejado.filter((_, i) => i % 3 === 2)))), c = l.get(k)!.casas.pos;
    let tope = -Infinity; for (let i = 1; i < c.length; i += 3) tope = Math.max(tope, c[i]); expect(Math.abs(tope - alto)).toBeLessThan(0.15);
  });
  it('se completan los cercanos y, al irse, se libera todo lo que se había armado', async () => {
    let vivas = 0; const alta = new Set<BufferGeometry>(), c = nuevoMundo(); await cargarEn(c);
    c.grupo.traverse((o) => { if (o instanceof Mesh && !(o instanceof InstancedMesh) && o.name in catEdificios.texturas) { alta.add(o.geometry); vivas++; o.geometry.addEventListener('dispose', () => vivas--); } });
    expect(c.cuenta().completo).toBeGreaterThan(3); expect(vivas).toBeGreaterThan(10); expect(c.edificioEn(-81, -101) ?? c.mirado(new Vector3(81, 651, -72), new Vector3(0, 0, -1))).toBeTruthy();
    const hijos = c.grupo.children.length; await cargarEn(c, { x: -5000, y: 700, z: 0 });
    expect(c.cuenta()).toMatchObject({ completo: 0, armando: 0 }); expect(vivas).toBe(0); expect(c.grupo.children.map((o) => (o as BatchedMesh).instanceCount)).toEqual([datosChunk.size, datosChunk.size]); expect(hijos).toBeGreaterThan(c.grupo.children.length);
  });
  it('en el borde no va y viene, y si una bajada falla se queda con el volumen', async () => {
    let pedidos = 0; const c = nuevoMundo(async (k) => { pedidos++; return datosChunk.get(k)!; }); await cargarEn(c); const antes = pedidos;
    for (let i = 0; i < 40; i++) await cargarEn(c, { ...PLAZA, x: PLAZA.x + (i % 2 ? 40 : -40) });
    expect(pedidos - antes).toBeLessThanOrEqual(6); expect(RADIO.suelta - RADIO.pide).toBeGreaterThan(80);
    const roto = nuevoMundo(async () => { throw new Error('sin red'); }), w = console.warn; console.warn = () => {};
    for (let i = 0; i < 50; i++) { roto.actualizar(PLAZA, OJO); cola.correr(); await Promise.resolve(); } console.warn = w;
    expect(roto.cuenta().lejos).toBe(datosChunk.size);
  });
  it('para la sombra se cuentan solo los árboles hasta donde llega el mapa', () => {
    const l = [1, 5, 5, 9, 40]; expect([0, 1, 5, 39, 99].map((d) => cuantosHasta(l, 5, d))).toEqual([0, 1, 3, 4, 5]); expect(cuantosHasta(l, 3, 99)).toBe(3);
  });
  it('los hitos hechos a mano están en los datos', () => {
    expect(indiceChunks.hitos.edificios.map((e) => e.id).sort()).toEqual(Object.keys(HITOS).sort());
    for (const e of indiceChunks.hitos.edificios) expect(e.anillos[0].length / 2).toBeGreaterThan(Math.max(HITOS[e.id].desde, HITOS[e.id].hasta));
  });
});

describe('centro', async () => {
  const catalogo = catVeredas, veredas = [...datosChunk.values()].flatMap((d) => d.veredas.map((v) => ({ ...v, o: d.origen })));
  const centro = nuevoMundo(); await cargarEn(centro);

  it('las veredas apoyan justo 15 cm sobre el relieve, salvo donde bajan hacia una calle de tierra o en una rampa', () => {
    let peor = 0, bajan = 0, n = 0; const lineas = Object.values(indiceChunks.tierra).flat(), { fondo, filo } = indiceChunks.rampas, rampas = Object.values(indiceChunks.rampas.lineas).flat();
    for (const { v, o } of veredas) for (let i = 0; i < v.length; i += 3) {
      const x = v[i] + o[0], y = v[i + 1] + o[1], alto = v[i + 2] - r.altura(x, -y); n++;
      if (Math.abs(alto - 0.15) < 0.03) continue;
      bajan++; peor = Math.max(peor, Math.abs(alto - 0.15 * Math.min(1, lejania(lineas, x, y) / indiceChunks.borde, filo + (1 - filo) * lejania(rampas, x, y) / fondo)));
    }
    expect(peor).toBeLessThan(0.03); expect(bajan / n).toBeLessThan(0.15);
  });
  it('donde llega una senda el cordón baja en rampa: se sube sin escalón, y el dibujo coincide', () => {
    const { lineas } = indiceChunks.rampas, tramos = Object.values(lineas).flat(); let medidos = 0, peor = 0, saltos = 0;
    expect(tramos.length).toBeGreaterThan(60);
    for (const [k, l] of Object.entries(lineas)) for (const t of l) {
      const i = 2 * ((t.length / 2 - 1) >> 1), dx = t[i + 2] - t[i], dy = t[i + 3] - t[i + 1], largo = Math.hypot(dx, dy), x = (t[i] + t[i + 2]) / 2, y = (t[i + 1] + t[i + 3]) / 2;
      if (!(largo > 0.05)) continue;
      const lado = dentroDe([indiceChunks.manzanas[+k]], x - (dy / largo) * 0.1, y + (dx / largo) * 0.1) ? 1 : -1, en = (s: number) => centro.escalon(x - (dy / largo) * s * lado, -(y + (dx / largo) * s * lado));
      if (en(0.05) > 0.045) continue;                 // un tramo muy corto o una esquina cerrada
      medidos++;
      for (let s = -0.4, antes = en(s); s < 1.6; s += 0.1) { const a = en(s); if (a - antes > 0.035) saltos++; antes = a; } // el filo tiene 1,5 cm y la rampa sube 1 cm cada 10
    }
    expect(medidos).toBeGreaterThan(60); expect(saltos).toBeLessThan(medidos / 20);
    for (const d of datosChunk.values()) for (let i = 0; i < d.cordon.length; i += 3) {
      const x = d.cordon[i] + d.origen[0], y = d.cordon[i + 1] + d.origen[1];
      if (lejania(tramos, x, y) < 0.015) peor = Math.max(peor, d.cordon[i + 2] - r.altura(x, -y));
    }
    expect(peor).toBeGreaterThan(0); expect(peor).toBeLessThan(0.035);
  });
  it('sin árboles no quedan cuadrados de tierra vacíos: se tapan con la baldosa de la cuadra', () => {
    const d = [...datosChunk.values()].find((q) => q.arbolado && q.veredas.some((v) => v.tapa))!;
    const suelo = new Suelo(d, new MaterialesSuelo(catVeredas, new Texture(), new Texture(), 'x')), muebles = new Muebles(d, () => 0, new Texture());
    const tapas = suelo.grupo.getObjectByName('tapas')!, pie = muebles.grupo.getObjectByName('arbolado')!;
    expect([tapas.visible, pie.visible]).toEqual([false, true]);
    usarArbolado(false); expect([tapas.visible, pie.visible]).toEqual([true, false]);
    usarArbolado(true); suelo.soltar(); muebles.soltar();
    expect(calidadDe('papa', false).arboles).toBe(0);
  });
  it('el hormigón va por las calles que marca el mapa, con la avenida arriba y los paños según cada traza', () => {
    const l = indiceChunks.hormigon, avenida = mundo.vias.filter((v) => v[2] === 'Avenida San Martín').map((v) => v[3]);
    expect(l.reduce((n, t) => n + Math.hypot(t[2] - t[0], t[3] - t[1]), 0)).toBeGreaterThan(10000);
    for (const t of l.slice(-3)) expect(lejania(avenida, (t[0] + t[2]) / 2, (t[1] + t[3]) / 2)).toBeLessThan(0.2);   // lo último que se pinta manda en los cruces
    expect(panos([0, 0, Math.cos(0.4014), Math.sin(0.4014)])).toEqual([0, expect.closeTo(0, 1)]);    // 23°: la traza
    expect(panos([0, 0, -Math.sin(0.4014), Math.cos(0.4014)])).toEqual([1, expect.closeTo(0, 1)]);
    const metros = (q: number[][]) => q.reduce((n, t) => n + Math.hypot(t[2] - t[0], t[3] - t[1]), 0);
    expect(metros(l.filter((t) => Math.abs(panos(t)[1]) < 3)) / metros(l)).toBeGreaterThan(0.85);   // el centro es una cuadrícula
  });
  it('en la calle no hay escalón y en la vereda sí, con su nombre', () => {
    const s = calleCercana(mundo, 80, -72); expect(centro.escalon(s.x, s.z)).toBe(0); expect(centro.veredaEn(s.x, s.z)).toBeNull();
    const u = veredas.find((v) => v.id === 'roca-entre-moreno-y-rivadavia-norte')!, rampas = Object.values(indiceChunks.rampas.lineas).flat();
    const medios = Array.from({ length: u.v.length / 9 }, (_, i) => [0, 1].map((k) => (u.v[i * 9 + k] + u.v[i * 9 + k + 3] + u.v[i * 9 + k + 6]) / 3 + u.o[k]));
    const m = medios.find(([x, y]) => lejania(rampas, x, y) > indiceChunks.rampas.fondo + 0.5)!; // en una rampa la vereda está más baja
    expect(centro.escalon(m[0], -m[1])).toBe(0.15); expect(centro.veredaEn(m[0], -m[1])).toBe(u.id);
  });
  it('el catálogo solo nombra veredas, texturas y archivos que existen', () => {
    const ids = new Set(veredas.map((v) => v.id));
    for (const [id, t] of Object.entries(catalogo.veredas)) { expect(ids, id).toContain(id); expect(catalogo.texturas, id).toHaveProperty([t]); }
    for (const t of Object.values(catalogo.texturas)) { expect(t.metros).toBeGreaterThan(0); expect(existsSync(ruta(`../texturas/veredas/${t.archivo}`)), t.archivo).toBe(true); }
  });
  it('una vereda puede llevar otra textura sin tocar a las demás', () => {
    const c = { texturas: { ...catalogo.texturas, laja: { archivo: 'laja.jpg', metros: 2 } }, veredas: { [veredas[0].id]: 'laja', [veredas[2].id]: 'no-existe' } };
    expect(veredas.slice(0, 3).map((v) => texturaDe(c, v.id))).toEqual(['laja', 'comun', 'comun']);
  });
});

describe('calles de tierra', async () => {
  const bordes = [...datosChunk.values()].flatMap((d) => d.veredas.filter((v) => v.borde).map((v) => ({ id: v.id, b: v.borde!, o: d.origen })));
  const lineas = Object.values(indiceChunks.tierra).flat(), c = nuevoMundo();
  const calle = (nombre: string, x: number, y: number) => mundo.vias.filter((v) => v[2] === nombre).sort((a, b) => lejania([a[3]], x, y) - lejania([b[3]], x, y))[0];

  it('el piso de cada calle es el de OpenStreetMap, y sin dato sale de la regla', () => {
    expect(calle('José Calderón', -130, 415)[0]).toBe(1); expect(calle('José Calderón', 0, 480)[0]).toBe(0); // la misma calle, a un lado y otro de Pérez
    expect(calle('Los Pañiles', 1176, 960)[0]).toBe(1); expect(calle('Perito Moreno', 1230, 790)[0]).toBe(0);
    expect(calle('Teniente Coronel Pérez', -225, 885)[0]).toBe(0); // sin dato: toca más calles de hormigón que de tierra
  });
  it('el borde arranca a la altura de la calle y sube parejo hasta el lote, igual en el dibujo que al pisarlo', () => {
    expect(bordes.length).toBeGreaterThan(40); let peor = 0, pisada = 0;
    for (const { b, o } of bordes) for (let i = 0; i < b.length; i += 4) {
      const x = b[i] + o[0], y = b[i + 1] + o[1]; expect(b[i + 3] >= 0 && b[i + 3] <= 1).toBe(true);
      peor = Math.max(peor, Math.abs(b[i + 2] - 0.15 * b[i + 3] - r.altura(x, -y))); pisada = Math.max(pisada, Math.abs(b[i + 3] - Math.min(1, lejania(lineas, x, y) / indiceChunks.borde)));
    }
    expect(peor).toBeLessThan(0.03); expect(pisada).toBeLessThan(0.15); // 0,15 de la subida son 2 cm
  });
  it('no hay cordón, laja ni asfalto contra la tierra', () => {
    const puntas = lineas.flatMap((l) => [l.slice(0, 2), l.slice(-2)]), mal: string[] = [], medio = (t: number[], o: number[]) => [(t[0] + t[3] + t[6]) / 3 + o[0], (t[1] + t[4] + t[7]) / 3 + o[1]];
    for (const d of datosChunk.values()) for (const [que, l] of [['cordón', d.cordon], ...d.veredas.map((v) => [v.id, v.v] as const)] as [string, number[]][])
      // en las puntas el cordón nace a ras del piso
      for (let i = 0; i < l.length; i += 9) { const [x, y] = medio(l.slice(i, i + 9), d.origen); if (lejania(lineas, x, y) < 0.05 && !puntas.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.5)) mal.push(`${que} ${x.toFixed(0)},${y.toFixed(0)}`); }
    expect(mal).toEqual([]);
    for (const { id, b, o } of bordes) for (let i = 0; i < b.length; i += 12) {
      const x = (b[i] + b[i + 4] + b[i + 8]) / 3 + o[0], y = (b[i + 1] + b[i + 5] + b[i + 9]) / 3 + o[1];
      if (lejania(lineas, x, y) > 0.4 && indiceChunks.asfalto.some((a) => dentroDe(a, x, y))) mal.push(`${id} asfalto`);
    }
    expect(mal).toEqual([]);
  });
  it('se camina de la calle al lote sin escalón, y el borde conserva el nombre de su vereda', async () => {
    await cargarEn(c, { x: -130, y: 650, z: -415 }); let saltos = 0, cruces = 0;
    for (const l of lineas) for (let i = 0; i + 3 < l.length; i += 2) {
      const dx = l[i + 2] - l[i], dy = l[i + 3] - l[i + 1], largo = Math.hypot(dx, dy); if (largo < 12) continue;
      const mx = (l[i] + l[i + 2]) / 2, my = (l[i + 1] + l[i + 3]) / 2; let antes = c.escalon(mx + (dy / largo) * 3, -my + (dx / largo) * 3); cruces++;
      for (let s = 3; s > -3; s -= 0.1) { const a = c.escalon(mx + (dy / largo) * s, -my + (dx / largo) * s); if (Math.abs(a - antes) > 0.02) saltos++; antes = a; }
    }
    expect(cruces).toBeGreaterThan(20); expect(saltos).toBe(0);
    const { id, b, o } = bordes.find((v) => v.id === 'jose-calderon-entre-moreno-y-perez-sur')!, x = (b[0] + b[4] + b[8]) / 3 + o[0], y = (b[1] + b[5] + b[9]) / 3 + o[1];
    expect(c.veredaEn(x, -y)).toBe(id);
  });
  it('las manzanas de siempre conservan sus veredas, y las sendas peatonales van solo sobre pavimento', () => {
    const ids = new Set([...datosChunk.values()].flatMap((d) => d.veredas.map((v) => v.id)));
    for (const id of Object.keys(catVeredas.bordes ?? {})) expect(ids, id).toContain(id);
    for (const d of datosChunk.values()) for (let i = 0; i < d.cebra.length; i += 9) {
      const t = d.cebra.slice(i, i + 9), x = (t[0] + t[3] + t[6]) / 3 + d.origen[0], y = (t[1] + t[4] + t[7]) / 3 + d.origen[1];
      expect(indiceChunks.asfalto.some((a) => dentroDe(a, x, y))).toBe(true);
    }
  });
  it('en San Martín y Mariano Moreno hay sendas en las cuatro bocas, de cordón a cordón', () => {
    const pintado = [...datosChunk.values()].flatMap((d) => Array.from({ length: d.cebra.length / 9 }, (_, i) => d.cebra.slice(i * 9, i * 9 + 9))
      .map((t) => [(t[0] + t[3] + t[6]) / 3 + d.origen[0] + 6, (t[1] + t[4] + t[7]) / 3 + d.origen[1] + 32]));   // respecto del medio del cruce
    for (const [ex, ey] of [[0.92, 0.39], [-0.92, -0.39], [-0.39, 0.92], [0.39, -0.92]]) {
      const a = pintado.map(([x, y]) => [x * ex + y * ey, y * ex - x * ey]).filter(([s, t]) => s > 6 && s < 11 && Math.abs(t) < 8).map(([, t]) => t);
      expect(Math.min(...a), `${ex},${ey}`).toBeLessThan(-4.5); expect(Math.max(...a), `${ex},${ey}`).toBeGreaterThan(4.5);
    }
  });
  it('las huellas entran en la calle y van de a pares', () => {
    for (const a of [3, 4, 6.4, 6.5, 12]) for (const [afuera, adentro] of huellas(a)) { expect(afuera).toBeLessThan(a); expect(adentro).toBeLessThan(afuera); }
    expect(huellas(1.2)).toEqual([]);
  });
  it('Altos del Sol tiene sus casas, y ninguna es comercio por regla', () => {
    const casas = [...datosChunk.values()].flatMap((d) => d.edificios.filter((e) => Math.hypot(e.anillos[0][0] + d.origen[0] - 1077, e.anillos[0][1] + d.origen[1] - 904) < 300));
    expect(casas.length).toBeGreaterThan(120); expect(casas.filter((e) => e.caras.includes(2)).map((e) => e.id)).toEqual([]);
  });
});

describe('edificios', async () => {
  const catalogo = catEdificios, todos = [...datosChunk.values()].flatMap((d) => d.edificios), edificios = nuevoMundo(); await cargarEn(edificios);
  it('cada cara tiene textura en el catálogo y ningún número roto', () => {
    for (const d of datosChunk.values()) for (const [t, l] of armarCaras(d)) {
      expect(existsSync(ruta(`../texturas/edificios/${catalogo.texturas[t]}`)), t).toBe(true);
      expect(l.pos.length / 3).toBe(l.uv.length / 2); expect(l.pos.every(Number.isFinite) && l.uv.every(Number.isFinite) && l.col.every(Number.isFinite), t).toBe(true);
    }
  });
  it('ventanas a medida, zócalo y chimeneas: la pared va lisa donde hay vanos', () => {
    const e = { id: 'x', nombre: '', piso: 0, fondo: -0.3, pisos: 2, alto: 2.9, muro: 'revoque', bajo: 'revoque', color: '#ffffff', techo: 'chapa', tinte: '#333333', forma: 'plano',
      anillos: [[0, 0, 9, 0, 9, 6, 0, 6]], caras: [1, 0, 0, 0], tejado: [], cierre: [], filo: [] };
    const tri = (detalle?: object) => new Map([...armarCaras({ origen: [0, 0], edificios: [{ ...e, detalle }] } as never)].map(([t, l]) => [t, l.pos.length / 9]));
    const antes = tri(), despues = tri({ vanos: [[0, 0, 3, 1.2, 1.3, 0.9], [0, 1, 4.5, 2.4, 1.4, 0.8]], zocalo: [0.8, [0]], chimeneas: [[4, 3, 2]] });
    expect(antes.get('revoque-ventana')).toBe(4);
    expect(despues.get('revoque-ventana') ?? 0).toBe(0);
    expect(despues.get('vidriera')).toBe(18); // 3 ventanas de una hoja abajo y 2 de tres hojas arriba
    expect(despues.get('piedra')).toBeGreaterThan(8); // zócalo y chimenea
  });
  it('los techos partidos en alas cubren toda la planta, sin huecos ni paños encimados', () => {
    const conAlas = todos.filter((e) => (e as { alas?: number }).alas);
    expect(conAlas.length).toBeGreaterThan(100);
    const cuanto = (x: number, y: number, t: number[]) => { // en cuántos triángulos del techo cae el punto
      let n = 0;
      for (let i = 0; i < t.length; i += 9) {
        const l = [0, 3, 6].map((o, k) => { const p = i + o, q = i + [3, 6, 0][k]; return (t[q] - t[p]) * (y - t[p + 1]) - (t[q + 1] - t[p + 1]) * (x - t[p]); });
        if (l.every((v) => v > 0) || l.every((v) => v < 0)) n++;
      }
      return n;
    };
    let puntos = 0, huecos = 0, encimados = 0;
    for (const e of conAlas) {
      const a = e.anillos[0], xs = a.filter((_, i) => !(i % 2)), ys = a.filter((_, i) => i % 2);
      for (let x = Math.min(...xs) + 0.137; x < Math.max(...xs); x += 1.31) for (let y = Math.min(...ys) + 0.191; y < Math.max(...ys); y += 1.17) {
        let dentro = false; // solo lo que cae en la planta (afuera de los patios)
        for (const r of e.anillos) for (let i = 0; i < r.length; i += 2) {
          const j = (i + 2) % r.length;
          if (r[i + 1] > y !== r[j + 1] > y && x < r[i] + ((y - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) dentro = !dentro;
        }
        if (!dentro) continue;
        const n = cuanto(x, y, e.tejado);
        puntos++; if (!n) huecos++; if (n > 1) encimados++;
      }
    }
    expect(huecos / puntos).toBeLessThan(0.002); // los que caen justo en una arista
    expect(encimados / puntos).toBeLessThan(0.002);
  });
  it('el catálogo a mano solo nombra edificios que existen', () => {
    const ids = new Set(todos.map((e) => e.id));
    for (const [id, m] of Object.entries(catalogo.edificios as Record<string, { oculto?: boolean }>)) if (!m.oculto) expect(ids, id).toContain(id);
  });
  it('las galerías de la avenida no pisan la calle, ni un tronco, ni un cartel', () => {
    const indice: IndiceArboles = JSON.parse(readFileSync(ruta('arboles/indice.json'), 'utf-8')), postes = (JSON.parse(readFileSync(ruta('carteles.json'), 'utf-8')) as DatosCarteles).postes.map((p) => [p[0], p[1]]), troncos: number[][] = [];
    for (const k of ['11_8', '11_9', '10_8', '10_9', '12_8']) {
      const [i, j] = k.split('_').map(Number), t = leerTesela(new Uint8Array(inflateSync(readFileSync(ruta(`arboles/${k}.bin`)))), indice.lado, indice.celda);
      for (let q = 0; q < t.n; q++) troncos.push([mundo.x0 + i * indice.lado + t.este[q], mundo.y1 - j * indice.lado - t.sur[q]]);
    }
    let galerias = 0; const mal: string[] = [];
    for (const d of datosChunk.values()) for (const e of d.edificios) for (const [k, sale] of e.detalle?.galeria ?? []) {
      const l = ladoDe(e, k), q = [l.p(0, 0.05, 0), l.p(l.largo, 0.05, 0), l.p(l.largo, sale, 0), l.p(0, sale, 0)].map((p) => [p[0] + d.origen[0], p[1] + d.origen[1]]), zona = [q.flat()]; galerias++;
      for (const [x, y] of [q[2], q[3], [(q[2][0] + q[3][0]) / 2, (q[2][1] + q[3][1]) / 2]]) if (indiceChunks.asfalto.some((a) => dentroDe(a, x, y))) mal.push(`${e.id} calle`);
      for (const [que, ps] of [['tronco', troncos], ['cartel', postes]] as const) for (const p of ps) if (dentroDe(zona, p[0], p[1])) mal.push(`${e.id} ${que} ${p.map((v) => v.toFixed(1))}`);
    }
    expect(galerias).toBeGreaterThan(40); expect(mal).toEqual([]);
  });
  it('cada rasgo del frente cae sobre un lado que existe', () => {
    for (const e of todos) if (e.detalle) {
      const f = e.detalle, lados = [...(f.galeria ?? []), ...(f.hastiales ?? []), ...(f.porches ?? []), ...(f.balcon ?? []), ...(f.torres ?? [])].map((q) => q[0] as number).concat(f.entramado ?? [], f.cartel ? [f.cartel[0]] : []);
      for (const k of lados) expect(ladoDe(e, k).largo, e.id).toBeGreaterThan(0.9);
      for (const [k, c, ancho] of [...(f.hastiales ?? []), ...(f.porches ?? [])]) { const l = ladoDe(e, k).largo; expect(c - ancho / 2, e.id).toBeGreaterThan(-0.02); expect(c + ancho / 2, e.id).toBeLessThan(l + 0.02); }
    }
  });
  it('no se atraviesan las paredes, y si se aterriza adentro se sale afuera', () => {
    const o = [...datosChunk.values()].find((d) => d.edificios.some((e) => e.nombre.startsWith('Municipalidad')))!.origen;
    const m = todos.find((e) => e.nombre.startsWith('Municipalidad'))!, a = m.anillos[0];
    const pared = (x: number, z: number) => edificios.choca(x, z), j = new Jugador(r, mundo.lagos, () => 0, pared);
    const cx = a.filter((_, i) => !(i % 2)).reduce((s, v) => s + v, 0) / (a.length / 2), cy = a.filter((_, i) => i % 2).reduce((s, v) => s + v, 0) / (a.length / 2);
    j.x = cx + o[0]; j.z = -(cy + o[1]); expect(edificios.edificioEn(j.x, j.z)?.id).toBe(m.id);
    j.cambiar('caminar'); expect(pared(j.x, j.z)).toBe(false);
    for (let g = 0; g < 8; g++) { j.giro = (g * Math.PI) / 4; correr(j, { adelante: 1, rapido: true }, 6); expect(edificios.edificioEn(j.x, j.z)).toBeNull(); }
  });
});

describe('mapas de normales', () => {
  it('cada uno que se nombra existe y es de una textura que existe', () => {
    for (const [t, f] of Object.entries(catEdificios.relieves!)) { expect(catEdificios.texturas, t).toHaveProperty([t]); expect(existsSync(ruta(`../texturas/edificios/${f}`)), f).toBe(true); }
    for (const { relieve } of Object.values(catVeredas.texturas)) if (relieve) expect(existsSync(ruta(`../texturas/veredas/${relieve}`)), relieve).toBe(true);
    for (const f of ['edificios/granito-n.jpg', 'suelos/ripio-n.jpg', 'suelos/lecho-n.jpg', 'suelos/roca-n.jpg', 'suelos/asfalto-n.jpg', 'suelos/asfalto-m.jpg']) expect(existsSync(ruta(`../texturas/${f}`)), f).toBe(true); // nombrados en el código
  });
  it('las fotos de muros y techos existen y quedan con el color medio pedido', () => {
    const existe = (f: string) => expect(existsSync(ruta(`../texturas/edificios/${f}`)), f).toBe(true);
    for (const [n, f] of Object.entries(catEdificios.fotos!)) { expect(catEdificios.texturas, n).toHaveProperty([n]); existe(f.archivo); if (f.relieve) existe(f.relieve); expect(Math.min(...f.metros), n).toBeGreaterThan(0.3); expect(f.medio, n).toMatch(/^#[0-9a-f]{6}$/); }
    for (const a of Object.values(catEdificios.aberturas!)) { existe(a.archivo); existe(a.relieve); }
    const k = factor([64, 64, 64, 255, 64, 64, 64, 255], '#808080'); expect(k.r).toBeCloseTo(0.2159 / 0.0513, 1); expect(k.b).toBeCloseTo(k.r);
  });
  it('se bajan recién de cerca, y de lejos o apagados queda el material común', () => {
    const original = TextureLoader.prototype.load, pedidos: string[] = []; let llego = () => {};
    TextureLoader.prototype.load = function (u: string, listo?: (t: Texture<HTMLImageElement>) => void) { const t = new Texture() as Texture<HTMLImageElement>; if (u === 'x-n.jpg') { pedidos.push(u); llego = () => listo?.(t); } return t; }; // las de los edificios de otras pruebas no cuentan
    try {
      const comun = new MeshLambertMaterial(), m = new Mesh(new BufferGeometry(), comun), g = new Group().add(m); darRelieve(comun, 'x-n.jpg');
      acercar(g, false); expect(pedidos).toEqual([]);
      usarRelieve(false); acercar(g, true); expect(pedidos).toEqual([]); usarRelieve(true);
      acercar(g, true); expect(pedidos).toEqual(['x-n.jpg']); expect(m.material).toBe(comun);
      llego(); acercar(g, true); expect(m.material).not.toBe(comun); expect(m.material.normalMap).toBeTruthy();
      acercar(g, false); expect(m.material).toBe(comun);
      acercar(g, true); usarRelieve(false); acercar(g, true); expect(m.material).toBe(comun); expect(pedidos.length).toBe(1);
    } finally { usarRelieve(true); TextureLoader.prototype.load = original; }
  });
  it('en los shaders propios, apagado saca el código y no baja el mapa', () => {
    const original = TextureLoader.prototype.load; let bajadas = 0, sueltas = 0;
    TextureLoader.prototype.load = function (_: string, listo?: (t: Texture<HTMLImageElement>) => void) { const t = new Texture() as Texture<HTMLImageElement>; bajadas++; t.addEventListener('dispose', () => sueltas++); listo?.(t); return t; };
    try {
      const m = shaderConRelieve(new MeshLambertMaterial()), mapa = new Mapa('x-n.jpg'), antes = m.version; expect(m.defines).toHaveProperty('CON_RELIEVE');
      usarRelieve(false); expect(m.defines).toEqual({}); expect(m.version).toBeGreaterThan(antes); mapa.pedir('0'); expect(bajadas).toBe(0);
      usarRelieve(true); mapa.pedir('0'); mapa.pedir('0'); expect(bajadas).toBe(1); expect(mapa.cuanto.value).toBe(1); expect(m.defines).toHaveProperty('CON_RELIEVE');
      usarRelieve(false); expect(sueltas).toBe(1);
    } finally { usarRelieve(true); TextureLoader.prototype.load = original; }
  });
});

describe('asfalto', () => {
  it('los parches quedan adentro de la calle y son siempre los mismos', () => {
    const p = [0, 0, 200, 0, 200, 150], l = parches(9, p, 5); expect(l.length).toBeGreaterThan(4); expect(parches(9, p, 5)).toEqual(l); expect(parches(4, p, 5)).toEqual([]);
    for (const q of l) for (let i = 0; i < 8; i += 2) expect(lejania([p], q[i], q[i + 1])).toBeLessThan(4.5);
  });
  it('el cordón sabe dónde está su canto y para dónde cae', () => {
    const frente = [0, 0, 5, 4, 0, 5, 4, 0, 5.2, 0, 0, 5, 4, 0, 5.2, 0, 0, 5.2], tapa = [0, 0, 5.2, 4, 0, 5.2, 4, 0.15, 5.2], c = cantos([...frente, ...tapa]);
    expect([c[1], c[5], c[9]].map((v) => +v.toFixed(3))).toEqual([0.2, 0.2, 0]); expect(c[4] - c[0]).toBeCloseTo(4);
    expect([c[25], c[29], c[33]].map((v) => +v.toFixed(3))).toEqual([0, 0, 0.15]); expect(c[27]).toBeGreaterThan(0.99); // la calle está al sur: +z
    for (const d of datosChunk.values()) for (const v of cantos(d.cordon)) if (!Number.isFinite(v)) throw new Error('canto roto');
  });
  it('las tapas y las bocas caen sobre el asfalto y fuera de las manzanas', () => {
    const { tapas, bocas } = ubicarTapas(mundo, indiceChunks); expect(tapas.length).toBeGreaterThan(100); expect(bocas.length).toBeGreaterThan(100);
    for (const [x, z] of [...tapas, ...bocas]) expect(indiceChunks.asfalto.some((a) => dentroDe(a, x, -z))).toBe(true);
    for (const [x, z] of bocas) expect(indiceChunks.manzanas.some((m) => dentroDe([m], x, -z))).toBe(false);
  });
});

describe('arroyos', () => {
  const d: DatosArroyos = JSON.parse(readFileSync(ruta('arroyos.json'), 'utf-8')), a = new Arroyos(d), suelo = (x: number, z: number) => r.altura(x, z) - a.hondura(x, z, r.altura(x, z));
  it('el agua baja siempre, y corre por debajo de las orillas', () => {
    for (const { nombre, e } of d.cauces) for (let i = 7; i < e.length; i += 7) {
      expect(e[i + 6] - e[i - 1], nombre).toBeLessThan(0.05); expect(Math.min(e[i + 4], e[i + 5]) - e[i + 6], nombre).toBeGreaterThan(0.3);
      for (const [x, y, z] of [[e[i], e[i + 1], e[i + 4]], [e[i + 2], e[i + 3], e[i + 5]]]) expect(Math.abs(r.altura(x, -y) - z), nombre).toBeLessThan(0.05);
    }
  });
  it('en el cauce se baja hasta el lecho; en las calles y pasarelas se cruza por arriba', () => {
    const e = d.cauces[0].e; let bajo = 0, cruces = 0;
    for (let i = 0; i < e.length; i += 7) { const x = (e[i] + e[i + 2]) / 2, z = -(e[i + 1] + e[i + 3]) / 2; if (a.enHueco(x, z) && a.hondura(x, z, r.altura(x, z))) { bajo++; expect(suelo(x, z)).toBeLessThan(e[i + 6]); } else cruces++; }
    expect(bajo).toBeGreaterThan(800); expect(cruces).toBeGreaterThan(40);
    for (const [x0, y0, x1, y1] of d.pasarelas) expect(a.hondura((x0 + x1) / 2, -(y0 + y1) / 2, 650)).toBe(0);
    for (const l of mundo.vias.filter((v) => v[0] === 0 && v[1] >= 5)) for (let i = 0; i < l[3].length; i += 2) expect(a.enHueco(l[3][i], -l[3][i + 1]), l[2]).toBe(false);
    expect(d.puentes.length).toBeGreaterThan(20); for (const p of d.puentes) expect(p.piso.length % 6).toBe(0);
  });
  it('las piedras están adentro del cauce y son siempre las mismas', () => {
    const b = new Arroyos(d).piedras; let n = 0;
    a.piedras.forEach((l, k) => l.forEach((p, i) => { n++; expect(Math.abs(p.t)).toBeLessThan(0.9); expect(p.r).toBeLessThan(1.6); expect(b[k][i].x).toBe(p.x); }));
    expect(n).toBeGreaterThan(3000);
  });
});

describe('carteles', () => {
  const d: DatosCarteles = JSON.parse(readFileSync(ruta('carteles.json'), 'utf-8'));
  it('están completos, con dos calles distintas, y en el centro pisan la vereda', () => {
    const [ox, oy] = [PLAZA.x, -PLAZA.z]; let enCentro = 0;
    for (const p of d.postes) {
      expect(p).toHaveLength(12); expect(p[4]).not.toBe(p[8]); expect(d.nombres[p[4]] && d.nombres[p[8]]).toBeTruthy();
      expect(indiceChunks.asfalto.some((a) => dentroDe(a, p[0], p[1])), `${p}`).toBe(false);
      if (Math.hypot(p[0] - ox, p[1] - oy) < 120) enCentro++;
    }
    expect(enCentro).toBeGreaterThan(6);
  });
  it('abrevia como en los carteles', () => {
    expect(renglones('Teniente General Roca')).toEqual(['Tte. Gral.', 'Roca']); expect(renglones('Belgrano')).toEqual(['Belgrano']);
  });
});

/** Todo lo puesto en un cuadrado: lo de siempre y lo que se puede apagar (postes, cables y demás). */
const todoLoPuesto = (d: DatosChunk) => [...Object.entries(d.puestos), ...Object.entries(d.calle?.puestos ?? {}), ...Object.entries(d.arbolado?.puestos ?? {})];

it('los muebles tienen modelo y no pisan la calle', () => {
  let n = 0;
  for (const d of datosChunk.values()) for (const [tipo, puestos] of todoLoPuesto(d)) {
    expect(MUEBLES[tipo], tipo).toBeTruthy();
    for (const p of puestos) { // la feria ocupa la peatonal y la pintura va sobre el filo del cordón
      n++;
      if (!tipo.startsWith('puesto-feria') && tipo !== 'cordon-amarillo') expect(indiceChunks.asfalto.some((a) => dentroDe(a, p[0] + d.origen[0], p[1] + d.origen[1])), `${tipo} ${p}`).toBe(false);
    }
  }
  expect(n).toBeGreaterThan(1000);
  const vertices = (g: BufferGeometry) => g.attributes.position.count, medidos = new Map<string, { puntos: number; luces: number }>();
  const medir = (tipo: string, datos: Parameters<(typeof MUEBLES)[string]['modelo']>[0]) => { // cada modelo se arma una sola vez
    const clave = tipo + JSON.stringify(datos ?? null); let q = medidos.get(clave);
    if (!q) { const p = MUEBLES[tipo].modelo(datos); medidos.set(clave, (q = { puntos: p.paraDibujar().reduce((s, [, g]) => s + vertices(g), 0), luces: p.focos.length })); }
    return q;
  };
  for (const d of datosChunk.values()) { // se dibuja todo lo puesto, ni más ni menos, sea repetido o juntado
    const puesto = todoLoPuesto(d).reduce((s, [tipo, ps]) => s + ps.reduce((n, p) => n + medir(tipo, p[4]).puntos, 0), 0);
    const mallas: Mesh[] = []; new Muebles(d, () => 0, new Texture()).grupo.traverse((o) => { if (o instanceof Mesh && o.name !== 'cables') mallas.push(o); });
    const [luces, muebles] = [true, false].map((si) => mallas.filter((m) => (m.layers.mask === 1 << CAPA_LUCES) === si));
    expect(luces.reduce((s, m) => s + (m as InstancedMesh).count, 0)).toBe(2 * todoLoPuesto(d).reduce((s, [t, l]) => s + l.reduce((n, p) => n + medir(t, p[4]).luces, 0), 0)); // mancha y resplandor de cada uno
    const dibujado = muebles.reduce((s, m) => s + vertices(m.geometry) * ((m as InstancedMesh).count ?? 1), 0);
    expect(dibujado).toBe(puesto);
  }
});

it('los postes van en la vereda, los cables no atraviesan casas, y apagados no frenan ni se ven', () => {
  const manzanas = new Manzanas(indiceChunks.manzanas, 0.15), mal: string[] = []; let postes = 0, cables = 0, uno: [number, number] | undefined;
  const casas = [...datosChunk.values()].flatMap((d) => d.edificios.map((e) => e.anillos[0].map((v, i) => v + d.origen[i % 2])));
  const cajas = casas.map((casa) => { const xs = casa.filter((_, i) => i % 2 === 0), ys = casa.filter((_, i) => i % 2); return { casa, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; });
  for (const d of datosChunk.values()) {
    const [ox, oy] = d.origen, cebra = d.cebra;
    for (const p of d.calle?.puestos.poste ?? []) {
      const x = p[0] + ox, y = p[1] + oy; postes++; uno ??= [x, -y];
      if (!manzanas.escalon(x, -y)) mal.push(`en la calle ${x} ${y}`);
      for (let i = 0; i < cebra.length; i += 9) if (dentroDe([[cebra[i] + ox, cebra[i + 1] + oy, cebra[i + 3] + ox, cebra[i + 4] + oy, cebra[i + 6] + ox, cebra[i + 7] + oy]], x, y)) mal.push(`en una senda ${x} ${y}`);
      if ((d.arbolado?.puestos.alcorque ?? []).some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < q[3] / 2 + 0.1)) mal.push(`en un cuadrado de tierra ${x} ${y}`);
    }
    for (const [e1, n1, e2, n2] of d.calle?.cables ?? []) {
      cables++;
      const [x0, x1] = [ox + Math.min(e1, e2), ox + Math.max(e1, e2)], [y0, y1] = [oy + Math.min(n1, n2), oy + Math.max(n1, n2)], cerca = cajas.filter((c) => c.x0 <= x1 && c.x1 >= x0 && c.y0 <= y1 && c.y1 >= y0); // las demás no lo pueden tocar
      for (let f = 0.05; f < 0.95; f += 0.025) { const x = ox + e1 + (e2 - e1) * f, y = oy + n1 + (n2 - n1) * f; if (cerca.some((c) => dentroDe([c.casa], x, y))) { mal.push(`cable por una casa ${x.toFixed(1)} ${y.toFixed(1)}`); break; } }
    }
  }
  expect(mal).toEqual([]); expect(postes).toBeGreaterThan(400); expect(cables).toBeGreaterThan(postes);
  const d = [...datosChunk.values()].find((q) => q.calle?.puestos.poste)!, m = new Muebles(d, () => 0, new Texture()), grupo = m.grupo.getObjectByName('calle')!;
  const [x, z] = [d.calle!.puestos.poste[0][0] + d.origen[0], -d.calle!.puestos.poste[0][1] - d.origen[1]];
  expect(m.choca(x, z)).toBe(true); expect(grupo.visible).toBe(true);
  usarCalle(false); expect(m.choca(x, z)).toBe(false); expect(grupo.visible).toBe(false); usarCalle(true); m.soltar();
  expect(calidadDe('papa', false).calle).toBe(false); expect(calidadDe('baja', false).calle).toBe(true);
});

it('la pintura del cordón va sobre el filo: adelante está la calle y atrás la vereda', () => {
  let n = 0;
  for (const d of datosChunk.values()) for (const [x, y, g] of d.puestos['cordon-amarillo'] ?? []) {
    const calle = (m: number) => indiceChunks.asfalto.some((a) => dentroDe(a, x + d.origen[0] - Math.sin(g) * m, y + d.origen[1] + Math.cos(g) * m));
    // en las isletas y el separador, que son angostos, a 60 cm ya está la calle del otro lado: atrás se mira pegado al filo
    const arriba = (m: number) => indiceChunks.manzanas.some((a) => dentroDe([a], x + d.origen[0] - Math.sin(g) * m, y + d.origen[1] + Math.cos(g) * m));
    n++; expect(calle(0.5), `${x + d.origen[0]}, ${y + d.origen[1]}`).toBe(true); expect(arriba(0.12)).toBe(false); expect(arriba(-0.05)).toBe(true);
  }
  expect(n).toBeGreaterThan(10);
});

it('la feria está en la peatonal Emilio Frei, se camina entre los puestos y queda libre media calle', () => {
  const ps = [...datosChunk.values()].flatMap((d) => Object.entries(d.puestos).filter(([t]) => t.startsWith('puesto-feria')).flatMap(([t, l]) => l.map((p) => ({ t, x: p[0] + d.origen[0], z: -p[1] - d.origen[1], g: p[2] }))));
  expect(ps.length).toBe(5);
  const [ax, ay, bx, by] = mundo.vias.find((v) => v[2] === 'Emilio Frei')![3], largo = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / largo, uy = (by - ay) / largo;
  const lado = (x: number, z: number) => -uy * (x - ax) + ux * (-z - ay); // metros del eje de la calle, positivo hacia Parques
  const enPuesto = (p: (typeof ps)[number], x: number, z: number): [number, number] => [p.x + x * Math.cos(p.g) + z * Math.sin(p.g), p.z - x * Math.sin(p.g) + z * Math.cos(p.g)];
  for (const p of ps) for (const x of [-1.47, 1.47]) for (const z of [-1.18, 1.15]) { const d = lado(...enPuesto(p, x, z)); expect(d).toBeGreaterThan(-0.1); expect(d).toBeLessThan(2.5); }
  const c = nuevoMundo(); return cargarEn(c).then(() => {
    const orden = [...ps].sort((a, b) => b.z - a.z);
    for (let k = 1; k < orden.length; k++) { // el hueco entre un puesto y el siguiente se cruza de lado a lado
      const x = (orden[k - 1].x + orden[k].x) / 2, z = (orden[k - 1].z + orden[k].z) / 2;
      for (let d = -2; d <= 2; d += 0.2) expect(c.choca(x - uy * d, z - ux * d), `hueco ${k} a ${d.toFixed(1)}`).toBe(false);
    }
    for (const p of ps) { expect(c.choca(...enPuesto(p, 0, -0.6))).toBe(true); expect(c.choca(...enPuesto(p, 0, 0.6))).toBe(false); }
  });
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
  it('los realistas traen sus variantes de cerca y de media distancia, livianas y del mismo tamaño', () => {
    const pesos = new Map<string, number>(); // el ciruelo usa el mismo archivo que el ornamental
    for (const [t, { real }] of Object.entries(catalogo.tipos)) if (real) {
      const b = readFileSync(ruta(`../texturas/arboles/${real}`)), g = JSON.parse(b.toString('utf-8', 20, 20 + b.readUInt32LE(12))); pesos.set(real, b.length);
      const nodo = (n: string) => { const o = g.nodes.find((q: any) => q.name === n), m = g.meshes[o.mesh].primitives, caja = m.map((p: any) => g.accessors[p.attributes.POSITION]); return { caras: m.reduce((s: number, p: any) => s + g.accessors[p.indices].count / 3, 0), alto: Math.max(...caja.map((c: any) => c.max[1])) / 32767 * o.scale[0] }; };
      const n = g.nodes.length / 2; expect(n, t).toBeGreaterThanOrEqual(1);
      for (let k = 1; k <= n; k++) {
        const cerca = nodo(`cerca-${k}`), media = nodo(`media-${k}`); expect(cerca.caras, t).toBeLessThanOrEqual(3200); expect(media.caras, t).toBeLessThanOrEqual(340);
        expect(Math.abs(media.alto / cerca.alto - 1), `${t} ${k}`).toBeLessThan(0.06); // si no, al acercarse pega un salto
      }
    }
    expect([...pesos.values()].reduce((a, b) => a + b)).toBeLessThan(4e6); // diez especies; con el abedul son unos 3,7 MB
  });
  // La reja baja va alrededor del árbol a propósito
  it('no pisan los muebles, ni los de la plaza ni los de las esquinas', () => {
    const ps = [...datosChunk.values()].flatMap((d) => todoLoPuesto(d).filter(([t]) => t !== 'cantero' && t !== 'alcorque' && t !== 'reja-cantero').flatMap(([, l]) => l).map((p) => [p[0] + d.origen[0], p[1] + d.origen[1]]));
    const teselas = new Set(ps.map(([x, y]) => `${Math.floor((x - mundo.x0) / indice.lado)}_${Math.floor((mundo.y1 - y) / indice.lado)}`)); let vistos = 0;
    for (const t of teselas) {
      if (!(t in indice.teselas)) continue;
      const a = leer(t);
      a.x.forEach((x, k) => { vistos++; for (const m of ps) if (Math.abs(x - m[0]) < 1) expect(Math.hypot(x - m[0], -a.z[k] - m[1]), `árbol en ${x.toFixed(1)} ${(-a.z[k]).toFixed(1)}`).toBeGreaterThan(0.6); });
    }
    expect(vistos).toBeGreaterThan(50);
  });
  it('en las veredas nacen de un cuadrado de tierra, no de la baldosa, y lejos de las sendas', () => {
    const ts = new Map<string, ReturnType<typeof leer>>(), troncos: number[][] = [], cuadros: number[][] = [], macetas: number[][] = []; let ciruelos = 0;
    for (const d of datosChunk.values()) {
      const [ox, oy] = d.origen, k = `${Math.floor((ox + 125 - mundo.x0) / indice.lado)}_${Math.floor((mundo.y1 - oy + 125) / indice.lado)}`;
      if (!ts.has(k) && k in indice.teselas) { const a = leer(k); ts.set(k, a); a.x.forEach((x, i) => { troncos.push([x, -a.z[i]]); if (indice.tipos[a.tipo[i]] === 'ciruelo') ciruelos++; }); }
      for (const p of d.arbolado?.puestos.alcorque ?? []) cuadros.push([p[0] + ox, p[1] + oy]);
      for (const p of d.puestos.cantero ?? []) macetas.push([p[0] + ox, p[1] + oy]); // estos nacen de su cantero de piedra
    }
    const celda = (x: number, y: number) => `${Math.floor(x / 4)} ${Math.floor(y / 4)}`, por = new Map<string, number[][]>(), mal: string[] = [];
    for (const t of troncos) { const c = celda(t[0], t[1]); por.get(c)?.push(t) ?? por.set(c, [t]); }
    const cerca = function* (x0: number, y0: number, x1: number, y1: number) { for (let i = Math.floor(x0 / 4); i <= x1 / 4; i++) for (let j = Math.floor(y0 / 4); j <= y1 / 4; j++) yield* por.get(`${i} ${j}`) ?? []; };
    for (const d of datosChunk.values()) for (const [que, l, aire] of [...d.veredas.map((v) => ['baldosa', v.v, 0] as const), ['senda', d.cebra, 1] as const]) for (let i = 0; i < l.length; i += 9) {
      const t = [l[i], l[i + 1], l[i + 3], l[i + 4], l[i + 6], l[i + 7]].map((v, k) => v + d.origen[k % 2]), X = [t[0], t[2], t[4]], Y = [t[1], t[3], t[5]];
      for (const [x, y] of cerca(Math.min(...X) - aire, Math.min(...Y) - aire, Math.max(...X) + aire, Math.max(...Y) + aire))
        if (aire ? Math.hypot(x - (X[0] + X[1] + X[2]) / 3, y - (Y[0] + Y[1] + Y[2]) / 3) < aire : dentroDe([t], x, y) && !macetas.some((m) => Math.hypot(m[0] - x, m[1] - y) < 0.5)) mal.push(`${que} ${x} ${y}`);
    }
    expect(mal).toEqual([]);
    for (const [x, y] of cuadros) expect([...cerca(x - 1, y - 1, x + 1, y + 1)].some((t) => Math.hypot(t[0] - x, t[1] - y) < 0.02), `cuadrado sin árbol en ${x} ${y}`).toBe(true);
    expect(cuadros.length).toBeGreaterThan(200); expect(ciruelos).toBeGreaterThan(40);
  });
  it('en la ciudad van podados y altos, y en el monte no se toca ninguno', () => {
    const a = leer('11_8'), en = [...a.x.keys()].filter((i) => Math.hypot(a.x[i] - 81, -a.z[i] - 72) < 350), comunes = en.filter((i) => ['ornamental', 'ciruelo'].includes(indice.tipos[a.tipo[i]]));
    expect(en.length).toBeGreaterThan(300); expect(en.filter((i) => a.podado[i]).length / en.length).toBeGreaterThan(0.95); // los que faltan son de la orilla del arroyo
    const altos = comunes.map((i) => a.alto[i]).sort((x, y) => x - y); expect(altos[0]).toBeGreaterThanOrEqual(5.5); expect(altos[altos.length >> 1]).toBeGreaterThanOrEqual(7.5);
    const monte = leer('3_15'); expect(monte.n).toBeGreaterThan(1000); expect(monte.podado.some((v) => v)).toBe(false);
    for (let q = 0; q < 1; q += 0.01) for (const alto of [5.5, 8, 20]) { const l = limpioDe(alto, q); expect(l).toBeGreaterThanOrEqual(2.5); expect(l).toBeLessThanOrEqual(3.3); }
  });
  it('en la ciudad ninguna copa se mete más de medio metro en una casa', () => {
    const casas = [...datosChunk.values()].flatMap((d) => d.edificios.map((e) => { const q: number[] = e.anillos[0].map((v: number, i: number) => v + d.origen[i % 2]); return q; })), por = new Map<string, number[][]>();
    for (const q of casas) for (let i = 0; i < q.length; i += 2) {
      const j = (i + 2) % q.length, l = [q[i], q[i + 1], q[j], q[j + 1]], [x0, x1] = [Math.min(l[0], l[2]), Math.max(l[0], l[2])], [y0, y1] = [Math.min(l[1], l[3]), Math.max(l[1], l[3])];
      for (let u = Math.floor((x0 - 8) / 16); u <= (x1 + 8) / 16; u++) for (let v = Math.floor((y0 - 8) / 16); v <= (y1 + 8) / 16; v++) { const k = `${u} ${v}`; por.get(k)?.push(l) ?? por.set(k, [l]); }
    }
    let vistos = 0; const mal: string[] = [];
    for (const k of ['10_8', '11_8', '10_9', '11_9', '11_7', '12_8']) { const a = leer(k); a.x.forEach((x, i) => {
      if (!a.podado[i]) return; vistos++; const y = -a.z[i];
      for (const [ax, ay, bx, by] of por.get(`${Math.floor(x / 16)} ${Math.floor(y / 16)}`) ?? []) {
        const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1))), d = Math.hypot(ax + (bx - ax) * t - x, ay + (by - ay) * t - y);
        if (a.copa[i] - d > 0.65) { mal.push(`${x} ${y} ${(a.copa[i] - d).toFixed(2)}`); break; } // 50 cm, más lo que redondea la tesela
      }
    }); }
    expect(vistos).toBeGreaterThan(5000); expect(mal).toEqual([]);
  });
  it('un árbol podado toma la variante que da su copa sin deformarse', () => {
    const v = [{ radio: 4, alto: 8 }, { radio: 2.5, alto: 8 }, { radio: 5, alto: 8 }];
    for (let q = 0; q < 1; q += 0.03) { expect(varianteDe(v, 0.2, q)).toBe(1); expect(varianteDe(v, 0.75, q)).toBe(2); expect([0, 2]).toContain(varianteDe(v, 0.5, q)); }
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
    const casas = [...datosChunk.values()].map((d) => new Edificios(d, new MaterialesEdificios(catEdificios, 'x'))), enCasa = (x: number, z: number) => casas.some((c) => c.en(x, z));
    for (const k of ['10_8', '11_8', '10_9', '11_9', '11_7', '12_7', '12_8']) {
      const a = leer(k); let mal = 0, mojados = 0;
      for (let i = 0; i < a.n; i++) if (bajoElLago(mundo.lagos, r, a.x[i], a.z[i])) mojados++; // el juego no los planta (main.ts)
      else if (indiceChunks.asfalto.some((p) => dentroDe(p, a.x[i], -a.z[i])) || enCasa(a.x[i], a.z[i]) ) mal++;
      expect(mal, k).toBe(0); expect(mojados, k).toBeLessThan(6);
    }
  });
  it('la plaza Sarmiento está rodeada de maitenes grandes, con coníferas más altas adentro', () => {
    const a = leer('11_8'), en = [...a.x.keys()].filter((i) => a.x[i] > 400 && a.x[i] < 543 && -a.z[i] > 167 && -a.z[i] < 312), de = (t: string) => en.filter((i) => indice.tipos[a.tipo[i]] === t).map((i) => a.alto[i]);
    const m = de('maiten'), c = [...de('pino'), ...de('conifera')].filter((h) => h >= 17); expect(m.length).toBeGreaterThan(70); expect(Math.min(...m)).toBeGreaterThanOrEqual(8); expect(Math.max(...m)).toBeLessThanOrEqual(12.5);
    expect(c.length).toBeGreaterThan(6);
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

describe('manto de copas', () => {
  it('la textura no aclara, no oscurece ni inclina el terreno en promedio', () => {
    const d = datosCopas(256), n = d.length / 4, m = [0, 0, 0, 0];
    d.forEach((v, k) => (m[k % 4] += v / n));
    expect(Math.abs(m[3] - 127.5)).toBeLessThan(4); // luz: la mitad
    expect(Math.abs(m[0] - 127.5)).toBeLessThan(2); expect(Math.abs(m[2] - 127.5)).toBeLessThan(2);
    let huecos = 0; for (let k = 1; k < d.length; k += 4) if (!d[k]) huecos++;
    expect(huecos / n).toBeLessThan(0.3); // casi todo es copa
  });
  it('entra antes de que los árboles se raleen', () => {
    alcanceManto(2200); const { x, y } = MANTO.uManto.value;
    expect(x).toBeLessThan(y); expect(muestra(y / 2200)).toBe(1);
  });
  it('se apaga del todo: queda fuera del sombreador, sin tocar lo demás', () => {
    const m = conManto(Object.assign(new MeshLambertMaterial(), { defines: { OTRO: 1 } })), v = m.version;
    expect(m.defines).toEqual({ OTRO: 1, MANTO: '' });
    usarManto(false); expect(m.defines).toEqual({ OTRO: 1 }); expect(m.version).toBeGreaterThan(v);
    usarManto(true); expect(m.defines).toEqual({ OTRO: 1, MANTO: '' });
    const los2 = conManto(shaderConRelieve(new MeshLambertMaterial())); // los dos interruptores no se pisan
    usarRelieve(false); expect(los2.defines).toEqual({ MANTO: '' });
    usarManto(false); usarRelieve(true); expect(los2.defines).toEqual({ CON_RELIEVE: 1 }); usarManto(true);
    expect(MANTO_SUELO.trim()).toMatch(/^#ifdef MANTO[^]*#endif$/);
  });
  it('la máscara está y pesa poco', () => expect(readFileSync(ruta('bosque.webp')).length).toBeLessThan(700e3));
});
