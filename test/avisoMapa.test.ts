import { afterEach, expect, it, vi } from 'vitest';
import { vigilarVersiones } from '../app/src/actualizar';

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
it('con la misma versión, avisa si el mapa cambió después de abrir', async () => {
  vi.useFakeTimers(); let ediciones = 'uno'; const recargar = vi.fn(), boton = { hidden: true, textContent: '', append() {}, onclick: null as null | (() => void) };
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ version: '1.0.0', ediciones, cambios: [], archivos: [] }) })); vi.stubGlobal('document', { createElement: () => ({}) }); vi.stubGlobal('location', { reload: recargar });
  vigilarVersiones('1.0.0', boton as unknown as HTMLButtonElement, () => {}, () => true, () => 'uno'); await vi.advanceTimersByTimeAsync(3 * 3600e3); expect(boton.hidden).toBe(true);
  ediciones = 'dos'; await vi.advanceTimersByTimeAsync(3 * 3600e3); expect(boton.hidden).toBe(false); boton.onclick!(); expect(recargar).toHaveBeenCalled();
});
