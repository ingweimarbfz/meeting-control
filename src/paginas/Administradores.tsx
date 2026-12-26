import { useEffect, useState, type FormEvent } from 'react';
import { MdDelete, MdEdit, MdPersonAdd } from 'react-icons/md';
import { api, type CuentaAdministrador } from '../api';
import { Avatar } from './Avatar';
import { CamposIngreso, EntregarClave, prepararClave, type DatosIngreso, type Entrega } from './CamposIngreso';
import { Confirmar, Dialogo } from './Dialogo';
import type { Acceso } from './Marco';

export function Administradores({ acceso, propio }: { acceso: Acceso; propio: string }) {
  const [lista, setLista] = useState<CuentaAdministrador[]>();
  const [editando, setEditando] = useState<CuentaAdministrador | 'nuevo'>();
  const [porEliminar, setPorEliminar] = useState<CuentaAdministrador>();
  const [eliminando, setEliminando] = useState(false);
  const [entrega, setEntrega] = useState<Entrega>();
  const [error, setError] = useState('');

  useEffect(() => {
    api.listarAdministradores(acceso.token).then(setLista, (e) => setError(acceso.fallo(e)));
  }, []);

  const eliminar = async ({ id }: CuentaAdministrador) => {
    setError('');
    setEliminando(true);
    try {
      await api.eliminarAdministrador(id, acceso.token);
      setLista((actual) => actual?.filter((otro) => otro.id !== id));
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
        <button className="boton" onClick={() => setEditando('nuevo')}><MdPersonAdd />Nuevo administrador</button>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!lista && !error && <p className="cargando">Cargando administradores…</p>}
      {lista && (
        <section className="tarjeta tabla">
          <table>
            <thead><tr><th>Administrador</th><th>Entra con</th><th>Acceso</th><th className="acciones">Acciones</th></tr></thead>
            <tbody>
              {lista.map((a) => {
                const fijo = a.propietario || a.id === propio;
                const nombre = a.nombre || a.id;
                return (
                  <tr key={a.id}>
                    <th scope="row"><div className="persona"><Avatar nombre={nombre} /><span>{nombre}{fijo && <small>{a.propietario ? 'Cuenta dueña de los datos' : 'Tu cuenta'}</small>}</span></div></th>
                    <td>{a.usuario || a.correo}<small>{a.usuario ? 'Usuario y contraseña' : 'Google'}</small></td>
                    <td><span className={`estado ${a.activo ? 'abierto' : ''}`}>{a.activo ? 'Activo' : 'Inactivo'}</span></td>
                    <td className="acciones">
                      {!fijo && (
                        <div>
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
          alGuardar={(guardado, temporal) => {
            const anterior = editando === 'nuevo' ? undefined : editando.id;
            setLista((actual = []) => (anterior ? actual.map((otro) => (otro.id === anterior ? guardado : otro)) : [...actual, guardado]));
            setEditando(undefined);
            if (temporal) setEntrega({ nombre: guardado.nombre, usuario: guardado.usuario, temporal });
          }}
        />
      )}
      {entrega && <EntregarClave entrega={entrega} enlace={`${window.location.origin}${window.location.pathname}#/admin`} alCerrar={() => setEntrega(undefined)} />}
      {porEliminar && (
        <Confirmar
          titulo="Eliminar al administrador"
          texto={`${porEliminar.nombre || porEliminar.id} ya no podrá entrar al panel. Lo que haya creado se conserva.`}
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
  alGuardar: (admin: CuentaAdministrador, temporal: string) => void;
}

function Formulario({ admin, acceso, alCerrar, alGuardar }: FormularioProps) {
  const [datos, setDatos] = useState<DatosIngreso & { id?: string; nombre: string; activo: boolean }>(admin ?? { nombre: '', correo: '', usuario: '', activo: true });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      const { temporal, clave } = await prepararClave(datos, admin?.usuario);
      const { id, nombre, correo, usuario, activo } = datos;
      alGuardar(await api.guardarAdministrador({ id, nombre, correo, usuario, activo, clave }, acceso.token), temporal);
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
          <CamposIngreso datos={datos} usuarioActual={admin?.usuario} cambiar={(cambio) => setDatos((actual) => ({ ...actual, ...cambio }))} />
          <label className="casilla">
            <input type="checkbox" checked={datos.activo} onChange={(e) => setDatos({ ...datos, activo: e.target.checked })} />
            <span>Puede entrar al panel</span>
          </label>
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
