import { useEffect, useState, type FormEvent } from 'react';
import { MdBadge, MdContacts, MdContentCopy, MdDelete, MdEdit, MdPersonAdd, MdSearch } from 'react-icons/md';
import { api, type Lider } from '../api';
import { normalizar } from '../texto';
import { Avatar } from './Avatar';
import { CamposLider } from './CamposLider';
import { CamposIngreso, EntregarClave, prepararClave, type DatosIngreso, type Entrega } from './CamposIngreso';
import { describirZona, TERRITORIO_VACIO } from './CamposTerritorio';
import { Confirmar, Dialogo } from './Dialogo';
import type { Acceso } from './Marco';

const VACIO = { nombre: '', correo: '', usuario: '', documento: '', celular: '', sector: '', activo: true, ...TERRITORIO_VACIO };

export function Lideres({ acceso }: { acceso: Acceso }) {
  const [lideres, setLideres] = useState<Lider[]>();
  const [sectores, setSectores] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [editando, setEditando] = useState<Lider | 'nuevo'>();
  const [porEliminar, setPorEliminar] = useState<Lider>();
  const [eliminando, setEliminando] = useState(false);
  const [entrega, setEntrega] = useState<Entrega>();
  const [copiado, setCopiado] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fallo = (e: unknown) => setError(acceso.fallo(e));
    api.listarLideres(acceso.token).then(setLideres, fallo);
    api.verConfiguracionCompleta(acceso.token).then((c) => setSectores(c.sectores.split(', ').filter(Boolean)), fallo);
  }, []);

  const enlace = `${window.location.origin}${window.location.pathname}#/lider`;
  const visibles = lideres?.filter((l) => normalizar(`${l.nombre} ${l.correo} ${l.usuario} ${l.documento} ${l.sector} ${l.ciudad}`).includes(normalizar(busqueda.trim())));

  const eliminar = async (lider: Lider) => {
    setError('');
    setEliminando(true);
    try {
      await api.eliminarLider(lider.id, acceso.token);
      setLideres((lista) => lista?.filter((otro) => otro.id !== lider.id));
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
          <h1>Líderes</h1>
          <p>Crea a cada líder con su correo de Google o con un usuario. Solo verá su propio listado.</p>
        </div>
        <div className="fila">
          <button
            className="boton-claro"
            onClick={() => navigator.clipboard.writeText(enlace).then(() => setCopiado(true), () => setError(`No pudimos copiarlo. El enlace es ${enlace}`))}
          >
            <MdContentCopy />{copiado ? 'Enlace copiado' : 'Copiar enlace de ingreso'}
          </button>
          <button className="boton" onClick={() => setEditando('nuevo')}><MdPersonAdd />Nuevo líder</button>
        </div>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!lideres && !error && <p className="cargando">Cargando líderes…</p>}
      {lideres?.length === 0 && <section className="tarjeta vacio"><MdBadge /><p>Todavía no hay líderes. Crea el primero y envíale el enlace de ingreso.</p></section>}
      {visibles && lideres!.length > 0 && (
        <>
          <div className="fila filtros">
            <label>Buscar
              <span className="con-icono"><MdSearch /><input type="search" placeholder="Nombre, correo, usuario, documento, sector o ciudad" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></span>
            </label>
          </div>
          <section className="tarjeta tabla">
            <p className="conteo">{visibles.length} de {lideres!.length} líderes</p>
            {visibles.length > 0 && (
              <table>
                <thead><tr><th>Líder</th><th>Contacto</th><th>Sector</th><th>Territorio</th><th>Acceso</th><th>Personas</th><th className="acciones">Acciones</th></tr></thead>
                <tbody>
                  {visibles.map((l) => (
                    <tr key={l.id}>
                      <th scope="row"><div className="persona"><Avatar nombre={l.nombre} /><span>{l.nombre}{l.documento && <small>Doc. {l.documento}</small>}</span></div></th>
                      <td>{l.celular || 'Sin celular'}<small>{l.usuario ? `Usuario: ${l.usuario}` : l.correo}</small></td>
                      <td>{l.sector || <small>Sin definir</small>}</td>
                      <td>{l.ciudad ? `${l.ciudad}, ${l.departamento}` : <small>Sin definir</small>}<small>{describirZona(l)}</small></td>
                      <td><span className={`estado ${l.activo ? (l.completo ? 'abierto' : 'programado') : ''}`}>{l.activo ? (l.completo ? 'Activo' : 'Faltan datos') : 'Inactivo'}</span></td>
                      <td><strong>{l.personas}</strong></td>
                      <td className="acciones">
                        <div>
                          <a className="boton-icono" title="Ver su listado" aria-label={`Ver el listado de ${l.nombre}`} href={`#/admin/listados/${l.id}`}><MdContacts /></a>
                          <button className="boton-icono" title="Editar" aria-label={`Editar a ${l.nombre}`} onClick={() => setEditando(l)}><MdEdit /></button>
                          {l.personas === 0 && <button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar a ${l.nombre}`} onClick={() => setPorEliminar(l)}><MdDelete /></button>}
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
          lider={editando === 'nuevo' ? undefined : editando}
          sectores={sectores}
          acceso={acceso}
          alCerrar={() => setEditando(undefined)}
          alGuardar={(lider, temporal) => {
            setLideres((lista = []) => [...lista.filter((otro) => otro.id !== lider.id), lider].sort((a, b) => a.nombre.localeCompare(b.nombre)));
            setEditando(undefined);
            if (temporal) setEntrega({ nombre: lider.nombre, usuario: lider.usuario, temporal });
          }}
        />
      )}
      {entrega && <EntregarClave entrega={entrega} enlace={enlace} alCerrar={() => setEntrega(undefined)} />}
      {porEliminar && (
        <Confirmar
          titulo="Eliminar al líder"
          texto={`${porEliminar.nombre} ya no podrá entrar. No tiene personas en su listado. No se puede deshacer.`}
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
  lider?: Lider;
  sectores: string[];
  acceso: Acceso;
  alCerrar: () => void;
  alGuardar: (lider: Lider, temporal: string) => void;
}

function Formulario({ lider, sectores, acceso, alCerrar, alGuardar }: FormularioProps) {
  const [datos, setDatos] = useState<typeof VACIO & DatosIngreso & { id?: string }>(lider ?? VACIO);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      const { temporal, clave } = await prepararClave(datos, lider?.usuario);
      alGuardar(await api.guardarLider({ ...datos, clave }, acceso.token), temporal);
    } catch (e) {
      setError(acceso.fallo(e));
      setGuardando(false);
    }
  };

  return (
    <Dialogo titulo={lider ? 'Editar líder' : 'Nuevo líder'} ancho alCerrar={alCerrar}>
      <form onSubmit={guardar} className="campos">
        <div className="dialogo-cuerpo">
          <p className="nota">Basta con el nombre y la forma de entrar. Lo que dejes en blanco lo completa el líder la primera vez que entre.</p>
          <CamposIngreso datos={datos} usuarioActual={lider?.usuario} cambiar={(cambio) => setDatos((actual) => ({ ...actual, ...cambio }))} />
          <div className="rejilla">
            <CamposLider datos={datos} sectores={sectores} opcional cambiar={(cambio) => setDatos((actual) => ({ ...actual, ...cambio }))} />
          </div>
          <label className="casilla">
            <input type="checkbox" checked={datos.activo} onChange={(e) => setDatos({ ...datos, activo: e.target.checked })} />
            <span>Puede entrar y cambiar su listado</span>
          </label>
          <p role="alert" className="aviso error">{error}</p>
        </div>
        <footer>
          <button type="button" className="boton-claro" onClick={alCerrar}>Cancelar</button>
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar líder'}</button>
        </footer>
      </form>
    </Dialogo>
  );
}
