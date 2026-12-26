import { useEffect, useState, type ReactNode } from 'react';
import { MdArrowDownward, MdArrowUpward, MdAutorenew, MdEvent, MdGroups, MdHowToReg, MdPersonAdd, MdRemove, MdSpeed } from 'react-icons/md';
import { api, type EventoPanel, type Panel } from '../api';
import { agrupar, fechaCorta, fechaLarga, type Grupo } from '../fechas';
import type { Acceso } from './Admin';
import { Avatar } from './Avatar';
import { ESTADOS } from './Eventos';

const PERIODOS = [['30', 'Últimos 30 días'], ['90', 'Últimos 3 meses'], ['365', 'Último año'], ['', 'Todo']] as const;
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MAXIMO = 12;

const numero = (valor: number) => valor.toLocaleString('es-CO', { maximumFractionDigits: 1 });
const porcentaje = (parte: number, total: number) => (total ? Math.round((parte / total) * 100) : 0);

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
        <Evolucion eventos={eventos} />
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

function Tarjeta({ titulo, detalle, doble, accion, children }: { titulo: string; detalle?: string; doble?: boolean; accion?: ReactNode; children: ReactNode }) {
  return (
    <section className={doble ? 'tarjeta doble' : 'tarjeta'}>
      <header><div><h2>{titulo}</h2>{detalle && <small>{detalle}</small>}</div>{accion}</header>
      {children}
    </section>
  );
}

function Cifra({ icono, nombre, valor, antes, pie }: { icono: ReactNode; nombre: string; valor: number; antes?: number; pie?: string }) {
  const cambio = antes ? Math.round(((valor - antes) / antes) * 100) : undefined;
  return (
    <div className="tarjeta">
      <dt>{nombre}<span className="cuadro">{icono}</span></dt>
      <dd>{numero(valor)}</dd>
      {pie && <dd className="cifra-pie">{pie}</dd>}
      {cambio !== undefined && (
        <dd className="cifra-pie">
          <span className={`estado ${cambio > 0 ? 'abierto' : cambio < 0 ? 'baja' : ''}`}>
            {cambio > 0 ? <MdArrowUpward /> : cambio < 0 ? <MdArrowDownward /> : <MdRemove />}{Math.abs(cambio)} %
          </span>
          frente al periodo anterior
        </dd>
      )}
      {antes === 0 && <dd className="cifra-pie">Sin datos en el periodo anterior</dd>}
    </div>
  );
}

function Evolucion({ eventos }: { eventos: EventoPanel[] }) {
  const [por, setPor] = useState<'semana' | 'mes'>('semana');
  const grupos = agrupar(eventos, por, MAXIMO);
  return (
    <Tarjeta
      doble
      titulo="Asistencias en el tiempo"
      detalle={grupos.length === MAXIMO ? (por === 'semana' ? `Las últimas ${MAXIMO} semanas` : `Los últimos ${MAXIMO} meses`) : `Por ${por}`}
      accion={(
        <div className="selector">
          {(['semana', 'mes'] as const).map((opcion) => (
            <button key={opcion} aria-pressed={por === opcion} onClick={() => setPor(opcion)}>{opcion === 'semana' ? 'Semana' : 'Mes'}</button>
          ))}
        </div>
      )}
    >
      <Area grupos={grupos} />
    </Tarjeta>
  );
}

