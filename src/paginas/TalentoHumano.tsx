import { useEffect, useState, type FormEvent } from 'react';
import { MdDelete, MdDownload, MdEdit, MdPersonAdd, MdSearch, MdVisibility, MdWork } from 'react-icons/md';
import { api, type Cargo, type DatosTrabajador, type Personal, type Requisito, type Trabajador } from '../api';
import { conFecha, descargarExcel } from '../excel';
import { fechaCorta, fechaYHora } from '../fechas';
import { normalizar } from '../texto';
import { Avatar } from './Avatar';
import { describirVigencia } from './Cargos';
import { CamposTerritorio, describirZona, TERRITORIO_VACIO } from './CamposTerritorio';
import { Confirmar, Dialogo } from './Dialogo';
import type { Acceso } from './Marco';

const TIPOS_DOCUMENTO = { CC: 'Cédula de ciudadanía', CE: 'Cédula de extranjería', PA: 'Pasaporte', PPT: 'Permiso por protección temporal' };
const VACIO: DatosTrabajador = {
  ...TERRITORIO_VACIO, tipoDocumento: 'CC', documento: '', nombres: '', apellidos: '', nacimiento: '', sexo: '', celular: '', correo: '', direccion: '',
  cargoId: '', jefeId: '', ingreso: '', estado: 'Activo', nivelEducativo: '', profesion: '', institucion: '',
  eps: '', arl: '', pension: '', cesantias: '', emergenciaNombre: '', emergenciaCelular: '', notas: '',
};

const nombreDe = (p: DatosTrabajador) => `${p.nombres} ${p.apellidos}`;
/** Una fecha sin hora, al mediodía de Colombia para que no cambie de día. */
const dia = (fecha: string) => (fecha ? fechaCorta(`${fecha}T12:00:00-05:00`) : '');
const buscar = (lista: { id: string; nombre: string }[], id: string) => lista.find((otro) => otro.id === id)?.nombre ?? '';

interface Props {
  acceso: Acceso;
  /** Solo un administrador borra una hoja de vida. */
  eliminar: boolean;
}

