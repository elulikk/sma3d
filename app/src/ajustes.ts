/**
 * Ajustes gráficos: valores, preajustes y guardado. No sabe nada de three.js ni de la página.
 * Para sumar uno: agregarlo a `Valores`, a los preajustes y a `CONTROLES`, y que el módulo que lo usa llame a `ajustes.registrar(clave, fn)`.
 * Hasta que alguien lo registra, el panel no lo muestra.
 */
export interface Valores {
  /** Parte de los píxeles de la pantalla que se dibujan, 0 a 1. */ resolucion: number;
  /** Bordes suavizados. Se aplica al cargar la página. */ suavizado: boolean;
  /** Calidad general de la iluminación. */ calidadRender: 'baja' | 'media' | 'alta' | 'maxima';
  /** Lado del mapa de sombras en píxeles, 0 = apagadas. */ sombras: number;
  /** Metros a la redonda con sombras. */ alcanceSombras: number;
  /** Metros con edificios completos. */ edificios: number;
  /** Volúmenes de los edificios que están más allá, y las casas simples de fuera del centro. */ edificiosLejanos: boolean;
  /** Ventanas, puertas y textura en las casas simples. */ detalleCasas: boolean;
  /** Alcance de los árboles: 0 = sin árboles, 1 = lo normal. Mueve juntas las tres distancias de abajo. */ arboles: number;
  /** Metros hasta donde va cada árbol con todo su detalle. */ arbolesCerca: number;
  /** Metros hasta donde va su modelo simple. */ arbolesMedia: number;
  /** Metros hasta donde van las copas del monte. */ arbolesLejos: number;
  /** Más allá del modelo simple, una foto de cada árbol antes de pasar a la copa lejana (arbolesFoto.ts). */ arbolesFotos: boolean;
  /** Con ramas y hojas; si no, los de formas simples. */ arbolesRealistas: boolean;
  /** Copas de los cerros, más allá de los modelos. */ bosqueLejano: boolean;
  /** Las copas lejanas en varios gajos: el triple de triángulos. */ arbolesUltra: boolean;
  /** Árboles, matas y pasto alto a los lados de los arroyos. */ orillas: boolean;
  /** Las moles de piedra de la montaña (riscos.ts). */ riscos: boolean;
  /** Cantidad de arbustos, 0 a 1. */ arbustos: number;
  /** Cantidad de pasto, 0 a 1. */ pasto: number;
  /** Fuerza del viento: 0 = nada se mueve, 1 = lo normal. */ viento: number;
  /** Lluvia, nubes bajas y piso mojado: 0 = siempre despejado, 1 = lo básico, 2 = con reflejos y charcos. */ efectosClima: number;
  /** Luz según la hora: 0 = siempre la fija, 1 = los cerros tapan el sol para todo a la vez, 2 = cada lugar con su sombra y ventanas prendidas. */ efectosHora: number;
  /** Alguna bandada de vez en cuando. */ pajaros: boolean;
  /** Relieve en paredes y pisos (mapas de normales), y muros y techos con foto. */ relieve: boolean;
  /** Caminos que cortan la ladera, con calzada plana y talud (caminos.ts). */ caminos: boolean;
  /** Personaje y cámara exterior al volar. */ vueloTerceraPersona: boolean;
  /** Caminando, se ve a la persona desde atrás (camaraPie.ts). */ camaraPie: boolean;
  /** Fuego con halo y estela en manos y botas; si no, un cono liso. */ propulsores: boolean;
  /** Gotas y estela al volar al ras del lago. */ salpicaduras: boolean;
  /** Banderines de colores de los puestos de feria. */ banderines: boolean;
  /** Postes con cables, faroles, canteros, tachos y paradas de herramientas/10_calle.py (calle.ts). */ calle: boolean;
  /** Líneas pintadas de las rutas (rutas.ts): 0 = no, 1 = lisas, 2 = gastadas de cerca. */ lineasRuta: number;
  /** Alambrado de campo a los costados de las rutas. */ alambrados: boolean;
  /** Agua del lago y los arroyos. */ agua: 'baja' | 'alta';
  /** Reflejos en vidrios y agua. */ reflejos: boolean;
  /** Sombra suave en rincones y encuentros. */ oclusion: boolean;
  /** Resplandor de lo muy claro. */ brillo: boolean;
  /** Bruma a lo lejos. */ bruma: boolean;
  /** Nubes en el cielo. */ nubes: boolean;
  /** Las sombras de las nubes pasando por los cerros y el pueblo. */ sombrasNubes: boolean;
  /** Niebla en el valle a la mañana. */ niebla: boolean;
  /** Humo de las chimeneas. */ humo: boolean;
  /** Ventanas y focos de calle que de noche se ven de lejos. */ lucesLejanas: boolean;
  /** Autos andando por las calles, vistos de lejos. */ autosLejanos: boolean;
  /** Qué tiempo hace. */ clima: 'despejado' | 'nublado' | 'lluvia' | 'cambiante';
  /** De dónde sale la hora. */ modoHora: 'fija' | 'mano' | 'real' | 'acelerado';
  /** 0 a 24. */ horaDelDia: number;
  /** 1 a 12: cambia el recorrido del sol. */ mes: number;
  /** Minutos que dura un día acelerado. */ duraDia: number; /** Cuánto espeja el lago, de 0 a 1. */ espejoLago: number;
  /** Campo visual vertical, en grados: volando. */ campo: number;
  /** El de caminar, más cerrado: con uno amplio, casas y árboles se achican. */ campoPie: number;
  /** Volando rápido, el campo visual se abre. */ campoVelocidad: boolean;
  /** Volar sin velocidad máxima (tecla V). */ velocidadLibre: boolean;
  /** Estampido al romper la barrera del sonido. */ sonidoVuelo: boolean;
  /** Motor, gomas y golpes. */ sonidoAuto: boolean;
  /** Volumen de los sonidos del lugar, 0 a 1 (ambienteSonido.ts). */ sonidoAmbiente: number;
  /** Volumen del metal de la parca, 0 a 1 (tormenta.ts). */ musicaParca: number;
  /** Cerros y volcanes de más allá del mapa. */ cordillera: boolean;
  /** Nombres de cerros y barrios. */ nombres: boolean;
  /** Contador de cuadros por segundo. */ cuadros: boolean;
}
export type Clave = keyof Valores;
export type Preajuste = 'papa' | 'baja' | 'media' | 'alta' | 'ultra' | 'superultra' | 'automatica' | 'propia';
type Calidad = Omit<Valores, 'clima' | 'modoHora' | 'horaDelDia' | 'mes' | 'duraDia' | 'espejoLago' | 'campo' | 'campoPie' | 'campoVelocidad' | 'velocidadLibre' | 'sonidoVuelo' | 'sonidoAuto' | 'sonidoAmbiente' | 'musicaParca' | 'camaraPie' | 'cordillera' | 'nombres' | 'cuadros'>;

