import type { CSSProperties } from 'react';
import type { Configuracion } from './api';

const OSCURO = '#111827';
const CLARO = '#FFFFFF';

const canales = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminancia(hex: string) {
  const [r, g, b] = canales(hex)
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(a: string, b: string) {
  const [mayor, menor] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (mayor + 0.05) / (menor + 0.05);
}

/** Color de texto, claro u oscuro, que mejor se lee sobre el fondo. */
export function tinta(fondo: string) {
  return contraste(CLARO, fondo) >= contraste(OSCURO, fondo) ? CLARO : OSCURO;
}

export function mezclar(a: string, b: string, parteDeB: number) {
  const otro = canales(b);
  return `#${canales(a).map((v, i) => Math.round(v + (otro[i] - v) * parteDeB).toString(16).padStart(2, '0')).join('')}`;
}

/** Oscurece el color solo lo necesario para leerlo como texto sobre un fondo claro. */
export function comoTexto(color: string) {
  let legible = color;
  // 5 y no 4,5: también se usa sobre el fondo teñido del menú.
  for (let parte = 0.1; contraste(legible, CLARO) < 5 && parte < 1; parte += 0.1) legible = mezclar(color, OSCURO, parte);
  return legible;
}

/** Segundo color de las gráficas: el de los botones o, si se parece demasiado, un tono claro del principal. */
export function segundaSerie(principal: string, botones: string) {
  const otro = canales(botones);
  const distancia = Math.hypot(...canales(principal).map((v, i) => v - otro[i]));
  return distancia > 90 ? botones : mezclar(principal, CLARO, 0.55);
}

export function variablesDeMarca({ colorPrincipal, colorBotones }: Pick<Configuracion, 'colorPrincipal' | 'colorBotones'>) {
  return {
    '--principal': colorPrincipal,
    '--principal-tinta': tinta(colorPrincipal),
    '--principal-texto': comoTexto(colorPrincipal),
    '--boton': colorBotones,
    '--boton-tinta': tinta(colorBotones),
    '--serie-2': segundaSerie(colorPrincipal, colorBotones),
  } as CSSProperties;
}
