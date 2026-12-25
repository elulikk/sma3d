import type { Ediciones } from '../app/src/ediciones';

const cuantos = (n: number, uno: string, varios: string) => (n ? [`${n} ${n === 1 ? uno : varios}`] : []);
/** Qué cambia en la web, en palabras. */
export function resumir(antes: Ediciones, ahora: Ediciones): string[] {
  const dif = <V>(a: Record<string, V>, b: Record<string, V>) => ({ nuevos: Object.keys(b).filter((k) => !(k in a)), otros: Object.keys(b).filter((k) => k in a && JSON.stringify(a[k]) !== JSON.stringify(b[k])), menos: Object.keys(a).filter((k) => !(k in b)) });
  const porId = <V extends { id: string }>(l: V[] = []) => Object.fromEntries(l.map((x) => [x.id, x])), cosas = porId(ahora.cosas), e = dif(antes.edificios, ahora.edificios), c = dif(porId(antes.cosas), cosas), q = dif(porId(antes.cercos), porId(ahora.cercos)), h = dif(porId(antes.casas), porId(ahora.casas)), v = dif(porId(antes.caminos), porId(ahora.caminos)), w = dif(porId(antes.pegados), porId(ahora.pegados));
  const son = (f: (x: Ediciones['cosas'][number]) => boolean) => c.nuevos.filter((k) => f(cosas[k])).length;
  return [...cuantos(w.nuevos.length, 'objeto nuevo en una pared', 'objetos nuevos en paredes'), ...cuantos(w.otros.length, 'objeto de pared cambiado', 'objetos de pared cambiados'), ...cuantos(v.nuevos.length, 'camino nuevo', 'caminos nuevos'), ...cuantos(v.otros.length, 'camino cambiado', 'caminos cambiados'), ...cuantos(h.nuevos.length, 'casa nueva', 'casas nuevas'), ...cuantos(h.otros.length, 'casa cambiada', 'casas cambiadas'), ...cuantos(e.nuevos.length + e.otros.length, 'edificio cambiado', 'edificios cambiados'), ...cuantos(son((x) => !x.de), 'árbol u objeto agregado', 'árboles u objetos agregados'), ...cuantos(son((x) => !!x.de && !!x.a) + c.otros.length, 'árbol u objeto movido o cambiado', 'árboles u objetos movidos o cambiados'),
    ...cuantos(son((x) => !x.a), 'árbol u objeto sacado', 'árboles u objetos sacados'), ...cuantos(q.nuevos.length, 'cerco nuevo', 'cercos nuevos'), ...cuantos(q.otros.length, 'cerco cambiado', 'cercos cambiados'),
    ...cuantos(e.menos.length + c.menos.length + q.menos.length + h.menos.length + v.menos.length + w.menos.length, 'cambio que hoy está en la web se saca', 'cambios que hoy están en la web se sacan')];
}
