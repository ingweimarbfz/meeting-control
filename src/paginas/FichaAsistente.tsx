import { useEffect, useState } from 'react';
import { MdChevronLeft, MdChevronRight, MdNoPhotography } from 'react-icons/md';
import { api, type Asistente } from '../api';
import { fechaYHora } from '../fechas';
import type { Acceso } from './Marco';
import { describirMedio } from './CampoMedio';
import { Dialogo } from './Dialogo';

export const textoUbicacion = (a: Asistente) => {
  if (a.ubicacion === 'manual') return 'Registro manual';
  return a.ubicacion === 'sin_pedir' ? 'No se pidió' : `En el lugar, ${a.distanciaM} m`;
};

interface Props {
  /** Las personas que muestra la tabla, para pasar de una a otra. */
  lista: Asistente[];
  id: string;
  acceso: Acceso;
  alElegir: (id: string) => void;
  alCerrar: () => void;
}

export function FichaAsistente({ lista, id, acceso, alElegir, alCerrar }: Props) {
  const posicion = lista.findIndex((a) => a.id === id);
  const persona = lista[posicion];
  // Cada foto se pide una vez mientras el visor siga abierto.
  const [fotos, setFotos] = useState<Record<string, { foto?: string; error?: string }>>({});

  useEffect(() => {
    if (!persona.conFoto || fotos[id]?.foto) return;
    const guardar = (resultado: { foto?: string; error?: string }) => setFotos((actual) => ({ ...actual, [id]: resultado }));
    api.verFoto(id, acceso.token).then(guardar, (e) => guardar({ error: acceso.fallo(e) }));
  }, [id]);

  const mover = (paso: number) => {
    const otra = lista[posicion + paso];
    if (otra) alElegir(otra.id);
  };
  // En la ventana y no en un botón: al llegar a un extremo su botón se apaga y pierde el foco.
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') mover(-1);
      if (e.key === 'ArrowRight') mover(1);
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  });
  const { foto, error } = fotos[id] ?? {};
  const datos: [string, string][] = [
    ['Documento', persona.documento],
    ['Sexo', persona.sexo],
    ['Celular', persona.celular || 'No tiene'],
    ['Correo', persona.correo || 'No tiene'],
    ['Dirección', persona.direccion || 'Sin dirección'],
    ['Hora de registro', fechaYHora(persona.hora)],
    ['Ubicación', textoUbicacion(persona)],
  ];
  if (persona.medio) datos.push(['Se enteró por', describirMedio(persona)]);
  if (persona.registradoPor) datos.push(['Registrado por', persona.registradoPor]);
  if (persona.actualizadoPor) datos.push(['Datos corregidos por', `${persona.actualizadoPor}, ${fechaYHora(persona.actualizadoEn)}`]);

  return (
    <Dialogo titulo={persona.nombre} ancho alCerrar={alCerrar}>
      <div className="dialogo-cuerpo ficha">
        <div className="visor">
          {foto && <img src={foto} alt={`Fotografía de ${persona.nombre}`} />}
          {!foto && (
            <p role="status">
              {!persona.conFoto && <MdNoPhotography />}
              {persona.conFoto ? error ?? 'Cargando fotografía…' : 'Sin fotografía'}
            </p>
          )}
        </div>
        <dl>{datos.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor}</dd></div>)}</dl>
      </div>
      <footer className="pasar">
        <button type="button" className="boton-claro" disabled={posicion === 0} onClick={() => mover(-1)}><MdChevronLeft />Anterior</button>
        <span>{posicion + 1} de {lista.length}</span>
        <button type="button" className="boton-claro" disabled={posicion === lista.length - 1} onClick={() => mover(1)}>Siguiente<MdChevronRight /></button>
      </footer>
    </Dialogo>
  );
}
