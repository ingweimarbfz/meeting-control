import type { DatosLider } from '../api';
import { CamposTerritorio } from './CamposTerritorio';

interface Props {
  datos: DatosLider;
  sectores: string[];
  opcional?: boolean;
  cambiar: (cambio: Partial<DatosLider>) => void;
}

export function CamposLider({ datos, sectores, opcional, cambiar }: Props) {
  // Un sector que ya no está en la lista se conserva hasta que lo cambien.
  const opciones = datos.sector && !sectores.includes(datos.sector) ? [...sectores, datos.sector] : sectores;
  return (
    <>
      <label>Nombre y apellidos
        <input required minLength={3} maxLength={100} autoComplete="off" value={datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
      </label>
      <label>Número de documento
        <input required={!opcional} maxLength={20} autoComplete="off" value={datos.documento} onChange={(e) => cambiar({ documento: e.target.value })} />
      </label>
      <label>Celular
        <input required={!opcional} type="tel" maxLength={20} autoComplete="off" value={datos.celular} onChange={(e) => cambiar({ celular: e.target.value })} />
      </label>
      <label>Sector al que pertenece
        {sectores.length > 0
          ? (
            <select required={!opcional} value={datos.sector} onChange={(e) => cambiar({ sector: e.target.value })}>
              <option value="" disabled={!opcional}>{opcional ? 'Sin definir' : 'Elige una opción'}</option>
              {opciones.map((sector) => <option key={sector}>{sector}</option>)}
            </select>
          )
          : <input required={!opcional} maxLength={80} placeholder="Comercio, salud, educación…" value={datos.sector} onChange={(e) => cambiar({ sector: e.target.value })} />}
      </label>
      <CamposTerritorio datos={datos} opcional={opcional} cambiar={cambiar} />
    </>
  );
}
