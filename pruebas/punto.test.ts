import { expect, it } from 'vitest';
import { leerPunto } from '../src/punto';

it.each([
  ['4.598100, -74.076000', 4.5981, -74.076],
  ['(8.30, -73.62)', 8.3, -73.62],
  ['https://www.google.com/maps/@4.65,-74.05,15z', 4.65, -74.05],
  // Con un lugar marcado, el centro del mapa puede estar en otra parte.
  ['https://www.google.com/maps/place/Sitio/@4.65,-74.05,15z/data=!3m1!4b1!3d4.6512!4d-74.0557', 4.6512, -74.0557],
])('lee el punto de %s', (texto, latitud, longitud) => {
  expect(leerPunto(texto)).toEqual({ latitud, longitud });
});

it.each(['', 'Calle 5', '95, -74', 'https://maps.app.goo.gl/abc'])('no inventa un punto con "%s"', (texto) => {
  expect(leerPunto(texto)).toBeUndefined();
});
