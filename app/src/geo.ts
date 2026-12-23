// Mundo local en metros con origen en la plaza San Martín: x = este, z = sur (norte = -z).
// Misma proyección que herramientas/zona.py (Mercator transversa, WGS84).
export const LAT0 = -40.1575, LON0 = -71.3535;
const A = 6378137, F = 1 / 298.257223563, E2 = F * (2 - F), R = Math.PI / 180;

const nu = (f: number) => A / Math.sqrt(1 - E2 * Math.sin(f) ** 2);
const rho = (f: number) => (A * (1 - E2)) / (1 - E2 * Math.sin(f) ** 2) ** 1.5;
/** Arco de meridiano desde LAT0, integrado con Simpson (de sobra para esta zona). */
const arco = (f: number) => {
  const f0 = LAT0 * R;
  return ((f - f0) / 6) * (rho(f0) + 4 * rho((f + f0) / 2) + rho(f));
};

export function aLocal(lat: number, lon: number): [number, number] {
  const f = lat * R, l = (lon - LON0) * R, c = Math.cos(f), t2 = Math.tan(f) ** 2, n = nu(f);
  const e2 = (E2 / (1 - E2)) * c * c;
  const x = n * l * c * (1 + ((l * c) ** 2 / 6) * (1 - t2 + e2));
  const y = arco(f) + (n * Math.tan(f) * (l * c) ** 2) / 2;
  return [x, -y];
}

export function aGeo(x: number, z: number): [number, number] {
  let lat = LAT0 - z / 111000, lon = LON0 + x / 85000;
  for (let i = 0; i < 6; i++) {
    const [px, pz] = aLocal(lat, lon), f = lat * R;
    lat += (pz - z) / rho(f) / R;
    lon += (x - px) / (nu(f) * Math.cos(f)) / R;
  }
  return [lat, lon];
}

/** Acepta "-40.15, -71.35", con espacios o con paréntesis, como lo copia Google Maps. */
export function leerCoordenadas(s: string): [number, number] | null {
  const m = s.match(/-?\d+(?:\.\d+)?/g);
  if (!m || m.length !== 2) return null;
  const lat = +m[0], lon = +m[1];
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lat, lon] : null;
}
