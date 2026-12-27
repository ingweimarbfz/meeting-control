import { useState } from 'react';
import { MdAdd, MdDelete, MdEdit, MdUploadFile, MdVerified, MdVisibility } from 'react-icons/md';
import { api, type Anexo, type Contrato, type DatosContrato, type DatosSoporte, type Personal, type Soporte, type Trabajador } from '../api';
import { abrirArchivo, FORMATOS, leerArchivo } from '../archivo';
import { dia, fechaCorta } from '../fechas';
import { describirVigencia, Ventana } from './Cargos';
import { Confirmar } from './Dialogo';
import type { Acceso } from './Marco';

/** Cada estado con su texto y su color. */
export const ESTADOS = {
  vigente: ['Vigente', 'abierto'],
  por_vencer: ['Por vencer', 'programado'],
  vencido: ['Vencido', 'baja'],
  por_iniciar: ['Por iniciar', 'programado'],
  sin_contrato: ['Sin contrato', ''],
  faltante: ['Falta', 'baja'],
} as const;

export const EstadoDe = ({ estado }: { estado: keyof typeof ESTADOS }) => <span className={`estado ${ESTADOS[estado][1]}`}>{ESTADOS[estado][0]}</span>;

export interface PropsDeSeccion {
  persona: Trabajador;
  datos: Personal;
  acceso: Acceso;
  alCambiar: (persona: Trabajador) => void;
}

/** Ver, eliminar y confirmar, que son iguales en todas las secciones de la hoja de vida. */
export function useAnexos(tipo: Anexo | 'chequeos' | 'vacaciones', { persona, acceso, alCambiar }: PropsDeSeccion) {
  const [porEliminar, setPorEliminar] = useState<{ id: string; nombre: string }>();
  const [ocupado, setOcupado] = useState(false);
  const intentar = async (tarea: () => Promise<void>) => {
    setOcupado(true);
    try {
      await tarea();
    } catch (e) {
      acceso.avisar(acceso.fallo(e), true);
    } finally {
      setOcupado(false);
    }
  };
  const ver = (id: string, nombre: string) => (
    <button className="boton-icono" title="Ver archivo" aria-label={`Ver el archivo de ${nombre}`} disabled={ocupado} onClick={() => intentar(() => abrirArchivo(() => api.verArchivo(tipo as Anexo, persona.id, id, acceso.token), nombre))}><MdVisibility /></button>
  );
  const eliminar = (id: string, nombre: string) => (
    <button className="boton-icono peligro" title="Eliminar" aria-label={`Eliminar ${nombre}`} disabled={ocupado} onClick={() => setPorEliminar({ id, nombre })}><MdDelete /></button>
  );
  const confirmacion = porEliminar && (
    <Confirmar
      titulo="Confirmar eliminación"
      texto={`Se borrará «${porEliminar.nombre}». ${tipo === 'contratos' || tipo === 'soportes' ? 'El archivo queda 30 días en la papelera del Drive de la cuenta dueña.' : 'No se puede deshacer.'}`}
      accion="Eliminar"
      ocupado={ocupado}
      alAceptar={() => intentar(async () => {
        alCambiar(await api.eliminarAnexo(tipo, persona.id, porEliminar.id, acceso.token));
        acceso.avisar(`Eliminaste ${porEliminar.nombre}.`);
      }).finally(() => setPorEliminar(undefined))}
      alCerrar={() => setPorEliminar(undefined)}
    />
  );
  return { ver, eliminar, confirmacion, intentar, ocupado };
}

