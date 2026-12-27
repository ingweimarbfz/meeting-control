import { useEffect, useMemo, useRef, useState } from 'react';
import { MdCheckCircle, MdDownload, MdSearch } from 'react-icons/md';
import { api, type Repetida } from '../api';
import { conFecha, descargarExcel } from '../excel';
import { fechaCorta } from '../fechas';
import { normalizar } from '../texto';
import { Avatar } from './Avatar';
import { Barras, Tarjeta } from './Graficas';
import type { Acceso } from './Marco';

const AL_COMIENZO = 10;

/** Personas que están, por su documento, en las listas de más de un líder. Un líder solo ve los nombres de los otros. */
export function Repetidas({ acceso, propio }: { acceso: Acceso; propio: boolean }) {
  const [personas, setPersonas] = useState<Repetida[]>();
  const [error, setError] = useState('');
  const [de, setDe] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [todas, setTodas] = useState(false);
  const seccion = useRef<HTMLElement>(null);
  useEffect(() => {
    api.verRepetidas(propio, acceso.token).then(setPersonas, (e) => setError(acceso.fallo(e)));
  }, []);
  // Quien llega desde un aviso ve la tabla de una vez.
  useEffect(() => {
    if (personas && window.location.hash.endsWith('/repetidas')) seccion.current?.scrollIntoView();
  }, [personas]);

  const lideres = useMemo(() => {
    const nombres = new Map(personas?.flatMap((p) => p.apariciones.map((a) => [a.liderId, a.lider] as const)));
    return [...nombres].sort((a, b) => a[1].localeCompare(b[1]));
  }, [personas]);
  // Cuántas personas comparte cada pareja de líderes; para un líder, cuántas comparte con cada uno de los otros.
  const parejas = useMemo(() => {
    const total: Record<string, { nombre: string; valor: number; clave: string }> = {};
    const sumar = (clave: string, nombre: string) => { (total[clave] ??= { nombre, valor: 0, clave }).valor++; };
    personas?.forEach(({ apariciones }) => {
      const unicos = [...apariciones].sort((a, b) => a.lider.localeCompare(b.lider));
      if (propio) unicos.filter((a) => a.lista === undefined).forEach((a) => sumar(a.liderId, a.lider));
      else unicos.forEach((a, i) => unicos.slice(i + 1).forEach((b) => sumar(`${a.liderId} ${b.liderId}`, `${a.lider} y ${b.lider}`)));
    });
    return Object.values(total);
  }, [personas, propio]);

  const visibles = (personas ?? []).filter((p) =>
    (!de || p.apariciones.some((a) => a.liderId === de)) && normalizar(`${p.nombre} ${p.documento}`).includes(normalizar(busqueda.trim())));

  const descargar = () => descargarExcel(
    conFecha('Personas en varias listas'),
    [['Nombre', 28], ['Documento', 16], ['Líder', 28], ['Lista', 28], ['Celular', 16], ['Agregada', 18]],
    visibles.flatMap((p) => p.apariciones.map((a) => [a.nombre ?? p.nombre, p.documento, a.lider, a.lista ?? '', a.celular ?? '', a.creadoEn ? fechaCorta(a.creadoEn) : ''])),
  ).catch(() => acceso.avisar('No pudimos crear el archivo de Excel. Intenta de nuevo.', true));

  if (error) return <p role="alert" className="aviso error">{error}</p>;
  if (!personas) return <p className="cargando">Cruzando las listas…</p>;
  if (!personas.length) {
    return <section className="tarjeta sin-repetidas" id="repetidas" ref={seccion}><MdCheckCircle /><p>{propio ? 'Ninguna persona de tus listas está con otro líder.' : 'Ninguna persona está en las listas de varios líderes.'}</p></section>;
  }
  return (
    <div className="cruce">
      <section className="tarjeta tabla apilable" id="repetidas" ref={seccion}>
        <div className="tabla-titulo">
          <div>
            <h2>Personas en listas de varios líderes</h2>
            <small>{propio ? 'Comparamos por número de documento. De los otros líderes solo ves el nombre.' : 'Comparamos por número de documento. Abre las listas de un líder para corregirlas.'}</small>
          </div>
          <button className="boton-claro" disabled={!visibles.length} onClick={descargar}><MdDownload />Excel</button>
        </div>
        <div className="fila tabla-filtros filtros">
          <label>Buscar
            <span className="con-icono"><MdSearch /><input type="search" placeholder="Nombre o documento" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></span>
          </label>
          {!propio && (
            <label>Líder
              <select value={de} onChange={(e) => setDe(e.target.value)}>
                <option value="">Todos</option>
                {lideres.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
              </select>
            </label>
          )}
        </div>
        {!visibles.length && <p className="vacio">Ninguna persona coincide con la búsqueda.</p>}
        {visibles.length > 0 && (
          <table>
            <thead><tr><th>Persona</th>{propio && <th>Tu lista</th>}<th>{propio ? 'También está con' : 'Líderes y listas'}</th></tr></thead>
            <tbody>
              {visibles.slice(0, todas ? undefined : AL_COMIENZO).map((p) => {
                const suya = propio && p.apariciones.find((a) => a.lista !== undefined);
                return (
                  <tr key={p.documento}>
                    <th scope="row"><div className="persona"><Avatar nombre={p.nombre} /><span>{p.nombre}<small>Doc. {p.documento}</small></span></div></th>
                    {propio && <td className="de-lista">{suya && suya.lista}</td>}
                    <td>
                      <ul className="apariciones">
                        {p.apariciones.filter((a) => a !== suya).map((a) => (
                          <li key={a.liderId}>
                            {propio ? <strong>{a.lider}</strong> : <a href={`#/admin/listados/${a.liderId}`}>{a.lider}</a>}
                            {a.lista !== undefined && <small>{[a.lista || 'Sin lista', a.celular, a.creadoEn && `desde el ${fechaCorta(a.creadoEn)}`].filter(Boolean).join(', ')}</small>}
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {visibles.length > AL_COMIENZO && <p className="ver-todas"><button className="enlace" onClick={() => setTodas(!todas)}>{todas ? 'Ver menos' : `Ver las ${visibles.length}`}</button></p>}
      </section>
      <Tarjeta titulo={propio ? 'Personas que compartes' : 'Coincidencias entre líderes'} detalle={propio ? 'Con cada uno de los otros líderes' : 'Personas que comparte cada pareja'}>
        <Barras maximo={8} filas={parejas.map((p) => ({ ...p, detalle: p.valor === 1 ? '1 persona en común' : `${p.valor} personas en común` }))} />
      </Tarjeta>
    </div>
  );
}
