// La presentación de Tiniebla Studio, que de paso es la pantalla de precarga (está en index.html para que se vea
// antes de que llegue nada). Se va cuando la primera vista está lista, pero nunca antes de que se llegue a ver.
const MINIMO = 2600; // ms desde que se abrió la página
let cerrando = false;

export function avanceIntro(p: number, que: string) {
  const i = document.getElementById('intro'); if (!i || cerrando) return;
  i.querySelector<HTMLElement>('.i-barra i')!.style.width = `${(p * 100).toFixed(1)}%`;
  i.querySelector('.i-que')!.textContent = `${que}…`;
}

/** `ya`: sin esperar, porque hay un error que mostrar. */
export function cerrarIntro(ya = false) {
  const i = document.getElementById('intro'); if (!i || (cerrando && !ya)) return;
  cerrando = true;
  const sacar = () => {
    i.classList.add('irse'); document.getElementById('portada')!.inert = false;
    document.querySelector<HTMLElement>('#elegir .propuesto')?.focus({ preventScroll: true });
    setTimeout(() => i.remove(), 700);
  };
  if (ya) return sacar();
  i.querySelector<HTMLElement>('.i-barra i')!.style.width = '100%';
  setTimeout(sacar, Math.max(250, MINIMO - performance.now()));
}
