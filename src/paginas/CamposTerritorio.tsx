import { useEffect, useState } from 'react';
import type { Territorio } from '../api';

export const TERRITORIO_VACIO: Territorio = { departamento: '', ciudad: '', zonaTipo: '', zonaNombre: '' };

// La lista es la misma que comprueba el servidor en Lideres.js.
const SIN_NOMBRE = 'Casco urbano';
const ZONAS = [SIN_NOMBRE, 'Barrio', 'Comuna', 'Corregimiento', 'Vereda', 'Caserío', 'Centro poblado', 'Inspección', 'Otro'];

interface Props {
  datos: Territorio;
  /** El administrador puede dejarlos en blanco para que los complete el líder. */
  opcional?: boolean;
  cambiar: (cambio: Partial<Territorio>) => void;
}

export function CamposTerritorio({ datos, opcional, cambiar }: Props) {
  const [lugares, setLugares] = useState<Record<string, string[]>>();
  const [error, setError] = useState('');
  useEffect(() => {
    import('../municipios.json').then((m) => setLugares(m.default), () => setError('No pudimos cargar las ciudades. Recarga la página.'));
  }, []);
  // Mientras carga la lista se conserva la opción guardada.
  const departamentos = lugares ? Object.keys(lugares) : [datos.departamento].filter(Boolean);
  const ciudades = lugares?.[datos.departamento] ?? [datos.ciudad].filter(Boolean);
  const vacia = opcional ? 'Sin definir' : 'Elige una opción';
  return (
    <>
      <label>Departamento
        <select
          required={!opcional}
          value={datos.departamento}
          onChange={(e) => {
            const unica = lugares?.[e.target.value]?.length === 1;
            cambiar({ departamento: e.target.value, ciudad: unica ? lugares[e.target.value][0] : '' });
          }}
        >
          <option value="" disabled={!opcional}>{vacia}</option>
          {departamentos.map((nombre) => <option key={nombre}>{nombre}</option>)}
        </select>
        {error && <small className="mal">{error}</small>}
      </label>
      <label>Ciudad o municipio
        <select required={!opcional} disabled={!datos.departamento} value={datos.ciudad} onChange={(e) => cambiar({ ciudad: e.target.value })}>
          <option value="" disabled={!opcional}>{datos.departamento ? vacia : 'Elige primero el departamento'}</option>
          {ciudades.map((nombre) => <option key={nombre}>{nombre}</option>)}
        </select>
      </label>
      <label>Tipo de zona
        <select
          required={!opcional}
          value={datos.zonaTipo}
          onChange={(e) => cambiar({ zonaTipo: e.target.value, ...(e.target.value === SIN_NOMBRE && { zonaNombre: '' }) })}
        >
          <option value="" disabled={!opcional}>{vacia}</option>
          {ZONAS.map((zona) => <option key={zona}>{zona}</option>)}
        </select>
      </label>
      {datos.zonaTipo && datos.zonaTipo !== SIN_NOMBRE && (
        <label>{datos.zonaTipo === 'Otro' ? '¿Cuál?' : `Nombre ${DE_ZONA[datos.zonaTipo] ?? 'de la zona'}`}
          <input required={!opcional} maxLength={80} autoComplete="off" value={datos.zonaNombre} onChange={(e) => cambiar({ zonaNombre: e.target.value })} />
        </label>
      )}
    </>
  );
}

const DE_ZONA: Record<string, string> = {
  Barrio: 'del barrio', Comuna: 'de la comuna', Corregimiento: 'del corregimiento', Vereda: 'de la vereda', Caserío: 'del caserío',
  'Centro poblado': 'del centro poblado', Inspección: 'de la inspección',
};

/** "Vereda La Mosca, Rionegro". */
export const describirZona = ({ zonaTipo, zonaNombre }: Territorio) =>
  (zonaTipo === 'Otro' ? zonaNombre : [zonaTipo, zonaNombre].filter(Boolean).join(' '));
