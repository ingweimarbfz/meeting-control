import { useEffect, useState } from 'react';
import { MdAutorenew, MdEvent, MdGroups, MdHowToReg, MdPersonAdd, MdSpeed } from 'react-icons/md';
import { api, type EventoPanel, type Panel } from '../api';
import { fechaCorta, fechaLarga } from '../fechas';
import type { Acceso } from './Marco';
import { Avatar } from './Avatar';
import { AvatarEvento } from './EmojiEvento';
import { ESTADOS } from './Eventos';
import { Barras, Cifra, Columnas, Dona, Evolucion, numero, porcentaje, Tarjeta } from './Graficas';

const PERIODOS = [['30', 'Últimos 30 días'], ['90', 'Últimos 3 meses'], ['365', 'Último año'], ['', 'Todo']] as const;
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];


export function Dashboard({ acceso }: { acceso: Acceso }) {
  const [dias, setDias] = useState('90');
  const [panel, setPanel] = useState<Panel>();
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setPanel(undefined);
    setError('');
    const desde = dias ? new Date(Date.now() - Number(dias) * 86400000).toISOString() : '';
    api.verPanel(desde, acceso.token).then(
      (datos) => vigente && setPanel(datos),
      (e) => vigente && setError(acceso.fallo(e)),
    );
    return () => { vigente = false; };
  }, [dias]);

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>Dashboard</h1>
          <p>Cómo van tus eventos y quiénes asisten.</p>
        </div>
        <label className="periodo"><span className="solo-lector">Periodo</span>
          <select value={dias} onChange={(e) => setDias(e.target.value)}>
            {PERIODOS.map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
          </select>
        </label>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!panel && !error && <p className="cargando">Cargando datos…</p>}
      {panel && !panel.eventos.length && <section className="tarjeta vacio"><MdEvent /><p>No hay eventos en este periodo.</p></section>}
      {panel && panel.eventos.length > 0 && <Contenido panel={panel} />}
      {panel && panel.proximos.length > 0 && <Proximos proximos={panel.proximos} />}
    </main>
  );
}

function Contenido({ panel }: { panel: Panel }) {
  const { eventos, anterior } = panel;
  const abiertos = eventos.filter((e) => e.estado === 'abierto');
  const una = panel.personas - panel.recurrentes;
  const promedio = panel.asistencias / eventos.length;
  const horas = Object.keys(panel.horas).map(Number);
  const desde = Math.min(...horas);
  return (
    <>
      {abiertos.map((e) => (
        <a key={e.id} className="en-curso" href={`#/admin/asistentes/${e.id}`}>
          <span className="pulso" />
          {e.emoji && <AvatarEvento emoji={e.emoji} />}
          <span><strong>{e.nombre}</strong><small>El registro está abierto. Responsable: {e.responsable}</small></span>
          <b>{numero(e.asistentes)}<small>{e.asistentes === 1 ? 'asistente' : 'asistentes'}</small></b>
        </a>
      ))}

      <dl className="cifras">
        <Cifra icono={<MdEvent />} nombre="Eventos" valor={eventos.length} antes={anterior?.eventos} />
        <Cifra icono={<MdHowToReg />} nombre="Asistencias" valor={panel.asistencias} antes={anterior?.asistencias} />
        <Cifra icono={<MdGroups />} nombre="Personas distintas" valor={panel.personas} antes={anterior?.personas} />
        <Cifra
          icono={<MdSpeed />}
          nombre="Promedio por evento"
          valor={promedio}
          antes={anterior ? (anterior.eventos ? anterior.asistencias / anterior.eventos : 0) : undefined}
        />
        <Cifra icono={<MdAutorenew />} nombre="Han vuelto" valor={panel.recurrentes} pie={`${porcentaje(panel.recurrentes, panel.personas)} % de las personas`} />
        <Cifra icono={<MdPersonAdd />} nombre="Una sola vez" valor={una} pie={`${porcentaje(una, panel.personas)} % de las personas`} />
      </dl>

      <div className="tablero">
        <Evolucion
          titulo="Asistencias en el tiempo"
          datos={eventos}
          describir={(g) => <><strong>{numero(g.asistencias)} {g.asistencias === 1 ? 'asistencia' : 'asistencias'}</strong>{g.eventos === 1 ? '1 evento' : `${g.eventos} eventos`}</>}
        />
        <Tarjeta titulo="Quienes más asisten" detalle="Eventos a los que han ido en el periodo">
          <ol className="frecuentes">
            {panel.frecuentes.map((p, i) => (
              <li key={i}><Avatar nombre={p.nombre} /><span>{p.nombre}</span><strong>{p.eventos}<span className="solo-lector"> eventos</span></strong></li>
            ))}
          </ol>
          {!panel.frecuentes.length && <p className="nota">Todavía no hay asistentes.</p>}
        </Tarjeta>

        <Tarjeta doble titulo="Asistentes por evento" detalle={eventos.length > 8 ? 'Los 8 más recientes' : undefined}>
          <PorEvento eventos={eventos.slice(0, 8)} />
        </Tarjeta>
        <Tarjeta titulo="Fidelidad" detalle="Personas que han vuelto a otro evento">
          <Dona parte={panel.recurrentes} total={panel.personas} nombre="Han vuelto" resto="Una sola vez" />
        </Tarjeta>

        <Tarjeta titulo="Hora de llegada" detalle="Registros en cada hora del día">
          {horas.length > 0 && (
            <Columnas
              datos={Array.from({ length: Math.max(...horas) - desde + 1 }, (_, i) => ({
                etiqueta: new Date(2000, 0, 1, desde + i).toLocaleTimeString('es-CO', { hour: 'numeric', hour12: true }).replace(/\s|\./g, ''),
                valor: panel.horas[desde + i] ?? 0,
              }))}
            />
          )}
        </Tarjeta>
        <Tarjeta titulo="Día de la semana" detalle="Registros según el día">
          <Columnas datos={[1, 2, 3, 4, 5, 6, 0].map((dia) => ({ etiqueta: DIAS[dia], valor: panel.dias[dia] ?? 0 }))} />
        </Tarjeta>
        <Tarjeta titulo="Por sexo" detalle="Personas distintas">
          <Barras total={panel.personas} filas={Object.entries(panel.sexos).map(([nombre, valor]) => ({ nombre, valor }))} />
        </Tarjeta>

        <Tarjeta titulo="Por tipo de evento" detalle="Promedio de asistentes">
          <Barras filas={promedios(eventos, 'tipo')} />
        </Tarjeta>
        <Tarjeta titulo="Por responsable" detalle="Promedio de asistentes">
          <Barras avatar filas={promedios(eventos, 'responsable')} />
        </Tarjeta>
        <Tarjeta titulo="Calidad de los registros">
          <dl className="revisar">
            <div><dt>Personas con celular</dt><dd>{porcentaje(panel.conCelular, panel.personas)} %</dd></div>
            <div><dt>Personas con correo</dt><dd>{porcentaje(panel.conCorreo, panel.personas)} %</dd></div>
            <div><dt>Registrados en una mesa</dt><dd>{numero(panel.enMesa)}</dd></div>
            <div><dt>Agregados a mano</dt><dd>{numero(panel.manuales)}</dd></div>
            <div><dt>Guardados sin internet</dt><dd>{numero(panel.sinConexion)}</dd></div>
          </dl>
        </Tarjeta>
      </div>
    </>
  );
}

