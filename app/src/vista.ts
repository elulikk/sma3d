import { leerCoordenadas } from './geo';

/** Un punto de vista completo. rumbo: 0 = norte, 90 = este. inclinacion: positiva hacia arriba. ojo: metros sobre el piso. campo: ángulo vertical. */
export interface Vista { lat: number; lon: number; rumbo?: number; inclinacion?: number; ojo?: number; campo?: number }

const G = 180 / Math.PI, ROSA = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
export const aRumbo = (giro: number) => ((-giro * G) % 360 + 360) % 360;
export const aGiro = (rumbo: number) => -rumbo / G;
export const cardinal = (rumbo: number) => ROSA[Math.round(rumbo / 45) % 8];

export const textoVista = (v: Required<Vista>) =>
  `${v.lat.toFixed(6)}, ${v.lon.toFixed(6)} · rumbo ${v.rumbo.toFixed(1)}° ${cardinal(v.rumbo)} · inclinación ${v.inclinacion.toFixed(1)}° · ojo ${v.ojo.toFixed(1)} m · campo ${v.campo.toFixed(0)}°`;

/** Entiende lo que copia la app, coordenadas sueltas y enlaces largos de Google Maps o Street View (solo usa los números de la dirección). */
export function leerVista(s: string): Vista | null {
  const url = s.match(/@(-?\d+\.\d+),(-?\d+\.\d+)((?:,[\d.-]+[a-z])*)/);
  if (url) {
    const n = (letra: string) => { const m = url[3].match(new RegExp(`,(-?[\\d.]+)${letra}(?=,|$)`)); return m ? +m[1] : undefined; };
    const t = n('t');
    return n('a') === undefined ? { lat: +url[1], lon: +url[2] }
      : { lat: +url[1], lon: +url[2], rumbo: n('h') ?? 0, inclinacion: t === undefined ? 0 : t - 90, campo: n('y') };
  }
  const [punto, ...resto] = s.split('·'), c = leerCoordenadas(punto);
  if (!c) return null;
  const dato = (nombre: string) => { const m = resto.join('·').match(new RegExp(`${nombre} (-?[\\d.]+)`)); return m ? +m[1] : undefined; };
  return { lat: c[0], lon: c[1], rumbo: dato('rumbo'), inclinacion: dato('inclinación'), ojo: dato('ojo'), campo: dato('campo') };
}
