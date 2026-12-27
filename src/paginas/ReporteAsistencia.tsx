import { useEffect } from 'react';
import type { Asistente, Configuracion, Evento } from '../api';
import { conFecha } from '../excel';
import { fechaLarga, fechaYHora, hora } from '../fechas';
import { describirMedio } from './CampoMedio';
import { textoUbicacion } from './FichaAsistente';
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

const PLURAL: Record<string, string> = { Mujer: 'Mujeres', Hombre: 'Hombres' };

interface Props {
  evento: Evento;
  marca: Configuracion;
  /** Las que muestra la tabla, en su mismo orden. */
  personas: Asistente[];
  total: number;
  /** Qué se buscó o filtró; vacío si están todas. */
  filtro: string;
}

/** La hoja que sale al imprimir o guardar en PDF; en pantalla no se ve. */
export function ReporteAsistencia({ evento, marca, personas, total, filtro }: Props) {
  // El navegador propone el título de la página como nombre del PDF.
  useEffect(() => {
    const anterior = document.title;
    document.title = conFecha(`Lista de asistencia - ${evento.nombre}`, evento.inicia);
    return () => { document.title = anterior; };
  }, [evento]);

  const cuantas = (cumple: (a: Asistente) => boolean) => personas.filter(cumple).length;
  const conDireccion = personas.some((a) => a.direccion);
  const conUbicacion = personas.some((a) => a.ubicacion !== 'sin_pedir');
  const conMedio = personas.some((a) => a.medio);
  const cifras: [string, number][] = [
    ['Asistentes', personas.length],
    ...[...new Set(personas.map((a) => a.sexo))].sort().map((sexo): [string, number] => [PLURAL[sexo] ?? sexo, cuantas((a) => a.sexo === sexo)]),
    ['Con fotografía', cuantas((a) => a.conFoto)],
    ['Registro manual', cuantas((a) => a.ubicacion === 'manual')],
  ];
  const datos = [
    ['Fecha', fechaLarga(evento.inicia)],
    ['Lugar', [evento.lugar, evento.direccion].filter(Boolean).join(', ')],
    ['Responsable', evento.responsable],
    ['Tipo de evento', evento.tipo],
  ].filter(([, valor]) => valor);

  return (
    <article className="reporte" aria-hidden="true">
      <style>{PAGINA}</style>
      <header>
        <Marca marca={marca} />
        <div>
          <p>Lista de asistencia</p>
          <h1>{evento.emoji} {evento.nombre}</h1>
        </div>
      </header>
      <dl className="reporte-datos">
        {datos.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>)}
      </dl>
      <dl className="reporte-cifras">
        {cifras.filter(([, valor], i) => !i || valor).map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>)}
      </dl>
      {filtro && <p className="reporte-filtro">Muestra {personas.length} de {total} asistentes. {filtro}</p>}
      <table>
        <thead>
          <tr>
            <th>N.º</th><th>Persona</th><th>Contacto</th>{conDireccion && <th>Dirección</th>}<th>Hora</th>{conUbicacion && <th>Ubicación</th>}{conMedio && <th>Cómo se enteró</th>}
          </tr>
        </thead>
        <tbody>
          {personas.map((a, i) => (
            <tr key={a.id}>
              <td>{i + 1}</td>
              <td><strong>{a.nombre}</strong><small>Doc. {a.documento}, {a.sexo}</small></td>
              <td>{a.celular || 'Sin celular'}<small>{a.correo}</small></td>
              {conDireccion && <td>{a.direccion}</td>}
              <td className="reporte-hora">{hora(a.hora)}{a.sinConexion && <small>Sin internet</small>}</td>
              {conUbicacion && <td>{textoUbicacion(a)}</td>}
              {conMedio && <td>{describirMedio(a)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <footer><span>{marca.nombre}. Contiene datos personales: compártelo solo con quien deba verlo.</span><span>Generado el {fechaYHora(new Date().toISOString())}</span></footer>
    </article>
  );
}
