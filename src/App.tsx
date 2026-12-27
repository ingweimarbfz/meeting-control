import { lazy, Suspense, useEffect, useState } from 'react';
import { api, type Configuracion } from './api';
import { conCopia } from './local';
import { variablesDeMarca } from './marca';
import { Evento } from './paginas/Evento';
import { ListaPublica } from './paginas/ListaPublica';
import { Mensaje } from './paginas/Mensaje';

// Los asistentes no descargan el panel ni el mapa.
const Admin = lazy(() => import('./paginas/Admin').then((m) => ({ default: m.Admin })));
const Lider = lazy(() => import('./paginas/Lider').then((m) => ({ default: m.Lider })));

function useRuta() {
  const leer = () => window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const [ruta, setRuta] = useState(leer);
  useEffect(() => {
    const cambiar = () => setRuta(leer());
    window.addEventListener('hashchange', cambiar);
    return () => window.removeEventListener('hashchange', cambiar);
  }, []);
  return ruta;
}

export function App() {
  const [seccion, detalle, id] = useRuta();
  const [marca, setMarca] = useState<Configuracion>();
  const [error, setError] = useState('');

  const cargar = () => {
    setError('');
    conCopia('configuracion', api.verConfiguracion).then(setMarca, (e: Error) => setError(e.message));
  };
  useEffect(cargar, []);

  if (error) return <Mensaje titulo="No pudimos abrir la página" texto={error} alReintentar={cargar} />;
  if (!marca) return <Mensaje titulo="Cargando…" />;

  let pagina;
  if (seccion === 'admin') pagina = <Admin seccion={detalle} id={id} marca={marca} alCambiarMarca={setMarca} />;
  else if (seccion === 'lider') pagina = <Lider seccion={detalle} marca={marca} />;
  else if (seccion === 'e' && detalle) pagina = <Evento key={detalle} codigo={detalle} marca={marca} />;
  else if (seccion === 'l' && detalle) pagina = <ListaPublica key={detalle} codigo={detalle} marca={marca} />;
  else pagina = <Mensaje titulo={marca.nombre} texto="Para registrar tu asistencia, escanea el código QR del evento." />;
  return <div className="sitio" style={variablesDeMarca(marca)}><Suspense fallback={<Mensaje titulo="Cargando…" />}>{pagina}</Suspense></div>;
}