type Distancias = Pick<Valores, 'arbolesCerca' | 'arbolesMedia' | 'arbolesLejos'>;
/** Las distancias que van con un alcance general. Sin árboles no importan: quedan en lo más chico. */
export const distanciasArboles = (k: number): Distancias => ({ arbolesCerca: Math.max(8, Math.round(80 * k)), arbolesMedia: Math.max(18, Math.round(180 * k)), arbolesLejos: Math.max(220, Math.round(2200 * k)) });

const PREAJUSTES: Record<'papa' | 'baja' | 'media' | 'alta' | 'ultra' | 'superultra', Omit<Calidad, keyof Distancias>> = {
  papa: { // todo lo que se puede apagar, apagado
    resolucion: 0.5, suavizado: false, calidadRender: 'baja', sombras: 0, alcanceSombras: 80, relieve: false, caminos: false, vueloTerceraPersona: false, propulsores: false, salpicaduras: false, agua: 'baja', reflejos: false, oclusion: false, brillo: false, bruma: false, nubes: false, sombrasNubes: false, niebla: false, humo: false, lucesLejanas: false, autosLejanos: false,
    edificios: 120, edificiosLejanos: false, detalleCasas: false, arboles: 0, arbolesFotos: false, arbolesRealistas: false, arbolesUltra: false, bosqueLejano: false, orillas: false, riscos: false, arbustos: 0, pasto: 0, viento: 0, efectosClima: 0, efectosHora: 0, pajaros: false, banderines: false, calle: false, lineasRuta: 1, alambrados: false,
  },
  baja: {
    resolucion: 0.65, suavizado: true, calidadRender: 'baja', sombras: 0, alcanceSombras: 120, relieve: false, caminos: true, vueloTerceraPersona: true, propulsores: false, salpicaduras: false, agua: 'baja', reflejos: false, oclusion: false, brillo: false, bruma: true, nubes: true, sombrasNubes: true, niebla: true, humo: true, lucesLejanas: true, autosLejanos: true,
    edificios: 160, edificiosLejanos: true, detalleCasas: false, arboles: 0.4, arbolesFotos: true, arbolesRealistas: false, arbolesUltra: false, bosqueLejano: true, orillas: true, riscos: true, arbustos: 0.4, pasto: 0, viento: 0.7, efectosClima: 1, efectosHora: 1, pajaros: true, banderines: true, calle: true, lineasRuta: 1, alambrados: true,
  },
  media: {
    resolucion: 0.85, suavizado: true, calidadRender: 'media', sombras: 2048, alcanceSombras: 200, relieve: true, caminos: true, vueloTerceraPersona: true, propulsores: true, salpicaduras: true, agua: 'alta', reflejos: true, oclusion: true, brillo: true, bruma: true, nubes: true, sombrasNubes: true, niebla: true, humo: true, lucesLejanas: true, autosLejanos: true,
    edificios: 240, edificiosLejanos: true, detalleCasas: true, arboles: 0.6, arbolesFotos: true, arbolesRealistas: true, arbolesUltra: false, bosqueLejano: true, orillas: true, riscos: true, arbustos: 0.5, pasto: 0.5, viento: 1, efectosClima: 2, efectosHora: 2, pajaros: true, banderines: true, calle: true, lineasRuta: 2, alambrados: true,
  },
  alta: {
    resolucion: 1, suavizado: true, calidadRender: 'alta', sombras: 4096, alcanceSombras: 260, relieve: true, caminos: true, vueloTerceraPersona: true, propulsores: true, salpicaduras: true, agua: 'alta', reflejos: true, oclusion: true, brillo: true, bruma: true, nubes: true, sombrasNubes: true, niebla: true, humo: true, lucesLejanas: true, autosLejanos: true,
    edificios: 360, edificiosLejanos: true, detalleCasas: true, arboles: 1, arbolesFotos: true, arbolesRealistas: true, arbolesUltra: false, bosqueLejano: true, orillas: true, riscos: true, arbustos: 1, pasto: 1, viento: 1, efectosClima: 2, efectosHora: 2, pajaros: true, banderines: true, calle: true, lineasRuta: 2, alambrados: true,
  },
  ultra: {
    resolucion: 1, suavizado: true, calidadRender: 'alta', sombras: 4096, alcanceSombras: 260, relieve: true, caminos: true, vueloTerceraPersona: true, propulsores: true, salpicaduras: true, agua: 'alta', reflejos: true, oclusion: true, brillo: true, bruma: true, nubes: true, sombrasNubes: true, niebla: true, humo: true, lucesLejanas: true, autosLejanos: true,
    edificios: 360, edificiosLejanos: true, detalleCasas: true, arboles: 1.2, arbolesFotos: true, arbolesRealistas: true, arbolesUltra: true, bosqueLejano: true, orillas: true, riscos: true, arbustos: 1, pasto: 1, viento: 1, efectosClima: 2, efectosHora: 2, pajaros: true, banderines: true, calle: true, lineasRuta: 2, alambrados: true,
  },
  superultra: { // lo pesado va acá, sin cargarles nada a los demás
    resolucion: 1, suavizado: true, calidadRender: 'maxima', sombras: 4096, alcanceSombras: 260, relieve: true, caminos: true, vueloTerceraPersona: true, propulsores: true, salpicaduras: true, agua: 'alta', reflejos: true, oclusion: true, brillo: true, bruma: true, nubes: true, sombrasNubes: true, niebla: true, humo: true, lucesLejanas: true, autosLejanos: true,
    edificios: 480, edificiosLejanos: true, detalleCasas: true, arboles: 1.6, arbolesFotos: true, arbolesRealistas: true, arbolesUltra: true, bosqueLejano: true, orillas: true, riscos: true, arbustos: 1, pasto: 1, viento: 1, efectosClima: 2, efectosHora: 2, pajaros: true, banderines: true, calle: true, lineasRuta: 2, alambrados: true,
  },
};
const PERSONALES = { clima: 'despejado' as const, modoHora: 'fija' as const, horaDelDia: 18, mes: 12, duraDia: 10, espejoLago: 0.55, campo: 68, campoPie: 54, campoVelocidad: true, velocidadLibre: false, sonidoVuelo: true, sonidoAuto: true, musicaParca: 0.6, sonidoAmbiente: 0.5, camaraPie: true, cordillera: true, nombres: true, cuadros: false };

