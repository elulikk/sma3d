import * as T from 'three';
import type { Relieve, Mundo } from './relieve';
import { leerLejos, type IndiceChunks } from './chunks';
import { leerCasas } from './casas';
import { curva, TIPOS_CAMINO, type CaminoPropio } from './caminoPropio';
import { ZONA } from './isla';
import { dentroDe } from './relieve';
import type { Mancha } from './mapa';
import { LUGARES, TIPOS } from './mapaLugares';
import { CASAS, NUBES, POS, SUELO, AGUA } from './mapaSombras';

// El mapa de la tecla M: el pueblo en 3D visto en ángulo, en dos estilos. Se baja y se arma recién al abrirlo, con su propio lienzo; mientras está abierto el juego no dibuja.
const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const azar = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
const GUARDADO = 'sma3d-mapa';

/** A dónde ir. `frente`: hacia qué rumbo mira la fachada; `lugar`: es uno de los marcados, no un punto cualquiera. */
export interface Destino { x: number; z: number; frente?: number; lugar: boolean }
export interface Opciones {
  mundo: Mundo; relieve: Relieve; indice: IndiceChunks; imagen: ImageBitmap; lejos: Uint8Array; casas: Uint8Array; manchas: Mancha[]; caminos: readonly CaminoPropio[];
  /** Celular o calidad baja: pinturas más chicas. */ chica: boolean; ir: (d: Destino) => void;
}
export interface Mapa3d { abrir(x: number, z: number, giro: number): void; cerrar(): void; soltar(): void }

