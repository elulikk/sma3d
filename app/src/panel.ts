import { ajustes, type Control, type Preajuste, type Valores } from './ajustes';

const crear = <K extends keyof HTMLElementTagNameMap>(tipo: K, clase = '', ...dentro: (Node | string)[]) => {
  const e = document.createElement(tipo); if (clase) e.className = clase; e.append(...dentro); return e;
};

const NOMBRES: [Exclude<Preajuste, 'propia'>, string][] = [['automatica', 'Automática'], ['papa', 'Potato'], ['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta'], ['ultra', 'Ultra'], ['superultra', 'Superultra']];
const EXPLICA: Record<Preajuste, string> = {
  automatica: 'Según tu equipo; la nitidez se ajusta sola',
  papa: 'Todo apagado, para que ande en cualquier cosa',
  baja: 'Sin sombras y menos distancia: cuida la batería',
  media: 'Sombras cercanas y distancia moderada',
  alta: 'Todo a la vista; pide una buena placa de video',
  ultra: 'Como Alta, con el monte lejano en detalle; para placas potentes',
  superultra: 'Lo más realista: luz que rebota, rayos de sol, brillo en los materiales y copas con hojas. Para placas muy potentes',
  propia: 'A tu medida: para volver, elegí una de arriba.',
};

/** Tira de opciones, una sola elegida. Son radios de verdad: andan con las flechas y con lector de pantalla. */
function tira<V extends string | number>(grupo: string, opciones: [V, string, string?][], alElegir: (v: V) => void) {
  const e = crear('div', 'tira'); e.setAttribute('role', 'radiogroup');
  const radios = opciones.map(([v, nombre, detalle]) => {
    const r = crear('input'); r.type = 'radio'; r.name = grupo; r.onchange = () => alElegir(v);
    const s = crear('span', '', nombre); if (detalle) s.append(crear('small', '', detalle));
    e.append(crear('label', '', r, s)); return r;
  });
  return { e, marcar: (v: unknown) => radios.forEach((r, i) => (r.checked = opciones[i][0] === v)) };
}

function fila(c: Control): { e: HTMLElement; poner: (v: Readonly<Valores>) => void } {
  const nombre = crear('span', 'nombre', c.nombre); nombre.id = `aj-${c.clave}`;
  if (c.ayuda) nombre.append(crear('small', '', c.ayuda));
  const cambiar = (v: unknown) => ajustes.poner(c.clave, v as never);
  if (c.tipo === 'opciones') {
    const t = tira(c.clave, c.opciones, cambiar); t.e.setAttribute('aria-labelledby', nombre.id);
    return { e: crear('div', 'fila', nombre, t.e), poner: (v) => t.marcar(v[c.clave]) };
  }
  const i = crear('input'); i.setAttribute('aria-labelledby', nombre.id);
  if (c.tipo === 'si') {
    i.type = 'checkbox'; i.className = 'llave'; i.setAttribute('role', 'switch'); i.onchange = () => cambiar(i.checked);
    return { e: crear('label', 'fila corta', nombre, i), poner: (v) => { i.checked = v[c.clave] as boolean; } };
  }
  const o = crear('output'); i.type = 'range'; Object.assign(i, { min: c.min, max: c.max, step: c.paso }); i.oninput = () => cambiar(+i.value);
  return {
    e: crear('div', 'fila rango', nombre, o, i),
    poner: (v) => {
      const n = v[c.clave] as number; i.value = String(n);
      o.textContent = c.clave === 'resolucion' && ajustes.preajuste === 'automatica' ? 'Se ajusta sola' : c.decir(n);
      i.setAttribute('aria-valuetext', o.textContent); i.style.setProperty('--p', `${((n - c.min) / (c.max - c.min)) * 100}%`);
      i.disabled = (c.clave === 'alcanceSombras' && !v.sombras) || (c.clave.startsWith('arboles') && !v.arboles);
    },
  };
}

/** Panel de ajustes: los preajustes, y un control por cada clave que algún módulo haya registrado, en grupos que arrancan plegados. */
export function crearPanel(lugar: HTMLElement) {
  const pre = tira('preajuste', NOMBRES.map(([p, n]): [typeof p, string, string] => [p, n, EXPLICA[p]]), (p) => ajustes.elegir(p)), explica = crear('p', 'explica'), cuerpo = crear('div');
  pre.e.classList.add('lista'); pre.e.setAttribute('aria-label', 'Calidad'); lugar.append(pre.e, explica, cuerpo);
  let filas: ReturnType<typeof fila>[] = [];
  const grupos = new Map<string, { e: HTMLDetailsElement; cuenta: HTMLElement }>(); // no se rehacen: si alguno está abierto, sigue abierto
  const poner = () => {
    pre.marcar(ajustes.preajuste); explica.textContent = ajustes.preajuste === 'propia' ? EXPLICA.propia : 'Abrí un grupo para cambiar algo a mano.';
    for (const f of filas) f.poner(ajustes.valores);
    for (const [g, { cuenta }] of grupos) {
      const n = g === 'Pantalla' || g === 'Hora' ? 0 : ajustes.visibles().filter((c) => c.grupo === g && !ajustes.valores[c.clave]).length;
      cuenta.textContent = n ? `${n} ${n > 1 ? 'apagados' : 'apagado'}` : '';
    }
  };
  const armar = () => {
    filas = []; for (const { e } of grupos.values()) e.replaceChildren(e.firstElementChild!);
    for (const c of ajustes.visibles()) {
      let g = grupos.get(c.grupo);
      if (!g) { const cuenta = crear('small'); grupos.set(c.grupo, g = { cuenta, e: crear('details', '', crear('summary', '', c.grupo, cuenta)) }); }
      cuerpo.append(g.e); const f = fila(c); filas.push(f); g.e.append(f.e);
    }
    poner();
  };
  ajustes.alCambiar(poner); ajustes.alRegistrar = armar; armar();
}

const VUELTA = 640; // píxeles que ocupan los 360° en la tira de la brújula (igual en estilo.css)

/** Brújula: el horizonte que se ve desde la plaza, que corre al girar. Devuelve la función que la pone en un rumbo. */
export function crearBrujula(lugar: HTMLElement) {
  const cinta = crear('div', 'cinta');
  for (let v = 0; v < 2; v++) ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'].forEach((n, i) => {
    const s = crear('span', n.length > 1 ? 'medio' : '', n); s.style.left = `${(v + i / 8) * VUELTA}px`; cinta.append(s);
  });
  lugar.append(cinta); let antes = NaN;
  return (rumbo: number) => {
    if (Math.abs(rumbo - antes) < 0.1) return;
    antes = rumbo; cinta.style.transform = `translateX(${-(rumbo / 360 + (rumbo < 90 ? 1 : 0)) * VUELTA}px)`; // la cinta arranca en el medio de la ventana
  };
}
