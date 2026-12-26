import type { Persona } from '../api';

export const PERSONA_VACIA: Omit<Persona, 'autorizacionVersion'> = {
  nombre: '', documento: '', celular: '', correo: '', sexo: '', direccion: '', mayorDeEdad: false, autoriza: false,
};

interface Props {
  datos: typeof PERSONA_VACIA;
  cambiar: (cambio: Partial<typeof PERSONA_VACIA>) => void;
}

export function CamposPersona({ datos, cambiar }: Props) {
  const campo = (nombre: 'nombre' | 'documento' | 'celular' | 'correo' | 'direccion') => ({
    value: datos[nombre],
    onChange: (e: { target: { value: string } }) => cambiar({ [nombre]: e.target.value }),
  });
  // Sin autocompletar: el mismo celular puede registrar a varias personas.
  return (
    <>
      <label>Nombre y apellidos
        <input required minLength={3} maxLength={100} autoComplete="off" {...campo('nombre')} />
      </label>
      <label>Número de documento
        <input required maxLength={20} autoComplete="off" inputMode="text" {...campo('documento')} />
      </label>
      <label>Sexo
        <select required value={datos.sexo} onChange={(e) => cambiar({ sexo: e.target.value })}>
          <option value="" disabled>Elige una opción</option>
          {['Mujer', 'Hombre', 'Otro', 'Prefiero no decir'].map((opcion) => <option key={opcion}>{opcion}</option>)}
        </select>
      </label>
      <label><span>Celular <small>(si tiene)</small></span>
        <input type="tel" maxLength={20} autoComplete="off" {...campo('celular')} />
      </label>
      <label><span>Correo <small>(si tiene)</small></span>
        <input type="email" maxLength={120} autoComplete="off" {...campo('correo')} />
      </label>
      <label><span>Dirección <small>(opcional)</small></span>
        <input maxLength={150} autoComplete="off" {...campo('direccion')} />
      </label>
    </>
  );
}