export function TalentoHumano({ acceso, eliminar: puedeEliminar }: Props) {
  const [datos, setDatos] = useState<Personal>();
  const [busqueda, setBusqueda] = useState('');
  const [cargoId, setCargoId] = useState('');
  const [jefeId, setJefeId] = useState('');
  const [estado, setEstado] = useState('Activo');
  const [viendo, setViendo] = useState<Trabajador>();
  const [editando, setEditando] = useState<Trabajador | 'nueva'>();
  const [porEliminar, setPorEliminar] = useState<Trabajador>();
  const [eliminando, setEliminando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { api.verPersonal(acceso.token).then(setDatos, (e) => setError(acceso.fallo(e))); }, []);

  const personas = datos?.personas ?? [];
  const visibles = personas.filter((p) =>
    (!cargoId || p.cargoId === cargoId) && (!jefeId || p.jefeId === jefeId) && (!estado || p.estado === estado)
    && normalizar(`${nombreDe(p)} ${p.documento} ${p.celular} ${p.correo} ${p.profesion}`).includes(normalizar(busqueda.trim())));
  const falta = datos && [!datos.cargos.some((c) => c.activo) && 'un cargo', !datos.jefes.some((j) => j.activo) && 'un jefe'].filter(Boolean).join(' y ');

  const eliminar = async (persona: Trabajador) => {
    setEliminando(true);
    try {
      await api.eliminarTrabajador(persona.id, acceso.token);
      setDatos((actual) => actual && { ...actual, personas: actual.personas.filter((otra) => otra.id !== persona.id) });
      acceso.avisar(`Eliminaste la hoja de vida de ${nombreDe(persona)}.`);
    } catch (e) {
      acceso.avisar(acceso.fallo(e), true);
    } finally {
      setEliminando(false);
      setPorEliminar(undefined);
    }
  };

  const descargar = () => descargarExcel(
    conFecha('Personal'),
    [['Tipo de documento', 18], ['Documento', 16], ['Nombres', 22], ['Apellidos', 22], ['Cargo', 26], ['Jefe', 26], ['Estado', 12], ['Ingreso', 16], ['Celular', 16], ['Correo', 28], ['Nacimiento', 16], ['Sexo', 16], ['Dirección', 28], ['Departamento', 20], ['Ciudad', 20], ['Zona', 24], ['Nivel de estudios', 18], ['Profesión', 24], ['Institución', 28], ['EPS', 18], ['ARL', 18], ['Pensión', 18], ['Cesantías', 18], ['Contacto de emergencia', 26], ['Celular de emergencia', 20], ['Notas', 40]],
    visibles.map((p) => [p.tipoDocumento, p.documento, p.nombres, p.apellidos, buscar(datos!.cargos, p.cargoId), buscar(datos!.jefes, p.jefeId), p.estado, dia(p.ingreso), p.celular, p.correo, dia(p.nacimiento), p.sexo, p.direccion, p.departamento, p.ciudad, describirZona(p), p.nivelEducativo, p.profesion, p.institucion, p.eps, p.arl, p.pension, p.cesantias, p.emergenciaNombre, p.emergenciaCelular, p.notas]),
  ).catch(() => acceso.avisar('No pudimos crear el archivo de Excel. Intenta de nuevo.', true));

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>Hojas de vida</h1>
          <p>El personal vinculado, su cargo y el jefe que lo tiene a cargo.</p>
        </div>
        <div className="fila">
          {acceso.editar && <button className="boton" disabled={!datos || Boolean(falta)} onClick={() => setEditando('nueva')}><MdPersonAdd />Nueva hoja de vida</button>}
          <button className="boton-claro" disabled={!visibles.length} onClick={descargar}><MdDownload />Descargar Excel</button>
        </div>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!datos && !error && <p className="cargando">Cargando hojas de vida…</p>}
      {datos && !personas.length && (
        <section className="tarjeta vacio">
          <MdWork />
          <p>{acceso.editar && falta ? `Para registrar a la primera persona falta crear ${falta} en Cargos y requisitos, o que un administrador te autorice un equipo.` : 'Todavía no hay hojas de vida en los equipos que puedes ver.'}</p>
        </section>
      )}
      {datos && personas.length > 0 && (
        <>
          <div className="fila filtros">
            <label>Buscar
              <span className="con-icono"><MdSearch /><input type="search" placeholder="Nombre, documento, celular o profesión" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></span>
            </label>
            <label>Cargo
              <select value={cargoId} onChange={(e) => setCargoId(e.target.value)}>
                <option value="">Todos</option>
                {datos.cargos.map(({ id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
              </select>
            </label>
            <label>Jefe
              <select value={jefeId} onChange={(e) => setJefeId(e.target.value)}>
                <option value="">Todos</option>
                {datos.jefes.map(({ id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
              </select>
            </label>
            <label>Estado
              <select value={estado} onChange={(e) => setEstado(e.target.value)}>
                <option value="">Todos</option><option>Activo</option><option>Inactivo</option>
              </select>
            </label>
          </div>
          <section className="tarjeta tabla apilable">
            <p className="conteo">{visibles.length} de {personas.length} personas</p>
            {!visibles.length && <p className="vacio">Ninguna persona coincide con los filtros.</p>}
            {visibles.length > 0 && (
              <table>
                <thead><tr><th>Persona</th><th>Cargo</th><th>Jefe</th><th>Contacto</th><th>Estado</th><th className="acciones">Acciones</th></tr></thead>
                <tbody>
                  {visibles.map((p) => (
                    <tr key={p.id}>
                      <th scope="row"><div className="persona"><Avatar nombre={`${p.nombres[0]} ${p.apellidos}`} /><span>{nombreDe(p)}<small>{p.tipoDocumento} {p.documento}</small></span></div></th>
                      <td>{buscar(datos.cargos, p.cargoId)}{p.ingreso && <small>Desde el {dia(p.ingreso)}</small>}</td>
                      <td>{buscar(datos.jefes, p.jefeId)}</td>
                      <td>{p.celular || 'Sin celular'}<small>{p.correo}</small></td>
                      <td><span className={`estado ${p.estado === 'Activo' ? 'abierto' : ''}`}>{p.estado}</span></td>
                      <td className="acciones">
                        <div>
                          <button className="boton-icono" title="Ver hoja de vida" aria-label={`Ver la hoja de vida de ${nombreDe(p)}`} onClick={() => setViendo(p)}><MdVisibility /></button>
                          {acceso.editar && <button className="boton-icono" title="Editar" aria-label={`Editar a ${nombreDe(p)}`} onClick={() => setEditando(p)}><MdEdit /></button>}
                          {puedeEliminar && <button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar a ${nombreDe(p)}`} onClick={() => setPorEliminar(p)}><MdDelete /></button>}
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
      {viendo && <Ficha persona={viendo} datos={datos!} alCerrar={() => setViendo(undefined)} />}
      {editando && (
        <Formulario
          persona={editando === 'nueva' ? undefined : editando}
          datos={datos!}
          acceso={acceso}
          alCerrar={() => setEditando(undefined)}
          alGuardar={(persona) => {
            setDatos((actual) => actual && {
              ...actual,
              personas: [...actual.personas.filter((otra) => otra.id !== persona.id), persona].sort((a, b) => nombreDe(a).localeCompare(nombreDe(b))),
            });
            setEditando(undefined);
            acceso.avisar(`Guardaste la hoja de vida de ${nombreDe(persona)}.`);
          }}
        />
      )}
      {porEliminar && (
        <Confirmar
          titulo="Eliminar la hoja de vida"
          texto={`Se borrarán todos los datos de ${nombreDe(porEliminar)}. No se puede deshacer. Si solo dejó de trabajar, edítala y ponla como Inactivo.`}
          accion="Eliminar"
          ocupado={eliminando}
          alAceptar={() => eliminar(porEliminar)}
          alCerrar={() => setPorEliminar(undefined)}
        />
      )}
    </main>
  );
}

/** Los requisitos activos que se exigen a todos y los que añade su cargo. */
export function requisitosDe(cargo: Cargo | undefined, requisitos: Requisito[]) {
  return requisitos
    .filter((r) => r.activo && (r.todos || cargo?.requisitos[r.id]))
    .map((r) => ({ ...r, obligatorio: r.todos || cargo?.requisitos[r.id] === 'obligatorio' }));
}

function Ficha({ persona: p, datos, alCerrar }: { persona: Trabajador; datos: Personal; alCerrar: () => void }) {
  const cargo = datos.cargos.find((c) => c.id === p.cargoId);
  const secciones: [string, [string, string][]][] = [
    ['Vinculación', [['Cargo', cargo?.nombre ?? ''], ['Jefe', buscar(datos.jefes, p.jefeId)], ['Fecha de ingreso', dia(p.ingreso)], ['Estado', p.estado]]],
    ['Datos personales', [['Documento', `${p.tipoDocumento} ${p.documento}`], ['Fecha de nacimiento', dia(p.nacimiento)], ['Sexo', p.sexo], ['Celular', p.celular], ['Correo', p.correo], ['Residencia', [p.direccion, describirZona(p), p.ciudad, p.departamento].filter(Boolean).join(', ')]]],
    ['Estudios', [['Nivel', p.nivelEducativo], ['Profesión u oficio', p.profesion], ['Institución', p.institucion]]],
    ['Seguridad social', [['EPS', p.eps], ['ARL', p.arl], ['Pensión', p.pension], ['Cesantías', p.cesantias]]],
    ['Contacto de emergencia', [['Nombre', p.emergenciaNombre], ['Celular', p.emergenciaCelular]]],
  ];
  if (p.notas) secciones.push(['Notas', [['Observaciones', p.notas]]]);
  return (
    <Dialogo titulo={nombreDe(p)} ancho alCerrar={alCerrar}>
      <div className="dialogo-cuerpo hoja-de-vida">
        {secciones.map(([titulo, campos]) => (
          <section key={titulo}>
            <h3>{titulo}</h3>
            <dl>{campos.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor || 'Sin dato'}</dd></div>)}</dl>
          </section>
        ))}
        <section>
          <h3>Requisitos de su cargo</h3>
          <ul className="modulos">
            {requisitosDe(cargo, datos.requisitos).map((r) => (
              <li key={r.id}><span><strong>{r.nombre}</strong><small>{r.seccion}, {describirVigencia(r.meses).toLowerCase()}</small></span><span className={`estado ${r.obligatorio ? 'programado' : ''}`}>{r.obligatorio ? 'Obligatorio' : 'Opcional'}</span></li>
            ))}
          </ul>
        </section>
        <p className="nota">Último cambio: {p.actualizadoPor}, {fechaYHora(p.actualizadoEn)}</p>
      </div>
    </Dialogo>
  );
}

interface FormularioProps {
  persona?: Trabajador;
  datos: Personal;
  acceso: Acceso;
  alCerrar: () => void;
  alGuardar: (persona: Trabajador) => void;
}

function Formulario({ persona, datos: { cargos, jefes, niveles }, acceso, alCerrar, alGuardar }: FormularioProps) {
  const [datos, setDatos] = useState<DatosTrabajador & { id?: string }>(() => persona ?? { ...VACIO, jefeId: jefes.length === 1 ? jefes[0].id : '' });
  const [autoriza, setAutoriza] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const cambiar = (cambio: Partial<DatosTrabajador>) => setDatos((actual) => ({ ...actual, ...cambio }));
  const campo = (nombre: keyof DatosTrabajador, maxLength?: number) => ({
    maxLength, autoComplete: 'off', value: datos[nombre], onChange: (e: { target: { value: string } }) => cambiar({ [nombre]: e.target.value }),
  });
  // Uno inactivo solo aparece si la persona ya lo tenía.
  const elegibles = <T extends { id: string; activo: boolean }>(lista: T[], id?: string) => lista.filter((otro) => otro.activo || otro.id === id);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      alGuardar(await api.guardarTrabajador({ ...datos, autoriza }, acceso.token));
    } catch (e) {
      setError(acceso.fallo(e));
      setGuardando(false);
    }
  };

  return (
    <Dialogo titulo={persona ? 'Editar hoja de vida' : 'Nueva hoja de vida'} ancho alCerrar={alCerrar}>
      <form onSubmit={guardar} className="campos">
        <div className="dialogo-cuerpo">
          <p className="nota">Solo son obligatorios los nombres, el documento, el sexo, el cargo y el jefe. Lo demás se puede completar después.</p>
          <fieldset className="pide">
            <legend>Datos personales</legend>
            <div className="rejilla">
              <label>Nombres<input required minLength={2} {...campo('nombres', 60)} /></label>
              <label>Apellidos<input required minLength={2} {...campo('apellidos', 60)} /></label>
              <label>Tipo de documento
                <select {...campo('tipoDocumento')}>{Object.entries(TIPOS_DOCUMENTO).map(([clave, texto]) => <option key={clave} value={clave}>{texto}</option>)}</select>
              </label>
              <label>Número de documento<input required {...campo('documento', 20)} /></label>
              <label>Sexo
                <select required {...campo('sexo')}>
                  <option value="" disabled>Elige una opción</option>
                  {['Mujer', 'Hombre', 'Otro', 'Prefiero no decir'].map((opcion) => <option key={opcion}>{opcion}</option>)}
                </select>
              </label>
              <label>Fecha de nacimiento<input type="date" {...campo('nacimiento')} /></label>
              <label>Celular<input type="tel" {...campo('celular', 20)} /></label>
              <label>Correo<input type="email" {...campo('correo', 120)} /></label>
              <label>Dirección<input {...campo('direccion', 150)} /></label>
              <CamposTerritorio datos={datos} opcional cambiar={cambiar} />
            </div>
          </fieldset>
          <fieldset className="pide">
            <legend>Vinculación</legend>
            <div className="rejilla">
              <label>Cargo
                <select required {...campo('cargoId')}>
                  <option value="" disabled>Elige una opción</option>
                  {elegibles(cargos, persona?.cargoId).map(({ id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
                </select>
              </label>
              <label>Jefe
                <select required {...campo('jefeId')}>
                  <option value="" disabled>Elige una opción</option>
                  {elegibles(jefes, persona?.jefeId).map(({ id, nombre }) => <option key={id} value={id}>{nombre}</option>)}
                </select>
              </label>
              <label>Fecha de ingreso<input type="date" {...campo('ingreso')} /></label>
              <label>Estado<select {...campo('estado')}><option>Activo</option><option>Inactivo</option></select></label>
            </div>
          </fieldset>
          <fieldset className="pide">
            <legend>Estudios</legend>
            <div className="rejilla">
              <label>Nivel más alto
                <select {...campo('nivelEducativo')}><option value="">Sin definir</option>{niveles.map((nivel) => <option key={nivel}>{nivel}</option>)}</select>
              </label>
              <label>Profesión u oficio<input {...campo('profesion', 100)} /></label>
              <label>Institución<input {...campo('institucion', 120)} /></label>
            </div>
          </fieldset>
          <fieldset className="pide">
            <legend>Seguridad social</legend>
            <div className="rejilla">
              <label>EPS<input {...campo('eps', 80)} /></label>
              <label>ARL<input {...campo('arl', 80)} /></label>
              <label>Fondo de pensiones<input {...campo('pension', 80)} /></label>
              <label>Fondo de cesantías<input {...campo('cesantias', 80)} /></label>
            </div>
          </fieldset>
          <fieldset className="pide">
            <legend>Contacto de emergencia y notas</legend>
            <div className="rejilla">
              <label>Nombre del contacto<input {...campo('emergenciaNombre', 100)} /></label>
              <label>Celular del contacto<input type="tel" {...campo('emergenciaCelular', 20)} /></label>
            </div>
            <label>Notas<textarea rows={2} {...campo('notas', 500)} /></label>
          </fieldset>
          {!persona && (
            <label className="casilla">
              <input type="checkbox" required checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} />
              <span>La persona es mayor de edad y autorizó el uso de estos datos para administrar su vinculación.</span>
            </label>
          )}
          <p role="alert" className="aviso error">{error}</p>
        </div>
        <footer>
          <button type="button" className="boton-claro" onClick={alCerrar}>Cancelar</button>
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar hoja de vida'}</button>
        </footer>
      </form>
    </Dialogo>
  );
}
