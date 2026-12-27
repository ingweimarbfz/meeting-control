import { fechaCorta, fechaYHora } from './fechas';

/** Encabezado de un reporte: el logo, o el nombre si no hay, el título y un detalle. */
interface Encabezado {
  marca: { nombre: string; logo: string };
  titulo: string;
  detalle?: string;
}

const ALTO_LOGO = 48;

/** Cada columna es [título, ancho]. Todo se escribe como texto para conservar ceros y signos. */
export async function descargarExcel(nombre: string, columnas: [string, number][], filas: string[][], encabezado?: Encabezado) {
  const { default: escribir } = await import('write-excel-file/browser');
  const logo = encabezado?.marca.logo ? await leerLogo(encabezado.marca.logo) : undefined;
  const linea = (value: string, estilo = {}) => [{ value, type: String, ...estilo }];
  const inicio = encabezado ? [
    linea(logo ? '' : encabezado.marca.nombre, { fontWeight: 'bold' as const, ...(logo && { height: ALTO_LOGO }) }),
    linea(encabezado.titulo, { fontWeight: 'bold' as const, fontSize: 14 }),
    linea([encabezado.detalle, `Generado el ${fechaYHora(new Date().toISOString())}`].filter(Boolean).join(' ')),
    [],
  ] : [];
  await escribir(
    [...inicio, columnas.map(([value]) => ({ value, fontWeight: 'bold' as const })), ...filas.map((fila) => fila.map((value) => ({ value, type: String })))],
    { columns: columnas.map(([, width]) => ({ width })), ...(logo && { images: [logo] }) },
  ).toFile(`${nombre.replace(/[\\/:*?"<>|]/g, ' ')}.xlsx`);
}

/** Lo pasa a PNG, porque Excel no abre WebP, y lo ajusta al alto de la primera fila. */
async function leerLogo(datos: string) {
  const imagen = new Image();
  imagen.src = datos;
  await imagen.decode();
  const lienzo = document.createElement('canvas');
  lienzo.width = imagen.naturalWidth;
  lienzo.height = imagen.naturalHeight;
  lienzo.getContext('2d')!.drawImage(imagen, 0, 0);
  const content = await new Promise<Blob>((listo, falla) => { lienzo.toBlob((blob) => (blob ? listo(blob) : falla(new Error('Sin logo'))), 'image/png'); });
  const escala = Math.min(ALTO_LOGO / lienzo.height, 220 / lienzo.width);
  return { content, contentType: 'image/png', width: Math.round(lienzo.width * escala), height: Math.round(lienzo.height * escala), dpi: 96, anchor: { row: 1, column: 1 }, offsetX: 4, offsetY: 6 };
}

export const conFecha = (nombre: string, iso = new Date().toISOString()) => `${nombre} - ${fechaCorta(iso)}`;
