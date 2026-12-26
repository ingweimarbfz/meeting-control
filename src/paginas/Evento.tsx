import { useEffect, useState } from 'react';
import { MdEvent, MdPlace } from 'react-icons/md';
import { api, ErrorApi, type Configuracion, type EventoPublico } from '../api';
import { estadoAhora, fechaLarga, hora } from '../fechas';
import { conCopia, descartarPendiente, enviarPendientes, verPendientes } from '../local';
import { leerIdentidad, type Identidad } from '../google';
import { Avatar } from './Avatar';
import { BotonGoogle } from './BotonGoogle';
import { Marca } from './Marca';
import { Mensaje } from './Mensaje';
import { Registro } from './Registro';

export function Evento({ codigo, marca }: { codigo: string; marca: Configuracion }) {
  const [evento, setEvento] = useState<EventoPublico>();
  const [error, setError] = useState<ErrorApi>();
  const [mesa, setMesa] = useState<{ token: string; identidad: Identidad; vencida?: boolean }>();
  const clave = `evento.${codigo.toUpperCase()}`;

  const cargar = () => {
    setError(undefined);
    conCopia(clave, () => api.verEvento(codigo)).then(setEvento, setError);
  };
  useEffect(cargar, [codigo]);

  if (error) {
    const noExiste = error.codigo === 'evento_no_existe';
    return (
      <Mensaje
        titulo={noExiste ? 'Evento no encontrado' : 'No pudimos abrir el evento'}
        texto={error.message}
        alReintentar={noExiste ? undefined : cargar}
      />
    );
  }
  if (!evento) return <Mensaje titulo="Cargando evento…" />;

  // La copia guardada puede traer un estado viejo; el servidor vuelve a comprobarlo al registrar.
  const estado = evento.estado === 'abierto' ? estadoAhora(evento) : evento.estado;
  return (
    <div className="celular">
      <header className="cabecera-evento">
        <Marca marca={marca} />
        <h1>{evento.nombre}</h1>
        <p><MdEvent />{fechaLarga(evento.inicia)}</p>
        <p><MdPlace />{[evento.lugar, evento.direccion].filter(Boolean).join(', ')}</p>
      </header>
      <main className="cuerpo-evento">
        <Pendientes token={mesa?.token} />
        {estado === 'programado' && <p>El registro abre a las {hora(evento.inicia)}. Vuelve a escanear el QR a esa hora.</p>}
        {estado === 'cerrado' && <p>El registro de este evento ya cerró.</p>}
        {estado === 'abierto' && evento.modo === 'abierto' && <Registro evento={evento} marca={marca} />}
        {estado === 'abierto' && evento.modo === 'mesa' && (!mesa || mesa.vencida) && (
          <EntradaMesa vencida={mesa?.vencida} alEntrar={(token) => setMesa({ token, identidad: leerIdentidad(token) })} />
        )}
        {estado === 'abierto' && evento.modo === 'mesa' && mesa && (
          // Al vencer la sesión el formulario sigue montado para no perder lo escrito.
          <div hidden={mesa.vencida}>
            <div className="quien">
              <Avatar nombre={mesa.identidad.nombre} foto={mesa.identidad.foto} />
              <span><strong>Mesa de registro</strong><small>{mesa.identidad.correo}</small></span>
            </div>
            <Registro evento={evento} marca={marca} mesa={{ token: mesa.token, alVencer: () => setMesa({ ...mesa, vencida: true }) }} />
          </div>
        )}
        {marca.correoDatos && (
          <p className="pie">
            Para consultar, corregir o eliminar tus datos escribe a <a href={`mailto:${marca.correoDatos}`}>{marca.correoDatos}</a>.
          </p>
        )}
      </main>
    </div>
  );
}

function EntradaMesa({ vencida, alEntrar }: { vencida?: boolean; alEntrar: (token: string) => void }) {
  const [mensaje, setMensaje] = useState('');
  const entrar = (token: string) => {
    setMensaje('Verificando el correo…');
    api.verMesa(token).then(() => alEntrar(token), (e: Error) => setMensaje(e.message));
  };
  return (
    <section className="entrada-mesa">
      {vencida ? (
        <p><strong>La sesión de la mesa venció.</strong> Entra de nuevo para seguir; lo que escribiste no se pierde.</p>
      ) : (
        <>
          <h2>Regístrate en la mesa</h2>
          <p>En esta reunión el registro se hace en la mesa de entrada. Acércate con tu número de documento.</p>
          <hr />
          <p className="nota">¿Atiendes la mesa? Entra con el correo autorizado.</p>
        </>
      )}
      <BotonGoogle alEntrar={entrar} alFallar={setMensaje} />
      <p role="status" className="aviso">{mensaje}</p>
    </section>
  );
}

function Pendientes({ token }: { token?: string }) {
  const [lista, setLista] = useState(verPendientes);
  const [enviando, setEnviando] = useState(false);

  const enviar = async () => {
    setEnviando(true);
    await enviarPendientes(token);
    setLista(verPendientes());
    setEnviando(false);
  };
  useEffect(() => {
    const actualizar = () => setLista(verPendientes());
    if (verPendientes().some((p) => !p.rechazo)) void enviar();
    window.addEventListener('online', enviar);
    window.addEventListener('pendientes', actualizar);
    // Con muchas personas a la vez, Google puede rechazar algunos envíos: se insiste sin que nadie haga nada.
    const insistir = setInterval(() => {
      if (navigator.onLine && verPendientes().some((p) => !p.rechazo)) void enviar();
    }, 15000 + Math.random() * 10000);
    return () => {
      clearInterval(insistir);
      window.removeEventListener('online', enviar);
      window.removeEventListener('pendientes', actualizar);
    };
  }, [token]);

  if (!lista.length) return null;
  const porEnviar = lista.filter((p) => !p.rechazo).length;
  return (
    <section className="pendientes" aria-label="Registros guardados en este celular">
      {porEnviar > 0 && (
        <>
          <strong>{porEnviar === 1 ? '1 registro por enviar' : `${porEnviar} registros por enviar`}</strong>
          <p>Están guardados en este celular. Se envían solos mientras esta página esté abierta y haya internet.</p>
          <button className="boton-claro" disabled={enviando} onClick={enviar}>{enviando ? 'Enviando…' : 'Enviar ahora'}</button>
        </>
      )}
      {lista.filter((p) => p.rechazo).map((p) => (
        <div key={p.registro.id}>
          <p><strong>{p.registro.nombre}</strong> no quedó en {p.evento}: {p.rechazo}</p>
          <button className="boton-claro" onClick={() => { descartarPendiente(p.registro.id); setLista(verPendientes()); }}>Entendido</button>
        </div>
      ))}
    </section>
  );
}