/** Lo que fija cada preajuste. En automática la resolución es la de partida: después la maneja el `Regulador`. */
export const calidadDe = (p: Exclude<Preajuste, 'propia'>, tactil: boolean, calma = false): Calidad => {
  const b = base(p, tactil), c = { ...b, ...distanciasArboles(b.arboles) }; return calma ? { ...c, viento: Math.min(c.viento, 0.2), pajaros: false } : c; // el sistema pide menos movimiento
};
const base = (p: Exclude<Preajuste, 'propia'>, tactil: boolean): Omit<Calidad, keyof Distancias> =>
  p !== 'automatica' ? { ...PREAJUSTES[p] }
    : tactil ? { ...PREAJUSTES.media, resolucion: 1, calidadRender: 'baja', reflejos: false, oclusion: false, brillo: false, efectosClima: 1, efectosHora: 1 } // en el teléfono, la luz liviana
      : { ...PREAJUSTES.alta, resolucion: 1, calidadRender: 'media' };

export type Control = { clave: Clave; grupo: string; nombre: string; ayuda?: string } & (
  | { tipo: 'opciones'; opciones: [valor: string | number, nombre: string][] }
  | { tipo: 'rango'; min: number; max: number; paso: number; decir: (v: number) => string }
  | { tipo: 'si' });
