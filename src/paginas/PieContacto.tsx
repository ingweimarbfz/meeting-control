import type { Configuracion } from '../api';

/** Mensaje final de los formularios públicos. Una copia guardada antes de esta opción no la trae: siempre se mostraba. */
export function PieContacto({ marca }: { marca: Configuracion }) {
  if (!marca.correoDatos || marca.mostrarContacto === false) return null;
  return (
    <p className="pie">
      Para consultar, corregir o eliminar tus datos escribe a <a href={`mailto:${marca.correoDatos}`}>{marca.correoDatos}</a>.
    </p>
  );
}