export function Contratos(props: PropsDeSeccion) {
  const { persona, datos, acceso, alCambiar } = props;
  const [editando, setEditando] = useState<Contrato | 'nuevo'>();
  const { ver, eliminar, confirmacion } = useAnexos('contratos', props);
  return (
    <section>
      <div className="seccion-titulo">
        <h3>{persona.contratos.length ? 'Del más reciente al más antiguo' : 'Todavía no hay contratos'}</h3>
        {acceso.editar && <button className="boton-claro" onClick={() => setEditando('nuevo')}><MdAdd />Nuevo contrato</button>}
      </div>
      {persona.contratos.length > 0 && (
        <ul className="modulos anexos">
          {persona.contratos.map((c) => (
            <li key={c.id}>
              <span>
                <strong>{c.tipo}{c.numero && ` N.º ${c.numero}`}</strong>
                <small>{dia(c.inicia)} a {c.termina ? dia(c.termina) : 'sin fecha de terminación'}</small>
                <small>{[c.cargo, c.horas && `${c.horas} horas a la semana`, c.notas].filter(Boolean).join(', ')}</small>
              </span>
              <EstadoDe estado={c.estado} />
              <div className="acciones-anexo">
                {c.conArchivo && ver(c.id, c.tipo)}
                {acceso.editar && <button className="boton-icono" title="Editar" aria-label={`Editar ${c.tipo}`} onClick={() => setEditando(c)}><MdEdit /></button>}
                {acceso.editar && eliminar(c.id, c.tipo)}
              </div>
            </li>
          ))}
        </ul>
      )}
      {editando && (
        <FormularioContrato
          contrato={editando === 'nuevo' ? undefined : editando}
          persona={persona}
          datos={datos}
          acceso={acceso}
          alCerrar={() => setEditando(undefined)}
          alCambiar={(cambiada) => { alCambiar(cambiada); setEditando(undefined); acceso.avisar('Guardaste el contrato.'); }}
        />
      )}
      {confirmacion}
    </section>
  );
}

