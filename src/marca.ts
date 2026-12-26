import type { CSSProperties } from 'react';
import type { Configuracion } from './api';

const OSCURO = '#14202B';
const CLARO = '#FFFFFF';

function luminancia(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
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

export function variablesDeMarca(marca: Pick<Configuracion, 'colorPrincipal' | 'colorBotones'>) {
  return {
    '--principal': marca.colorPrincipal,
    '--principal-tinta': tinta(marca.colorPrincipal),
    '--boton': marca.colorBotones,
    '--boton-tinta': tinta(marca.colorBotones),
  } as CSSProperties;
}
