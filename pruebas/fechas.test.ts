import { expect, it } from 'vitest';
import { aCampo, agrupar, deCampo } from '../src/fechas';

it('agrupa por semana en hora de Colombia e incluye las semanas sin eventos', () => {
  // El primero es domingo 6 a las 9 p. m. en Colombia, aunque en UTC ya sea lunes 7.
  const grupos = agrupar(['2026-12-07T02:00:00Z', '2026-12-15T15:00:00Z', '2026-12-16T15:00:00Z'], 'semana');
  expect(grupos.map((g) => g.cantidad)).toEqual([1, 0, 2]);
});

it('agrupa por mes al cambiar de año', () => {
  const grupos = agrupar(['2027-02-10T15:00:00Z', '2026-12-31T23:00:00-05:00'], 'mes');
  expect(grupos.map((g) => g.cantidad)).toEqual([1, 0, 1]);
});

it('no agrupa si no hay eventos', () => expect(agrupar([], 'mes')).toEqual([]));

it('conserva la hora de Colombia al editar un evento', () => {
  expect(aCampo('2026-12-27T01:30:00.000Z')).toBe('2026-12-26T20:30');
  expect(Date.parse(deCampo('2026-12-26T20:30'))).toBe(Date.parse('2026-12-27T01:30:00.000Z'));
});
