import { useEffect, useState } from 'react';
import { api, ErrorApi, type Configuracion, type EventoPublico } from '../api';
import { estadoAhora, fechaLarga, hora } from '../fechas';
import { conCopia, descartarPendiente, enviarPendientes, verPendientes } from '../local';
import { Marca } from './Marca';
import { Mensaje } from './Mensaje';
import { Registro } from './Registro';

export function Evento({ codigo, marca }: { codigo: string; marca: Configuracion }) {
  const [evento, setEvento] = useState<EventoPublico>();
  const [error, setError] = useState<ErrorApi>();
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
        <p>
          {fechaLarga(evento.inicia)}
          <br />
          {[evento.lugar, evento.direccion].filter(Boolean).join(', ')}
        </p>
      </header>
      <main className="cuerpo-evento">
        <Pendientes />
        {estado === 'programado' && <p>El registro abre a las {hora(evento.inicia)}. Vuelve a escanear el QR a esa hora.</p>}
        {estado === 'cerrado' && <p>El registro de este evento ya cerró.</p>}
        {estado === 'abierto' && <Registro evento={evento} marca={marca} />}
        {marca.correoDatos && (
          <p className="pie">
            Para consultar, corregir o eliminar tus datos escribe a <a href={`mailto:${marca.correoDatos}`}>{marca.correoDatos}</a>.
          </p>
        )}
      </main>
    </div>
  );
}

function Pendientes() {
  const [lista, setLista] = useState(verPendientes);
  const [enviando, setEnviando] = useState(false);

  const enviar = async () => {
    setEnviando(true);
    await enviarPendientes();
    setLista(verPendientes());
    setEnviando(false);
  };
  useEffect(() => {
    const actualizar = () => setLista(verPendientes());
    if (verPendientes().some((p) => !p.rechazo)) void enviar();
    window.addEventListener('online', enviar);
    window.addEventListener('pendientes', actualizar);
    return () => {
      window.removeEventListener('online', enviar);
      window.removeEventListener('pendientes', actualizar);
    };
  }, []);

  if (!lista.length) return null;
  const porEnviar = lista.filter((p) => !p.rechazo).length;
  return (
    <section className="pendientes" aria-label="Registros guardados en este celular">
      {porEnviar > 0 && (
        <>
          <strong>{porEnviar === 1 ? '1 registro por enviar' : `${porEnviar} registros por enviar`}</strong>
          <p>Están guardados en este celular. Se envían solos al volver el internet y abrir esta página.</p>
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