const metros = (v: number) => (v ? `${Math.round(v)} m` : 'No'), porciento = (v: number) => (v ? `${Math.round(v * 100)} %` : 'No');
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const CONTROLES: Control[] = [
  { clave: 'resolucion', grupo: 'Imagen', nombre: 'Resolución', ayuda: 'Lo que más alivia a la placa de video', tipo: 'rango', min: 0.3, max: 1, paso: 0.05, decir: porciento },
  { clave: 'calidadRender', grupo: 'Imagen', nombre: 'Iluminación', tipo: 'opciones', opciones: [['baja', 'Simple'], ['media', 'Media'], ['alta', 'Completa'], ['maxima', 'Realista']] },
  { clave: 'suavizado', grupo: 'Imagen', nombre: 'Bordes suavizados', ayuda: 'Cambia al recargar la página', tipo: 'si' },
  { clave: 'sombras', grupo: 'Efectos', nombre: 'Sombras', tipo: 'opciones', opciones: [[0, 'No'], [1024, 'Suaves'], [2048, 'Medias'], [4096, 'Nítidas']] },
  { clave: 'alcanceSombras', grupo: 'Efectos', nombre: 'Alcance de las sombras', ayuda: 'Más lejos, menos nítidas', tipo: 'rango', min: 80, max: 400, paso: 20, decir: metros },
  { clave: 'agua', grupo: 'Efectos', nombre: 'Agua', tipo: 'opciones', opciones: [['baja', 'Simple'], ['alta', 'Con ondas']] },
  { clave: 'relieve', grupo: 'Efectos', nombre: 'Relieve en paredes y pisos', ayuda: 'Y muros y techos con foto', tipo: 'si' },
  { clave: 'caminos', grupo: 'Paisaje', nombre: 'Caminos de montaña', ayuda: 'Cortan la ladera, con talud de tierra; si no, van pintados', tipo: 'si' },
  { clave: 'camaraPie', grupo: 'A pie', nombre: 'Tercera persona', ayuda: 'Ver a la persona desde atrás. También con la tecla E', tipo: 'si' },
  { clave: 'vueloTerceraPersona', grupo: 'Vuelo', nombre: 'Personaje y cámara exterior', ayuda: 'Seguí al traje de vuelo desde atrás', tipo: 'si' },
  { clave: 'salpicaduras', grupo: 'Vuelo', nombre: 'Salpicaduras en el lago', ayuda: 'Al volar al ras del agua', tipo: 'si' },
  { clave: 'propulsores', grupo: 'Vuelo', nombre: 'Propulsores con halo y estela', ayuda: 'Si no, una llama simple', tipo: 'si' },
  { clave: 'campoVelocidad', grupo: 'Vuelo', nombre: 'Abrir el campo visual al ir rápido', ayuda: 'Apagalo si te marea', tipo: 'si' },
  { clave: 'velocidadLibre', grupo: 'Vuelo', nombre: 'Sin velocidad máxima', ayuda: 'Ni por la altura ni por los edificios. Tecla V', tipo: 'si' },
  { clave: 'sonidoAuto', grupo: 'Auto', nombre: 'Sonido de los motores', ayuda: 'Auto (motor, gomas y golpes) y lancha', tipo: 'si' },
  { clave: 'sonidoVuelo', grupo: 'Vuelo', nombre: 'Estampido', ayuda: 'El trueno al romper la barrera del sonido', tipo: 'si' },
  { clave: 'cordillera', grupo: 'Paisaje', nombre: 'Cordillera a lo lejos', ayuda: 'El Lanín y los cerros de más allá del mapa', tipo: 'si' },
  { clave: 'reflejos', grupo: 'Efectos', nombre: 'Reflejos', tipo: 'si' },
  { clave: 'espejoLago', grupo: 'Efectos', nombre: 'Reflejo del lago', ayuda: 'Cuánto espeja los cerros y el cielo', tipo: 'rango', min: 0.1, max: 1, paso: 0.05, decir: porciento },
  { clave: 'oclusion', grupo: 'Efectos', nombre: 'Sombra en los rincones', tipo: 'si' },
  { clave: 'brillo', grupo: 'Efectos', nombre: 'Resplandor', tipo: 'si' },
  { clave: 'bruma', grupo: 'Efectos', nombre: 'Bruma a lo lejos', tipo: 'si' },
  { clave: 'nubes', grupo: 'Efectos', nombre: 'Nubes', tipo: 'si' },
  { clave: 'sombrasNubes', grupo: 'Efectos', nombre: 'Sombras de las nubes', ayuda: 'Pasan por los cerros y el pueblo', tipo: 'si' },
  { clave: 'niebla', grupo: 'Ambiente', nombre: 'Niebla de la mañana', ayuda: 'En el valle y el lago, cuando la hora se mueve', tipo: 'si' },
  { clave: 'humo', grupo: 'Paisaje', nombre: 'Humo de las chimeneas', tipo: 'si' },
  { clave: 'lucesLejanas', grupo: 'Paisaje', nombre: 'Luces de noche a lo lejos', ayuda: 'Ventanas y focos de las calles', tipo: 'si' },
  { clave: 'autosLejanos', grupo: 'Paisaje', nombre: 'Autos a lo lejos', ayuda: 'Van por las calles; de cerca no aparecen', tipo: 'si' },
  { clave: 'edificios', grupo: 'Paisaje', nombre: 'Edificios con detalle', ayuda: 'Hasta qué distancia', tipo: 'rango', min: 120, max: 600, paso: 20, decir: metros },
  { clave: 'edificiosLejanos', grupo: 'Paisaje', nombre: 'Edificios lejanos', ayuda: 'Volúmenes a la distancia y casas simples de los barrios', tipo: 'si' },
  { clave: 'detalleCasas', grupo: 'Paisaje', nombre: 'Ventanas y texturas en los barrios', ayuda: 'En las casas simples', tipo: 'si' },
  { clave: 'arboles', grupo: 'Paisaje', nombre: 'Árboles', ayuda: 'Alcance general: mueve las tres distancias juntas. En «No», no se baja ninguno', tipo: 'rango', min: 0, max: 1.6, paso: 0.1, decir: porciento },
  { clave: 'arbolesCerca', grupo: 'Paisaje', nombre: 'Árboles: todo el detalle hasta', ayuda: 'Lo que más pesa', tipo: 'rango', min: 8, max: 200, paso: 8, decir: metros },
  { clave: 'arbolesMedia', grupo: 'Paisaje', nombre: 'Árboles: modelo simple hasta', tipo: 'rango', min: 18, max: 630, paso: 18, decir: metros },
  { clave: 'arbolesFotos', grupo: 'Paisaje', nombre: 'Árboles: fotos a lo lejos', ayuda: 'Después del modelo, una foto de cada árbol hasta el triple de distancia: casi no se ve el cambio', tipo: 'si' },
  { clave: 'arbolesLejos', grupo: 'Paisaje', nombre: 'Árboles: copas del monte hasta', tipo: 'rango', min: 220, max: 4400, paso: 220, decir: metros },
  { clave: 'arbolesRealistas', grupo: 'Paisaje', nombre: 'Árboles y arbustos realistas', ayuda: 'Con ramas y hojas; si no, de formas simples', tipo: 'si' },
  { clave: 'riscos', grupo: 'Paisaje', nombre: 'Riscos', ayuda: 'Paredones, moles y piedras grandes en la montaña', tipo: 'si' },
  { clave: 'orillas', grupo: 'Paisaje', nombre: 'Orillas frondosas', ayuda: 'Árboles, matas y pasto alto junto a los arroyos', tipo: 'si' },
  { clave: 'arbolesUltra', grupo: 'Paisaje', nombre: 'Bosque lejano en detalle', ayuda: 'Copas con ramas salientes, también de lejos; para placas de video potentes', tipo: 'si' },
  { clave: 'bosqueLejano', grupo: 'Paisaje', nombre: 'Bosque lejano', ayuda: 'El monte tupido de los cerros', tipo: 'si' },
  { clave: 'arbustos', grupo: 'Paisaje', nombre: 'Arbustos, yuyos y piedras', tipo: 'rango', min: 0, max: 1, paso: 0.1, decir: porciento },
  { clave: 'pasto', grupo: 'Paisaje', nombre: 'Pasto', tipo: 'rango', min: 0, max: 1, paso: 0.1, decir: porciento },
  { clave: 'banderines', grupo: 'Paisaje', nombre: 'Banderines de la feria', tipo: 'si' },
  { clave: 'calle', grupo: 'Paisaje', nombre: 'Postes, cables y cosas de la calle', ayuda: 'También faroles, canteros, tachos y paradas', tipo: 'si' },
  { clave: 'lineasRuta', grupo: 'Paisaje', nombre: 'Líneas de las rutas', ayuda: 'Fuera del pueblo y los barrios', tipo: 'opciones', opciones: [[1, 'Simples'], [2, 'Gastadas'], [0, 'No']] },
  { clave: 'alambrados', grupo: 'Paisaje', nombre: 'Alambrados de las rutas', ayuda: 'En campo abierto', tipo: 'si' },
  { clave: 'clima', grupo: 'Ambiente', nombre: 'Clima', ayuda: 'Cambiante pasa de uno a otro cada varios minutos', tipo: 'opciones', opciones: [['despejado', 'Despejado'], ['nublado', 'Nublado'], ['lluvia', 'Lluvia'], ['cambiante', 'Cambiante']] },
  { clave: 'efectosClima', grupo: 'Ambiente', nombre: 'Efectos del clima', ayuda: 'Completos: piso que refleja y charcos. En «No» queda siempre despejado', tipo: 'opciones', opciones: [[0, 'No'], [1, 'Simples'], [2, 'Completos']] },
  { clave: 'viento', grupo: 'Ambiente', nombre: 'Viento', ayuda: 'En árboles, arbustos, pasto y lago', tipo: 'rango', min: 0, max: 2, paso: 0.1, decir: porciento },
  { clave: 'sonidoAmbiente', grupo: 'Ambiente', nombre: 'Sonido ambiente', ayuda: 'Pájaros, grillos, viento, agua, lluvia y el centro. En «No», silencio', tipo: 'rango', min: 0, max: 1, paso: 0.05, decir: porciento },
  { clave: 'musicaParca', grupo: 'Ambiente', nombre: 'Música de la parca', ayuda: 'Metal mientras volás como la parca', tipo: 'rango', min: 0, max: 1, paso: 0.05, decir: porciento },
  { clave: 'pajaros', grupo: 'Ambiente', nombre: 'Pájaros', ayuda: 'Pocos y de vez en cuando; con lluvia, casi ninguno', tipo: 'si' },
  { clave: 'modoHora', grupo: 'Hora', nombre: 'Hora del día', ayuda: 'Real: la de San Martín ahora. «Fija» es la tarde de siempre', tipo: 'opciones', opciones: [['fija', 'Fija'], ['mano', 'A mano'], ['real', 'Real'], ['acelerado', 'Acelerada']] },
  { clave: 'horaDelDia', grupo: 'Hora', nombre: 'Elegir la hora', tipo: 'rango', min: 0, max: 24, paso: 0.25, decir: (v) => `${Math.floor(v) % 24}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}` },
  { clave: 'mes', grupo: 'Hora', nombre: 'Mes', ayuda: 'Día 21. Cambia el recorrido del sol; el paisaje sigue siendo de verano', tipo: 'rango', min: 1, max: 12, paso: 1, decir: (v) => MESES[v - 1] },
  { clave: 'duraDia', grupo: 'Hora', nombre: 'Un día acelerado dura', tipo: 'opciones', opciones: [[5, '5 min'], [10, '10 min'], [30, '30 min'], [60, '1 hora']] },
  { clave: 'efectosHora', grupo: 'Hora', nombre: 'Sombra de los cerros', ayuda: 'Por lugar: la línea de sombra cruza el pueblo. En «No», la hora queda fija', tipo: 'opciones', opciones: [[0, 'No'], [1, 'Pareja'], [2, 'Por lugar']] },
  { clave: 'campoPie', grupo: 'Pantalla', nombre: 'Campo visual al caminar', ayuda: 'Más chico, todo se siente más alto y cercano', tipo: 'rango', min: 40, max: 95, paso: 1, decir: (v) => `${v}°` },
  { clave: 'campo', grupo: 'Pantalla', nombre: 'Campo visual al volar', tipo: 'rango', min: 50, max: 95, paso: 1, decir: (v) => `${v}°` },
  { clave: 'nombres', grupo: 'Pantalla', nombre: 'Nombres de cerros y barrios', tipo: 'si' },
  { clave: 'cuadros', grupo: 'Pantalla', nombre: 'Contador de cuadros', tipo: 'si' },
];

