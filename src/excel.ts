import { fechaCorta } from './fechas';

/** Cada columna es [título, ancho]. Todo se escribe como texto para conservar ceros y signos. */
export async function descargarExcel(nombre: string, columnas: [string, number][], filas: string[][]) {
  const { default: escribir } = await import('write-excel-file/browser');
  await escribir(
    [columnas.map(([value]) => ({ value, fontWeight: 'bold' as const })), ...filas.map((fila) => fila.map((value) => ({ value, type: String })))],
    { columns: columnas.map(([, width]) => ({ width })) },
  ).toFile(`${nombre.replace(/[\\/:*?"<>|]/g, ' ')}.xlsx`);
}

export const conFecha = (nombre: string, iso = new Date().toISOString()) => `${nombre} - ${fechaCorta(iso)}`;
