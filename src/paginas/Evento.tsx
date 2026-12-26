import { useEffect, useState } from 'react';
import { api, ErrorApi, type Configuracion, type EventoPublico } from '../api';
import { fechaLarga } from '../fechas';
import { Marca } from './Marca';
import { Mensaje } from './Mensaje';

export function Evento({ codigo, marca }: { codigo: string; marca: Configuracion }) {
  const [evento, setEvento] = useState<EventoPublico>();
  const [error, setError] = useState<ErrorApi>();

  const cargar = () => {
    setError(undefined);
    api.verEvento(codigo).then(setEvento, setError);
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
        {/* Fase 3: aquí va el formulario de registro. */}
        <p>
          {evento.abierto
            ? 'El formulario de registro estará disponible en la siguiente fase.'
            : 'El registro de este evento está cerrado.'}
        </p>
      </main>
    </div>
  );
}
