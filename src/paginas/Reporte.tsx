import { useEffect, type ReactNode } from 'react';
import type { Configuracion } from '../api';
import { fechaYHora } from '../fechas';
import { Marca } from './Marca';

/**
 * Va aquí y no en estilos.css para no cambiar los márgenes del afiche del QR.
 * Al definir el encabezado y el pie de página, el navegador deja de poner la fecha y la dirección web.
 */
const PAGINA = `@page {
  size: letter; margin: 13mm 12mm 15mm;
  @top-left { content: " "; }
  @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 9px 'Inter Variable', sans-serif; color: #6b7280; }
}`;

interface Props {
  marca: Configuracion;
  tipo: string;
  titulo: ReactNode;
  /** Nombre que se propone para el PDF. */
  archivo: string;
  datos?: [string, ReactNode][];
  cifras?: [string, ReactNode][];
  /** Qué se buscó o filtró; vacío si está todo. */
  filtro?: string;
  children: ReactNode;
}

/** La hoja que sale al imprimir o guardar en PDF; en pantalla no se ve. */
export function Reporte({ marca, tipo, titulo, archivo, datos = [], cifras = [], filtro, children }: Props) {
  // El navegador propone el título de la página como nombre del PDF.
  useEffect(() => {
    const anterior = document.title;
    document.title = archivo;
    return () => { document.title = anterior; };
  }, [archivo]);
  const visibles = datos.filter(([, valor]) => valor);
  return (
    <article className="reporte" aria-hidden="true">
      <style>{PAGINA}</style>
      <header>
        <Marca marca={marca} />
        <div>
          <p>{tipo}</p>
          <h1>{titulo}</h1>
        </div>
      </header>
      {visibles.length > 0 && <dl className="reporte-datos">{visibles.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>)}</dl>}
      {cifras.length > 0 && <dl className="reporte-cifras">{cifras.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>)}</dl>}
      {filtro && <p className="reporte-filtro">{filtro}</p>}
      {children}
      <footer><span>{marca.nombre}. Contiene datos personales: compártelo solo con quien deba verlo.</span><span>Generado el {fechaYHora(new Date().toISOString())}</span></footer>
    </article>
  );
}
