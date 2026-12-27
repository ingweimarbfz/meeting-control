import type { Configuracion, RespuestaMedio } from '../api';

export const MEDIO_VACIO: RespuestaMedio = { medio: '', medioDetalle: '' };
// Son las mismas opciones fijas de Convocatoria.js.
const LIDER = 'Un líder';
const OTRO = 'Otro';

export const mediosDe = (marca: Configuracion) => [...marca.mediosConvocatoria.split(', ').filter(Boolean), LIDER, OTRO];

export const describirMedio = ({ medio, medioDetalle }: RespuestaMedio) => [medio, medioDetalle].filter(Boolean).join(': ');

interface Props {
  medios: string[];
  datos: RespuestaMedio;
  /** En el registro manual se puede dejar sin respuesta. */
  opcional?: boolean;
  cambiar: (cambio: RespuestaMedio) => void;
}

export function CampoMedio({ medios, datos, opcional, cambiar }: Props) {
  return (
    <>
      <label>{opcional ? '¿Cómo se enteró de la convocatoria?' : '¿Cómo te enteraste de la convocatoria?'}
        <select required={!opcional} value={datos.medio} onChange={(e) => cambiar({ medio: e.target.value, medioDetalle: '' })}>
          <option value="" disabled={!opcional}>{opcional ? 'Sin respuesta' : 'Elige una opción'}</option>
          {medios.map((medio) => <option key={medio}>{medio}</option>)}
        </select>
      </label>
      {datos.medio === LIDER && (
        <label>Nombre del líder
          <input required minLength={3} maxLength={100} autoComplete="off" placeholder="Nombre y apellido" value={datos.medioDetalle} onChange={(e) => cambiar({ ...datos, medioDetalle: e.target.value })} />
        </label>
      )}
      {datos.medio === OTRO && (
        <label><span>¿Cuál? <small>(opcional)</small></span>
          <input maxLength={100} autoComplete="off" value={datos.medioDetalle} onChange={(e) => cambiar({ ...datos, medioDetalle: e.target.value })} />
        </label>
      )}
    </>
  );
}
