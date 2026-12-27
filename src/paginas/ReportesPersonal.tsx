import type { Chequeo, Configuracion, Personal, Trabajador } from '../api';
import { conFecha } from '../excel';
import { dia } from '../fechas';
import { describirZona } from './CamposTerritorio';
import { contarPuntos, VALORES } from './Control';
import { numero } from './Graficas';
import { Reporte } from './Reporte';
import { ESTADOS } from './Soportes';

export const nombreDe = (p: { nombres: string; apellidos: string }) => `${p.nombres} ${p.apellidos}`;
export const buscar = (lista: { id: string; nombre: string }[], id: string) => lista.find((otro) => otro.id === id)?.nombre ?? '';

type Seccion = [titulo: string, campos: [string, string][]];

/** Los datos de la hoja de vida, para la ventana, el PDF y el Excel. */
export function seccionesDe(p: Trabajador, datos: Personal): Seccion[] {
  const secciones: Seccion[] = [
    ['Vinculación', [['Cargo', buscar(datos.cargos, p.cargoId)], ['Jefe', buscar(datos.jefes, p.jefeId)], ['Fecha de ingreso', dia(p.ingreso)], ['Estado', p.estado]]],
    ['Datos personales', [['Documento', `${p.tipoDocumento} ${p.documento}`], ['Fecha de nacimiento', dia(p.nacimiento)], ['Sexo', p.sexo], ['Celular', p.celular], ['Correo', p.correo], ['Residencia', [p.direccion, describirZona(p), p.ciudad, p.departamento].filter(Boolean).join(', ')]]],
    ['Estudios', [['Nivel', p.nivelEducativo], ['Profesión u oficio', p.profesion], ['Institución', p.institucion]]],
    ['Seguridad social', [['EPS', p.eps], ['ARL', p.arl], ['Pensión', p.pension], ['Cesantías', p.cesantias]]],
    ['Contacto de emergencia', [['Nombre', p.emergenciaNombre], ['Celular', p.emergenciaCelular]]],
  ];
  if (p.notas) secciones.push(['Notas', [['Observaciones', p.notas]]]);
  return secciones;
}

type Tabla = { titulo: string; columnas: string[]; filas: string[][] };

/** Lo que se lleva de la persona: contratos, requisitos, otros soportes y vacaciones. Sin filas no aparece. */
export function tablasDe(p: Trabajador): Tabla[] {
  const soporteDe = (id: string) => p.soportes.find((s) => s.id === id);
  return [
    { titulo: 'Contratos', columnas: ['Contrato', 'Inicia', 'Termina', 'Estado'], filas: p.contratos.map((c) => [c.numero ? `${c.tipo} N.º ${c.numero}` : c.tipo, dia(c.inicia), dia(c.termina) || 'Sin fecha', ESTADOS[c.estado][0]]) },
    {
      titulo: 'Requisitos',
      columnas: ['Requisito', 'Expedido', 'Vence', 'Estado'],
      filas: p.cumplimiento.requisitos.map((r) => {
        const soporte = soporteDe(r.soporteId);
        return [r.obligatorio ? r.nombre : `${r.nombre} (opcional)`, dia(soporte?.expedido ?? ''), dia(soporte?.vence ?? '') || (soporte ? 'No vence' : ''), ESTADOS[r.estado][0]];
      }),
    },
    {
      titulo: 'Otros soportes y cursos',
      columnas: ['Soporte', 'Entidad', 'Expedido', 'Vence'],
      filas: p.soportes.filter((s) => !s.requisitoId).map((s) => [s.horas ? `${s.nombre} (${s.horas} horas)` : s.nombre, s.entidad, dia(s.expedido), dia(s.vence) || 'No vence']),
    },
    {
      titulo: 'Vacaciones',
      columnas: ['Tipo', 'Desde', 'Hasta', 'Días hábiles'],
      filas: p.vacaciones.historial.map((v) => [v.tipo, dia(v.inicia), dia(v.termina), numero(v.dias)]),
    },
  ].filter(({ filas }) => filas.length);
}

export const saldoDe = ({ vacaciones: { aplica, saldo } }: Trabajador) => (aplica ? numero(saldo) : 'No aplica');
const ultimoChequeo = ({ chequeos: [ultimo] }: Trabajador) => (ultimo ? `${dia(ultimo.fecha)}, ${ultimo.cumple ? 'cumple' : 'no cumple'}` : 'Sin hacer');

