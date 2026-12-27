import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { MdDelete, MdDownload, MdEdit, MdGroups, MdPersonAdd, MdPhotoCamera, MdPrint, MdRefresh, MdSearch, MdVisibility } from 'react-icons/md';
import { api, type Asistente, type Configuracion, type Evento } from '../api';
import { conFecha, descargarExcel } from '../excel';
import { normalizar } from '../texto';
import { fechaCorta, fechaLarga, fechaYHora, hora } from '../fechas';
import type { Acceso } from './Marco';
import { Avatar } from './Avatar';
import { EditarAsistente } from './EditarAsistente';
import { Confirmar, Dialogo } from './Dialogo';
import { CampoFoto } from './CampoFoto';
import { FichaAsistente, textoUbicacion } from './FichaAsistente';
import { CampoMedio, describirMedio, MEDIO_VACIO, mediosDe } from './CampoMedio';
import { ReporteAsistencia } from './ReporteAsistencia';
import { CamposPersona, PERSONA_VACIA } from './CamposPersona';

interface Props {
  acceso: Acceso;
  eventoId?: string;
  marca: Configuracion;
}

const FILTROS = {
  todos: 'Todos',
  manual: 'Registros manuales',
  sinConexion: 'Guardados sin internet',
  equipo: 'Varios desde el mismo equipo',
};

