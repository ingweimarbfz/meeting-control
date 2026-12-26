import { expect, it } from 'vitest';
import { contraste, tinta } from '../src/marca';

it('elige siempre un texto legible sobre el color de la marca', () => {
  for (const color of ['#0B6068', '#1D4E9E', '#B3261E', '#2F6B3A', '#F2B705', '#14202B', '#FFFFFF', '#777777']) {
    expect(contraste(tinta(color), color)).toBeGreaterThanOrEqual(4);
  }
});
