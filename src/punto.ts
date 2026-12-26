export interface Punto {
  latitud: number;
  longitud: number;
}

const NUMERO = '(-?\\d{1,3}(?:\\.\\d+)?)';
const FORMAS = [
  // Enlace de Google Maps: primero el lugar marcado y, si no hay, el centro del mapa.
  new RegExp(`!3d${NUMERO}!4d${NUMERO}`),
  new RegExp(`@${NUMERO},${NUMERO}`),
  new RegExp(`^\\s*\\(?\\s*${NUMERO}\\s*[,;]\\s*${NUMERO}\\s*\\)?\\s*$`),
];

/** Entiende coordenadas o un enlace largo de Google Maps. */
export function leerPunto(texto: string): Punto | undefined {
  for (const forma of FORMAS) {
    const partes = texto.match(forma);
    if (!partes) continue;
    const [latitud, longitud] = [Number(partes[1]), Number(partes[2])];
    if (Math.abs(latitud) <= 90 && Math.abs(longitud) <= 180) return { latitud, longitud };
  }
  return undefined;
}

export const escribirPunto = ({ latitud, longitud }: Punto) => `${latitud.toFixed(6)}, ${longitud.toFixed(6)}`;

export interface Lugar extends Punto {
  nombre: string;
  direccion: string;
}

/**
 * Busca en OpenStreetMap. Su política permite búsquedas que hace una persona,
 * pero no buscar con cada letra que se escribe.
 */
export async function buscarLugares(texto: string): Promise<Lugar[]> {
  const parametros = new URLSearchParams({ q: texto, format: 'jsonv2', limit: '5', countrycodes: 'co', 'accept-language': 'es' });
  let filas: { lat: string; lon: string; name: string; display_name: string }[];
  try {
    const respuesta = await fetch(`https://nominatim.openstreetmap.org/search?${parametros}`);
    if (!respuesta.ok) throw new Error();
    filas = await respuesta.json();
  } catch {
    throw new Error('El buscador del mapa no responde. Intenta de nuevo o abre Google Maps.');
  }
  return filas.map((fila) => {
    const [primera, ...resto] = fila.display_name.replace(/, Colombia$/, '').split(', ');
    return { latitud: Number(fila.lat), longitud: Number(fila.lon), nombre: fila.name || primera, direccion: resto.join(', ') };
  });
}
