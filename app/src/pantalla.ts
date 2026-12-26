/** Pantalla completa. El iPhone no la permite desde una página: ahí se explica cómo agregarla al inicio. */
export function conectarPantalla(botones: HTMLElement[], avisar: (texto: string) => void) {
  // ya abierta desde la pantalla de inicio: no hay nada que ofrecer
  if (matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone) return;
  const raiz = document.documentElement;
  const alternar = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (raiz.requestFullscreen) void raiz.requestFullscreen({ navigationUI: 'hide' }).catch(() => avisar('El navegador no dejó pasar a pantalla completa'));
    else avisar('Para verla completa: Compartir → «Agregar a inicio», y abrila desde ese ícono');
  };
  for (const b of botones) { b.hidden = false; b.onclick = alternar; }
  document.addEventListener('fullscreenchange', () => botones.forEach((b) => b.setAttribute('aria-pressed', String(!!document.fullscreenElement))));
}