function promedios(eventos: EventoPanel[], clave: 'tipo' | 'responsable') {
  const grupos = new Map<string, { eventos: number; asistentes: number }>();
  eventos.forEach((e) => {
    const grupo = grupos.get(e[clave]) ?? { eventos: 0, asistentes: 0 };
    grupos.set(e[clave], { eventos: grupo.eventos + 1, asistentes: grupo.asistentes + e.asistentes });
  });
  return [...grupos].map(([nombre, g]) => ({
    nombre,
    detalle: `${g.eventos} ${g.eventos === 1 ? 'evento' : 'eventos'}`,
    valor: g.asistentes / g.eventos,
  }));
}

function PorEvento({ eventos }: { eventos: EventoPanel[] }) {
  const maximo = Math.max(1, ...eventos.map((e) => e.asistentes));
  return (
    <>
      <p className="leyenda"><span><i className="serie-1" />Ya habían venido</span><span><i className="serie-2" />Primera vez</span></p>
      <ul className="por-evento">
        {eventos.map((e) => {
          const antiguos = e.asistentes - e.nuevos;
          return (
            <li key={e.id}>
              <span className="persona">
                <AvatarEvento emoji={e.emoji} />
                <span>
                  <a href={`#/admin/asistentes/${e.id}`}>{e.nombre}</a>
                  <small>{fechaCorta(e.inicia)}, {e.responsable}</small>
                </span>
              </span>
              <span className="apilada" title={`${antiguos} ya habían venido, ${e.nuevos} por primera vez`}>
                {antiguos > 0 && <i className="serie-1" style={{ width: `${(antiguos / maximo) * 100}%` }} />}
                {e.nuevos > 0 && <i className="serie-2" style={{ width: `${(e.nuevos / maximo) * 100}%` }} />}
              </span>
              <strong>{numero(e.asistentes)}</strong>
              <span className={`estado ${e.estado}`}>{ESTADOS[e.estado]}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Proximos({ proximos }: { proximos: Panel['proximos'] }) {
  return (
    <section className="tarjeta proximos">
      <header><h2>Próximos eventos</h2></header>
      <ul>
        {proximos.map((e) => (
          <li key={e.id}><AvatarEvento emoji={e.emoji} /><span><strong>{e.nombre}</strong><small>{fechaLarga(e.inicia)}, {e.lugar}</small></span></li>
        ))}
      </ul>
    </section>
  );
}
