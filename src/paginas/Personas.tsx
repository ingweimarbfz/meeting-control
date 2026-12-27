import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { MdContacts, MdDelete, MdDownload, MdEdit, MdPeopleAlt, MdPersonAdd, MdPlaylistAdd, MdSearch } from 'react-icons/md';
import { api, type Configuracion, type Integrante, type Lista, type Listados, type PerfilLider } from '../api';
import { conFecha, descargarExcel } from '../excel';
import { fechaCorta, fechaYHora } from '../fechas';
import { normalizar } from '../texto';
import { AficheDeLista } from './AficheDeLista';
import { Avatar } from './Avatar';
import { CamposPersona, PERSONA_VACIA } from './CamposPersona';
import { CamposTerritorio, describirZona } from './CamposTerritorio';
import { Confirmar, Dialogo } from './Dialogo';
import { FormularioDeLista, TarjetasDeListas } from './Listas';
import type { Acceso } from './Marco';

interface Props {
  acceso: Acceso;
  marca: Configuracion;
  /** Con `lider`, son sus propias listas. Sin él, un administrador ve las de todos. */
  lider?: PerfilLider;
  /** Líder que el administrador abre desde la página de líderes. */
  liderId?: string;
}

export function Personas({ acceso, marca, lider, liderId = '' }: Props) {
  const propio = Boolean(lider);
  // Una marca guardada antes de esta opción no la trae: siempre se podía.
  const puedeEditar = propio || marca.editarPersonas !== false;
  const [listados, setListados] = useState<Listados>();
  const [de, setDe] = useState(lider?.id ?? liderId);
  const [enLista, setEnLista] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [editando, setEditando] = useState<Integrante | 'nueva'>();
  const [editandoLista, setEditandoLista] = useState<Lista | 'nueva'>();
  const [verQr, setVerQr] = useState('');
  const [porEliminar, setPorEliminar] = useState<{ persona: Integrante } | { lista: Lista }>();
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState('');

  const cargar = () => api.verListados(propio, acceso.token).then(setListados, (e) => setError(acceso.fallo(e)));
  useEffect(() => { cargar(); }, []);

  const personas = listados?.personas;
  // El conteo sale de las personas en pantalla, que cambian sin volver a cargar.
  const listas = useMemo(
    () => listados?.listas.map((l) => ({ ...l, personas: listados.personas.filter((p) => p.listaId === l.id).length })).sort((a, b) => a.nombre.localeCompare(b.nombre)) ?? [],
    [listados],
  );
  const delLider = listas.filter((l) => l.liderId === de);
  const nombreDeLista = (id: string) => listas.find((l) => l.id === id)?.nombre ?? '';
  const ciudades = useMemo(() => [...new Set(personas?.map((p) => p.ciudad))].sort((a, b) => a.localeCompare(b)), [personas]);
  const visibles = (personas ?? []).filter((p) =>
    (!de || p.liderId === de) && (!enLista || p.listaId === enLista) && (!ciudad || p.ciudad === ciudad)
    && normalizar(`${p.nombre} ${p.documento} ${p.celular} ${p.correo} ${p.zonaNombre}`).includes(normalizar(busqueda.trim())));

  const eliminar = async (que: NonNullable<typeof porEliminar>) => {
    setEliminando(true);
    try {
      if ('persona' in que) {
        await api.eliminarPersona(propio, que.persona.id, acceso.token);
        setListados((l) => l && { ...l, personas: l.personas.filter((otra) => otra.id !== que.persona.id) });
        acceso.avisar(`${que.persona.nombre} ya no está en la lista.`);
      } else {
        await api.eliminarLista(propio, que.lista.id, acceso.token);
        setListados((l) => l && { ...l, listas: l.listas.filter((otra) => otra.id !== que.lista.id) });
        setEnLista('');
        acceso.avisar(`Eliminaste la lista ${que.lista.nombre}.`);
      }
    } catch (e) {
      acceso.avisar(acceso.fallo(e), true);
    } finally {
      setEliminando(false);
      setPorEliminar(undefined);
    }
  };

  const cambiarLista = (lista: Lista) => setListados((l) => l && { ...l, listas: [...l.listas.filter((otra) => otra.id !== lista.id), lista] });
  const guardada = (lista: Lista) => {
    cambiarLista(lista);
    setEnLista(lista.id);
    setEditandoLista(undefined);
    acceso.avisar(`Guardaste la lista ${lista.nombre}.`);
    if (editandoLista === 'nueva') setVerQr(lista.id);
    // Al corregir el lugar, el servidor también lo cambia en las personas.
    else cargar();
  };

  const descargar = () => descargarExcel(
    conFecha(lider ? `Listas de ${lider.nombre}` : 'Listas de líderes'),
    [['Líder', 26], ['Sector', 18], ['Lista', 26], ['Nombre', 28], ['Documento', 16], ['Sexo', 16], ['Celular', 16], ['Correo', 28], ['Dirección', 28], ['Departamento', 20], ['Ciudad', 20], ['Tipo de zona', 16], ['Zona', 22], ['Agregada', 26], ['Por QR', 10], ['También está con', 30]],
    visibles.map((p) => [p.lider, p.sector, nombreDeLista(p.listaId), p.nombre, p.documento, p.sexo, p.celular, p.correo, p.direccion, p.departamento, p.ciudad, p.zonaTipo, p.zonaNombre, fechaYHora(p.creadoEn), p.porQr ? 'Sí' : 'No', p.tambienEn.join(', ')]),
  ).catch(() => acceso.avisar('No pudimos crear el archivo de Excel. Intenta de nuevo.', true));

  const conQr = listas.find((l) => l.id === verQr);
  if (conQr) {
    return (
      <AficheDeLista
        lista={conQr}
        lider={listados!.lideres.find((l) => l.id === conQr.liderId)?.nombre ?? ''}
        propio={propio}
        marca={marca}
        acceso={acceso}
        alCambiar={cambiarLista}
        alVolver={() => { setVerQr(''); cargar(); }}
      />
    );
  }

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>{propio ? 'Mis listas' : 'Listados'}</h1>
          <p>{propio ? 'Una lista por barrio, vereda o grupo. Agrega a cada persona o comparte el QR para que se registren solas.' : 'Las listas de cada líder y las personas a su cargo.'}</p>
        </div>
        <div className="fila">
          {propio && listas.length > 0 && <button className="boton" onClick={() => setEditando('nueva')}><MdPersonAdd />Agregar persona</button>}
          <button className="boton-claro" disabled={!visibles.length} onClick={descargar}><MdDownload />Descargar Excel</button>
        </div>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!listados && !error && <p className="cargando">Cargando listas…</p>}
      {listados && propio && !listas.length && (
        <section className="tarjeta vacio">
          <MdPlaylistAdd />
          <p>Crea tu primera lista, por ejemplo una por cada barrio o vereda. Después agregas a las personas.</p>
          <button className="boton" onClick={() => setEditandoLista('nueva')}>Crear lista</button>
        </section>
      )}
      {listados?.lideres.length === 0 && <section className="tarjeta vacio"><MdContacts /><p>Todavía no hay líderes. Créalos en la sección Líderes.</p></section>}
      {listados && listados.lideres.length > 0 && (!propio || listas.length > 0) && (
        <>
          {!propio && (
            <div className="fila filtros">
              <label>Líder
                <select value={de} onChange={(e) => { setDe(e.target.value); setEnLista(''); }}>
                  <option value="">Todos</option>
                  {listados.lideres.map(({ id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
                </select>
                {!de && <small>Elige un líder para ver sus listas y sus QR.</small>}
              </label>
            </div>
          )}
          {de && (
            <TarjetasDeListas
              listas={delLider}
              total={listados.personas.filter((p) => p.liderId === de).length}
              elegida={enLista}
              editar={acceso.editar}
              alElegir={setEnLista}
              alCrear={() => setEditandoLista('nueva')}
              alVerQr={(lista) => setVerQr(lista.id)}
              alEditar={setEditandoLista}
              alEliminar={(lista) => setPorEliminar({ lista })}
            />
          )}
          <div className="fila filtros">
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
            <p className="conteo">{visibles.length} de {personas!.length} personas</p>
            {!visibles.length && <p className="vacio">{busqueda || ciudad ? 'Ninguna persona coincide con la búsqueda.' : 'Todavía no hay personas aquí.'}</p>}
            {visibles.length > 0 && (
              <table>
                <thead><tr><th>Persona</th><th>Contacto</th><th>Territorio</th><th>Lista</th>{propio ? <th>Agregada</th> : <th>Líder</th>}{acceso.editar && <th className="acciones">Acciones</th>}</tr></thead>
                <tbody>
                  {visibles.map((p) => (
                    <tr key={p.id}>
                      <th scope="row"><div className="persona"><Avatar nombre={p.nombre} /><span>{p.nombre}<small>Doc. {p.documento}, {p.sexo}</small>{p.tambienEn.length > 0 && <small className="tambien"><MdPeopleAlt />También con {p.tambienEn.join(', ')}</small>}</span></div></th>
                      <td>{p.celular || 'Sin celular'}<small>{p.correo}</small></td>
                      <td>{p.ciudad}, {p.departamento}<small>{[describirZona(p), p.direccion].filter(Boolean).join(', ')}</small></td>
                      <td className="de-lista">{nombreDeLista(p.listaId) || 'Sin asignar'}{p.porQr && <small>Registrada por QR</small>}</td>
                      <td>{propio ? fechaCorta(p.creadoEn) : <>{p.lider}<small>{p.sector}</small></>}</td>
                      {acceso.editar && <td className="acciones">
                        <div>
                          {puedeEditar && <button className="boton-icono" title="Editar" aria-label={`Editar a ${p.nombre}`} onClick={() => setEditando(p)}><MdEdit /></button>}
                          <button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar a ${p.nombre}`} onClick={() => setPorEliminar({ persona: p })}><MdDelete /></button>
                        </div>
                      </td>}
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
          listas={editando === 'nueva' ? delLider : listas.filter((l) => l.liderId === editando.liderId)}
          enLista={enLista}
          marca={marca}
          acceso={acceso}
          alCerrar={() => setEditando(undefined)}
          alGuardar={(persona) => setListados((l) => l && {
            ...l,
            personas: l.personas.some((otra) => otra.id === persona.id) ? l.personas.map((otra) => (otra.id === persona.id ? persona : otra)) : [persona, ...l.personas],
          })}
        />
      )}
      {editandoLista && (
        <FormularioDeLista
          lista={editandoLista === 'nueva' ? undefined : editandoLista}
          liderId={de}
          lugar={{ departamento: lider?.departamento ?? delLider[0]?.departamento ?? '', ciudad: lider?.ciudad ?? delLider[0]?.ciudad ?? '' }}
          propio={propio}
          acceso={acceso}
          alCerrar={() => setEditandoLista(undefined)}
          alGuardar={guardada}
        />
      )}
      {porEliminar && (
        <Confirmar
          titulo={'persona' in porEliminar ? 'Eliminar a la persona' : 'Eliminar la lista'}
          texto={'persona' in porEliminar
            ? `Se borrarán los datos de ${porEliminar.persona.nombre}. No se puede deshacer.`
            : `Se borrará la lista ${porEliminar.lista.nombre}, que no tiene personas.`}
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
  /** Las del líder de esta persona. */
  listas: Lista[];
  /** La que está abierta en la página. */
  enLista: string;
  marca: Configuracion;
  acceso: Acceso;
  alCerrar: () => void;
  alGuardar: (persona: Integrante) => void;
}

function Formulario({ persona, lider, listas, enLista, marca, acceso, alCerrar, alGuardar }: FormularioProps) {
  // Casi siempre la persona vive en el lugar de la lista: el territorio empieza con ese.
  const lugarDe = (id: string) => {
    const { departamento = '', ciudad = '', zonaTipo = '', zonaNombre = '' } = listas.find((l) => l.id === id) ?? {};
    return { departamento, ciudad, zonaTipo, zonaNombre };
  };
  const [datos, setDatos] = useState(() => {
    const listaId = enLista || (listas.length === 1 ? listas[0].id : '');
    return {
      ...PERSONA_VACIA,
      listaId, ...lugarDe(listaId),
      ...persona,
      // Quien ya está en una lista aceptó al agregarse.
      mayorDeEdad: Boolean(persona), autoriza: Boolean(persona),
    };
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const cambiar = (cambio: Partial<typeof datos>) => setDatos((actual) => ({ ...actual, ...cambio }));

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    const otra = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'otra';
    setGuardando(true);
    setError('');
    try {
      const guardada = await api.guardarPersona(Boolean(lider), { ...datos, autorizacionVersion: marca.autorizacionVersion }, acceso.token);
      alGuardar(guardada);
      const otros = guardada.tambienEn.join(', ');
      acceso.avisar(`${guardada.nombre} quedó en la lista.${otros && ` También está con: ${otros}.`}`);
      if (!otra) {
        alCerrar();
        return;
      }
      // La lista y el territorio se conservan para la siguiente persona.
      cambiar(PERSONA_VACIA);
    } catch (e) {
      setError(acceso.fallo(e));
    }
    setGuardando(false);
  };

  return (
    <Dialogo titulo={persona ? 'Editar persona' : 'Agregar persona'} ancho alCerrar={alCerrar}>
      <form onSubmit={guardar} className="campos">
        <div className="dialogo-cuerpo">
          <label>Lista
            {/* Al agregar, el lugar sigue a la lista. Al mover a alguien, conserva el suyo. */}
            <select required value={datos.listaId} onChange={(e) => cambiar({ listaId: e.target.value, ...(!persona && lugarDe(e.target.value)) })}>
              <option value="" disabled>Elige una lista</option>
              {listas.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
            </select>
          </label>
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
          <p role="alert" className="aviso error">{error}</p>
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
