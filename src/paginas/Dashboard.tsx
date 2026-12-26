import { useEffect, useState } from 'react';
import { api, type Panel } from '../api';
import { agrupar, fechaCorta } from '../fechas';
import type { Acceso } from './Admin';

const PERIODOS = [['30', 'Últimos 30 días'], ['90', 'Últimos 3 meses'], ['365', 'Último año'], ['', 'Todo']] as const;

const MAXIMO = 12;

export function Dashboard({ acceso }: { acceso: Acceso }) {
  const [dias, setDias] = useState('90');
  const [por, setPor] = useState<'semana' | 'mes'>('semana');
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
        <h1>Dashboard</h1>
        <label className="periodo">Periodo
          <select value={dias} onChange={(e) => setDias(e.target.value)}>
            {PERIODOS.map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
          </select>
        </label>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!panel && !error && <p>Cargando datos…</p>}
      {panel && !panel.eventos.length && <section className="tarjeta"><p>No hay eventos en este periodo.</p></section>}
      {panel && panel.eventos.length > 0 && <Contenido panel={panel} por={por} setPor={setPor} />}
    </main>
  );
}

function Contenido({ panel, por, setPor }: { panel: Panel; por: 'semana' | 'mes'; setPor: (por: 'semana' | 'mes') => void }) {
  const cifras = [
    ['Eventos realizados', panel.eventos.length],
    ['Asistencias', panel.asistencias],
    ['Personas distintas', panel.personas],
    ['Promedio por evento', Math.round(panel.asistencias / panel.eventos.length)],
  ] as const;
  const grupos = agrupar(panel.eventos.map((e) => e.inicia), por, MAXIMO);
  const nuevas = panel.personas - panel.recurrentes;
  return (
    <>
      <dl className="tarjeta cifras">
        {cifras.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor.toLocaleString('es-CO')}</dd></div>)}
      </dl>
      <div className="columnas">
        <section className="tarjeta mayor">
          <h2>Asistentes por evento</h2>
          <Barras filas={panel.eventos.slice(0, 10).map((e) => ({ id: e.id, nombre: e.nombre, detalle: fechaCorta(e.inicia), valor: e.asistentes, enlace: `#/admin/asistentes/${e.id}` }))} />
          {panel.eventos.length > 10 && <small>Se muestran los 10 más recientes.</small>}
        </section>
        <section className="tarjeta menor">
          <h2>Quienes más asisten</h2>
          <ol className="frecuentes">
            {panel.frecuentes.map((p, i) => <li key={i}><span>{p.nombre}</span><strong>{p.eventos} {p.eventos === 1 ? 'evento' : 'eventos'}</strong></li>)}
          </ol>
          {!panel.frecuentes.length && <p>Todavía no hay asistentes.</p>}
        </section>
        <section className="tarjeta mayor">
          <div className="titulo">
            <h2>Eventos por {por}</h2>
            <div className="selector">
              {(['semana', 'mes'] as const).map((opcion) => (
                <button key={opcion} aria-pressed={por === opcion} onClick={() => setPor(opcion)}>{opcion === 'semana' ? 'Semana' : 'Mes'}</button>
              ))}
            </div>
          </div>
          <Columnas grupos={grupos} />
          {grupos.length === MAXIMO && <small>Se muestran {por === 'semana' ? `las últimas ${MAXIMO} semanas` : `los últimos ${MAXIMO} meses`}.</small>}
        </section>
        <section className="tarjeta menor">
          <h2>Nuevas y recurrentes</h2>
          <Barras filas={[{ id: 'n', nombre: 'Primera vez', valor: nuevas }, { id: 'r', nombre: 'Han vuelto', valor: panel.recurrentes }]} />
          <h2>Por sexo</h2>
          <Barras filas={Object.entries(panel.sexos).sort((a, b) => b[1] - a[1]).map(([nombre, valor]) => ({ id: nombre, nombre, valor }))} />
          <h2>Registros por revisar</h2>
          <dl className="revisar">
            <div><dt>Agregados a mano</dt><dd>{panel.manuales}</dd></div>
            <div><dt>Guardados sin internet</dt><dd>{panel.sinConexion}</dd></div>
          </dl>
        </section>
      </div>
    </>
  );
}

function Barras({ filas }: { filas: { id: string; nombre: string; detalle?: string; valor: number; enlace?: string }[] }) {
  const maximo = Math.max(1, ...filas.map((f) => f.valor));
  return (
    <ul className="barras">
      {filas.map((f) => (
        <li key={f.id}>
          <span>{f.enlace ? <a href={f.enlace}>{f.nombre}</a> : f.nombre}{f.detalle && <small>{f.detalle}</small>}</span>
          <i><b style={{ width: `${(f.valor / maximo) * 100}%` }} /></i>
          <strong>{f.valor}</strong>
        </li>
      ))}
    </ul>
  );
}

function Columnas({ grupos }: { grupos: { etiqueta: string; cantidad: number }[] }) {
  const maximo = Math.max(1, ...grupos.map((g) => g.cantidad));
  return (
    <ul className="barras-verticales">
      {grupos.map((g, i) => (
        <li key={i}><strong>{g.cantidad}</strong><i style={{ height: `${(g.cantidad / maximo) * 130}px` }} /><small>{g.etiqueta}</small></li>
      ))}
    </ul>
  );
}