export async function crearMapa3d(o: Opciones): Promise<Mapa3d> {
  const { mundo, relieve: rel, indice } = o, { n, paso } = mundo, h = rel.h, X0 = rel.x0, Z0 = rel.z0, LADO = rel.lado, PX = o.chica ? 2048 : 4096, fin = new AbortController(), { signal } = fin;
  const foto = await createImageBitmap(o.imagen, { resizeWidth: 2048, resizeHeight: 2048 }), lejos = leerLejos(o.lejos, indice), casas = leerCasas(o.casas), movidos = o.manchas.flatMap((m) => (m.era ? [m.era] : []));
  const seFue = (x: number, y: number) => movidos.some((a) => dentroDe([a], x, y));

  // ---------- lo pintado: calles (rojo), tierra y sendas (verde), agua (azul)
  const pintar = (x0: number, z0: number, lado: number, minimo: number, fino: boolean) => {
    const c = document.createElement('canvas'); c.width = c.height = PX; const g = c.getContext('2d', { willReadFrequently: !fino })!, k = PX / lado;
    g.fillStyle = '#000'; g.fillRect(0, 0, PX, PX); g.globalCompositeOperation = 'lighter'; g.lineJoin = g.lineCap = 'round';
    const traza = (p: number[]) => { for (let i = 0; i < p.length; i += 2) g[i ? 'lineTo' : 'moveTo']((p[i] - x0) * k, (-p[i + 1] - z0) * k); };
    g.fillStyle = '#00f'; for (const a of mundo.rios) { g.beginPath(); for (const r of a as unknown as number[][]) traza(r); g.fill('evenodd'); }
    for (const [tipo, ancho, , p, clase = ''] of mundo.vias) {
      const chica = /path|foot|steps|cycle|service/.test(clase); if (chica && !fino) continue;
      g.strokeStyle = tipo === 2 ? '#00f' : tipo === 1 ? '#0f0' : '#f00'; g.lineWidth = Math.max(ancho * k * (chica ? 0.8 : 1.15), /primary|secondary/.test(clase) ? minimo * 1.7 : minimo); g.beginPath(); traza(p); g.stroke();
    }
    for (const c of o.caminos) { const { auto, tipo } = TIPOS_CAMINO[c.tipo]; if (!auto && !fino) continue; g.strokeStyle = tipo ? '#0f0' : '#f00'; g.lineWidth = Math.max(c.ancho * k, minimo); g.beginPath(); traza(curva(c, 6).flatMap(([x, y]) => [x, y])); g.stroke(); }
    const t = new T.CanvasTexture(c); t.anisotropy = 8; return { t, g, k };
  };
  const todo = pintar(X0, Z0, LADO, 1.1, false), P = { x: -1800, z: -2500, lado: 5000 }, pueblo = pintar(P.x, P.z, P.lado, 1.6, true);
  const satelite = new T.Texture(foto); satelite.flipY = false; satelite.needsUpdate = true; satelite.anisotropy = 8;

  const u = { estilo: { value: 0 }, hora: { value: 0 }, sat: { value: satelite }, todo: { value: todo.t }, pueblo: { value: pueblo.t }, marco: { value: new T.Vector3(X0, Z0, LADO) }, marcoP: { value: new T.Vector3(P.x, P.z, P.lado) } };
  const escena = new T.Scene();

  // ---------- relieve: cada 20 m cerca del pueblo y cada 40 m afuera
  const I = [350, 800], J = [300, 600];
  const suelo = (i0: number, i1: number, j0: number, j1: number, p: number, hueco: boolean) => {
    const a = (i1 - i0) / p + 1, b = (j1 - j0) / p + 1, pos = new Float32Array(a * b * 3), nor = new Float32Array(a * b * 3), ix: number[] = [], H = (i: number, j: number) => { i = Math.min(n - 1, Math.max(0, i)); j = Math.min(n - 1, Math.max(0, j)); const x = X0 + i * paso, y = -Z0 - j * paso; return x > ZONA.x0 && x < ZONA.x1 && y > ZONA.y0 && y < ZONA.y1 ? rel.altura(x, -y) : h[j * n + i]; };
    for (let r = 0, o = 0; r < b; r++) for (let q = 0; q < a; q++, o += 3) {
      const i = i0 + q * p, j = j0 + r * p; let y = H(i, j);
      if (!hueco) { if ((r === 0 || r === b - 1) && i % 2) y = (H(i - 1, j) + H(i + 1, j)) / 2; if ((q === 0 || q === a - 1) && j % 2) y = (H(i, j - 1) + H(i, j + 1)) / 2; } // que no queden rendijas
      pos.set([X0 + i * paso, y, Z0 + j * paso], o); const dx = H(i - 1, j) - H(i + 1, j), dz = H(i, j - 1) - H(i, j + 1), l = Math.hypot(dx, dz, 2 * paso); nor.set([dx / l, 2 * paso / l, dz / l], o);
      if (q < a - 1 && r < b - 1 && !(hueco && i >= I[0] && i < I[1] && j >= J[0] && j < J[1])) { const k = r * a + q; ix.push(k, k + a, k + 1, k + 1, k + a, k + a + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(ix); return g;
  };
  const mSuelo = new T.ShaderMaterial({ uniforms: u, ...SUELO });
  escena.add(new T.Mesh(suelo(...I as [number, number], ...J as [number, number], 1, false), mSuelo), new T.Mesh(suelo(0, n - 1, 0, n - 1, 2, true), mSuelo));

  // ---------- lagos
  const mAgua = new T.ShaderMaterial({ uniforms: u, ...AGUA });
  for (const l of mundo.lagos) {
    const forma = (a: number[]) => { const v: T.Vector2[] = []; for (let i = 0; i < a.length; i += 2) v.push(new T.Vector2(a[i], a[i + 1])); return v; };
    for (const [borde, ...islas] of l.area) { const s = new T.Shape(forma(borde)); s.holes.push(...islas.map((q) => new T.Path(forma(q)))); const m = new T.Mesh(new T.ShapeGeometry(s).rotateX(-Math.PI / 2), mAgua); m.position.y = l.cota + 0.6; escena.add(m); }
  }

  // ---------- casas
  const mCasas = new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, ...CASAS });
  const volumen = (pos: Float32Array | number[], color: Float32Array | number[], ix?: Uint16Array) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(color), 3)); if (ix) g.setIndex(new T.BufferAttribute(ix, 1)); escena.add(new T.Mesh(g, mCasas)); };
  for (const { casas: v } of lejos.values()) {
    let ix = v.indice; if (movidos.length) { const q: number[] = []; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3]; if (!seFue((v.pos[a] + v.pos[b] + v.pos[c]) / 3, -(v.pos[a + 2] + v.pos[b + 2] + v.pos[c + 2]) / 3)) q.push(ix[i], ix[i + 1], ix[i + 2]); } ix = new Uint16Array(q); }
    if (ix.length) volumen(v.pos, v.color, ix);
  }
  const paleta = casas.paleta.map((c) => new T.Color(c));
  // lo que el editor mudó o sumó, donde está ahora
  const puestos = o.manchas.flatMap(({ es, color }) => { if (!es) return []; const p = Math.max(...es.flatMap((_, i) => (i % 2 ? [] : [rel.base(es[i], -es[i + 1])]))), c = new T.Color(color ?? '#77706a'); return [{ anillo: es, fondo: p - 2, piso: p, alto: 5.5, dosAguas: true, muro: paleta.push(new T.Color('#cbbfa8')) - 1, techo: paleta.push(c) - 1 }]; });
  for (const l of [puestos, ...casas.cuadrados.map((c) => c.casas.filter((q) => !movidos.length || !seFue(q.anillo.reduce((s, v, i) => s + (i % 2 ? 0 : v), 0) / (q.anillo.length / 2), q.anillo.reduce((s, v, i) => s + (i % 2 ? v : 0), 0) / (q.anillo.length / 2))))]) {
    const pos: number[] = [], col: number[] = [], cara = (c: T.Color, ...v: number[]) => { pos.push(...v); for (let i = 0; i < 3; i++) col.push(c.r, c.g, c.b); };
    for (const c of l) {
      const a = c.anillo, m = a.length / 2, techo = paleta[c.techo], muro = paleta[c.muro], y0 = c.fondo - 1, y1 = c.piso + c.alto; let cx = 0, cy = 0, r = 1e9; for (let i = 0; i < a.length; i += 2) { cx += a[i] / m; cy += a[i + 1] / m; }
      for (let i = 0; i < a.length; i += 2) r = Math.min(r, Math.hypot(a[i] - cx, a[i + 1] - cy)); const y2 = y1 + (c.dosAguas ? Math.min(4, r * 0.6) : 0);
      for (let i = 0; i < m; i++) { const j = (i + 1) % m, ax = a[2 * i], az = -a[2 * i + 1], bx = a[2 * j], bz = -a[2 * j + 1]; cara(muro, ax, y0, az, bx, y0, bz, bx, y1, bz); cara(muro, ax, y0, az, bx, y1, bz, ax, y1, az); cara(techo, ax, y1, az, bx, y1, bz, cx, y2, -cy); }
    }
    if (pos.length) volumen(pos, col);
  }

  // ---------- bosque: un arbolito de mapa donde la foto es verde oscuro
  {
    const c = document.createElement('canvas'), S = 1200; c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(foto, 0, 0, S, S);
    const d = g.getImageData(0, 0, S, S).data, via = todo.g.getImageData(0, 0, PX, PX).data, ms: number[] = [], PASO = 46;
    for (let x = -8600; x < 9600; x += PASO) for (let z = -7600; z < 7600; z += PASO) {
      const i = Math.round(x / PASO), j = Math.round(z / PASO), X = x + (azar(i, j) - 0.5) * PASO * 0.9, Z = z + (azar(j, i + 9) - 0.5) * PASO * 0.9;
      const p = (Math.floor((Z - Z0) / LADO * S) * S + Math.floor((X - X0) / LADO * S)) * 4, luz = d[p] + d[p + 1] + d[p + 2]; if (luz > 215 || d[p + 1] < d[p + 2]) continue;
      const q = (Math.floor((Z - Z0) * todo.k) * PX + Math.floor((X - X0) * todo.k)) * 4; if (via[q] + via[q + 1] + via[q + 2] > 40) continue;
      const y = rel.base(X, Z); if (y < 643 || y > 1720 || (X > -700 && X < 1250 && -Z > -420 && -Z < 900 && y < 668)) continue; // ni en el agua, ni arriba del límite del bosque, ni sobre las manzanas
      ms.push(X, y, Z, 0.7 + azar(i + 5, j) * 0.7);
    }
    const cono = new T.ConeGeometry(11, 38, 6, 1, true).translate(0, 17, 0), malla = new T.InstancedMesh(cono, new T.ShaderMaterial({ uniforms: u, defines: { ARBOL: 1 }, ...CASAS }), ms.length / 4), m = new T.Matrix4();
    cono.setAttribute('color', new T.BufferAttribute(new Float32Array(cono.getAttribute('position').count * 3), 3));
    for (let i = 0; i < ms.length / 4; i++) { const e = ms[4 * i + 3]; m.makeScale(e, e, e).setPosition(ms[4 * i], ms[4 * i + 1], ms[4 * i + 2]); malla.setMatrixAt(i, m); } malla.frustumCulled = false; escena.add(malla);
  }

  // ---------- nubes que tapan los bordes del mapa
  const nubes = [1150, 1330, 1520].map((y, i) => { const m = new T.Mesh(new T.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { ...u, capa: { value: i } }, transparent: true, depthWrite: false, ...NUBES })); m.position.y = y; m.renderOrder = 5 + i; escena.add(m); return m; });

  // ---------- cámara: mira un punto del suelo, más acostada cuanto más cerca
  const render = new T.WebGLRenderer({ canvas: $<HTMLCanvasElement>('mLienzo'), powerPreference: 'high-performance' }), camara = new T.PerspectiveCamera(34, 1, 20, 60000);
  const LEJOS = 9000, CERCA = 170, TODO = { x: -650, z: -150, d: 6600, g: 0.8 }, va = { ...TODO }, es = { ...va };
  const blanco = new T.WebGLRenderTarget(1, 1, { samples: 4, depthTexture: new T.DepthTexture(1, 1) }), final = new T.Scene(), plana = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const post = { ...u, imagen: { value: blanco.texture }, hondo: { value: blanco.depthTexture }, px: { value: new T.Vector2() } }; final.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: post, depthTest: false, ...POS })));
  const L = $<HTMLCanvasElement>('mLienzo'); let ancho = 1, alto = 1, sucio = true;
  const medir = () => { ancho = Math.max(1, L.clientWidth); alto = Math.max(1, L.clientHeight); const r = Math.min(devicePixelRatio, 1.5); render.setPixelRatio(r); render.setSize(ancho, alto, false); blanco.setSize(ancho * r | 0, alto * r | 0); post.px.value.set(1 / (ancho * r | 0), 1 / (alto * r | 0)); camara.aspect = ancho / alto; camara.updateProjectionMatrix(); sucio = true; };
  addEventListener('resize', medir, { signal });
  const encuadrar = () => {
    const t = Math.min(1, Math.max(0, Math.log(es.d / CERCA) / Math.log(LEJOS / CERCA))), inc = T.MathUtils.degToRad(27 + 13 * t), y = Math.max(641, rel.base(es.x, es.z));
    camara.position.set(es.x + Math.sin(es.g) * Math.cos(inc) * es.d, y + Math.sin(inc) * es.d, es.z + Math.cos(es.g) * Math.cos(inc) * es.d);
    camara.position.y = Math.max(camara.position.y, rel.base(camara.position.x, camara.position.z) + 60); camara.lookAt(es.x, y, es.z); camara.near = Math.max(5, es.d * 0.05); camara.updateProjectionMatrix(); camara.updateMatrixWorld();
  };
  const tope = () => { va.x = T.MathUtils.clamp(va.x, -7500, 7000); va.z = T.MathUtils.clamp(va.z, -5500, 5000); va.d = T.MathUtils.clamp(va.d, CERCA, LEJOS); };
  const correr = (dx: number, dy: number) => { const k = es.d * 2 * Math.tan(T.MathUtils.degToRad(17)) / alto, x = -dx * k, z = -dy * k * 1.4, c = Math.cos(es.g), s = Math.sin(es.g); va.x += x * c + z * s; va.z += z * c - x * s; tope(); };

  const dedos = new Map<number, { x: number; y: number }>(); let gira = false, corrido = 0;
  L.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
  L.addEventListener('pointerdown', (e) => { L.focus(); L.setPointerCapture(e.pointerId); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); gira = e.button === 2; corrido = dedos.size > 1 || gira ? 99 : 0; L.classList.add('arrastra'); }, { signal });
  L.addEventListener('pointermove', (e) => {
    const a = dedos.get(e.pointerId); if (!a) return; const dx = e.clientX - a.x, dy = e.clientY - a.y; corrido += Math.hypot(dx, dy);
    if (dedos.size === 2) { const b = [...dedos].find(([k]) => k !== e.pointerId)![1], antes = Math.hypot(a.x - b.x, a.y - b.y), dg = Math.atan2(e.clientY - b.y, e.clientX - b.x) - Math.atan2(a.y - b.y, a.x - b.x); va.d *= antes / Math.max(1, Math.hypot(e.clientX - b.x, e.clientY - b.y)); if (Math.abs(dg) < 1) va.g += dg; correr(dx / 2, dy / 2); }
    else if (gira) va.g -= dx * 0.005; else correr(dx, dy);
    a.x = e.clientX; a.y = e.clientY;
  }, { signal });
  for (const q of ['pointerup', 'pointercancel']) L.addEventListener(q, (e) => { dedos.delete((e as PointerEvent).pointerId); if (!dedos.size) L.classList.remove('arrastra'); if (q === 'pointerup' && corrido < 7) tocar(e as PointerEvent); }, { signal });
  L.addEventListener('wheel', (e) => { va.d *= Math.exp(Math.sign(e.deltaY) * Math.min(0.35, Math.abs(e.deltaY) * 0.0016)); tope(); }, { passive: true, signal });
  const teclas = new Set<string>(); addEventListener('keyup', (e) => teclas.delete(e.code), { signal }); addEventListener('blur', () => teclas.clear(), { signal });
  const caja = $<HTMLDialogElement>('dMapa'), verTodo = () => { Object.assign(va, TODO); elegir(-1); };
  caja.addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return; teclas.add(e.code); if (e.code === 'Home') verTodo(); if (e.code === 'KeyM' && !e.repeat) { e.stopPropagation(); caja.close(); } }, { signal });
  caja.addEventListener('cancel', (e) => { if (ficha) { e.preventDefault(); elegir(-1); } }, { signal }); // Escape: primero la ficha, después el mapa
  /** Un toque en el suelo: se marca ese punto. */
  const tocar = (e: PointerEvent) => {
    const r = L.getBoundingClientRect(), d = new T.Vector3((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2, 0.5).unproject(camara).sub(camara.position).normalize(), p = new T.Vector3();
    let a = 0, b = 0; for (const tope = es.d * 6; b < tope; a = b, b += es.d * 0.01) { p.copy(camara.position).addScaledVector(d, b); if (p.y < Math.max(641, rel.base(p.x, p.z))) break; }
    for (let i = 0; i < 14; i++) { const m = (a + b) / 2; p.copy(camara.position).addScaledVector(d, m); if (p.y < Math.max(641, rel.base(p.x, p.z))) b = m; else a = m; }
    if (rel.adentro(p.x, p.z, 30) && b < es.d * 6) { elegir(-1); ficha = { x: p.x, z: p.z, lugar: false }; mostrar('Punto del mapa', p.y <= 641.5 ? 'En el Lácar' : `A ${Math.round(rel.base(p.x, p.z))} metros de altura`); } else elegir(-1);
  };

  // ---------- marcadores y nombres
  const PIN = 'M18 43 13 35H5a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3h26a3 3 0 0 1 3 3v27a3 3 0 0 1-3 3h-8z';
  const marcas = LUGARES.map(([nombre, tipo, x, norte, frente], i) => {
    const b = document.createElement('button'); b.className = 'marca'; b.setAttribute('aria-label', nombre); b.innerHTML = `<svg viewBox="0 0 36 44" aria-hidden="true"><path class="f" d="${PIN}"/><path class="i" d="${TIPOS[tipo][1]}"/></svg><b></b><em>${nombre}</em>`;
    $('mMarcas').append(b); const m = { b, nombre, tipo, x, z: -norte, norte, frente, p: new T.Vector3(x, Math.max(641, rel.base(x, -norte)) + 14, -norte), grupo: [] as number[], sx: 0, sy: 0, vive: false };
    b.onclick = () => { if (m.grupo.length > 1) { const l = m.grupo.map((k) => marcas[k]), xs = l.map((q) => q.x), zs = l.map((q) => q.z); va.x = (Math.min(...xs) + Math.max(...xs)) / 2; va.z = (Math.min(...zs) + Math.max(...zs)) / 2; va.d = Math.min(es.d * 0.5, Math.max(CERCA * 1.2, Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) * 2.4)); tope(); elegir(-1); } else { elegir(i); va.x = m.x; va.z = m.z; va.d = Math.min(va.d, 420); } };
    return m;
  });
  let elegido = -1, ficha: Destino | null = null; const punto = $('mPunto'), yo = $('mYo');
  const mostrar = (tipo: string, nombre: string) => { $('fTipo').textContent = tipo; $('fNombre').textContent = nombre; $('mFicha').hidden = false; sucio = true; };
  function elegir(i: number) {
    elegido = i; sucio = true; ficha = null; $('mFicha').hidden = i < 0; if (i < 0) return; const m = marcas[i]; ficha = { x: m.x, z: m.z, frente: m.frente, lugar: true }; mostrar(TIPOS[m.tipo][0], m.nombre);
  }
  $('fCerrar').onclick = () => elegir(-1); $('fIr').onclick = () => { if (ficha) o.ir(ficha); };
  $('mTodo').onclick = verTodo; $('mAca').onclick = () => { va.x = aca.x; va.z = aca.z; va.d = Math.min(va.d, 1200); tope(); elegir(-1); };
  const nombres = [...mundo.lugares.filter(([c, , , , mayor]) => c === 'cerro' || mayor).filter(([, q]) => !/San Martín|Centro/.test(q)), ['lago', 'Lago Lácar', -2700, -1450, 1] as unknown as Mundo['lugares'][number]].map(([clase, nombre, x, y]) => {
    const e = document.createElement('span'); e.className = clase; e.textContent = nombre; $('mNombres').append(e); return { e, clase: clase as string, w: e.offsetWidth, p: new T.Vector3(x, Math.max(641, rel.base(x, -y)) + (clase === 'cerro' ? 60 : 20), -y) };
  }).sort((a, b) => +(b.clase === 'lago') - +(a.clase === 'lago') || +(b.clase === 'cerro') - +(a.clase === 'cerro'));
  const v = new T.Vector3(), q3 = new T.Vector3(), aca = { x: 0, z: 0, giro: 0 };
  const tapado = (p: T.Vector3) => { for (let i = 1; i < 30; i++) { q3.lerpVectors(p, camara.position, (i / 30) ** 2); if (rel.base(q3.x, q3.z) > q3.y + 8) return true; } return false; };
  /** Lleva un elemento a un punto del suelo; devuelve dónde quedó en la pantalla. */
  const llevar = (e: HTMLElement, x: number, z: number, extra = '') => { v.set(x, Math.max(641, rel.base(x, z)) + 3, z).project(camara); const a = (v.x + 1) / 2 * ancho, b = (1 - v.y) / 2 * alto; e.hidden = v.z > 1; e.style.transform = `translate(${a.toFixed(1)}px,${b.toFixed(1)}px)${extra}`; return [a, b]; };
  const ubicar = () => {
    const d = es.d * 0.01, [ax, ay] = llevar(yo, aca.x - Math.sin(aca.giro) * d, aca.z - Math.cos(aca.giro) * d), [bx, by] = llevar(yo, aca.x, aca.z); yo.style.transform += ` rotate(${Math.atan2(ax - bx, by - ay).toFixed(3)}rad)`;
    if (ficha && !ficha.lugar) llevar(punto, ficha.x, ficha.z); else punto.hidden = true;
    const puestos: [number, number, number, number][] = [], libre = (a: [number, number, number, number]) => !puestos.some((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
    const orden = marcas.map((_, i) => i); if (elegido >= 0) { orden.splice(elegido, 1); orden.unshift(elegido); }
    const vivos: number[] = [];
    for (const i of orden) {
      const m = marcas[i]; v.copy(m.p).project(camara); m.sx = (v.x + 1) / 2 * ancho; m.sy = (1 - v.y) / 2 * alto; m.grupo = [i];
      m.vive = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.1 && !tapado(m.p); if (!m.vive) continue;
      const cerca = vivos.find((k) => k !== elegido && Math.abs(marcas[k].sx - m.sx) < 36 && Math.abs(marcas[k].sy - m.sy) < 42); if (cerca !== undefined) { marcas[cerca].grupo.push(i); m.vive = false; } else vivos.push(i);
    }
    for (const m of marcas) { m.b.hidden = !m.vive; if (m.vive) { m.b.style.transform = `translate(${m.sx.toFixed(1)}px,${m.sy.toFixed(1)}px)`; puestos.push([m.sx - 19, m.sy - 46, m.sx + 19, m.sy + 2]); } }
    for (const i of vivos) {
      const m = marcas[i], w = m.nombre.length * 3.8 + 4, caja: [number, number, number, number] = [m.sx - w, m.sy + 2, m.sx + w, m.sy + 20], solo = m.grupo.length === 1 && libre(caja); if (solo) puestos.push(caja);
      m.b.classList.toggle('solo', solo); m.b.classList.toggle('va', i === elegido); m.b.querySelector('b')!.textContent = m.grupo.length > 1 ? String(m.grupo.length) : ''; m.b.querySelector('em')!.textContent = m.grupo.length > 1 ? `${m.nombre} y ${m.grupo.length - 1} más` : m.nombre;
    }
    for (const q of nombres) {
      v.copy(q.p).project(camara); const x = (v.x + 1) / 2 * ancho, y = (1 - v.y) / 2 * alto, caja: [number, number, number, number] = [x - q.w / 2 - 6, y - 13, x + q.w / 2 + 6, y + 13], lejos = Math.hypot(q.p.x - 200, q.p.z) > 8200;
      const si = !lejos && v.z < 1 && caja[0] > 0 && caja[2] < ancho && y > 70 && y < alto - 40 && (q.clase !== 'barrio' || es.d < 5200) && libre(caja) && !tapado(q.p); q.e.style.opacity = si ? '1' : '0'; if (si) { puestos.push(caja); q.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; }
    }
  };

  // ---------- estilos
  const poner = (e: string) => { caja.dataset.mapa = e; u.estilo.value = e === 'tinta' ? 1 : 0; for (const q of nubes) q.visible = e !== 'tinta'; caja.querySelectorAll<HTMLElement>('[data-e]').forEach((b) => (b.ariaPressed = String(b.dataset.e === e))); try { localStorage.setItem(GUARDADO, e); } catch { /* da igual */ } sucio = true; };
  caja.querySelectorAll<HTMLElement>('[data-e]').forEach((b) => (b.onclick = () => poner(b.dataset.e!)));
  let guardado = 'skyrim'; try { guardado = localStorage.getItem(GUARDADO) ?? guardado; } catch { /* da igual */ } poner(guardado);

  let antes = performance.now(); const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vuelta = (ahora: number) => {
    const dt = Math.min(0.1, (ahora - antes) / 1000); antes = ahora; const si = (...k: string[]) => +k.some((q) => teclas.has(q)), paso = dt * 700;
    const kx = si('ArrowLeft', 'KeyA') - si('ArrowRight', 'KeyD'), ky = si('ArrowUp', 'KeyW') - si('ArrowDown', 'KeyS'); if (kx || ky) correr(kx * paso, ky * paso); va.g += (si('KeyE') - si('KeyQ')) * dt * 1.2;
    const k = quieto ? 1 : 1 - Math.exp(-dt * 6); let mueve = 0; for (const q of ['x', 'z', 'd', 'g'] as const) { const d = va[q] - es[q]; mueve = Math.max(mueve, Math.abs(d) / (q === 'g' ? 0.001 : es.d * 0.0004)); es[q] += d * k; }
    if (mueve > 1 || sucio) { encuadrar(); ubicar(); sucio = false; } else if (u.estilo.value) return; // el dibujado, quieto, no gasta
    if (!quieto) u.hora.value += dt;
    render.setRenderTarget(blanco); render.setClearColor(0xaebbc4); render.render(escena, camara); render.setRenderTarget(null); render.render(final, plana);
  };
  return {
    /** `giro`: el del jugador (0 mira al norte). */
    abrir(x, z, giro) {
      Object.assign(aca, { x, z, giro }); teclas.clear(); dedos.clear(); elegir(-1); medir(); L.focus(); Object.assign(va, { x, z, d: 2600 }); tope(); Object.assign(es, va, quieto ? {} : { d: 4200, g: va.g + 0.25 }); antes = performance.now(); render.setAnimationLoop(vuelta);
    },
    cerrar() { render.setAnimationLoop(null); },
    /** Devuelve toda la memoria. Después de esto hace falta un lienzo nuevo. */
    soltar() {
      fin.abort(); render.setAnimationLoop(null); escena.traverse((q) => { if (q instanceof T.Mesh) { q.geometry.dispose(); (q.material as T.Material).dispose(); } }); for (const t of [satelite, todo.t, pueblo.t]) t.dispose(); foto.close(); blanco.dispose(); render.dispose(); render.forceContextLoss();
      $('mMarcas').replaceChildren(); $('mNombres').replaceChildren(); L.replaceWith(L.cloneNode());
    },
  };
}
