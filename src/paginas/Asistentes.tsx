import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { MdDelete, MdDownload, MdGroups, MdPersonAdd, MdPrint, MdRefresh, MdSearch } from 'react-icons/md';
import { api, type Asistente, type Configuracion, type Evento } from '../api';
import { fechaCorta, fechaLarga, fechaYHora, hora } from '../fechas';
import type { Acceso } from './Admin';
import { Avatar } from './Avatar';
import { Confirmar, Dialogo } from './Dialogo';
import { CamposPersona, PERSONA_VACIA } from './CamposPersona';

interface Props {
  acceso: Acceso;
  eventoId?: string;
  marca: Configuracion;
}

const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const ubicacion = (a: Asistente) => (a.ubicacion === 'manual' ? 'Registro manual' : `En el lugar, ${a.distanciaM} m`);

export function Asistentes({ acceso, eventoId, marca }: Props) {
  const [eventos, setEventos] = useState<Evento[]>();
  const [asistentes, setAsistentes] = useState<Asistente[]>();
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [agregando, setAgregando] = useState(false);
  const [porEliminar, setPorEliminar] = useState<Asistente>();
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState('');

  const evento = eventos?.find((e) => e.id === eventoId) ?? (eventoId ? undefined : eventos?.[0]);
  const id = evento?.id;

  const cargar = () => {
    if (!id) return;
    setError('');
    api.listarAsistentes(id, acceso.token).then(setAsistentes, (e) => setError(acceso.fallo(e)));
  };
  useEffect(() => {
    api.listarEventos(acceso.token).then(setEventos, (e) => setError(acceso.fallo(e)));
  }, []);
  useEffect(cargar, [id]);

  const porEquipo = useMemo(() => {
    const total: Record<string, number> = {};
    asistentes?.forEach((a) => { if (a.equipoId) total[a.equipoId] = (total[a.equipoId] ?? 0) + 1; });
    return total;
  }, [asistentes]);

  const visibles = (asistentes ?? []).filter((a) => {
    if (filtro === 'manual' && a.ubicacion !== 'manual') return false;
    if (filtro === 'sinConexion' && !a.sinConexion) return false;
    if (filtro === 'equipo' && !(porEquipo[a.equipoId] > 1)) return false;
    return normalizar(`${a.nombre} ${a.documento} ${a.celular} ${a.correo}`).includes(normalizar(busqueda.trim()));
  });

  const eliminar = async (a: Asistente) => {
    setError('');
    setEliminando(true);
    try {
      await api.eliminarAsistente(a.id, acceso.token);
      setAsistentes((lista) => lista?.filter((otro) => otro.id !== a.id));
    } catch (e) {
      setError(acceso.fallo(e));
    } finally {
      setEliminando(false);
      setPorEliminar(undefined);
    }
  };

  const descargarExcel = async () => {
    if (!evento) return;
    const { default: escribir } = await import('write-excel-file/browser');
    const encabezado = ['Nombre', 'Documento', 'Sexo', 'Celular', 'Correo', 'Dirección', 'Hora', 'Ubicación', 'Sin conexión', 'Registros desde el mismo equipo', 'Registrado por'];
    const filas = visibles.map((a) => [
      a.nombre, a.documento, a.sexo, a.celular, a.correo, a.direccion, fechaYHora(a.hora), ubicacion(a),
      a.sinConexion ? 'Sí' : 'No', String(porEquipo[a.equipoId] ?? ''), a.registradoPor,
    ]);
    await escribir(
      [encabezado.map((value) => ({ value, fontWeight: 'bold' as const })), ...filas.map((fila) => fila.map((value) => ({ value, type: String })))],
      { columns: [28, 16, 16, 16, 28, 28, 26, 22, 14, 20, 26].map((width) => ({ width })) },
    ).toFile(`Asistentes - ${evento.nombre.replace(/[\\/:*?"<>|]/g, ' ')} - ${fechaCorta(evento.inicia)}.xlsx`);
  };

  if (eventos && !evento) {
    return <main><h1>Asistentes</h1><p>{eventoId ? 'Ese evento no existe.' : 'Crea un evento para ver aquí a sus asistentes.'}</p></main>;
  }

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>{evento?.nombre ?? 'Asistentes'}</h1>
          {evento && <p>{fechaLarga(evento.inicia)}, {evento.lugar}</p>}
        </div>
        <div className="fila no-imprimir">
          <button className="boton" disabled={!evento} onClick={() => setAgregando(true)}><MdPersonAdd />Registro manual</button>
          <button className="boton-claro" disabled={!visibles.length} onClick={() => descargarExcel().catch(() => setError('No pudimos crear el archivo de Excel. Intenta de nuevo.'))}><MdDownload />Descargar Excel</button>
          <button className="boton-claro" disabled={!visibles.length} onClick={() => window.print()}><MdPrint />Imprimir o guardar PDF</button>
          <button className="boton-icono con-borde" title="Actualizar" aria-label="Actualizar" disabled={!evento} onClick={cargar}><MdRefresh /></button>
        </div>
      </div>
      <p role="alert" className="aviso error">{error}</p>

      {agregando && evento && (
        <Manual evento={evento} marca={marca} acceso={acceso} alCerrar={() => setAgregando(false)} alGuardar={() => { setAgregando(false); cargar(); }} />
      )}

      <div className="fila filtros no-imprimir">
        <label>Evento
          <select value={id ?? ''} onChange={(e) => { window.location.hash = `/admin/asistentes/${e.target.value}`; }}>
            {eventos?.map((e) => <option key={e.id} value={e.id}>{e.nombre}, {fechaCorta(e.inicia)}</option>)}
          </select>
        </label>
        <label>Buscar
          <span className="con-icono"><MdSearch /><input type="search" placeholder="Nombre, documento, celular o correo" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></span>
        </label>
        <label>Mostrar
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            <option value="todos">Todos</option>
            <option value="manual">Registros manuales</option>
            <option value="sinConexion">Guardados sin internet</option>
            <option value="equipo">Varios desde el mismo equipo</option>
          </select>
        </label>
      </div>

      <section className="tarjeta tabla">
        <p className="conteo">{asistentes ? `${visibles.length} de ${asistentes.length} asistentes` : !error && 'Cargando asistentes…'}</p>
        {visibles.length > 0 && (
          <table>
            <thead><tr><th>Persona</th><th>Contacto</th><th>Dirección</th><th>Hora</th><th>Ubicación</th><th className="no-imprimir acciones">Acciones</th></tr></thead>
            <tbody>
              {visibles.map((a) => (
                <tr key={a.id}>
                  <th scope="row"><div className="persona"><Avatar nombre={a.nombre} /><span>{a.nombre}<small>Doc. {a.documento}, {a.sexo}</small></span></div></th>
                  <td>{a.celular || 'Sin celular'}<small>{a.correo}</small></td>
                  <td>{a.direccion}</td>
                  <td>{hora(a.hora)}{a.sinConexion && <small>Sin internet, por revisar</small>}</td>
                  <td>{ubicacion(a)}{a.ubicacion !== 'manual' && a.registradoPor && <small>En la mesa</small>}{!a.registradoPor && porEquipo[a.equipoId] > 1 && <small>{porEquipo[a.equipoId]} desde el mismo equipo</small>}</td>
                  <td className="no-imprimir acciones"><button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar a ${a.nombre}`} onClick={() => setPorEliminar(a)}><MdDelete /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {asistentes?.length === 0 && <div className="vacio"><MdGroups /><p>Todavía nadie se ha registrado en este evento.</p></div>}
      </section>
      {porEliminar && (
        <Confirmar
          titulo="Eliminar el registro"
          texto={`Se borrarán los datos de ${porEliminar.nombre} en este evento. No se puede deshacer.`}
          accion="Eliminar"
          ocupado={eliminando}
          alAceptar={() => eliminar(porEliminar)}
          alCerrar={() => setPorEliminar(undefined)}
        />
      )}
    </main>
  );
}

interface ManualProps {
  evento: Evento;
  marca: Configuracion;
  acceso: Acceso;
  alCerrar: () => void;
  alGuardar: () => void;
}

function Manual({ evento, marca, acceso, alCerrar, alGuardar }: ManualProps) {
  const [datos, setDatos] = useState(PERSONA_VACIA);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      await api.agregarAsistente(evento.id, { ...datos, autorizacionVersion: marca.autorizacionVersion }, acceso.token);
      alGuardar();
    } catch (e) {
      setError(acceso.fallo(e));
      setGuardando(false);
    }
  };

  return (
    <Dialogo titulo="Registro manual" ancho alCerrar={alCerrar}>
      <form onSubmit={guardar} className="campos">
        <div className="dialogo-cuerpo">
          <p className="nota">Úsalo cuando a una persona presente le falle el GPS. Quedará marcado con tu correo.</p>
          <div className="rejilla"><CamposPersona datos={datos} cambiar={(cambio) => setDatos((actual) => ({ ...actual, ...cambio }))} /></div>
          <label className="casilla">
            <input type="checkbox" required checked={datos.mayorDeEdad} onChange={(e) => setDatos({ ...datos, mayorDeEdad: e.target.checked })} />
            Es mayor de 18 años
          </label>
          <label className="casilla">
            <input type="checkbox" required checked={datos.autoriza} onChange={(e) => setDatos({ ...datos, autoriza: e.target.checked })} />
            <span>La persona escuchó y aceptó la autorización: {marca.textoAutorizacion}</span>
          </label>
          <p role="alert" className="aviso error">{error}</p>
        </div>
        <footer>
          <button type="button" className="boton-claro" onClick={alCerrar}>Cancelar</button>
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar registro'}</button>
        </footer>
      </form>
    </Dialogo>
  );
}
