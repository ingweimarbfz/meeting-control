import { useEffect, useState, type FormEvent } from 'react';
import { MdContentCopy, MdDelete, MdEdit, MdMailOutline, MdPersonAdd } from 'react-icons/md';
import { api, SITIO, type Administrador, type CuentaUsuario, type DatosUsuario, type Equipos, type Jefe, type Modulo, type Permisos, type Nivel } from '../api';
import { Avatar } from './Avatar';
import { Confirmar, Dialogo } from './Dialogo';
import { CasillaInvitacion, enviarInvitacion } from './Invitacion';
import type { Acceso } from './Marco';

interface Props {
  acceso: Acceso;
  propio: Administrador;
  /** Al cambiar la propia cuenta, el menú debe mostrar o quitar las listas de líder. */
  alCambiarPropio: () => void;
}

/** Estos módulos se limitan a los equipos que se le asignen. */
const vePersonal = (permisos: Permisos) => Boolean(permisos.personal || permisos['resumen-personal']);

export function Usuarios({ acceso, propio, alCambiarPropio }: Props) {
  const [lista, setLista] = useState<CuentaUsuario[]>();
  const [modulos, setModulos] = useState<Modulo[]>([]);
  const [jefes, setJefes] = useState<Jefe[]>([]);
  const [editando, setEditando] = useState<CuentaUsuario | 'nuevo'>();
  const [porEliminar, setPorEliminar] = useState<CuentaUsuario>();
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState('');
  const enlace = `${SITIO}#/admin`;

  useEffect(() => {
    Promise.all([api.listarUsuarios(acceso.token), api.listarModulos(acceso.token), api.verCargos(acceso.token)])
      .then(([usuarios, todos, catalogo]) => { setLista(usuarios); setModulos(todos); setJefes(catalogo.jefes); }, (e) => setError(acceso.fallo(e)));
  }, []);

  const eliminar = async ({ correo, nombre }: CuentaUsuario) => {
    setEliminando(true);
    try {
      await api.eliminarUsuario(correo, acceso.token);
      setLista((actual) => actual?.filter((otro) => otro.correo !== correo));
      acceso.avisar(`${nombre || correo} ya no puede entrar al panel.`);
    } catch (e) {
      acceso.avisar(acceso.fallo(e), true);
    } finally {
      setEliminando(false);
      setPorEliminar(undefined);
    }
  };

  const resumen = (usuario: CuentaUsuario) => {
    const suyos = modulos.filter(({ clave }) => usuario.permisos[clave]);
    if (!suyos.length) return 'Ningún módulo del panel';
    return suyos.map(({ clave, nombre, soloVer }) => (usuario.permisos[clave] === 'ver' && !soloVer ? `${nombre} (solo ver)` : nombre)).join(', ');
  };
  const alcance = ({ total, permisos, equipos }: CuentaUsuario) => {
    if (total || !vePersonal(permisos) || equipos === 'todos') return '';
    return `Personal a cargo de: ${jefes.filter(({ id }) => equipos.includes(id)).map(({ nombre }) => nombre).join(', ') || 'nadie todavía'}`;
  };

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>Usuarios y permisos</h1>
          <p>Quién entra al panel, qué módulos ve y cuáles puede cambiar.</p>
        </div>
        <div className="fila">
          <button className="boton-claro" onClick={() => navigator.clipboard.writeText(enlace).then(() => acceso.avisar('Enlace copiado.'), () => acceso.avisar(`No pudimos copiarlo. El enlace es ${enlace}`, true))}>
            <MdContentCopy />Copiar enlace de ingreso
          </button>
          <button className="boton" disabled={!lista} onClick={() => setEditando('nuevo')}><MdPersonAdd />Nuevo usuario</button>
        </div>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!lista && !error && <p className="cargando">Cargando usuarios…</p>}
      {lista && (
        <section className="tarjeta tabla apilable">
          <table>
            <thead><tr><th>Usuario</th><th>Permisos</th><th>Acceso</th><th className="acciones">Acciones</th></tr></thead>
            <tbody>
              {lista.map((u) => {
                const fijo = u.propietario || u.correo === propio.correo;
                const nombre = u.nombre || u.correo;
                return (
                  <tr key={u.correo}>
                    <th scope="row"><div className="persona"><Avatar nombre={nombre} /><span>{nombre}<small>{u.correo}</small>{fijo && <small>{u.propietario ? 'Cuenta dueña de los datos' : 'Tu cuenta'}</small>}</span></div></th>
                    <td className="permisos">
                      <strong>{u.total ? 'Administrador' : 'Acceso por módulos'}</strong>{u.lider && <span className="estado programado">También es líder</span>}
                      <small>{u.total ? 'Todos los módulos, también los que se agreguen después' : resumen(u)}</small>
                      {alcance(u) && <small>{alcance(u)}</small>}
                    </td>
                    <td><span className={`estado ${u.activo ? 'abierto' : ''}`}>{u.activo ? 'Activo' : 'Inactivo'}</span></td>
                    <td className="acciones">
                      <div>
                        {!fijo && <button className="boton-icono" title="Enviar correo de ingreso" aria-label={`Enviar correo de ingreso a ${nombre}`} disabled={!u.activo} onClick={() => enviarInvitacion(acceso, nombre, () => api.invitarUsuario(u.correo, acceso.token))}><MdMailOutline /></button>}
                        <button className="boton-icono" title="Editar" aria-label={`Editar a ${nombre}`} onClick={() => setEditando(u)}><MdEdit /></button>
                        {!fijo && <button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar a ${nombre}`} onClick={() => setPorEliminar(u)}><MdDelete /></button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
      {editando && (
        <Formulario
          usuario={editando === 'nuevo' ? undefined : editando}
          propio={propio}
          modulos={modulos}
          jefes={jefes}
          acceso={acceso}
          alCerrar={() => setEditando(undefined)}
          alGuardar={(guardado, invitar) => {
            const anterior = editando === 'nuevo' ? undefined : editando.correo;
            setLista((actual = []) => (anterior ? actual.map((otro) => (otro.correo === anterior ? guardado : otro)) : [...actual, guardado]));
            setEditando(undefined);
            acceso.avisar(`Guardaste a ${guardado.nombre}.`);
            if (invitar) void enviarInvitacion(acceso, guardado.nombre, () => api.invitarUsuario(guardado.correo, acceso.token));
            if (anterior === propio.correo) alCambiarPropio();
          }}
        />
      )}
      {porEliminar && (
        <Confirmar
          titulo="Eliminar al usuario"
          texto={`${porEliminar.nombre || porEliminar.correo} ya no podrá entrar al panel. Lo que haya creado se conserva.${porEliminar.lider ? ' Sigue siendo líder y puede entrar a sus listas; eso se cambia en Líderes.' : ''}`}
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
  usuario?: CuentaUsuario;
  propio: Administrador;
  modulos: Modulo[];
  jefes: Jefe[];
  acceso: Acceso;
  alCerrar: () => void;
  alGuardar: (usuario: CuentaUsuario, invitar: boolean) => void;
}

function Formulario({ usuario, propio, modulos, jefes, acceso, alCerrar, alGuardar }: FormularioProps) {
  const esPropio = usuario?.correo === propio.correo;
  // El acceso propio y el de la cuenta dueña no se cambian aquí: así siempre queda alguien que puede entrar.
  const fijo = esPropio || usuario?.propietario;
  const [datos, setDatos] = useState<DatosUsuario>({
    anterior: usuario?.correo,
    nombre: usuario?.nombre || (esPropio ? propio.nombre : ''),
    correo: usuario?.correo ?? '',
    activo: usuario?.activo ?? true,
    total: usuario?.total ?? false,
    permisos: usuario && !usuario.total ? usuario.permisos : {},
    equipos: usuario?.equipos ?? [],
    lider: usuario?.lider ?? false,
  });
  const [invitar, setInvitar] = useState(!usuario);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const cambiar = (cambio: Partial<DatosUsuario>) => setDatos((actual) => ({ ...actual, ...cambio }));
  const permitir = (clave: string, nivel: Nivel | '') => {
    const { [clave]: _anterior, ...otros } = datos.permisos;
    cambiar({ permisos: nivel ? { ...otros, [clave]: nivel } : otros });
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!datos.total && !datos.lider && !Object.keys(datos.permisos).length) return setError('Elige al menos un módulo, o marca que es líder.');
    if (!datos.total && vePersonal(datos.permisos) && !datos.equipos.length) return setError('Elige qué personal de Talento Humano podrá ver.');
    setGuardando(true);
    setError('');
    try {
      alGuardar(await api.guardarUsuario(datos, acceso.token), invitar && datos.activo);
    } catch (e) {
      setError(acceso.fallo(e));
      setGuardando(false);
    }
  };

  return (
    <Dialogo titulo={usuario ? 'Editar usuario' : 'Nuevo usuario'} ancho alCerrar={alCerrar}>
      <form onSubmit={guardar} className="campos">
        <div className="dialogo-cuerpo">
          <div className="rejilla">
            <label>Nombre y apellidos
              <input required minLength={3} maxLength={100} autoComplete="off" value={datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
            </label>
            <label>Correo de Google con el que entrará
              <input type="email" required disabled={fijo} maxLength={120} autoComplete="off" placeholder="nombre@gmail.com" value={datos.correo} onChange={(e) => cambiar({ correo: e.target.value })} />
            </label>
          </div>
          <label className="interruptor">
            <input type="checkbox" role="switch" checked={datos.lider} onChange={(e) => cambiar({ lider: e.target.checked })} />
            <span><strong>También es líder</strong><small>Tendrá «Mis listas» en su menú para llenar sus propios listados. Si lo apagas, sus listas se conservan.</small></span>
          </label>
          {fijo ? <p className="nota">{usuario?.propietario ? 'Es la cuenta dueña de los datos: siempre tiene acceso total.' : 'Tus permisos los cambia otro administrador.'}</p> : (
            <>
              <fieldset className="opciones" role="radiogroup" aria-label="Permisos">
                <label className="opcion">
                  <input type="radio" name="acceso" checked={!datos.total} onChange={() => cambiar({ total: false })} />
                  <span><strong>Elegir módulos</strong><small>Solo entra a lo que marques abajo.</small></span>
                </label>
                <label className="opcion">
                  <input type="radio" name="acceso" checked={datos.total} onChange={() => cambiar({ total: true })} />
                  <span><strong>Administrador</strong><small>Ve y cambia todo, también los módulos nuevos, y reparte permisos.</small></span>
                </label>
              </fieldset>
              {!datos.total && (
                <ul className="modulos">
                  {modulos.map(({ clave, nombre, detalle, soloVer }) => (
                    <li key={clave}>
                      <span><strong>{nombre}</strong><small>{detalle}</small></span>
                      <select aria-label={`Permiso en ${nombre}`} value={datos.permisos[clave] ?? ''} onChange={(e) => permitir(clave, e.target.value as Nivel | '')}>
                        <option value="">Sin acceso</option>
                        <option value="ver">{soloVer ? 'Ver' : 'Solo ver'}</option>
                        {!soloVer && <option value="editar">Ver y editar</option>}
                      </select>
                    </li>
                  ))}
                </ul>
              )}
              {!datos.total && vePersonal(datos.permisos) && <CampoEquipos equipos={datos.equipos} jefes={jefes} cambiar={(equipos) => cambiar({ equipos })} />}
              <label className="casilla">
                <input type="checkbox" checked={datos.activo} onChange={(e) => cambiar({ activo: e.target.checked })} />
                <span>Puede entrar al panel</span>
              </label>
            </>
          )}
          {!usuario && datos.activo && <CasillaInvitacion enviar={invitar} cambiar={setInvitar} />}
          <p role="alert" className="aviso error">{error}</p>
        </div>
        <footer>
          <button type="button" className="boton-claro" onClick={alCerrar}>Cancelar</button>
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar usuario'}</button>
        </footer>
      </form>
    </Dialogo>
  );
}

interface CampoEquiposProps {
  equipos: Equipos;
  jefes: Jefe[];
  cambiar: (equipos: Equipos) => void;
}

/** Qué hojas de vida alcanza quien tiene ese módulo. */
function CampoEquipos({ equipos, jefes, cambiar }: CampoEquiposProps) {
  const todos = equipos === 'todos';
  const elegidos = todos ? [] : equipos;
  return (
    <fieldset className="pide">
      <legend>¿Qué personal de Talento Humano verá?</legend>
      <label className="casilla">
        <input type="checkbox" checked={todos} onChange={(e) => cambiar(e.target.checked ? 'todos' : [])} />
        <span>Todo el personal, también los equipos nuevos</span>
      </label>
      {!todos && (jefes.length
        ? jefes.map(({ id, nombre, dependencia }) => (
          <label key={id} className="casilla">
            <input type="checkbox" checked={elegidos.includes(id)} onChange={(e) => cambiar(e.target.checked ? [...elegidos, id] : elegidos.filter((otro) => otro !== id))} />
            <span>Personal a cargo de {nombre}{dependencia && `, ${dependencia}`}</span>
          </label>
        ))
        : <p className="nota">Para autorizar solo un equipo, crea primero a su jefe en Cargos y requisitos.</p>)}
    </fieldset>
  );
}
