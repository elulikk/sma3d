// Actualizaciones estilo ERIK: mira cada 3 h si hay versión nueva, la baja entera sin cortar
// el uso y recién ahí recarga. Si algo falla, todo queda como estaba.
interface Publicada { version: string; cambios: { version: string; titulo: string; cambios: string[] }[]; archivos: string[] }

export function esMayor(a: string, b: string): boolean {
  const p = a.split('.').map(Number), q = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((p[i] || 0) !== (q[i] || 0)) return (p[i] || 0) > (q[i] || 0);
  return false;
}

export function vigilarVersiones(actual: string, boton: HTMLButtonElement, avisar: (t: string) => void, usa: (archivo: string) => boolean = () => true) {
  const linea = (t: string, chico: string) => {
    boton.textContent = t; const s = document.createElement('small'); s.textContent = chico; boton.append(s);
  };
  const mirar = async () => {
    try {
      const r = await fetch('./version.json', { cache: 'no-store' });
      if (!r.ok) return;
      const v: Publicada = await r.json();
      if (!esMayor(v.version, actual) || !boton.hidden) return;
      const novedad = () => linea('Actualizar SMA 3D', `Versión ${v.version}: ${v.cambios[0]?.cambios.join(' · ') ?? ''}`);
      novedad(); boton.hidden = false;
      boton.onclick = async () => {
        boton.disabled = true;
        try {
          const lista = v.archivos.filter(usa);
          for (let i = 0; i < lista.length; i++) {
            linea('Actualizando…', `${Math.round((i / lista.length) * 100)} %`);
            const a = await fetch(lista[i], { cache: 'reload' });
            if (!a.ok) throw new Error(lista[i]);
            await a.arrayBuffer();
          }
          location.reload();
        } catch {
          boton.disabled = false; novedad();
          avisar('No se pudo actualizar. Seguís en la versión de siempre; probá de nuevo más tarde.');
        }
      };
    } catch { /* sin conexión: se prueba en la próxima */ }
  };
  mirar(); setInterval(mirar, 3 * 3600e3);
}
