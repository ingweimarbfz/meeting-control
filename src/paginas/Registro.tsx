import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, type Configuracion, type EventoPublico, type Registro as DatosRegistro } from '../api';
import { hora } from '../fechas';
import { agregarPendiente, equipoId, esTemporal } from '../local';
import { ErrorUbicacion, pedirUbicacion } from '../ubicacion';
import { CamposPersona, PERSONA_VACIA } from './CamposPersona';

interface Resultado {
  nombre: string;
  hora: string;
  numero?: number;
}

export function Registro({ evento, marca }: { evento: EventoPublico; marca: Configuracion }) {
  const [datos, setDatos] = useState(PERSONA_VACIA);
  const [codigo, setCodigo] = useState('');
  const [paso, setPaso] = useState('');
  const [error, setError] = useState('');
  const [pasos, setPasos] = useState<string[]>([]);
  const [resultado, setResultado] = useState<Resultado>();
  // El mismo identificador en cada reintento evita guardar dos veces a la persona.
  const id = useRef(crypto.randomUUID());
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => titulo.current?.focus(), [resultado]);

  const registrar = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setPasos([]);
    try {
      setPaso('Buscando tu ubicación…');
      const ubicacion = await pedirUbicacion();
      setPaso('Enviando…');
      const registro: DatosRegistro = {
        ...datos,
        ...ubicacion,
        id: id.current,
        codigo: evento.codigo,
        codigoDictado: codigo,
        capturadoEn: new Date().toISOString(),
        equipoId: equipoId(),
        autorizacionVersion: marca.autorizacionVersion,
      };
      try {
        const { numero, hora } = await enviar(registro);
        setResultado({ nombre: datos.nombre, numero, hora });
      } catch (fallo) {
        if (!esTemporal(fallo)) throw fallo;
        agregarPendiente({ registro, evento: evento.nombre });
        window.dispatchEvent(new Event('pendientes'));
        setResultado({ nombre: datos.nombre, hora: registro.capturadoEn });
      }
    } catch (fallo) {
      setError((fallo as Error).message);
      if (fallo instanceof ErrorUbicacion) setPasos(fallo.pasos);
    } finally {
      setPaso('');
    }
  };

  const otraPersona = () => {
    id.current = crypto.randomUUID();
    setDatos(PERSONA_VACIA);
    setResultado(undefined);
  };

  if (resultado) {
    const enviado = resultado.numero !== undefined;
    return (
      <div className="confirmacion">
        <h2 ref={titulo} tabIndex={-1}>{enviado ? 'Asistencia registrada' : 'Guardado en este celular'}</h2>
        {!enviado && <p>No hay conexión. Abre de nuevo esta página cuando tengas señal y se enviará sola.</p>}
        <dl>
          <div><dt>Nombre</dt><dd>{resultado.nombre}</dd></div>
          <div><dt>Hora</dt><dd>{hora(resultado.hora)}</dd></div>
          <div><dt>Registro</dt><dd>{enviado ? `N.º ${resultado.numero}` : 'Pendiente de envío'}</dd></div>
        </dl>
        <button className="boton" onClick={otraPersona}>Registrar a otra persona</button>
      </div>
    );
  }

  return (
    <form onSubmit={registrar} className="campos">
      <fieldset disabled={Boolean(paso)}>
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
          <span>{marca.textoAutorizacion}</span>
        </label>
        <p className="nota">Si registras a otra persona, léele la autorización y márcala solo si está de acuerdo.</p>
        <button className="boton">{paso || 'Registrar asistencia'}</button>
      </fieldset>
      <div role="alert" className="aviso error">
        {error}
        {pasos.length > 0 && <ol>{pasos.map((texto) => <li key={texto}>{texto}</li>)}</ol>}
      </div>
      <p className="nota">Al registrarte, el navegador pedirá tu ubicación para confirmar que estás en el evento.</p>
    </form>
  );
}

/** Reintenta cuando muchas personas se registran a la vez. */
async function enviar(registro: DatosRegistro) {
  for (let intento = 1; ; intento++) {
    try {
      return await api.registrar(registro);
    } catch (error) {
      if (!esTemporal(error) || !navigator.onLine || intento === 3) throw error;
      await new Promise((listo) => setTimeout(listo, intento * 1500 + Math.random() * 1500));
    }
  }
}
