import { Pintor, type DatosCalles, type Hoja } from './calles';

// Pinta las máscaras de calles sin frenar la imagen. Con el procesador y no con la placa (`willReadFrequently`), que si no se traba igual
let pintor: Pintor;
onmessage = ({ data }: MessageEvent<{ datos?: DatosCalles; hoja?: Hoja; n?: number }>) => {
  if (data.datos) { pintor = new Pintor(data.datos); return; }
  const h = data.hoja!, lienzo = new OffscreenCanvas(h.px, h.px), c = lienzo.getContext('2d', { alpha: false, willReadFrequently: true })!;
  pintor.pintar(c, h); const i = lienzo.transferToImageBitmap();
  (postMessage as (m: unknown, t: Transferable[]) => void)({ n: data.n, i }, [i]);
};
