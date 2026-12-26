import { expect, it } from 'vitest';
import { comoTexto, contraste, segundaSerie, tinta } from '../src/marca';

const COLORES = ['#4F46E5', '#DB2777', '#7C3AED', '#C2410C', '#2563EB', '#E11D48', '#15803D', '#1F2A44', '#F59E0B', '#FFFFFF', '#777777'];

it('elige siempre un texto legible sobre el color de la marca', () => {
  for (const color of COLORES) expect(contraste(tinta(color), color)).toBeGreaterThanOrEqual(4);
});

it('oscurece los colores claros para usarlos como texto y conserva los que ya se leen', () => {
  for (const color of COLORES) expect(contraste(comoTexto(color), '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  expect(comoTexto('#4F46E5')).toBe('#4F46E5');
});

it('las gráficas tienen dos colores distintos aunque la marca use uno solo', () => {
  expect(segundaSerie('#4F46E5', '#DB2777')).toBe('#DB2777');
  expect(segundaSerie('#4F46E5', '#4F46E5')).not.toBe('#4F46E5');
});