/** La línea se estira con la tarjeta; los puntos y textos van aparte para no deformarse. */
function Area({ grupos }: { grupos: Grupo[] }) {
  const maximo = Math.max(1, ...grupos.map((g) => g.asistencias));
  const x = (i: number) => ((i + 0.5) / grupos.length) * 100;
  const y = (valor: number) => 100 - (valor / maximo) * 100;
  const puntos = grupos.map((g, i) => `${x(i)},${y(g.asistencias)}`);
  return (
    <div className="area">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="relleno" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopOpacity=".28" /><stop offset="1" stopOpacity="0" /></linearGradient>
        </defs>
        {[0, 50, 100].map((alto) => <line key={alto} x1="0" x2="100" y1={alto} y2={alto} />)}
        {grupos.length > 1 && <path className="area-relleno" d={`M${x(0)},100 L${puntos.join(' L')} L${x(grupos.length - 1)},100 Z`} />}
        {grupos.length > 1 && <polyline points={puntos.join(' ')} />}
      </svg>
      <small className="area-escala" style={{ top: 26 }}>{numero(maximo)}</small>
      <ol>
        {grupos.map((g, i) => (
          <li key={i} tabIndex={0}>
            <span className="area-punto" style={{ top: `${y(g.asistencias)}%` }} />
            <span className="globo" style={{ top: `${y(g.asistencias)}%` }}>
              <strong>{numero(g.asistencias)} {g.asistencias === 1 ? 'asistencia' : 'asistencias'}</strong>
              {g.eventos === 1 ? '1 evento' : `${g.eventos} eventos`}
            </span>
            <small>{g.etiqueta}</small>
          </li>
        ))}
      </ol>
    </div>
  );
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
              <span>
                <a href={`#/admin/asistentes/${e.id}`}>{e.nombre}</a>
                <small>{fechaCorta(e.inicia)}, {e.responsable}</small>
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

function Dona({ parte, total, nombre, resto }: { parte: number; total: number; nombre: string; resto: string }) {
  const valor = porcentaje(parte, total);
  return (
    <div className="dona">
      <div>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="50" className="serie-2" />
          {/* El trazo blanco separa las dos partes sin depender del color. */}
          {valor > 0 && valor < 100 && <circle cx="60" cy="60" r="50" pathLength="100" strokeDasharray={`${valor + 2} 100`} strokeDashoffset="1" className="corte" />}
          {valor > 0 && <circle cx="60" cy="60" r="50" pathLength="100" strokeDasharray={`${valor} 100`} className="serie-1" />}
        </svg>
        <p><strong>{valor} %</strong><small>{nombre.toLowerCase()}</small></p>
      </div>
      <p className="leyenda">
        <span><i className="serie-1" />{nombre}: <b>{numero(parte)}</b></span>
        <span><i className="serie-2" />{resto}: <b>{numero(total - parte)}</b></span>
      </p>
    </div>
  );
}

function Columnas({ datos }: { datos: { etiqueta: string; valor: number }[] }) {
  const maximo = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <ul className="columnas-verticales">
      {datos.map((d) => (
        <li key={d.etiqueta}>
          <strong>{d.valor ? numero(d.valor) : ''}</strong>
          <i className={d.valor === maximo ? 'mayor' : undefined} style={{ height: `${(d.valor / maximo) * 110}px` }} />
          <small>{d.etiqueta}</small>
        </li>
      ))}
    </ul>
  );
}

interface FilaBarra {
  nombre: string;
  detalle?: string;
  valor: number;
}

/** Con `total` agrega el porcentaje de cada fila. */
function Barras({ filas, total, avatar }: { filas: FilaBarra[]; total?: number; avatar?: boolean }) {
  const visibles = [...filas].sort((a, b) => b.valor - a.valor).slice(0, 5);
  const maximo = Math.max(1, ...visibles.map((f) => f.valor));
  return (
    <ul className="barras">
      {visibles.map((f) => (
        <li key={f.nombre}>
          {avatar && <Avatar nombre={f.nombre} />}
          <div>
            <p><span>{f.nombre}</span><strong>{numero(f.valor)}</strong></p>
            <i><b style={{ width: `${(f.valor / maximo) * 100}%` }} /></i>
            {(f.detalle || total) && <small>{f.detalle ?? `${porcentaje(f.valor, total!)} %`}</small>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function Proximos({ proximos }: { proximos: Panel['proximos'] }) {
  return (
    <section className="tarjeta proximos">
      <header><h2>Próximos eventos</h2></header>
      <ul>
        {proximos.map((e) => (
          <li key={e.id}><span className="cuadro"><MdEvent /></span><span><strong>{e.nombre}</strong><small>{fechaLarga(e.inicia)}, {e.lugar}</small></span></li>
        ))}
      </ul>
    </section>
  );
}