export function Soportes(props: PropsDeSeccion) {
  const { persona, datos, acceso, alCambiar } = props;
  const { cumplimiento, soportes } = persona;
  const [editando, setEditando] = useState<{ soporte?: Soporte; requisitoId: string }>();
  const { ver, eliminar, confirmacion, intentar, ocupado } = useAnexos('soportes', props);
  const verificar = (s: Soporte) => intentar(async () => {
    alCambiar(await api.verificarSoporte(persona.id, s.id, !s.verificadoPor, acceso.token));
    acceso.avisar(s.verificadoPor ? 'Quitaste la verificación.' : `Verificaste ${s.nombre}.`);
  });
  const detalle = (s: Soporte) => [
    s.entidad, s.expedido && `Expedido el ${dia(s.expedido)}`, s.vence && `${s.estado === 'vencido' ? 'Venció' : 'Vence'} el ${dia(s.vence)}`,
    s.horas && `${s.horas} horas`, s.notas,
  ].filter(Boolean).join('. ');
  const descripcion = (s: Soporte) => (
    <>
      <small>{detalle(s)}</small>
      {s.verificadoPor && <small className="verificado">Verificado por {s.verificadoPor} el {fechaCorta(s.verificadoEn)}</small>}
    </>
  );
  const acciones = (s: Soporte) => (
    <>
      {ver(s.id, s.nombre)}
      {acceso.editar && (
        <>
          <button className={`boton-icono ${s.verificadoPor ? 'verificado' : ''}`} title={s.verificadoPor ? 'Quitar la verificación' : 'Marcar como verificado contra el original'} aria-label={`Verificar ${s.nombre}`} aria-pressed={Boolean(s.verificadoPor)} disabled={ocupado} onClick={() => verificar(s)}><MdVerified /></button>
          <button className="boton-icono" title="Editar" aria-label={`Editar ${s.nombre}`} onClick={() => setEditando({ soporte: s, requisitoId: s.requisitoId })}><MdEdit /></button>
          {eliminar(s.id, s.nombre)}
        </>
      )}
    </>
  );
  // Los que ya se muestran junto a su requisito no se repiten abajo.
  const otros = soportes.filter((s) => !cumplimiento.requisitos.some((r) => r.soporteId === s.id));
  return (
    <>
      <section>
        <div className="seccion-titulo">
          <h3>Cumple {cumplimiento.cumplidos} de {cumplimiento.obligatorios} requisitos obligatorios ({cumplimiento.porcentaje}%)</h3>
          {acceso.editar && <button className="boton-claro" onClick={() => setEditando({ requisitoId: '' })}><MdAdd />Otro soporte</button>}
        </div>
        <ul className="modulos anexos">
          {cumplimiento.requisitos.map((r) => {
            const soporte = soportes.find((s) => s.id === r.soporteId);
            return (
              <li key={r.id}>
                <span>
                  <strong>{r.nombre}</strong>
                  <small>{r.seccion}, {describirVigencia(r.meses).toLowerCase()}{!r.obligatorio && ', opcional'}</small>
                  {soporte && descripcion(soporte)}
                </span>
                {(soporte || r.obligatorio) && <EstadoDe estado={r.estado} />}
                <div className="acciones-anexo">
                  {soporte && acciones(soporte)}
                  {acceso.editar && <button className="boton-icono" title={soporte ? 'Cargar uno nuevo' : 'Cargar soporte'} aria-label={`Cargar ${r.nombre}`} onClick={() => setEditando({ requisitoId: r.id })}><MdUploadFile /></button>}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      {otros.length > 0 && (
        <section>
          <h3>Otros soportes y anteriores</h3>
          <ul className="modulos anexos">
            {otros.map((s) => (
              <li key={s.id}>
                <span><strong>{s.nombre}</strong><small>{s.seccion}</small>{descripcion(s)}</span>
                {s.reemplazado ? <span className="estado">Reemplazado</span> : <EstadoDe estado={s.estado} />}
                <div className="acciones-anexo">{acciones(s)}</div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {editando && (
        <FormularioSoporte
          {...editando}
          persona={persona}
          datos={datos}
          acceso={acceso}
          alCerrar={() => setEditando(undefined)}
          alCambiar={(cambiada) => { alCambiar(cambiada); setEditando(undefined); acceso.avisar('Guardaste el soporte.'); }}
        />
      )}
      {confirmacion}
    </>
  );
}

function CampoArchivo({ texto, obligatorio, megas, cambiar }: { texto: string; obligatorio: boolean; megas: number; cambiar: (archivo?: File) => void }) {
  return (
    <label><span>{texto} <small>(PDF, JPG o PNG de hasta {megas} MB)</small></span>
      <input type="file" accept={FORMATOS} required={obligatorio} onChange={(e) => cambiar(e.target.files?.[0])} />
    </label>
  );
}

function FormularioContrato({ contrato, persona, datos: { tiposContrato, megasMaximas }, acceso, alCambiar, alCerrar }: PropsDeSeccion & { contrato?: Contrato; alCerrar: () => void }) {
  const [datos, setDatos] = useState<DatosContrato>(contrato ?? { tipo: '', numero: '', inicia: '', termina: '', horas: 0, notas: '' });
  const [archivo, setArchivo] = useState<File>();
  const cambiar = (cambio: Partial<DatosContrato>) => setDatos((actual) => ({ ...actual, ...cambio }));
  const exigeFin = tiposContrato.find((t) => t.nombre === datos.tipo)?.exigeFin ?? false;
  const guardar = async () => api.guardarContrato(
    { ...datos, personaId: persona.id, id: contrato?.id, archivo: archivo && await leerArchivo(archivo, megasMaximas) }, acceso.token,
  );
  return (
    <Ventana titulo={contrato ? 'Editar contrato' : 'Nuevo contrato'} acceso={acceso} guardar={guardar} alGuardar={alCambiar} alCerrar={alCerrar}>
      <div className="rejilla">
        <label>Tipo
          <select required value={datos.tipo} onChange={(e) => cambiar({ tipo: e.target.value })}>
            <option value="" disabled>Elige una opción</option>
            {[...new Set(tiposContrato.map((t) => t.grupo))].map((grupo) => (
              <optgroup key={grupo} label={grupo}>
                {tiposContrato.filter((t) => t.grupo === grupo).map(({ nombre }) => <option key={nombre}>{nombre}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <label><span>Número <small>(opcional)</small></span><input maxLength={40} autoComplete="off" value={datos.numero} onChange={(e) => cambiar({ numero: e.target.value })} /></label>
        <label>Inicia<input type="date" required value={datos.inicia} onChange={(e) => cambiar({ inicia: e.target.value })} /></label>
        <label><span>Termina {!exigeFin && <small>(vacío si no tiene fecha)</small>}</span><input type="date" required={exigeFin} min={datos.inicia} value={datos.termina} onChange={(e) => cambiar({ termina: e.target.value })} /></label>
        <label><span>Horas a la semana <small>(opcional)</small></span><input type="number" min={1} max={72} value={datos.horas || ''} onChange={(e) => cambiar({ horas: Number(e.target.value) })} /></label>
      </div>
      <label><span>Notas <small>(opcional)</small></span><textarea rows={2} maxLength={500} value={datos.notas} onChange={(e) => cambiar({ notas: e.target.value })} /></label>
      <CampoArchivo texto={contrato?.conArchivo ? 'Reemplazar el archivo' : 'Contrato firmado, opcional'} obligatorio={false} megas={megasMaximas} cambiar={setArchivo} />
    </Ventana>
  );
}

function FormularioSoporte({ soporte, requisitoId, persona, datos: { requisitos, secciones, megasMaximas }, acceso, alCambiar, alCerrar }: PropsDeSeccion & { soporte?: Soporte; requisitoId: string; alCerrar: () => void }) {
  const [datos, setDatos] = useState<DatosSoporte>(soporte ?? { requisitoId, nombre: '', seccion: '', entidad: '', expedido: '', vence: '', horas: 0, notas: '' });
  const [archivo, setArchivo] = useState<File>();
  const cambiar = (cambio: Partial<DatosSoporte>) => setDatos((actual) => ({ ...actual, ...cambio }));
  const requisito = requisitos.find((r) => r.id === requisitoId);
  const guardar = async () => api.guardarSoporte(
    { ...datos, personaId: persona.id, id: soporte?.id, archivo: archivo && await leerArchivo(archivo, megasMaximas) }, acceso.token,
  );
  return (
    <Ventana titulo={requisito?.nombre ?? (soporte ? 'Editar soporte' : 'Otro soporte')} acceso={acceso} guardar={guardar} alGuardar={alCambiar} alCerrar={alCerrar}>
      {requisito?.detalle && <p className="nota">{requisito.detalle}</p>}
      {soporte?.verificadoPor && <p className="nota">Al guardar cambios se quita la verificación, para que alguien lo revise de nuevo.</p>}
      <div className="rejilla">
        {!requisito && (
          <>
            <label>Nombre del soporte o curso<input required minLength={3} maxLength={120} autoComplete="off" value={datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} /></label>
            <label>Sección
              <select required value={datos.seccion} onChange={(e) => cambiar({ seccion: e.target.value })}>
                <option value="" disabled>Elige una opción</option>
                {secciones.map((seccion) => <option key={seccion}>{seccion}</option>)}
              </select>
            </label>
          </>
        )}
        <label><span>Entidad que lo expide <small>(opcional)</small></span><input maxLength={120} autoComplete="off" value={datos.entidad} onChange={(e) => cambiar({ entidad: e.target.value })} /></label>
        {/* Otra expedición deja sin efecto el vencimiento calculado con la anterior. */}
        <label><span>Fecha de expedición {!requisito?.meses && <small>(opcional)</small>}</span><input type="date" required={Boolean(requisito?.meses) && !datos.vence} value={datos.expedido} onChange={(e) => cambiar({ expedido: e.target.value, ...(requisito?.meses && { vence: '' }) })} /></label>
        <label><span>Vence <small>{requisito?.meses ? `(vacío: a los ${requisito.meses} meses)` : '(vacío si no vence)'}</small></span><input type="date" min={datos.expedido} value={datos.vence} onChange={(e) => cambiar({ vence: e.target.value })} /></label>
        <label><span>Intensidad en horas <small>(opcional)</small></span><input type="number" min={1} max={10000} value={datos.horas || ''} onChange={(e) => cambiar({ horas: Number(e.target.value) })} /></label>
      </div>
      <label><span>Notas <small>(opcional)</small></span><textarea rows={2} maxLength={500} value={datos.notas} onChange={(e) => cambiar({ notas: e.target.value })} /></label>
      <CampoArchivo texto={soporte ? 'Reemplazar el archivo, opcional' : 'Archivo'} obligatorio={!soporte} megas={megasMaximas} cambiar={setArchivo} />
    </Ventana>
  );
}
