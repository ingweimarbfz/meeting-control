import QRCode from 'qrcode';
import { useEffect, useState, type FormEvent } from 'react';
import { MdAdd, MdArrowBack, MdContentCopy, MdDownload, MdEdit, MdEvent, MdGroups, MdLock, MdMyLocation, MdPrint, MdQrCode } from 'react-icons/md';
import { api, type Configuracion, type DatosEvento, type EstadoEvento, type Evento } from '../api';
import { aCampo, deCampo, fechaLarga, fechaYHora, hora } from '../fechas';
import { escribirPunto, leerPunto } from '../punto';
import { pedirUbicacion } from '../ubicacion';
import type { Acceso } from './Marco';
import { Avatar } from './Avatar';
import { Confirmar } from './Dialogo';
import { Mapa } from './Mapa';
import { Marca } from './Marca';

export const ESTADOS: Record<EstadoEvento, string> = { programado: 'Programado', abierto: 'Abierto', cerrado: 'Cerrado' };

export function Eventos({ acceso, marca }: { acceso: Acceso; marca: Configuracion }) {
  const [eventos, setEventos] = useState<Evento[]>();
  const [vista, setVista] = useState<{ tipo: 'editar'; evento?: Evento } | { tipo: 'qr'; evento: Evento }>();
  const [error, setError] = useState('');
  const [porCerrar, setPorCerrar] = useState<Evento>();
  const [cerrando, setCerrando] = useState(false);

  useEffect(() => {
    api.listarEventos(acceso.token).then(setEventos, (e) => setError(acceso.fallo(e)));
  }, []);

  const actualizar = (evento: Evento) => {
    setEventos((lista = []) =>
      [evento, ...lista.filter((otro) => otro.id !== evento.id)].sort((a, b) => Date.parse(b.inicia) - Date.parse(a.inicia)),
    );
  };

  const cerrar = async (evento: Evento) => {
    setError('');
    setCerrando(true);
    try {
      actualizar(await api.cerrarEvento(evento.id, acceso.token));
    } catch (e) {
      setError(acceso.fallo(e));
    } finally {
      setCerrando(false);
      setPorCerrar(undefined);
    }
  };

  if (vista?.tipo === 'qr') return <Afiche evento={vista.evento} marca={marca} alVolver={() => setVista(undefined)} />;
  if (vista?.tipo === 'editar') {
    return (
      <Formulario
        evento={vista.evento}
        otros={eventos ?? []}
        marca={marca}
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
        <button className="boton" onClick={() => setVista({ tipo: 'editar' })}><MdAdd />Nuevo evento</button>
      </div>
      <p role="alert" className="aviso error">{error}</p>
      {!eventos && !error && <p className="cargando">Cargando eventos…</p>}
      {eventos?.length === 0 && <section className="tarjeta vacio"><MdEvent /><p>Todavía no hay eventos. Crea el primero para obtener su QR.</p></section>}
      {eventos && eventos.length > 0 && (
        <section className="tarjeta tabla">
          <table>
            <thead><tr><th>Evento</th><th>Responsable</th><th>Registro abierto</th><th>Estado</th><th>Asistentes</th><th className="acciones">Acciones</th></tr></thead>
            <tbody>
              {eventos.map((evento) => (
                <tr key={evento.id}>
                  <th scope="row">
                    <div className="persona"><span className="cuadro"><MdEvent /></span><span>{evento.nombre}<small>{evento.lugar}</small></span></div>
                  </th>
                  <td>{evento.responsable ? <div className="persona"><Avatar nombre={evento.responsable} /><span>{evento.responsable}</span></div> : <small>Sin responsable</small>}</td>
                  <td>{fechaYHora(evento.inicia)}<small>hasta {fechaYHora(evento.termina)}</small></td>
                  <td><span className={`estado ${evento.estado}`}>{ESTADOS[evento.estado]}</span></td>
                  <td><strong>{evento.asistentes}</strong></td>
                  <td className="acciones">
                    <div>
                      <a className="boton-icono" title="Ver asistentes" aria-label={`Ver asistentes de ${evento.nombre}`} href={`#/admin/asistentes/${evento.id}`}><MdGroups /></a>
                      <button className="boton-icono" title="Ver QR" aria-label={`Ver QR de ${evento.nombre}`} onClick={() => setVista({ tipo: 'qr', evento })}><MdQrCode /></button>
                      <button className="boton-icono" title="Editar" aria-label={`Editar ${evento.nombre}`} onClick={() => setVista({ tipo: 'editar', evento })}><MdEdit /></button>
                      {evento.estado === 'abierto' && <button className="boton-icono peligro" title="Cerrar registro" aria-label={`Cerrar registro de ${evento.nombre}`} onClick={() => setPorCerrar(evento)}><MdLock /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {porCerrar && (
        <Confirmar
          titulo="Cerrar el registro"
          texto={`Nadie más podrá registrarse en "${porCerrar.nombre}". Para reabrirlo, edita la hora de cierre.`}
          accion="Cerrar registro"
          ocupado={cerrando}
          alAceptar={() => cerrar(porCerrar)}
          alCerrar={() => setPorCerrar(undefined)}
        />
      )}
    </main>
  );
}

interface FormularioProps {
  evento?: Evento;
  otros: Evento[];
  marca: Configuracion;
  acceso: Acceso;
  alCancelar: () => void;
  alGuardar: (evento: Evento) => void;
}

function Formulario({ evento, otros, marca, acceso, alCancelar, alGuardar }: FormularioProps) {
  const [datos, setDatos] = useState(() => ({
    nombre: evento?.nombre ?? '',
    tipo: evento?.tipo ?? 'Reunión general',
    lugar: evento?.lugar ?? '',
    direccion: evento?.direccion ?? '',
    inicia: evento ? aCampo(evento.inicia) : '',
    termina: evento ? aCampo(evento.termina) : '',
    punto: evento && evento.latitud !== null && evento.longitud !== null ? escribirPunto({ latitud: evento.latitud, longitud: evento.longitud }) : '',
    radioM: evento?.radioM ?? 200,
    codigoDictado: evento?.codigoDictado ?? '',
    responsable: evento?.responsable ?? '',
    modoRegistro: evento?.modoRegistro ?? '',
    pideUbicacion: evento?.pideUbicacion ?? true,
    pideFoto: evento?.pideFoto ?? false,
  }));
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');
  const cambiar = (cambio: Partial<typeof datos>) => setDatos((actual) => ({ ...actual, ...cambio }));

  const usarUbicacion = async () => {
    setError('');
    setOcupado('Buscando tu ubicación…');
    try {
      const { precision, ...lugar } = await pedirUbicacion();
      cambiar({ punto: escribirPunto(lugar) });
      if (precision > 100) {
        setError(`La ubicación tiene un error de unos ${Math.round(precision)} m. Arrastra el marcador hasta el lugar exacto.`);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setOcupado('');
    }
  };

  const punto = leerPunto(datos.punto);
  // Lo apagado en Configuración no se ofrece en el evento.
  const conUbicacion = marca.usarUbicacion && datos.pideUbicacion;
  const conFoto = marca.usarFoto && datos.pideFoto;
  const cercano = otros.find((otro) => otro.latitud !== null);
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (conUbicacion && !punto) return setError('Marca el punto del evento en el mapa.');
    const { punto: _punto, ...resto } = datos;
    const envio: DatosEvento = { ...resto, latitud: punto?.latitud ?? null, longitud: punto?.longitud ?? null, id: evento?.id, inicia: deCampo(datos.inicia), termina: deCampo(datos.termina) };
    setOcupado('Guardando…');
    try {
      alGuardar(await api.guardarEvento(envio, acceso.token));
    } catch (e) {
      setError(acceso.fallo(e));
      setOcupado('');
    }
  };

  const responsables = [...new Set(otros.map((otro) => otro.responsable).filter(Boolean))];
  const general = marca.modoRegistro === 'mesa' ? 'mesa de registro' : 'desde un celular';
  return (
    <main>
      <div className="titulo">
        <div>
          <h1>{evento ? 'Editar evento' : 'Nuevo evento'}</h1>
          <p>El QR funciona solo entre la hora de apertura y la de cierre.</p>
        </div>
      </div>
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
        <div className="fila">
          <label>Responsable del evento
            <input required maxLength={100} list="responsables" placeholder="Nombre de quien está a cargo" value={datos.responsable} onChange={(e) => cambiar({ responsable: e.target.value })} />
            <datalist id="responsables">{responsables.map((nombre) => <option key={nombre} value={nombre} />)}</datalist>
          </label>
          <label>Quién hace el registro
            <select value={datos.modoRegistro} onChange={(e) => cambiar({ modoRegistro: e.target.value as DatosEvento['modoRegistro'] })}>
              <option value="">La regla general ({general})</option>
              <option value="abierto">Cada persona, desde un celular</option>
              <option value="mesa">Solo la mesa de registro</option>
            </select>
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
        {(marca.usarUbicacion || marca.usarFoto) && (
          <fieldset className="pide">
            <legend>Qué se pide al registrarse</legend>
            {marca.usarUbicacion && (
              <label className="interruptor">
                <input type="checkbox" role="switch" checked={datos.pideUbicacion} onChange={(e) => cambiar({ pideUbicacion: e.target.checked })} />
                <span><strong>Ubicación (coordenadas)</strong><small>Comprueba que la persona esté en el lugar del evento.</small></span>
              </label>
            )}
            {marca.usarFoto && (
              <label className="interruptor">
                <input type="checkbox" role="switch" checked={datos.pideFoto} onChange={(e) => cambiar({ pideFoto: e.target.checked })} />
                <span><strong>Fotografía</strong><small>Cada persona se toma una foto. Solo la ven los administradores.</small></span>
              </label>
            )}
          </fieldset>
        )}
        {!conUbicacion && !conFoto && (
          <p className="aviso-ojo">Este evento no pide ubicación ni fotografía: quien tenga el enlace podrá registrarse desde cualquier lugar durante el horario. Un código de la reunión ayuda a evitarlo.</p>
        )}
        {conUbicacion && <fieldset>
          <legend>Punto del evento</legend>
          <Mapa
            punto={punto}
            cerca={cercano && { latitud: cercano.latitud!, longitud: cercano.longitud! }}
            radio={datos.radioM}
            alElegir={(elegido, lugar) => setDatos((actual) => ({
              ...actual,
              punto: escribirPunto(elegido),
              lugar: actual.lugar || (lugar?.nombre ?? '').slice(0, 100),
              direccion: actual.direccion || (lugar?.direccion ?? '').slice(0, 150),
            }))}
          />
          <div className="fila">
            <label>Coordenadas o enlace de Google Maps
              <input placeholder="4.598100, -74.076000" value={datos.punto} onChange={(e) => cambiar({ punto: e.target.value })} />
              {datos.punto && !punto && <small className="mal">No reconocemos ese punto. Si es un enlace corto, ábrelo y copia la dirección completa del navegador.</small>}
            </label>
            <button type="button" className="boton-claro al-pie" disabled={Boolean(ocupado)} onClick={usarUbicacion}><MdMyLocation />Usar mi ubicación actual</button>
          </div>
        </fieldset>}
        <div className="fila">
          {conUbicacion && (
            <label>Radio permitido (metros)
              <input type="number" required min={50} max={2000} step={10} value={datos.radioM} onChange={(e) => cambiar({ radioM: e.target.valueAsNumber })} />
            </label>
          )}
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

function textoAfiche(ubicacion: boolean, foto: boolean) {
  const pasos = ['Escanea con la cámara de tu celular', ubicacion && 'permite la ubicación', foto && 'tómate la foto'].filter(Boolean);
  const ultimo = pasos.pop();
  return pasos.length ? `${pasos.join(', ')} y ${ultimo}` : `${ultimo} y llena tus datos`;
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
          <button className="boton" onClick={() => window.print()}><MdPrint />Imprimir afiche</button>
          {qr && <a className="boton-claro" href={qr} download={`qr-${evento.codigo}.png`}><MdDownload />Descargar QR</a>}
          <button className="boton-claro" onClick={copiar}><MdContentCopy />Copiar enlace</button>
          <button className="boton-claro" onClick={alVolver}><MdArrowBack />Volver</button>
        </div>
      </div>
      <p role="status" className="aviso no-imprimir">{copiado}</p>
      <article className="afiche">
        <Marca marca={marca} />
        <h2>Registra tu asistencia</h2>
        <p>{textoAfiche(marca.usarUbicacion && evento.pideUbicacion, marca.usarFoto && evento.pideFoto)}</p>
        {qr && <img src={qr} alt={`Código QR para registrarse en ${evento.nombre}`} />}
        <strong>{evento.nombre}</strong>
        <p>{fechaLarga(evento.inicia)} a {hora(evento.termina)}<br />{evento.lugar}</p>
        {(evento.modoRegistro || marca.modoRegistro) === 'mesa'
          ? <p>El registro se hace en la mesa de entrada, con tu número de documento.</p>
          : marca.maximoPorCelular !== 1 && <p>¿No tienes celular? Otra persona puede registrarte desde el suyo.</p>}
      </article>
    </main>
  );
}
