import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { MdAdd, MdDelete, MdEdit } from 'react-icons/md';
import { api, type Cargo, type CatalogoCargos, type Editable, type Exigencia, type Jefe, type Requisito } from '../api';
import { Confirmar, Dialogo } from './Dialogo';
import type { Acceso } from './Marco';

type Abierto =
  | { tipo: 'cargos'; dato?: Cargo }
  | { tipo: 'requisitos'; dato?: Requisito }
  | { tipo: 'jefes'; dato?: Jefe };
type Tipo = Abierto['tipo'];

const TIPOS: Record<Tipo, { titulo: string; nuevo: string; vacio: string }> = {
  cargos: { titulo: 'Cargos', nuevo: 'Nuevo cargo', vacio: 'Todavía no hay cargos. Crea el primero y marca qué requisitos exige.' },
  requisitos: { titulo: 'Requisitos', nuevo: 'Nuevo requisito', vacio: 'Todavía no hay requisitos.' },
  jefes: { titulo: 'Jefes', nuevo: 'Nuevo jefe', vacio: 'Todavía no hay jefes. Cada persona del personal queda a cargo de uno.' },
};
const ELIMINAR = { cargos: api.eliminarCargo, requisitos: api.eliminarRequisito, jefes: api.eliminarJefe };

export const describirVigencia = (meses: number) => (meses ? `Vence a los ${meses} ${meses === 1 ? 'mes' : 'meses'}` : 'No vence');
const cuantas = (personas: number) => `${personas} ${personas === 1 ? 'persona' : 'personas'}`;

