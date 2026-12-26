import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { MdContacts, MdDelete, MdDownload, MdEdit, MdPersonAdd, MdSearch } from 'react-icons/md';
import { api, type Configuracion, type Integrante, type PerfilLider } from '../api';
import { conFecha, descargarExcel } from '../excel';
import { fechaCorta, fechaYHora } from '../fechas';
import { normalizar } from '../texto';
import { Avatar } from './Avatar';
import { CamposPersona, PERSONA_VACIA } from './CamposPersona';
import { CamposTerritorio, describirZona } from './CamposTerritorio';
import { Confirmar, Dialogo } from './Dialogo';
import type { Acceso } from './Marco';

interface Props {
  acceso: Acceso;
  marca: Configuracion;
  /** Con `lider`, es su propio listado. Sin él, un administrador ve los de todos. */
  lider?: PerfilLider;
  /** Listado que el administrador abre desde la página de líderes. */
  liderId?: string;
}

export function Personas({ acceso, marca, lider, liderId = '' }: Props) {
  const propio = Boolean(lider);
  const [personas, setPersonas] = useState<Integrante[]>();
  const [de, setDe] = useState(liderId);
  const [ciudad, setCiudad] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [editando, setEditando] = useState<Integrante | 'nueva'>();
  const [porEliminar, setPorEliminar] = useState<Integrante>();
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.listarPersonas(propio, acceso.token).then(setPersonas, (e) => setError(acceso.fallo(e)));
  }, []);

  const lideres = useMemo(() => [...new Map(personas?.map((p) => [p.liderId, p.lider]))].sort((a, b) => a[1].localeCompare(b[1])), [personas]);
  const ciudades = useMemo(() => [...new Set(personas?.map((p) => p.ciudad))].sort((a, b) => a.localeCompare(b)), [personas]);
  const visibles = (personas ?? []).filter((p) =>
    (!de || p.liderId === de) && (!ciudad || p.ciudad === ciudad)
    && normalizar(`${p.nombre} ${p.documento} ${p.celular} ${p.correo} ${p.zonaNombre}`).includes(normalizar(busqueda.trim())));

  const eliminar = async (persona: Integrante) => {
    setError('');
    setEliminando(true);
    try {
      await api.eliminarPersona(propio, persona.id, acceso.token);
      setPersonas((lista) => lista?.filter((otra) => otra.id !== persona.id));
    } catch (e) {
      setError(acceso.fallo(e));
    } finally {
      setEliminando(false);
      setPorEliminar(undefined);
    }
  };

  const descargar = () => descargarExcel(
    conFecha(lider ? `Listado de ${lider.nombre}` : 'Listados de líderes'),
    [['Líder', 26], ['Sector', 18], ['Nombre', 28], ['Documento', 16], ['Sexo', 16], ['Celular', 16], ['Correo', 28], ['Dirección', 28], ['Departamento', 20], ['Ciudad', 20], ['Tipo de zona', 16], ['Zona', 22], ['Agregada', 26]],
    visibles.map((p) => [p.lider, p.sector, p.nombre, p.documento, p.sexo, p.celular, p.correo, p.direccion, p.departamento, p.ciudad, p.zonaTipo, p.zonaNombre, fechaYHora(p.creadoEn)]),
  ).catch(() => setError('No pudimos crear el archivo de Excel. Intenta de nuevo.'));

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>{propio ? 'Mi listado' : 'Listados'}</h1>
          <p>{propio ? 'Las personas que tienes a tu cargo. Solo tú y el administrador las ven.' : 'Las personas que cada líder tiene a su cargo.'}</p>
        </div>
        <div className="fila">
          {propio && <button className="boton" onClick={() => setEditando('nueva')}><MdPersonAdd />Agregar persona</button>}
          <button className="boton-claro" disabled={!visibles.length} onClick={descargar}><MdDownload />Descargar Excel</button>
        </div>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!personas && !error && <p className="cargando">Cargando personas…</p>}
      {personas?.length === 0 && (
        <section className="tarjeta vacio"><MdContacts /><p>{propio ? 'Tu listado está vacío. Agrega a la primera persona.' : 'Ningún líder ha agregado personas todavía.'}</p></section>
      )}
      {personas && personas.length > 0 && (
        <>
          <div className="fila filtros">
            {!propio && (
              <label>Líder
                <select value={de} onChange={(e) => setDe(e.target.value)}>
                  <option value="">Todos</option>
                  {/* Un líder sin personas no está en los datos, pero puede ser el que se abrió. */}
                  {de && !lideres.some(([id]) => id === de) && <option value={de}>Este líder, sin personas</option>}
                  {lideres.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
                </select>
              </label>
            )}
            <label>Buscar
              <span className="con-icono"><MdSearch /><input type="search" placeholder="Nombre, documento, celular o zona" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></span>
            </label>
            <label>Ciudad
              <select value={ciudad} onChange={(e) => setCiudad(e.target.value)}>
                <option value="">Todas</option>
                {ciudades.map((nombre) => <option key={nombre}>{nombre}</option>)}
              </select>
            </label>
          </div>
          <section className="tarjeta tabla apilable">
            <p className="conteo">{visibles.length} de {personas.length} personas</p>
            {visibles.length > 0 && (
              <table>
                <thead><tr><th>Persona</th><th>Contacto</th><th>Territorio</th>{propio ? <th>Agregada</th> : <th>Líder</th>}<th className="acciones">Acciones</th></tr></thead>
                <tbody>
                  {visibles.map((p) => (
                    <tr key={p.id}>
                      <th scope="row"><div className="persona"><Avatar nombre={p.nombre} /><span>{p.nombre}<small>Doc. {p.documento}, {p.sexo}</small></span></div></th>
                      <td>{p.celular || 'Sin celular'}<small>{p.correo}</small></td>
                      <td>{p.ciudad}, {p.departamento}<small>{[describirZona(p), p.direccion].filter(Boolean).join(', ')}</small></td>
                      <td>{propio ? fechaCorta(p.creadoEn) : <>{p.lider}<small>{p.sector}</small></>}</td>
                      <td className="acciones">
                        <div>
                          <button className="boton-icono" title="Editar" aria-label={`Editar a ${p.nombre}`} onClick={() => setEditando(p)}><MdEdit /></button>
                          <button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar a ${p.nombre}`} onClick={() => setPorEliminar(p)}><MdDelete /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
      {editando && (
        <Formulario
          persona={editando === 'nueva' ? undefined : editando}
          lider={lider}
          marca={marca}
          acceso={acceso}
          alCerrar={() => setEditando(undefined)}
          alGuardar={(persona) => setPersonas((lista = []) => (lista.some((otra) => otra.id === persona.id) ? lista.map((otra) => (otra.id === persona.id ? persona : otra)) : [persona, ...lista]))}
        />
      )}
      {porEliminar && (
        <Confirmar
          titulo="Eliminar a la persona"
          texto={`Se borrarán los datos de ${porEliminar.nombre} de este listado. No se puede deshacer.`}
          accion="Eliminar"
          ocupado={eliminando}
          alAceptar={() => eliminar(porEliminar)}
          alCerrar={() => setPorEliminar(undefined)}
        />
      )}
    </main>
  );
}

interface FormularioProps {
  persona?: Integrante;
  lider?: PerfilLider;
  marca: Configuracion;
  acceso: Acceso;
  alCerrar: () => void;
  alGuardar: (persona: Integrante) => void;
}

function Formulario({ persona, lider, marca, acceso, alCerrar, alGuardar }: FormularioProps) {
  // Casi siempre la persona vive donde su líder: el territorio empieza con el suyo.
  const [datos, setDatos] = useState(() => ({
    ...PERSONA_VACIA,
    departamento: lider?.departamento ?? '', ciudad: lider?.ciudad ?? '', zonaTipo: lider?.zonaTipo ?? '', zonaNombre: lider?.zonaNombre ?? '',
    ...persona,
    // Quien ya está en el listado aceptó al agregarse.
    mayorDeEdad: Boolean(persona), autoriza: Boolean(persona),
  }));
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error?: boolean }>();
  const cambiar = (cambio: Partial<typeof datos>) => setDatos((actual) => ({ ...actual, ...cambio }));

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    const otra = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'otra';
    setGuardando(true);
    setAviso(undefined);
    try {
      const guardada = await api.guardarPersona(Boolean(lider), { ...datos, autorizacionVersion: marca.autorizacionVersion }, acceso.token);
      alGuardar(guardada);
      if (!otra) {
        alCerrar();
        return;
      }
      // El territorio se conserva para la siguiente persona.
      cambiar(PERSONA_VACIA);
      setAviso({ texto: `${guardada.nombre} quedó en tu listado.` });
    } catch (e) {
      setAviso({ texto: acceso.fallo(e), error: true });
    }
    setGuardando(false);
  };

  return (
    <Dialogo titulo={persona ? 'Editar persona' : 'Agregar persona'} ancho alCerrar={alCerrar}>
      <form onSubmit={guardar} className="campos">
        <div className="dialogo-cuerpo">
          <div className="rejilla">
            <CamposPersona datos={datos} cambiar={cambiar} />
            <CamposTerritorio datos={datos} cambiar={cambiar} />
          </div>
          {!persona && (
            <>
              <label className="casilla">
                <input type="checkbox" required checked={datos.mayorDeEdad} onChange={(e) => cambiar({ mayorDeEdad: e.target.checked })} />
                Es mayor de 18 años
              </label>
              <label className="casilla">
                <input type="checkbox" required checked={datos.autoriza} onChange={(e) => cambiar({ autoriza: e.target.checked })} />
                <span>La persona escuchó y aceptó la autorización: {marca.textoListados}</span>
              </label>
            </>
          )}
          <p role="status" className={aviso?.error ? 'aviso error' : 'aviso'}>{aviso?.texto}</p>
        </div>
        <footer>
          <button type="button" className="boton-claro" onClick={alCerrar}>{persona ? 'Cancelar' : 'Cerrar'}</button>
          {!persona && <button className="boton-claro" value="otra" disabled={guardando}>Guardar y agregar otra</button>}
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </footer>
      </form>
    </Dialogo>
  );
}