/** El valor si sirve para ese control (los números, dentro de los límites); si no, undefined. */
export function limpio(c: Control, v: unknown): Valores[Clave] | undefined {
  if (c.tipo === 'si') return typeof v === 'boolean' ? v : undefined;
  if (c.tipo === 'opciones') return c.opciones.find(([o]) => o === v)?.[0] as Valores[Clave];
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(c.max, Math.max(c.min, v)) : undefined;
}

type Almacen = Pick<Storage, 'getItem' | 'setItem'>;
const GUARDADO = 'sma3d.ajustes';

export class Ajustes {
  preajuste: Preajuste = 'automatica';
  private v: Valores;
  private oyentes = new Set<(v: Readonly<Valores>, cambiadas: Clave[]) => void>();
  private registradas = new Set<Clave>();
  /** Avisa cuando un módulo registra una clave: el panel tiene un control más para mostrar. */
  alRegistrar: () => void = () => {};

  /** `almacen` puede faltar o fallar (navegación privada, cuota): se sigue igual, sin guardar. */
  constructor(private almacen: Almacen | undefined, private tactil: boolean, private calma = false) {
    if (tactil) this.preajuste = 'baja'; // el celular arranca liviano: va más fluido y no se calienta
    this.v = { ...calidadDe(tactil ? 'baja' : 'automatica', tactil, calma), ...PERSONALES, campoVelocidad: !calma };
    try {
      const g = JSON.parse(almacen?.getItem(GUARDADO) ?? 'null');
      if (!g || typeof g !== 'object') return;
      for (const c of CONTROLES) { const v = limpio(c, g.valores?.[c.clave]); if (v !== undefined) Object.assign(this.v, { [c.clave]: v }); }
      if (g.preajuste === 'propia') { // guardados de antes de las distancias sueltas: las que van con su alcance general
        this.preajuste = 'propia';
        for (const [k, v] of Object.entries(distanciasArboles(this.v.arboles))) if (g.valores?.[k] === undefined) Object.assign(this.v, { [k]: v });
      }
      else { // un preajuste vale por su nombre: si en otra versión cambian sus números, se toman los nuevos
        let p: Exclude<Preajuste, 'propia'> = (['papa', 'baja', 'media', 'alta', 'ultra', 'superultra'] as const).find((n) => n === g.preajuste) ?? 'automatica';
        if (tactil && p === 'automatica' && g.v !== 2) p = 'baja'; // guardados de antes: era el de fábrica, no una elección
        this.preajuste = p; Object.assign(this.v, calidadDe(p, tactil, calma));
      }
    } catch { /* guardado roto o sin permiso: quedan los de fábrica */ }
  }