export function Cargos({ acceso }: { acceso: Acceso }) {
  const [catalogo, setCatalogo] = useState<CatalogoCargos>();
  const [tipo, setTipo] = useState<Tipo>('cargos');
  const [editando, setEditando] = useState<Abierto>();
  const [porEliminar, setPorEliminar] = useState<Required<Abierto>>();
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api.verCargos(acceso.token).then(setCatalogo, (e) => setError(acceso.fallo(e))); }, []);

  const guardado = (de: Tipo, dato: { id: string; nombre: string }) => {
    setCatalogo((actual) => actual && {
      ...actual,
      [de]: [...(actual[de] as { id: string; nombre: string }[]).filter((otro) => otro.id !== dato.id), dato].sort((a, b) => a.nombre.localeCompare(b.nombre)),
    });
    setEditando(undefined);
    acceso.avisar(`Guardaste ${dato.nombre}.`);
  };

  const eliminar = async ({ tipo: de, dato }: Required<Abierto>) => {
    setEliminando(true);
    try {
      await ELIMINAR[de](dato.id, acceso.token);
      setCatalogo((actual) => actual && { ...actual, [de]: (actual[de] as { id: string }[]).filter((otro) => otro.id !== dato.id) });
      acceso.avisar(`Eliminaste ${dato.nombre}.`);
    } catch (e) {
      acceso.avisar(acceso.fallo(e), true);
    } finally {
      setEliminando(false);
      setPorEliminar(undefined);
    }
  };

  const acciones = (abierto: Required<Abierto>) => acceso.editar && (
    <td className="acciones">
      <div>
        <button className="boton-icono" title="Editar" aria-label={`Editar ${abierto.dato.nombre}`} onClick={() => setEditando(abierto)}><MdEdit /></button>
        {!('personas' in abierto.dato && abierto.dato.personas) && (
          <button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar ${abierto.dato.nombre}`} onClick={() => setPorEliminar(abierto)}><MdDelete /></button>
        )}
      </div>
    </td>
  );
  const estado = (activo: boolean) => <td><span className={`estado ${activo ? 'abierto' : ''}`}>{activo ? 'Activo' : 'Inactivo'}</span></td>;

  const exigidos = (cargo: Cargo) => {
    const activos = catalogo!.requisitos.filter((r) => r.activo);
    const adicionales = activos.filter((r) => !r.todos && cargo.requisitos[r.id]);
    return (
      <>
        {activos.filter((r) => r.todos).length + adicionales.length} requisitos
        <small>{adicionales.length ? `Adicionales: ${adicionales.map((r) => (cargo.requisitos[r.id] === 'opcional' ? `${r.nombre} (opcional)` : r.nombre)).join(', ')}` : 'Solo los que se exigen a todos'}</small>
      </>
    );
  };

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>Cargos y requisitos</h1>
          <p>Los puestos de trabajo, lo que exige cada uno y los jefes que tienen personal a cargo.</p>
        </div>
        {acceso.editar && <button className="boton" disabled={!catalogo} onClick={() => setEditando({ tipo })}><MdAdd />{TIPOS[tipo].nuevo}</button>}
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!catalogo && !error && <p className="cargando">Cargando cargos…</p>}
      {catalogo && (
        <>
          <div className="selector pestanas" role="group" aria-label="Qué ver">
            {(Object.keys(TIPOS) as Tipo[]).map((otro) => (
              <button key={otro} aria-pressed={otro === tipo} onClick={() => setTipo(otro)}>{TIPOS[otro].titulo} ({catalogo[otro].length})</button>
            ))}
          </div>
          <section className="tarjeta tabla apilable">
            {!catalogo[tipo].length && <p className="vacio">{TIPOS[tipo].vacio}</p>}
            {tipo === 'cargos' && catalogo.cargos.length > 0 && (
              <Tabla columnas={['Cargo', 'Requisitos', 'Personal', 'Estado']} acciones={acceso.editar}>
                {catalogo.cargos.map((dato) => (
                  <tr key={dato.id}><th scope="row">{dato.nombre}<small>{dato.detalle}</small></th><td>{exigidos(dato)}</td><td>{cuantas(dato.personas)}</td>{estado(dato.activo)}{acciones({ tipo, dato })}</tr>
                ))}
              </Tabla>
            )}
            {tipo === 'requisitos' && catalogo.requisitos.length > 0 && (
              <Tabla columnas={['Requisito', 'Sección', 'A quién se exige', 'Vigencia', 'Estado']} acciones={acceso.editar}>
                {[...catalogo.requisitos].sort((a, b) => catalogo.secciones.indexOf(a.seccion) - catalogo.secciones.indexOf(b.seccion)).map((dato) => (
                  <tr key={dato.id}><th scope="row">{dato.nombre}<small>{dato.detalle}</small></th><td>{dato.seccion}</td><td>{dato.todos ? 'A todo el personal' : 'Según el cargo'}</td><td>{describirVigencia(dato.meses)}</td>{estado(dato.activo)}{acciones({ tipo, dato })}</tr>
                ))}
              </Tabla>
            )}
            {tipo === 'jefes' && catalogo.jefes.length > 0 && (
              <Tabla columnas={['Jefe', 'Dependencia', 'Personal a cargo', 'Estado']} acciones={acceso.editar}>
                {catalogo.jefes.map((dato) => (
                  <tr key={dato.id}><th scope="row">{dato.nombre}</th><td>{dato.dependencia || <small>Sin definir</small>}</td><td>{cuantas(dato.personas)}</td>{estado(dato.activo)}{acciones({ tipo, dato })}</tr>
                ))}
              </Tabla>
            )}
          </section>
        </>
      )}
      {editando?.tipo === 'cargos' && <FormularioCargo cargo={editando.dato} catalogo={catalogo!} acceso={acceso} alCerrar={() => setEditando(undefined)} alGuardar={(dato) => guardado('cargos', dato)} />}
      {editando?.tipo === 'requisitos' && <FormularioRequisito requisito={editando.dato} secciones={catalogo!.secciones} acceso={acceso} alCerrar={() => setEditando(undefined)} alGuardar={(dato) => guardado('requisitos', dato)} />}
      {editando?.tipo === 'jefes' && <FormularioJefe jefe={editando.dato} acceso={acceso} alCerrar={() => setEditando(undefined)} alGuardar={(dato) => guardado('jefes', dato)} />}
      {porEliminar && (
        <Confirmar
          titulo="Confirmar eliminación"
          texto={`Se borrará «${porEliminar.dato.nombre}». No se puede deshacer.`}
          accion="Eliminar"
          ocupado={eliminando}
          alAceptar={() => eliminar(porEliminar)}
          alCerrar={() => setPorEliminar(undefined)}
        />
      )}
    </main>
  );
}

function Tabla({ columnas, acciones, children }: { columnas: string[]; acciones: boolean; children: ReactNode }) {
  return (
    <table>
      <thead><tr>{columnas.map((nombre) => <th key={nombre}>{nombre}</th>)}{acciones && <th className="acciones">Acciones</th>}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  );
}

interface VentanaProps<T> {
  titulo: string;
  acceso: Acceso;
  guardar: () => Promise<T>;
  alGuardar: (dato: T) => void;
  alCerrar: () => void;
  children: ReactNode;
}

/** Lo que comparten los formularios de Talento Humano: guardar, mostrar el error y cerrar. */
export function Ventana<T>({ titulo, acceso, guardar, alGuardar, alCerrar, children }: VentanaProps<T>) {
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      alGuardar(await guardar());
    } catch (e) {
      setError(acceso.fallo(e));
      setGuardando(false);
    }
  };
  return (
    <Dialogo titulo={titulo} ancho alCerrar={alCerrar}>
      <form onSubmit={enviar} className="campos">
        <div className="dialogo-cuerpo">
          {children}
          <p role="alert" className="aviso error">{error}</p>
        </div>
        <footer>
          <button type="button" className="boton-claro" onClick={alCerrar}>Cancelar</button>
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </footer>
      </form>
    </Dialogo>
  );
}

function CasillaActivo({ activo, cambiar, texto }: { activo: boolean; cambiar: (activo: boolean) => void; texto: string }) {
  return (
    <label className="casilla">
      <input type="checkbox" checked={activo} onChange={(e) => cambiar(e.target.checked)} />
      <span>{texto}</span>
    </label>
  );
}

interface FormularioProps<T> {
  acceso: Acceso;
  alCerrar: () => void;
  alGuardar: (dato: T) => void;
}

function FormularioCargo({ cargo, catalogo, acceso, alCerrar, alGuardar }: FormularioProps<Cargo> & { cargo?: Cargo; catalogo: CatalogoCargos }) {
  const [datos, setDatos] = useState<Editable<Cargo>>(cargo ?? { nombre: '', detalle: '', requisitos: {}, activo: true });
  const exigir = (id: string, exigencia: Exigencia | '') => {
    const { [id]: _anterior, ...otros } = datos.requisitos;
    setDatos({ ...datos, requisitos: exigencia ? { ...otros, [id]: exigencia } : otros });
  };
  const paraTodos = catalogo.requisitos.filter((r) => r.activo && r.todos);
  const adicionales = catalogo.requisitos.filter((r) => !r.todos && (r.activo || datos.requisitos[r.id]));
  return (
    <Ventana titulo={cargo ? 'Editar cargo' : 'Nuevo cargo'} acceso={acceso} guardar={() => api.guardarCargo(datos, acceso.token)} alGuardar={alGuardar} alCerrar={alCerrar}>
      <div className="rejilla">
        <label>Nombre del cargo
          <input required minLength={3} maxLength={120} autoComplete="off" placeholder="Asistente administrativo" value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} />
        </label>
        <label><span>Descripción <small>(opcional)</small></span>
          <input maxLength={200} autoComplete="off" value={datos.detalle} onChange={(e) => setDatos({ ...datos, detalle: e.target.value })} />
        </label>
      </div>
      <p className="nota">{paraTodos.length ? `Ya se exigen a todo el personal: ${paraTodos.map((r) => r.nombre).join(', ')}.` : 'Ningún requisito se exige a todo el personal.'}</p>
      <fieldset>
        <legend>Requisitos adicionales de este cargo</legend>
        {adicionales.length === 0 && <p className="nota">No hay requisitos que dependan del cargo. Créalos en Requisitos, sin marcar que se exigen a todo el personal.</p>}
        {adicionales.length > 0 && (
          <ul className="modulos">
            {adicionales.map((r) => (
              <li key={r.id}>
                <span><strong>{r.nombre}</strong><small>{[r.seccion, describirVigencia(r.meses), !r.activo && 'Inactivo'].filter(Boolean).join(', ')}</small></span>
                <select aria-label={`¿Exige ${r.nombre}?`} value={datos.requisitos[r.id] ?? ''} onChange={(e) => exigir(r.id, e.target.value as Exigencia | '')}>
                  <option value="">No se pide</option>
                  <option value="obligatorio">Obligatorio</option>
                  <option value="opcional">Opcional</option>
                </select>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
      <CasillaActivo activo={datos.activo} cambiar={(activo) => setDatos({ ...datos, activo })} texto="Activo: se puede asignar a nuevas personas" />
    </Ventana>
  );
}

function FormularioRequisito({ requisito, secciones, acceso, alCerrar, alGuardar }: FormularioProps<Requisito> & { requisito?: Requisito; secciones: string[] }) {
  const [datos, setDatos] = useState<Editable<Requisito>>(requisito ?? { nombre: '', seccion: '', detalle: '', todos: true, meses: 0, activo: true });
  return (
    <Ventana titulo={requisito ? 'Editar requisito' : 'Nuevo requisito'} acceso={acceso} guardar={() => api.guardarRequisito(datos, acceso.token)} alGuardar={alGuardar} alCerrar={alCerrar}>
      <div className="rejilla">
        <label>Nombre del requisito
          <input required minLength={3} maxLength={120} autoComplete="off" value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} />
        </label>
        <label>Sección
          <select required value={datos.seccion} onChange={(e) => setDatos({ ...datos, seccion: e.target.value })}>
            <option value="" disabled>Elige una opción</option>
            {secciones.map((seccion) => <option key={seccion}>{seccion}</option>)}
          </select>
        </label>
        <label><span>Vigencia en meses <small>(vacío si no vence)</small></span>
          <input type="number" min={1} max={240} value={datos.meses || ''} onChange={(e) => setDatos({ ...datos, meses: Number(e.target.value) })} />
        </label>
        <label><span>Aclaración <small>(opcional)</small></span>
          <input maxLength={200} autoComplete="off" value={datos.detalle} onChange={(e) => setDatos({ ...datos, detalle: e.target.value })} />
        </label>
      </div>
      <label className="interruptor">
        <input type="checkbox" role="switch" checked={datos.todos} onChange={(e) => setDatos({ ...datos, todos: e.target.checked })} />
        <span><strong>Se exige a todo el personal</strong><small>Si lo apagas, lo marcas en cada cargo que lo necesite.</small></span>
      </label>
      <CasillaActivo activo={datos.activo} cambiar={(activo) => setDatos({ ...datos, activo })} texto="Activo: se pide al personal" />
    </Ventana>
  );
}

function FormularioJefe({ jefe, acceso, alCerrar, alGuardar }: FormularioProps<Jefe> & { jefe?: Jefe }) {
  const [datos, setDatos] = useState<Editable<Jefe>>(jefe ?? { nombre: '', dependencia: '', activo: true });
  return (
    <Ventana titulo={jefe ? 'Editar jefe' : 'Nuevo jefe'} acceso={acceso} guardar={() => api.guardarJefe(datos, acceso.token)} alGuardar={alGuardar} alCerrar={alCerrar}>
      <p className="nota">Crear un jefe no le da acceso al panel. Para que entre y vea a su equipo, un administrador lo autoriza en Usuarios y permisos.</p>
      <div className="rejilla">
        <label>Nombre y apellidos
          <input required minLength={3} maxLength={120} autoComplete="off" value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} />
        </label>
        <label><span>Dependencia u oficina <small>(opcional)</small></span>
          <input maxLength={100} autoComplete="off" value={datos.dependencia} onChange={(e) => setDatos({ ...datos, dependencia: e.target.value })} />
        </label>
      </div>
      <CasillaActivo activo={datos.activo} cambiar={(activo) => setDatos({ ...datos, activo })} texto="Activo: se le puede asignar personal nuevo" />
    </Ventana>
  );
}
