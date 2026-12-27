import { useEffect, useState } from 'react';
import { MdAdd, MdPrint } from 'react-icons/md';
import { api, type Chequeo, type DatosVacaciones, type PuntoRevisado, type Trabajador } from '../api';
import { dia } from '../fechas';
import { Ventana } from './Cargos';
import { numero } from './Graficas';
import { useAnexos, type PropsDeSeccion } from './Soportes';

export const VALORES = { cumple: ['Cumple', 'abierto'], no_cumple: ['No cumple', 'baja'], no_aplica: ['No aplica', ''] } as const;

/** Hoy en Colombia, como AAAA-MM-DD. */
const hoy = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);

export const contarPuntos = ({ puntos }: Chequeo) => {
  const aplican = puntos.filter(({ valor }) => valor !== 'no_aplica');
  return `Cumple ${aplican.filter(({ valor }) => valor === 'cumple').length} de ${aplican.length} puntos`;
};

interface PropsDeChequeos extends PropsDeSeccion {
  /** Solo un administrador borra una constancia. */
  puedeEliminar: boolean;
  alImprimir: (chequeo: Chequeo) => void;
}

export function Chequeos({ puedeEliminar, alImprimir, ...props }: PropsDeChequeos) {
  const { persona, acceso, alCambiar } = props;
  const [creando, setCreando] = useState(false);
  const { eliminar, confirmacion } = useAnexos('chequeos', props);
  return (
    <section>
      <div className="seccion-titulo">
        <h3>{persona.chequeos.length ? 'De la más reciente a la más antigua' : 'Todavía no hay listas de chequeo'}</h3>
        {acceso.editar && <button className="boton-claro" disabled={!persona.cumplimiento.requisitos.length} onClick={() => setCreando(true)}><MdAdd />Nueva lista de chequeo</button>}
      </div>
      {persona.chequeos.length > 0 && (
        <ul className="modulos anexos">
          {persona.chequeos.map((c) => {
            const fallas = c.puntos.filter(({ valor }) => valor === 'no_cumple');
            return (
              <li key={c.id}>
                <span>
                  <strong>{dia(c.fecha)}</strong>
                  <small>{contarPuntos(c)}. Revisó {c.hechoPor}</small>
                  {fallas.length > 0 && <small>No cumple: {fallas.map(({ nombre }) => nombre).join(', ')}</small>}
                  {c.observaciones && <small>{c.observaciones}</small>}
                </span>
                <span className={`estado ${c.cumple ? 'abierto' : 'baja'}`}>{c.cumple ? 'Cumple' : 'No cumple'}</span>
                <div className="acciones-anexo">
                  <button className="boton-icono" title="Imprimir o guardar PDF" aria-label={`Imprimir la lista del ${dia(c.fecha)}`} onClick={() => alImprimir(c)}><MdPrint /></button>
                  {puedeEliminar && eliminar(c.id, `Lista de chequeo del ${dia(c.fecha)}`)}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {creando && (
        <FormularioChequeo {...props} alCerrar={() => setCreando(false)} alCambiar={(cambiada) => { alCambiar(cambiada); setCreando(false); acceso.avisar('Guardaste la lista de chequeo.'); }} />
      )}
      {confirmacion}
    </section>
  );
}

/** Propone cada respuesta según los soportes cargados; quien revisa la puede cambiar. */
function proponer({ cumplimiento, soportes }: Trabajador): PuntoRevisado[] {
  return cumplimiento.requisitos.map(({ id, estado, obligatorio, soporteId }) => {
    if (estado === 'faltante') return obligatorio ? { id, valor: 'no_cumple', observacion: 'Falta el soporte' } : { id, valor: 'no_aplica', observacion: 'Opcional, sin soporte' };
    if (estado === 'vencido') return { id, valor: 'no_cumple', observacion: `Venció el ${dia(soportes.find((s) => s.id === soporteId)?.vence ?? '')}` };
    return { id, valor: 'cumple', observacion: '' };
  });
}

function FormularioChequeo({ persona, acceso, alCambiar, alCerrar }: PropsDeSeccion & { alCerrar: () => void }) {
  const [fecha, setFecha] = useState(hoy);
  const [puntos, setPuntos] = useState(() => proponer(persona));
  const [observaciones, setObservaciones] = useState('');
  const cambiar = (id: string, cambio: Partial<PuntoRevisado>) => setPuntos((lista) => lista.map((p) => (p.id === id ? { ...p, ...cambio } : p)));
  return (
    <Ventana titulo="Nueva lista de chequeo" acceso={acceso} guardar={() => api.guardarChequeo({ personaId: persona.id, fecha, puntos, observaciones }, acceso.token)} alGuardar={alCambiar} alCerrar={alCerrar}>
      <p className="nota">Ya viene marcada según los soportes cargados. Compárala con la carpeta de la persona y corrige lo que haga falta. Después de guardarla no se puede editar.</p>
      <label>Fecha de la revisión<input type="date" required max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
      <ul className="modulos anexos chequeo">
        {persona.cumplimiento.requisitos.map((r) => {
          const punto = puntos.find((p) => p.id === r.id)!;
          return (
            <li key={r.id}>
              <span><strong>{r.nombre}</strong><small>{r.seccion}{!r.obligatorio && ', opcional'}</small></span>
              <select aria-label={`Resultado de ${r.nombre}`} value={punto.valor} onChange={(e) => {
                const valor = e.target.value as PuntoRevisado['valor'];
                // La observación propuesta deja de ser cierta si ahora cumple.
                cambiar(r.id, { valor, ...(valor === 'cumple' && { observacion: '' }) });
              }}>
                {Object.entries(VALORES).map(([valor, [texto]]) => <option key={valor} value={valor}>{texto}</option>)}
              </select>
              <input aria-label={`Observación de ${r.nombre}`} maxLength={200} autoComplete="off" required={punto.valor === 'no_aplica'} placeholder={punto.valor === 'no_aplica' ? 'Por qué no aplica' : 'Observación, opcional'} value={punto.observacion} onChange={(e) => cambiar(r.id, { observacion: e.target.value })} />
            </li>
          );
        })}
      </ul>
      <label><span>Observaciones generales <small>(opcional)</small></span><textarea rows={2} maxLength={500} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} /></label>
    </Ventana>
  );
}

const enDias = (cantidad: number) => `${numero(cantidad)} ${cantidad === 1 ? 'día' : 'días'}`;

export function Vacaciones(props: PropsDeSeccion) {
  const { persona, acceso, alCambiar } = props;
  const { aplica, desde, causados, tomados, saldo, historial } = persona.vacaciones;
  const [creando, setCreando] = useState(false);
  const { eliminar, confirmacion } = useAnexos('vacaciones', props);
  return (
    <>
      <section>
        <div className="seccion-titulo">
          <h3>{aplica ? `Contrato laboral desde el ${dia(desde)}` : 'No genera vacaciones'}</h3>
          {aplica && acceso.editar && <button className="boton-claro" onClick={() => setCreando(true)}><MdAdd />Registrar vacaciones</button>}
        </div>
        {aplica ? (
          <dl>
            <div><dt>Causados hasta hoy</dt><dd>{enDias(causados)}</dd></div>
            <div><dt>Tomados o programados</dt><dd>{enDias(tomados)}</dd></div>
            <div><dt>Saldo</dt><dd>{enDias(saldo)}</dd></div>
          </dl>
        ) : <p className="nota">Solo las genera un contrato laboral en curso: término indefinido, término fijo, obra o labor, o nombramiento. La prestación de servicios no.</p>}
      </section>
      {historial.length > 0 && (
        <section>
          <h3>Historial</h3>
          <ul className="modulos anexos">
            {historial.map((v) => (
              <li key={v.id}>
                <span>
                  <strong>{enDias(v.dias)} {v.dias === 1 ? 'hábil' : 'hábiles'}</strong>
                  <small>{v.termina ? `Del ${dia(v.inicia)} al ${dia(v.termina)}. Regresa el ${dia(v.regresa)}` : `Pagados el ${dia(v.inicia)}`}</small>
                  {v.notas && <small>{v.notas}</small>}
                </span>
                <span className="estado">{v.tipo}</span>
                {acceso.editar && <div className="acciones-anexo">{eliminar(v.id, `Vacaciones del ${dia(v.inicia)}`)}</div>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {creando && (
        <FormularioVacaciones {...props} alCerrar={() => setCreando(false)} alCambiar={(cambiada) => { alCambiar(cambiada); setCreando(false); acceso.avisar('Guardaste las vacaciones.'); }} />
      )}
      {confirmacion}
    </>
  );
}

function FormularioVacaciones({ persona, datos: { tiposVacaciones }, acceso, alCambiar, alCerrar }: PropsDeSeccion & { alCerrar: () => void }) {
  const { desde, saldo } = persona.vacaciones;
  const [disfrute] = tiposVacaciones;
  const [datos, setDatos] = useState<DatosVacaciones>({ tipo: disfrute, inicia: '', dias: Math.min(15, Math.max(1, Math.floor(saldo))), sabados: false, notas: '' });
  const [fechas, setFechas] = useState<{ termina: string; regresa: string }>();
  const cambiar = (cambio: Partial<DatosVacaciones>) => setDatos((actual) => ({ ...actual, ...cambio }));
  const { tipo, inicia, dias, sabados } = datos;
  const enDisfrute = tipo === disfrute;

  // El servidor conoce los festivos. Si el dato está a medias, lo dirá al guardar.
  useEffect(() => {
    setFechas(undefined);
    if (!enDisfrute || !inicia || !dias) return undefined;
    let vigente = true;
    const espera = setTimeout(() => {
      api.calcularVacaciones({ tipo, inicia, dias, sabados, notas: '' }, acceso.token).then((calculo) => { if (vigente) setFechas(calculo); }, () => {});
    }, 400);
    return () => { vigente = false; clearTimeout(espera); };
  }, [tipo, inicia, dias, sabados]);

  return (
    <Ventana titulo="Registrar vacaciones" acceso={acceso} guardar={() => api.guardarVacaciones({ ...datos, personaId: persona.id }, acceso.token)} alGuardar={alCambiar} alCerrar={alCerrar}>
      <div className="rejilla">
        <label>Tipo<select value={tipo} onChange={(e) => cambiar({ tipo: e.target.value })}>{tiposVacaciones.map((otro) => <option key={otro}>{otro}</option>)}</select></label>
        <label>{enDisfrute ? 'Primer día' : 'Fecha del pago'}<input type="date" required min={desde} value={inicia} onChange={(e) => cambiar({ inicia: e.target.value })} /></label>
        <label>Días hábiles<input type="number" required min={enDisfrute ? 1 : 0.5} max={90} step={enDisfrute ? 1 : 0.5} value={dias || ''} onChange={(e) => cambiar({ dias: Number(e.target.value) })} /></label>
      </div>
      {enDisfrute && (
        <label className="casilla">
          <input type="checkbox" checked={sabados} onChange={(e) => cambiar({ sabados: e.target.checked })} />
          <span>Trabaja los sábados, así que cuentan como días hábiles</span>
        </label>
      )}
      <p className="nota" role="status">
        {enDisfrute ? (fechas ? `Descansa hasta el ${dia(fechas.termina)} y regresa el ${dia(fechas.regresa)}, sin contar ${sabados ? '' : 'sábados, '}domingos ni festivos. ` : 'Al elegir la fecha verás cuándo regresa. ') : 'En dinero se paga hasta la mitad de lo causado, por acuerdo escrito a solicitud de la persona. '}
        {dias > saldo && `Son ${enDias(dias - saldo)} más de los que tiene: quedarían como anticipados.`}
      </p>
      <label><span>Notas <small>(opcional)</small></span><textarea rows={2} maxLength={500} value={datos.notas} onChange={(e) => cambiar({ notas: e.target.value })} /></label>
    </Ventana>
  );
}