  get valores(): Readonly<Valores> { return this.v; }

  /** Cambia un valor. Si es de calidad, el preajuste pasa a "propia". */
  poner<K extends Clave>(clave: K, valor: Valores[K]) {
    const v = limpio(CONTROLES.find((c) => c.clave === clave)!, valor) as Valores[K] | undefined;
    if (v === undefined || v === this.v[clave]) return;
    if (!(clave in PERSONALES)) this.preajuste = 'propia';
    const antes = this.v; this.v = { ...antes, [clave]: v, ...(clave === 'arboles' && v ? distanciasArboles(v as number) : {}) };
    this.avisar((Object.keys(this.v) as Clave[]).filter((k) => antes[k] !== this.v[k]));
  }
  elegir(p: Exclude<Preajuste, 'propia'>) {
    const antes = this.v; this.preajuste = p; this.v = { ...antes, ...calidadDe(p, this.tactil, this.calma) };
    this.avisar((Object.keys(this.v) as Clave[]).filter((k) => antes[k] !== this.v[k]));
  }

  /** Llama a `fn` después de cada cambio, con todos los valores y qué claves cambiaron. Devuelve cómo dejar de escuchar. */
  alCambiar(fn: (v: Readonly<Valores>, cambiadas: Clave[]) => void): () => void { this.oyentes.add(fn); return () => { this.oyentes.delete(fn); }; }

