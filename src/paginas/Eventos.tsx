import QRCode from 'qrcode';
import { useEffect, useState, type FormEvent } from 'react';
import { api, type Configuracion, type DatosEvento, type EstadoEvento, type Evento } from '../api';
import { aCampo, deCampo, fechaLarga, fechaYHora, hora } from '../fechas';
import { pedirUbicacion } from '../ubicacion';
import type { Acceso } from './Admin';
import { Marca } from './Marca';

export const ESTADOS: Record<EstadoEvento, string> = { programado: 'Programado', abierto: 'Abierto', cerrado: 'Cerrado' };

export function Eventos({ acceso, marca }: { acceso: Acceso; marca: Configuracion }) {
  const [eventos, setEventos] = useState<Evento[]>();
  const [vista, setVista] = useState<{ tipo: 'editar'; evento?: Evento } | { tipo: 'qr'; evento: Evento }>();
  const [error, setError] = useState('');

  useEffect(() => {
    api.listarEventos(acceso.token).then(setEventos, (e) => setError(acceso.fallo(e)));
  }, []);

  const actualizar = (evento: Evento) => {
    setEventos((lista = []) =>
      [evento, ...lista.filter((otro) => otro.id !== evento.id)].sort((a, b) => Date.parse(b.inicia) - Date.parse(a.inicia)),
    );
  };

  const cerrar = async (evento: Evento) => {
    if (!window.confirm(`¿Cerrar ahora el registro de "${evento.nombre}"? Para reabrirlo, edita la hora de cierre.`)) return;
    setError('');
    try {
      actualizar(await api.cerrarEvento(evento.id, acceso.token));
    } catch (e) {
      setError(acceso.fallo(e));
    }
  };

  if (vista?.tipo === 'qr') return <Afiche evento={vista.evento} marca={marca} alVolver={() => setVista(undefined)} />;
  if (vista?.tipo === 'editar') {
    return (
      <Formulario
        evento={vista.evento}
        acceso={acceso}
        alCancelar={() => setVista(undefined)}
        alGuardar={(evento) => { actualizar(evento); setVista({ tipo: 'qr', evento }); }}
      />
    );
  }

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>Eventos</h1>
          <p>Crea el evento, imprime el QR y ponlo a la vista durante la reunión.</p>
        </div>
        <button className="boton" onClick={() => setVista({ tipo: 'editar' })}>Nuevo evento</button>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!eventos && !error && <p>Cargando eventos…</p>}
      {eventos?.length === 0 && <section className="tarjeta"><p>Todavía no hay eventos. Crea el primero para obtener su QR.</p></section>}
      {eventos && eventos.length > 0 && (
        <section className="tarjeta tabla">
          <table>
            <thead><tr><th>Evento</th><th>Registro abierto</th><th>Estado</th><th>Asistentes</th><th>Acciones</th></tr></thead>
            <tbody>
              {eventos.map((evento) => (
                <tr key={evento.id}>
                  <th scope="row">{evento.nombre}<small>{evento.lugar}</small></th>
                  <td>{fechaYHora(evento.inicia)}<small>hasta {fechaYHora(evento.termina)}</small></td>
                  <td><span className={`estado ${evento.estado}`}>{ESTADOS[evento.estado]}</span></td>
                  <td><a href={`#/admin/asistentes/${evento.id}`}>{evento.asistentes}</a></td>
                  <td>
                    <div className="fila">
                      <button className="enlace" onClick={() => setVista({ tipo: 'qr', evento })}>Ver QR</button>
                      <button className="enlace" onClick={() => setVista({ tipo: 'editar', evento })}>Editar</button>
                      {evento.estado === 'abierto' && <button className="enlace" onClick={() => cerrar(evento)}>Cerrar registro</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}

function leerPunto(texto: string) {
  const partes = texto.match(/^\s*\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?\s*$/);
  return partes && { latitud: Number(partes[1]), longitud: Number(partes[2]) };
}

interface FormularioProps {
  evento?: Evento;
  acceso: Acceso;
  alCancelar: () => void;
  alGuardar: (evento: Evento) => void;
}

function Formulario({ evento, acceso, alCancelar, alGuardar }: FormularioProps) {
  const [datos, setDatos] = useState(() => ({
    nombre: evento?.nombre ?? '',
    tipo: evento?.tipo ?? 'Reunión general',
    lugar: evento?.lugar ?? '',
    direccion: evento?.direccion ?? '',
    inicia: evento ? aCampo(evento.inicia) : '',
    termina: evento ? aCampo(evento.termina) : '',
    punto: evento ? `${evento.latitud}, ${evento.longitud}` : '',
    radioM: evento?.radioM ?? 200,
    codigoDictado: evento?.codigoDictado ?? '',
  }));
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const cambiar = (cambio: Partial<typeof datos>) => setDatos((actual) => ({ ...actual, ...cambio }));

  const usarUbicacion = async () => {
    setError('');
    setOcupado('Buscando tu ubicación…');
    try {
      const { latitud, longitud, precision } = await pedirUbicacion();
      cambiar({ punto: `${latitud.toFixed(6)}, ${longitud.toFixed(6)}` });
      if (precision > 100) {
        setError(`La ubicación tiene un error de unos ${Math.round(precision)} m. Mejor copia el punto desde Google Maps o hazlo con un celular en el lugar.`);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado('');
    }
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const punto = leerPunto(datos.punto);
    if (!punto) return setError('Escribe el punto como latitud y longitud, por ejemplo: 4.598100, -74.076000');
    const { punto: _punto, ...resto } = datos;
    const envio: DatosEvento = { ...resto, ...punto, id: evento?.id, inicia: deCampo(datos.inicia), termina: deCampo(datos.termina) };
    setOcupado('Guardando…');
    try {
      alGuardar(await api.guardarEvento(envio, acceso.token));
    } catch (e) {
      setError(acceso.fallo(e));
      setOcupado('');
    }
  };

  return (
    <main>
      <h1>{evento ? 'Editar evento' : 'Nuevo evento'}</h1>
      <form onSubmit={guardar} className="tarjeta campos ancho">
        <label>Nombre del evento
          <input required maxLength={100} value={datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
        </label>
        <div className="fila">
          <label>Tipo de evento
            <input maxLength={60} value={datos.tipo} onChange={(e) => cambiar({ tipo: e.target.value })} />
          </label>
          <label>Lugar
            <input required maxLength={100} value={datos.lugar} onChange={(e) => cambiar({ lugar: e.target.value })} />
          </label>
        </div>
        <label>Dirección
          <input maxLength={150} value={datos.direccion} onChange={(e) => cambiar({ direccion: e.target.value })} />
        </label>
        <div className="fila">
          <label>El registro abre
            <input type="datetime-local" required value={datos.inicia} onChange={(e) => cambiar({ inicia: e.target.value })} />
          </label>
          <label>El registro cierra
            <input type="datetime-local" required value={datos.termina} onChange={(e) => cambiar({ termina: e.target.value })} />
          </label>
        </div>
        <label>Punto del evento
          <input required placeholder="4.598100, -74.076000" value={datos.punto} onChange={(e) => cambiar({ punto: e.target.value })} />
          <small>En Google Maps, haz clic derecho sobre el lugar y copia las coordenadas.</small>
        </label>
        <button type="button" className="boton-claro" disabled={Boolean(ocupado)} onClick={usarUbicacion}>Estoy en el lugar: usar mi ubicación</button>
        <div className="fila">
          <label>Radio permitido (metros)
            <input type="number" required min={50} max={2000} step={10} value={datos.radioM} onChange={(e) => cambiar({ radioM: e.target.valueAsNumber })} />
          </label>
          <label><span>Código de la reunión <small>(opcional)</small></span>
            <input inputMode="numeric" pattern="\d{4}" maxLength={4} title="4 números" placeholder="Sin código" value={datos.codigoDictado} onChange={(e) => cambiar({ codigoDictado: e.target.value })} />
            <small>4 números que se dicen en voz alta y se piden al registrarse.</small>
          </label>
        </div>
        <p role="alert" className="aviso error">{error}</p>
        <div className="fila">
          <button className="boton" disabled={Boolean(ocupado)}>{ocupado || 'Guardar y ver el QR'}</button>
          <button type="button" className="boton-claro" onClick={alCancelar}>Cancelar</button>
        </div>
      </form>
    </main>
  );
}

function Afiche({ evento, marca, alVolver }: { evento: Evento; marca: Configuracion; alVolver: () => void }) {
  const [qr, setQr] = useState('');
  const [copiado, setCopiado] = useState('');
  const enlace = `${window.location.origin}${window.location.pathname}#/e/${evento.codigo}`;

  useEffect(() => {
    void QRCode.toDataURL(enlace, { width: 900, margin: 2, errorCorrectionLevel: 'Q' }).then(setQr);
  }, [enlace]);

  const copiar = () => navigator.clipboard.writeText(enlace).then(() => setCopiado('Enlace copiado.'), () => setCopiado(enlace));

  return (
    <main>
      <div className="titulo no-imprimir">
        <h1>QR del evento</h1>
        <div className="fila">
          <button className="boton" onClick={() => window.print()}>Imprimir afiche</button>
          {qr && <a className="boton-claro" href={qr} download={`qr-${evento.codigo}.png`}>Descargar QR</a>}
          <button className="boton-claro" onClick={copiar}>Copiar enlace</button>
          <button className="boton-claro" onClick={alVolver}>Volver</button>
        </div>
      </div>
      <p role="status" className="aviso no-imprimir">{copiado}</p>
      <article className="afiche">
        <Marca marca={marca} />
        <h2>Registra tu asistencia</h2>
        <p>Escanea con la cámara de tu celular y permite la ubicación</p>
        {qr && <img src={qr} alt={`Código QR para registrarse en ${evento.nombre}`} />}
        <strong>{evento.nombre}</strong>
        <p>{fechaLarga(evento.inicia)} a {hora(evento.termina)}<br />{evento.lugar}</p>
        <p>¿No tienes celular? Otra persona puede registrarte desde el suyo.</p>
      </article>
    </main>
  );
}
