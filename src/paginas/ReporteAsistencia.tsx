import type { Asistente, Configuracion, Evento } from '../api';
import { conFecha } from '../excel';
import { fechaLarga, hora } from '../fechas';
import { describirMedio } from './CampoMedio';
import { textoUbicacion } from './FichaAsistente';
import { Reporte } from './Reporte';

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

export function ReporteAsistencia({ evento, marca, personas, total, filtro }: Props) {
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
  const datos: [string, string][] = [
    ['Fecha', fechaLarga(evento.inicia)],
    ['Lugar', [evento.lugar, evento.direccion].filter(Boolean).join(', ')],
    ['Responsable', evento.responsable],
    ['Tipo de evento', evento.tipo],
  ];

  return (
    <Reporte
      marca={marca}
      tipo="Lista de asistencia"
      titulo={<>{evento.emoji} {evento.nombre}</>}
      archivo={conFecha(`Lista de asistencia - ${evento.nombre}`, evento.inicia)}
      datos={datos}
      cifras={cifras.filter(([, valor], i) => !i || valor)}
      filtro={filtro && `Muestra ${personas.length} de ${total} asistentes. ${filtro}`}
    >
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
    </Reporte>
  );
}