  /** Un módulo se hace cargo de una clave: recibe el valor ya mismo y cada vez que cambie, y el control aparece en el panel. */
  registrar<K extends Clave>(clave: K, fn: (valor: Valores[K]) => void): () => void {
    this.registradas.add(clave); fn(this.v[clave]); this.alRegistrar();
    return this.alCambiar((v, c) => { if (c.includes(clave)) fn(v[clave]); });
  }
  visibles(): Control[] { return CONTROLES.filter((c) => this.registradas.has(c.clave)); }

  private avisar(cambiadas: Clave[]) {
    try { this.almacen?.setItem(GUARDADO, JSON.stringify({ v: 2, preajuste: this.preajuste, valores: this.v })); } catch { /* no se pudo guardar: vale por esta vez */ }
    for (const fn of [...this.oyentes]) fn(this.v, cambiadas);
  }
}

const ESCALONES = [0.5, 0.6, 0.7, 0.85, 1];
const VENTANA = 1500, LENTO = 23, BIEN = 18.5; // ms: tanda que se mide junta; por encima se baja (menos de 43 cuadros), por debajo se puede subir
const ESPERA = 8000, ESPERA_MAX = 300000, ASIENTO = 400;

/**
 * Resolución automática. El navegador no dice cuánto margen queda, así que para subir hay que probar:
 * si una subida no se sostiene, la próxima prueba espera el doble. Entre BIEN y LENTO no se toca nada.
 * Si bajar no ayuda (el freno es el procesador, o el equipo está topeado a 30), vuelve adonde estaba y espera.
 */
