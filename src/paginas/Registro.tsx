import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MdCheckCircle, MdCloudOff, MdPersonAdd } from 'react-icons/md';
import { api, ErrorApi, type Configuracion, type EventoPublico, type Registro as DatosRegistro } from '../api';
import { hora } from '../fechas';
import { leerIdentidad } from '../google';
import { agregarPendiente, equipoId, esTemporal, verPendientes } from '../local';
import { ErrorUbicacion, pedirUbicacion } from '../ubicacion';
import { BotonGoogle } from './BotonGoogle';
import { CampoFoto } from './CampoFoto';
import { CamposPersona, PERSONA_VACIA } from './CamposPersona';

interface Resultado {
  nombre: string;
  hora: string;
  numero?: number;
  restantes?: number | null;
}

interface Props {
  evento: EventoPublico;
  marca: Configuracion;
  /** Presente cuando registra la mesa: su token de Google y qué hacer si vence. */
  mesa?: { token: string; alVencer: () => void };
}

export function Registro({ evento, marca, mesa }: Props) {
  const [datos, setDatos] = useState(PERSONA_VACIA);
  const [foto, setFoto] = useState('');
  const [codigo, setCodigo] = useState('');
  // Una copia guardada antes de esta opción no la trae: esos eventos siempre pedían ubicación.
  const pideUbicacion = evento.pideUbicacion !== false;
  const [paso, setPaso] = useState('');
  const [error, setError] = useState('');
  const [pasos, setPasos] = useState<string[]>([]);
  // Google es solo una ayuda: si no carga, el formulario sigue igual.
  const [sinGoogle, setSinGoogle] = useState(false);
  const [resultado, setResultado] = useState<Resultado>();
  // El mismo identificador en cada reintento evita guardar dos veces a la persona.
  const id = useRef(crypto.randomUUID());
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => titulo.current?.focus(), [resultado]);

  const registrar = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setPasos([]);
    if (evento.pideFoto && !foto) return setError('Falta tomar la fotografía. El botón está al comienzo del formulario.');
    try {
      if (pideUbicacion) setPaso('Buscando tu ubicación…');
      const ubicacion = pideUbicacion ? await pedirUbicacion() : {};
      setPaso('Enviando…');
      const registro: DatosRegistro = {
        ...datos,
        ...ubicacion,
        ...(evento.pideFoto && { foto }),
        id: id.current,
        codigo: evento.codigo,
        codigoDictado: codigo,
        capturadoEn: new Date().toISOString(),
        equipoId: equipoId(),
        autorizacionVersion: marca.autorizacionVersion,
      };
      try {
        const { numero, hora, restantes } = await enviar(registro, mesa?.token);
        setResultado({ nombre: datos.nombre, numero, hora, restantes });
      } catch (fallo) {
        if (!esTemporal(fallo)) throw fallo;
        const guardados = verPendientes().filter((p) => p.registro.codigo === evento.codigo && !p.rechazo).length;
        if (!mesa && evento.maximoPorCelular && guardados >= evento.maximoPorCelular) {
          throw new Error(`Este celular ya llegó al máximo de registros permitidos (${evento.maximoPorCelular}). Pide ayuda al organizador.`);
        }
        agregarPendiente({ registro, evento: evento.nombre });
        window.dispatchEvent(new Event('pendientes'));
        setResultado({ nombre: datos.nombre, hora: registro.capturadoEn });
      }
    } catch (fallo) {
      if (mesa && fallo instanceof ErrorApi && fallo.codigo === 'sesion_invalida') return mesa.alVencer();
      setError((fallo as Error).message);
      if (fallo instanceof ErrorUbicacion) setPasos(fallo.pasos);
    } finally {
      setPaso('');
    }
  };

  const otraPersona = () => {
    id.current = crypto.randomUUID();
    setDatos(PERSONA_VACIA);
    setFoto('');
    setResultado(undefined);
  };

  if (resultado) {
    const enviado = resultado.numero !== undefined;
    return (
      <div className="confirmacion">
        <span className={enviado ? 'sello bien' : 'sello espera'}>{enviado ? <MdCheckCircle /> : <MdCloudOff />}</span>
        <h2 ref={titulo} tabIndex={-1}>{enviado ? 'Asistencia registrada' : 'Guardado en este celular'}</h2>
        {!enviado && <p>No pudimos enviarlo todavía. Deja esta página abierta y se enviará sola; si la cierras, vuelve a abrirla cuando tengas señal.</p>}
        <dl>
          <div><dt>Nombre</dt><dd>{resultado.nombre}</dd></div>
          <div><dt>Hora</dt><dd>{hora(resultado.hora)}</dd></div>
          <div><dt>Registro</dt><dd>{enviado ? `N.º ${resultado.numero}` : 'Pendiente de envío'}</dd></div>
        </dl>
        {resultado.restantes === 0
          ? <p className="nota">Este celular ya hizo todos los registros permitidos.</p>
          : <button className="boton" onClick={otraPersona}><MdPersonAdd />Registrar a otra persona</button>}
        {Boolean(resultado.restantes) && <p className="nota">Puedes hacer {resultado.restantes === 1 ? 'un registro más' : `${resultado.restantes} registros más`} desde este celular.</p>}
      </div>
    );
  }

  return (
    <form onSubmit={registrar} className="campos">
      {!mesa && !sinGoogle && (
        <div className="con-google">
          <p>Llena tu nombre y tu correo con Google, o escríbelos tú.</p>
          <BotonGoogle
            alEntrar={(token) => {
              const { nombre, correo } = leerIdentidad(token);
              setDatos((actual) => ({ ...actual, nombre, correo }));
            }}
            alFallar={() => setSinGoogle(true)}
          />
        </div>
      )}
      <fieldset disabled={Boolean(paso)}>
        {/* Va primero: algunos celulares recargan la página al abrir la cámara y se perdería lo escrito. */}
        {evento.pideFoto && <CampoFoto foto={foto} cambiar={setFoto} trasera={Boolean(mesa)} />}
        <CamposPersona datos={datos} cambiar={(cambio) => setDatos((actual) => ({ ...actual, ...cambio }))} />
        {evento.pideCodigo && (
          <label>Código de la reunión
            <input required inputMode="numeric" pattern="\d{4}" maxLength={4} autoComplete="off" title="4 números" value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            <small>Son 4 números que se dicen durante la reunión.</small>
          </label>
        )}
        <label className="casilla">
          <input type="checkbox" required checked={datos.mayorDeEdad} onChange={(e) => setDatos({ ...datos, mayorDeEdad: e.target.checked })} />
          Soy mayor de 18 años
        </label>
        <label className="casilla">
          <input type="checkbox" required checked={datos.autoriza} onChange={(e) => setDatos({ ...datos, autoriza: e.target.checked })} />
          <span>{marca.textoAutorizacion}{evento.pideFoto && ' También autorizo que se tome y se guarde mi fotografía para el registro de este evento.'}</span>
        </label>
        <p className="nota">Si registras a otra persona, léele la autorización y márcala solo si está de acuerdo.</p>
        <button className="boton">{paso || 'Registrar asistencia'}</button>
      </fieldset>
      <div role="alert" className="aviso error">
        {error}
        {pasos.length > 0 && <ol>{pasos.map((texto) => <li key={texto}>{texto}</li>)}</ol>}
      </div>
      {pideUbicacion && <p className="nota">Al registrarte, el navegador pedirá tu ubicación para confirmar que estás en el evento.</p>}
    </form>
  );
}

/** Reintenta cuando muchas personas se registran a la vez. */
async function enviar(registro: DatosRegistro, token?: string) {
  for (let intento = 1; ; intento++) {
    try {
      return await api.registrar(registro, token);
    } catch (error) {
      if (!esTemporal(error) || !navigator.onLine || intento === 3) throw error;
      await new Promise((listo) => setTimeout(listo, intento * 1500 + Math.random() * 1500));
    }
  }
}