export function Asistentes({ acceso, eventoId, marca }: Props) {
  const [eventos, setEventos] = useState<Evento[]>();
  const [asistentes, setAsistentes] = useState<Asistente[]>();
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<keyof typeof FILTROS>('todos');
  const [agregando, setAgregando] = useState(false);
  const [porEliminar, setPorEliminar] = useState<Asistente>();
  const [editando, setEditando] = useState<Asistente>();
  const [viendo, setViendo] = useState('');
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

  const descripcionFiltro = [
    filtro !== 'todos' && `Filtro: ${FILTROS[filtro].toLowerCase()}.`,
    busqueda.trim() && `Búsqueda: «${busqueda.trim()}».`,
  ].filter(Boolean).join(' ');

  const eliminar = async (a: Asistente) => {
    setEliminando(true);
    try {
      await api.eliminarAsistente(a.id, acceso.token);
      setAsistentes((lista) => lista?.filter((otro) => otro.id !== a.id));
      acceso.avisar(`Eliminaste el registro de ${a.nombre}.`);
    } catch (e) {
      acceso.avisar(acceso.fallo(e), true);
    } finally {
      setEliminando(false);
      setPorEliminar(undefined);
    }
  };

  const descargar = async () => {
    if (!evento) return;
    await descargarExcel(
      conFecha(`Asistentes - ${evento.nombre}`, evento.inicia),
      [['Nombre', 28], ['Documento', 16], ['Sexo', 16], ['Celular', 16], ['Correo', 28], ['Dirección', 28], ['Hora', 26], ['Ubicación', 22], ['Sin conexión', 14], ['Registros desde el mismo equipo', 20], ['Registrado por', 26], ['Fotografía', 12], ['Cómo se enteró', 30]],
      visibles.map((a) => [
        a.nombre, a.documento, a.sexo, a.celular, a.correo, a.direccion, fechaYHora(a.hora), textoUbicacion(a),
        a.sinConexion ? 'Sí' : 'No', String(porEquipo[a.equipoId] ?? ''), a.registradoPor, a.conFoto ? 'Sí' : 'No', describirMedio(a),
      ]),
    );
  };

  if (eventos && !evento) {
    return <main><h1>Asistentes</h1><p>{eventoId ? 'Ese evento no existe.' : 'Crea un evento para ver aquí a sus asistentes.'}</p></main>;
  }

  return (
    <main>
      {evento && visibles.length > 0 && <ReporteAsistencia evento={evento} marca={marca} personas={visibles} total={asistentes!.length} filtro={descripcionFiltro} />}
      <div className="titulo no-imprimir">
        <div>
          <h1>{evento?.nombre ?? 'Asistentes'}</h1>
          {evento && <p>{fechaLarga(evento.inicia)}, {evento.lugar}</p>}
        </div>
        <div className="fila">
          {acceso.editar && <button className="boton" disabled={!evento} onClick={() => setAgregando(true)}><MdPersonAdd />Registro manual</button>}
          <button className="boton-claro" disabled={!visibles.length} onClick={() => descargar().catch(() => acceso.avisar('No pudimos crear el archivo de Excel. Intenta de nuevo.', true))}><MdDownload />Descargar Excel</button>
          <button className="boton-claro" disabled={!visibles.length} onClick={() => window.print()}><MdPrint />Imprimir o guardar PDF</button>
          <button className="boton-icono con-borde" title="Actualizar" aria-label="Actualizar" disabled={!evento} onClick={cargar}><MdRefresh /></button>
        </div>
      </div>
      <p role="alert" className="aviso error no-imprimir">{error}</p>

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
          <select value={filtro} onChange={(e) => setFiltro(e.target.value as keyof typeof FILTROS)}>
            {Object.entries(FILTROS).map(([valor, nombre]) => <option key={valor} value={valor}>{nombre}</option>)}
          </select>
        </label>
      </div>

      <section className="tarjeta tabla no-imprimir">
        <p className="conteo">{asistentes ? `${visibles.length} de ${asistentes.length} asistentes` : !error && 'Cargando asistentes…'}</p>
        {visibles.length > 0 && (
          <table>
            <thead><tr><th>Persona</th><th>Contacto</th><th>Dirección</th><th>Hora</th><th>Ubicación</th><th className="acciones">Acciones</th></tr></thead>
            <tbody>
              {visibles.map((a) => (
                <tr key={a.id}>
                  <th scope="row"><div className="persona"><Avatar nombre={a.nombre} /><span>{a.nombre}<small>Doc. {a.documento}, {a.sexo}</small>{a.conFoto && <small className="con-foto"><MdPhotoCamera />Con fotografía</small>}</span></div></th>
                  <td>{a.celular || 'Sin celular'}<small>{a.correo}</small></td>
                  <td>{a.direccion}</td>
                  <td>{hora(a.hora)}{a.sinConexion && <small>Sin internet, por revisar</small>}</td>
                  <td>{textoUbicacion(a)}{a.ubicacion !== 'manual' && a.registradoPor && <small>En la mesa</small>}{!a.registradoPor && porEquipo[a.equipoId] > 1 && <small>{porEquipo[a.equipoId]} desde el mismo equipo</small>}</td>
                  <td className="acciones">
                    <div>
                      <button className="boton-icono" title="Ver fotografía y datos" aria-label={`Ver fotografía y datos de ${a.nombre}`} onClick={() => setViendo(a.id)}><MdVisibility /></button>
                      {acceso.editar && marca.editarAsistentes && <button className="boton-icono" title="Editar" aria-label={`Editar a ${a.nombre}`} onClick={() => setEditando(a)}><MdEdit /></button>}
                      {acceso.editar && <button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar a ${a.nombre}`} onClick={() => setPorEliminar(a)}><MdDelete /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {asistentes?.length === 0 && <div className="vacio"><MdGroups /><p>Todavía nadie se ha registrado en este evento.</p></div>}
      </section>
      {viendo && <FichaAsistente lista={visibles} id={viendo} acceso={acceso} alElegir={setViendo} alCerrar={() => setViendo('')} />}
      {editando && (
        <EditarAsistente
          asistente={editando}
          pideMedio={Boolean(evento?.pideMedio)}
          marca={marca}
          acceso={acceso}
          alCerrar={() => setEditando(undefined)}
          alGuardar={(nuevo) => {
            setAsistentes((lista) => lista?.map((otro) => (otro.id === nuevo.id ? nuevo : otro)));
            setEditando(undefined);
          }}
        />
      )}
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
  const [foto, setFoto] = useState('');
  const [medio, setMedio] = useState(MEDIO_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      await api.agregarAsistente(evento.id, { ...datos, ...medio, foto, autorizacionVersion: marca.autorizacionVersion }, acceso.token);
      acceso.avisar(`${datos.nombre} quedó en el evento.`);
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
          <p className="nota">Úsalo cuando una persona presente no pueda registrarse, por ejemplo si le falla el GPS. Quedará marcado con tu correo.</p>
          {marca.usarFoto && evento.pideFoto && <CampoFoto foto={foto} cambiar={setFoto} trasera opcional />}
          <div className="rejilla"><CamposPersona datos={datos} cambiar={(cambio) => setDatos((actual) => ({ ...actual, ...cambio }))} />
            {evento.pideMedio && <CampoMedio opcional medios={mediosDe(marca)} datos={medio} cambiar={setMedio} />}
          </div>
          <label className="casilla">
            <input type="checkbox" required checked={datos.mayorDeEdad} onChange={(e) => setDatos({ ...datos, mayorDeEdad: e.target.checked })} />
            Es mayor de 18 años
          </label>
          <label className="casilla">
            <input type="checkbox" required checked={datos.autoriza} onChange={(e) => setDatos({ ...datos, autoriza: e.target.checked })} />
            <span>La persona escuchó y aceptó la autorización: {marca.textoAutorizacion}{foto && ' También autorizó su fotografía.'}</span>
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