export class Regulador {
  private i = ESCALONES.length - 1;
  private tanda: number[] = []; private suma = 0;
  private bien = 0; private espera = ESPERA; private desdeSubida = Infinity;
  private base: { i: number; ms: number } | null = null; private descanso = 0; private pausa = 60000; private asiento = ASIENTO;
  get escala() { return ESCALONES[this.i]; }

  /** Una vez por cuadro, con los ms desde el anterior. Devuelve true si cambió la escala. */
  cuadro(ms: number): boolean {
    if (ms > 250) { this.tanda = []; this.suma = 0; return false; } // pestaña tapada o un tirón de carga: no cuenta
    if (this.asiento > 0) { this.asiento -= ms; return false; } // justo después de un cambio
    this.tanda.push(ms); this.suma += ms; this.desdeSubida += ms; this.descanso -= ms;
    if (this.suma < VENTANA) return false;
    const m = this.tanda.sort((a, b) => a - b)[this.tanda.length >> 1], paso = this.suma, antes = this.i; this.tanda = []; this.suma = 0;
    if (m > LENTO) this.lento(m);
    else {
      this.base = null;
      if (m > BIEN) this.bien = 0;
      else if ((this.bien += paso) >= this.espera && this.i < ESCALONES.length - 1) { this.i++; this.bien = 0; this.desdeSubida = 0; }
    }
    if (this.i !== antes) this.asiento = ASIENTO;
    return this.i !== antes;
  }
  private lento(m: number) {
    this.bien = 0;
    if (this.descanso > 0) return;
    if (this.desdeSubida < 12000) { this.espera = Math.min(ESPERA_MAX, this.espera * 2); this.desdeSubida = Infinity; }
    this.base ??= { i: this.i, ms: m };
    if (this.base.i - this.i >= 2 || (this.i === 0 && this.base.i > 0)) {
      if (m > this.base.ms * 0.9) { this.i = this.base.i; this.base = null; this.descanso = this.pausa; this.pausa = Math.min(ESPERA_MAX, this.pausa * 2); return; }
      this.base = { i: this.i, ms: m };
    }
    if (this.i > 0) this.i--;
  }
}

const enNavegador = typeof window !== 'undefined';
const almacen = () => { try { return enNavegador ? window.localStorage : undefined; } catch { return undefined; } };
/** Los ajustes de la app, compartidos por todos los módulos. */
export const ajustes = new Ajustes(almacen(), enNavegador && matchMedia('(pointer:coarse)').matches, enNavegador && matchMedia('(prefers-reduced-motion: reduce)').matches);
