import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { MdOpenInNew, MdSearch } from 'react-icons/md';
import { buscarLugares, type Lugar, type Punto } from '../punto';

const COLOMBIA: L.LatLngTuple = [4.57, -74.3];

interface Props {
  punto?: Punto;
  /** Dónde abrir el mapa mientras no hay punto. */
  cerca?: Punto;
  radio: number;
  alElegir: (punto: Punto, lugar?: Lugar) => void;
}

export function Mapa({ punto, cerca, radio, alElegir }: Props) {
  const destino = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map>(null);
  const marca = useRef<{ marcador: L.Marker; circulo: L.Circle }>(null);
  const elegir = useRef(alElegir);
  elegir.current = alElegir;
  const [texto, setTexto] = useState('');
  const [lugares, setLugares] = useState<Lugar[]>();
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const nuevo = L.map(destino.current!).setView(cerca ? [cerca.latitud, cerca.longitud] : COLOMBIA, cerca ? 14 : 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(nuevo);
    nuevo.on('click', ({ latlng }) => {
      const { lat, lng } = latlng.wrap();
      elegir.current({ latitud: lat, longitud: lng });
    });
    mapa.current = nuevo;
    return () => {
      nuevo.remove();
      marca.current = null;
    };
  }, []);

  useEffect(() => {
    const actual = mapa.current;
    if (!actual) return;
    if (!punto) {
      marca.current?.marcador.remove();
      marca.current?.circulo.remove();
      marca.current = null;
      return;
    }
    const lugar: L.LatLngTuple = [punto.latitud, punto.longitud];
    if (!marca.current) {
      const icono = L.divIcon({ className: 'pin', iconSize: [28, 28], iconAnchor: [14, 32] });
      const marcador = L.marker(lugar, { draggable: true, icon: icono, title: 'Arrastra para ajustar', alt: 'Punto del evento' }).addTo(actual);
      marcador.on('dragend', () => {
        const { lat, lng } = marcador.getLatLng().wrap();
        elegir.current({ latitud: lat, longitud: lng });
      });
      marca.current = { marcador, circulo: L.circle(lugar, { radius: radio || 0, className: 'zona', interactive: false }).addTo(actual) };
    }
    marca.current.marcador.setLatLng(lugar);
    marca.current.circulo.setLatLng(lugar);
    // Si el punto ya se ve, el mapa no se mueve bajo el dedo de quien lo ajusta.
    if (actual.getZoom() < 14 || !actual.getBounds().contains(lugar)) actual.setView(lugar, 16, { animate: false });
  }, [punto?.latitud, punto?.longitud]);

  useEffect(() => {
    if (radio >= 0) marca.current?.circulo.setRadius(radio);
  }, [radio]);

  const buscar = async () => {
    if (!texto.trim() || buscando) return;
    setBuscando(true);
    setError('');
    setLugares(undefined);
    try {
      setLugares(await buscarLugares(texto.trim()));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBuscando(false);
    }
  };

  const enGoogle = `https://www.google.com/maps/search/?${new URLSearchParams({
    api: '1', query: texto.trim() || (punto ? `${punto.latitud},${punto.longitud}` : 'Colombia'),
  })}`;

  return (
    <div className="mapa">
      <div className="fila mapa-busqueda">
        <label className="con-icono">
          <span className="solo-lector">Buscar el lugar en el mapa</span>
          <MdSearch />
          <input
            type="search"
            placeholder="Busca un sitio, barrio o dirección"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              // Enter busca en el mapa; no debe guardar el evento.
              e.preventDefault();
              void buscar();
            }}
          />
        </label>
        <button type="button" className="boton-claro" disabled={buscando} onClick={buscar}>{buscando ? 'Buscando…' : 'Buscar'}</button>
        <a className="boton-claro" href={enGoogle} target="_blank" rel="noreferrer"><MdOpenInNew />Abrir Google Maps</a>
      </div>
      <div role="status">
        {error && <p className="aviso error">{error}</p>}
        {lugares?.length === 0 && <p className="aviso">No encontramos ese lugar. Prueba con el barrio o el municipio y ajusta el punto en el mapa, o búscalo en Google Maps.</p>}
      </div>
      {lugares && lugares.length > 0 && (
        <ul className="mapa-lugares">
          {lugares.map((lugar, i) => (
            <li key={i}>
              <button type="button" onClick={() => { alElegir(lugar, lugar); setLugares(undefined); }}>
                <strong>{lugar.nombre}</strong><small>{lugar.direccion}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div ref={destino} className="mapa-lienzo" />
      <small>Toca el mapa o arrastra el marcador para ajustar. El círculo es la zona donde se permite el registro.</small>
    </div>
  );
}