export function HojaDeVida({ persona: p, datos, marca }: { persona: Trabajador; datos: Personal; marca: Configuracion }) {
  return (
    <Reporte
      marca={marca}
      tipo="Hoja de vida"
      titulo={nombreDe(p)}
      archivo={conFecha(`Hoja de vida - ${nombreDe(p)}`)}
      cifras={[['Requisitos al día', `${p.cumplimiento.porcentaje} %`], ['Contrato', ESTADOS[p.contrato.estado][0]], ['Vacaciones, días', saldoDe(p)], ['Lista de chequeo', ultimoChequeo(p)]]}
    >
      {seccionesDe(p, datos).map(([titulo, campos]) => (
        <section key={titulo}>
          <h2>{titulo}</h2>
          <dl className="reporte-ficha">{campos.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor || 'Sin dato'}</dd></div>)}</dl>
        </section>
      ))}
      {tablasDe(p).map(({ titulo, columnas, filas }) => (
        <section key={titulo}>
          <h2>{titulo}</h2>
          <table className="sin-numerar">
            <thead><tr>{columnas.map((columna) => <th key={columna}>{columna}</th>)}</tr></thead>
            <tbody>{filas.map((fila, i) => <tr key={i}>{fila.map((celda, j) => <td key={j}>{celda}</td>)}</tr>)}</tbody>
          </table>
        </section>
      ))}
    </Reporte>
  );
}

export function ReporteChequeo({ persona: p, chequeo, marca }: { persona: Trabajador; chequeo: Chequeo; marca: Configuracion }) {
  return (
    <Reporte
      marca={marca}
      tipo="Lista de chequeo"
      titulo={nombreDe(p)}
      archivo={`Lista de chequeo - ${nombreDe(p)} - ${dia(chequeo.fecha)}`}
      datos={[['Documento', `${p.tipoDocumento} ${p.documento}`], ['Cargo', chequeo.cargo], ['Fecha de la revisión', dia(chequeo.fecha)], ['Revisó', chequeo.hechoPor]]}
      cifras={[['Resultado', chequeo.cumple ? 'Cumple' : 'No cumple'], ['Puntos', contarPuntos(chequeo)]]}
    >
      <table>
        <thead><tr><th>N.º</th><th>Requisito</th><th>Resultado</th><th>Observación</th></tr></thead>
        <tbody>
          {chequeo.puntos.map((punto, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td><strong>{punto.nombre}</strong><small>{punto.seccion}{!punto.obligatorio && ', opcional'}</small></td>
              <td className="reporte-hora">{VALORES[punto.valor][0]}</td>
              <td>{punto.observacion}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {chequeo.observaciones && <p className="reporte-filtro"><strong>Observaciones:</strong> {chequeo.observaciones}</p>}
      <div className="reporte-firmas"><p>Firma de quien revisa</p><p>Firma de la persona</p></div>
    </Reporte>
  );
}

interface ListadoProps {
  /** Las que muestra la tabla, en su mismo orden. */
  personas: Trabajador[];
  datos: Personal;
  marca: Configuracion;
  filtro: string;
}

export function ListadoPersonal({ personas, datos, marca, filtro }: ListadoProps) {
  const cuantas = (cumple: (p: Trabajador) => boolean) => personas.filter(cumple).length;
  return (
    <Reporte
      marca={marca}
      tipo="Talento Humano"
      titulo="Listado de personal"
      archivo={conFecha('Listado de personal')}
      cifras={[
        ['Personas', personas.length],
        ['Con todos los requisitos', cuantas((p) => p.cumplimiento.porcentaje === 100)],
        ['Con contrato en curso', cuantas((p) => ['vigente', 'por_vencer'].includes(p.contrato.estado))],
      ]}
      filtro={filtro}
    >
      <table>
        <thead><tr><th>N.º</th><th>Persona</th><th>Cargo y jefe</th><th>Contacto</th><th>Contrato</th><th>Requisitos</th><th>Vacaciones</th></tr></thead>
        <tbody>
          {personas.map((p, i) => (
            <tr key={p.id}>
              <td>{i + 1}</td>
              <td><strong>{nombreDe(p)}</strong><small>{p.tipoDocumento} {p.documento}{p.estado !== 'Activo' && `, ${p.estado.toLowerCase()}`}</small></td>
              <td>{buscar(datos.cargos, p.cargoId)}<small>{buscar(datos.jefes, p.jefeId)}</small></td>
              <td>{p.celular || 'Sin celular'}<small>{p.correo}</small></td>
              <td>{ESTADOS[p.contrato.estado][0]}<small>{p.contrato.tipo}{p.contrato.termina && `, hasta el ${dia(p.contrato.termina)}`}</small></td>
              <td>{p.cumplimiento.porcentaje} %<small>{p.cumplimiento.cumplidos} de {p.cumplimiento.obligatorios}</small></td>
              <td>{saldoDe(p)}{p.vacaciones.aplica && <small>días</small>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Reporte>
  );
}
