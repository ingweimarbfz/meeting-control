import { useEffect, useState, type FormEvent } from 'react';
import { MdBadge, MdContacts, MdContentCopy, MdDelete, MdEdit, MdMailOutline, MdPersonAdd, MdSearch } from 'react-icons/md';
import { api, SITIO, type Lider } from '../api';
import { normalizar } from '../texto';
import { Avatar } from './Avatar';
import { CamposLider } from './CamposLider';
import { describirZona, TERRITORIO_VACIO } from './CamposTerritorio';
import { Confirmar, Dialogo } from './Dialogo';
import { CasillaInvitacion, enviarInvitacion } from './Invitacion';
import type { Acceso } from './Marco';

const VACIO = { nombre: '', correo: '', documento: '', celular: '', sector: '', activo: true, ...TERRITORIO_VACIO };

export function Lideres({ acceso, verListados }: { acceso: Acceso; verListados: boolean }) {
  const [lideres, setLideres] = useState<Lider[]>();
  const [sectores, setSectores] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [editando, setEditando] = useState<Lider | 'nuevo'>();
  const [porEliminar, setPorEliminar] = useState<Lider>();
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const fallo = (e: unknown) => setError(acceso.fallo(e));
    api.listarLideres(acceso.token).then(setLideres, fallo);
    api.listarSectores(acceso.token).then(setSectores, fallo);
  }, []);

  const enlace = `${SITIO}#/lider`;
  const visibles = lideres?.filter((l) => normalizar(`${l.nombre} ${l.correo} ${l.documento} ${l.sector} ${l.ciudad}`).includes(normalizar(busqueda.trim())));

  const eliminar = async (lider: Lider) => {
    setEliminando(true);
    try {
      await api.eliminarLider(lider.id, acceso.token);
      setLideres((lista) => lista?.filter((otro) => otro.id !== lider.id));
      acceso.avisar('Eliminaste al líder.');
    } catch (e) {
      acceso.avisar(acceso.fallo(e), true);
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
          <p>Crea a cada líder con su correo de Google. Solo verá sus propias listas.</p>
        </div>
        <div className="fila">
          <button
            className="boton-claro"
            onClick={() => navigator.clipboard.writeText(enlace).then(() => acceso.avisar('Enlace copiado.'), () => acceso.avisar(`No pudimos copiarlo. El enlace es ${enlace}`, true))}
          >
            <MdContentCopy />Copiar enlace de ingreso
          </button>
          {acceso.editar && <button className="boton" onClick={() => setEditando('nuevo')}><MdPersonAdd />Nuevo líder</button>}
        </div>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!lideres && !error && <p className="cargando">Cargando líderes…</p>}
      {lideres?.length === 0 && <section className="tarjeta vacio"><MdBadge /><p>Todavía no hay líderes. Crea el primero y envíale el enlace de ingreso.</p></section>}
      {visibles && lideres!.length > 0 && (
        <>
          <div className="fila filtros">
            <label>Buscar
              <span className="con-icono"><MdSearch /><input type="search" placeholder="Nombre, correo, documento, sector o ciudad" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></span>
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
                      <td>{l.celular || 'Sin celular'}<small>{l.correo}</small></td>
                      <td>{l.sector || <small>Sin definir</small>}</td>
                      <td>{l.ciudad ? `${l.ciudad}, ${l.departamento}` : <small>Sin definir</small>}<small>{describirZona(l)}</small></td>
                      <td><span className={`estado ${l.activo ? (l.completo ? 'abierto' : 'programado') : ''}`}>{l.activo ? (l.completo ? 'Activo' : 'Faltan datos') : 'Inactivo'}</span></td>
                      <td><strong>{l.personas}</strong><small>{l.listas === 1 ? 'en 1 lista' : `en ${l.listas} listas`}</small></td>
                      <td className="acciones">
                        <div>
                          {verListados && <a className="boton-icono" title="Ver sus listas" aria-label={`Ver las listas de ${l.nombre}`} href={`#/admin/listados/${l.id}`}><MdContacts /></a>}
                          {acceso.editar && <button className="boton-icono" title="Enviar correo de ingreso" aria-label={`Enviar correo de ingreso a ${l.nombre}`} disabled={!l.activo} onClick={() => enviarInvitacion(acceso, l.nombre, () => api.invitarLider(l.id, acceso.token))}><MdMailOutline /></button>}
                          {acceso.editar && <button className="boton-icono" title="Editar" aria-label={`Editar a ${l.nombre}`} onClick={() => setEditando(l)}><MdEdit /></button>}
                          {acceso.editar && l.personas === 0 && <button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar a ${l.nombre}`} onClick={() => setPorEliminar(l)}><MdDelete /></button>}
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
          alGuardar={(lider, invitar) => {
            setLideres((lista = []) => [...lista.filter((otro) => otro.id !== lider.id), lider].sort((a, b) => a.nombre.localeCompare(b.nombre)));
            setEditando(undefined);
            acceso.avisar(`Guardaste a ${lider.nombre}.`);
            if (invitar) void enviarInvitacion(acceso, lider.nombre, () => api.invitarLider(lider.id, acceso.token));
          }}
        />
      )}
      {porEliminar && (
        <Confirmar
          titulo="Eliminar al líder"
          texto={`${porEliminar.nombre} ya no podrá entrar. No tiene personas en sus listas. No se puede deshacer.`}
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
  alGuardar: (lider: Lider, invitar: boolean) => void;
}

function Formulario({ lider, sectores, acceso, alCerrar, alGuardar }: FormularioProps) {
  const [datos, setDatos] = useState<typeof VACIO & { id?: string }>(lider ?? VACIO);
  const [invitar, setInvitar] = useState(!lider);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      alGuardar(await api.guardarLider(datos, acceso.token), invitar && datos.activo);
    } catch (e) {
      setError(acceso.fallo(e));
      setGuardando(false);
    }
  };

  return (
    <Dialogo titulo={lider ? 'Editar líder' : 'Nuevo líder'} ancho alCerrar={alCerrar}>
      <form onSubmit={guardar} className="campos">
        <div className="dialogo-cuerpo">
          <p className="nota">Basta con el nombre y el correo. Lo que dejes en blanco lo completa el líder la primera vez que entre.</p>
          <label>Correo de Google con el que entrará
            <input type="email" required maxLength={120} autoComplete="off" placeholder="nombre@gmail.com" value={datos.correo} onChange={(e) => setDatos({ ...datos, correo: e.target.value })} />
          </label>
          <div className="rejilla">
            <CamposLider datos={datos} sectores={sectores} opcional cambiar={(cambio) => setDatos((actual) => ({ ...actual, ...cambio }))} />
          </div>
          <label className="casilla">
            <input type="checkbox" checked={datos.activo} onChange={(e) => setDatos({ ...datos, activo: e.target.checked })} />
            <span>Puede entrar y cambiar sus listas</span>
          </label>
          {!lider && datos.activo && <CasillaInvitacion enviar={invitar} cambiar={setInvitar} />}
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
