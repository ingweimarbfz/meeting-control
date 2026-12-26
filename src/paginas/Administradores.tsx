import { useEffect, useState, type FormEvent } from 'react';
import { MdContentCopy, MdDelete, MdEdit, MdMailOutline, MdPersonAdd } from 'react-icons/md';
import { api, SITIO, type CuentaAdministrador } from '../api';
import { Avatar } from './Avatar';
import { Confirmar, Dialogo } from './Dialogo';
import { AvisoInvitacion, CasillaInvitacion, useInvitacion } from './Invitacion';
import type { Acceso } from './Marco';

export function Administradores({ acceso, propio }: { acceso: Acceso; propio: string }) {
  const [lista, setLista] = useState<CuentaAdministrador[]>();
  const [editando, setEditando] = useState<CuentaAdministrador | 'nuevo'>();
  const [porEliminar, setPorEliminar] = useState<CuentaAdministrador>();
  const [eliminando, setEliminando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [error, setError] = useState('');
  const { aviso, enviar } = useInvitacion(acceso);
  const enlace = `${SITIO}#/admin`;

  useEffect(() => {
    api.listarAdministradores(acceso.token).then(setLista, (e) => setError(acceso.fallo(e)));
  }, []);

  const eliminar = async ({ correo }: CuentaAdministrador) => {
    setError('');
    setEliminando(true);
    try {
      await api.eliminarAdministrador(correo, acceso.token);
      setLista((actual) => actual?.filter((otro) => otro.correo !== correo));
    } catch (e) {
      setError(acceso.fallo(e));
    } finally {
      setEliminando(false);
      setPorEliminar(undefined);
    }
  };

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>Administradores</h1>
          <p>Ven y cambian todo: eventos, asistentes, líderes, listados y configuración.</p>
        </div>
        <div className="fila">
          <button className="boton-claro" onClick={() => navigator.clipboard.writeText(enlace).then(() => setCopiado(true), () => setError(`No pudimos copiarlo. El enlace es ${enlace}`))}>
            <MdContentCopy />{copiado ? 'Enlace copiado' : 'Copiar enlace de ingreso'}
          </button>
          <button className="boton" onClick={() => setEditando('nuevo')}><MdPersonAdd />Nuevo administrador</button>
        </div>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      <AvisoInvitacion aviso={aviso} />
      {!lista && !error && <p className="cargando">Cargando administradores…</p>}
      {lista && (
        <section className="tarjeta tabla">
          <table>
            <thead><tr><th>Administrador</th><th>Correo de Google</th><th>Acceso</th><th className="acciones">Acciones</th></tr></thead>
            <tbody>
              {lista.map((a) => {
                const fijo = a.propietario || a.correo === propio;
                const nombre = a.nombre || a.correo;
                return (
                  <tr key={a.correo}>
                    <th scope="row"><div className="persona"><Avatar nombre={nombre} /><span>{nombre}{fijo && <small>{a.propietario ? 'Cuenta dueña de los datos' : 'Tu cuenta'}</small>}</span></div></th>
                    <td>{a.correo}</td>
                    <td><span className={`estado ${a.activo ? 'abierto' : ''}`}>{a.activo ? 'Activo' : 'Inactivo'}</span></td>
                    <td className="acciones">
                      {!fijo && (
                        <div>
                          <button className="boton-icono" title="Enviar correo de ingreso" aria-label={`Enviar correo de ingreso a ${nombre}`} disabled={!a.activo} onClick={() => enviar(nombre, () => api.invitarAdministrador(a.correo, acceso.token))}><MdMailOutline /></button>
                          <button className="boton-icono" title="Editar" aria-label={`Editar a ${nombre}`} onClick={() => setEditando(a)}><MdEdit /></button>
                          <button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar a ${nombre}`} onClick={() => setPorEliminar(a)}><MdDelete /></button>
                        </div>
                      )}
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
          admin={editando === 'nuevo' ? undefined : editando}
          acceso={acceso}
          alCerrar={() => setEditando(undefined)}
          alGuardar={(guardado, invitar) => {
            const anterior = editando === 'nuevo' ? undefined : editando.correo;
            setLista((actual = []) => (anterior ? actual.map((otro) => (otro.correo === anterior ? guardado : otro)) : [...actual, guardado]));
            setEditando(undefined);
            if (invitar) enviar(guardado.nombre, () => api.invitarAdministrador(guardado.correo, acceso.token));
          }}
        />
      )}
      {porEliminar && (
        <Confirmar
          titulo="Eliminar al administrador"
          texto={`${porEliminar.nombre || porEliminar.correo} ya no podrá entrar al panel. Lo que haya creado se conserva.`}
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
  admin?: CuentaAdministrador;
  acceso: Acceso;
  alCerrar: () => void;
  alGuardar: (admin: CuentaAdministrador, invitar: boolean) => void;
}

function Formulario({ admin, acceso, alCerrar, alGuardar }: FormularioProps) {
  const [datos, setDatos] = useState({ nombre: admin?.nombre ?? '', correo: admin?.correo ?? '', activo: admin?.activo ?? true });
  const [invitar, setInvitar] = useState(!admin);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      alGuardar(await api.guardarAdministrador({ ...datos, anterior: admin?.correo }, acceso.token), invitar && datos.activo);
    } catch (e) {
      setError(acceso.fallo(e));
      setGuardando(false);
    }
  };

  return (
    <Dialogo titulo={admin ? 'Editar administrador' : 'Nuevo administrador'} ancho alCerrar={alCerrar}>
      <form onSubmit={guardar} className="campos">
        <div className="dialogo-cuerpo">
          <p className="nota">Podrá ver los datos personales de todos los asistentes y listados.</p>
          <label>Nombre y apellidos
            <input required minLength={3} maxLength={100} autoComplete="off" value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} />
          </label>
          <label>Correo de Google con el que entrará
            <input type="email" required maxLength={120} autoComplete="off" placeholder="nombre@gmail.com" value={datos.correo} onChange={(e) => setDatos({ ...datos, correo: e.target.value })} />
          </label>
          <label className="casilla">
            <input type="checkbox" checked={datos.activo} onChange={(e) => setDatos({ ...datos, activo: e.target.checked })} />
            <span>Puede entrar al panel</span>
          </label>
          {!admin && datos.activo && <CasillaInvitacion enviar={invitar} cambiar={setInvitar} />}
          <p role="alert" className="aviso error">{error}</p>
        </div>
        <footer>
          <button type="button" className="boton-claro" onClick={alCerrar}>Cancelar</button>
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar administrador'}</button>
        </footer>
      </form>
    </Dialogo>
  );
}
