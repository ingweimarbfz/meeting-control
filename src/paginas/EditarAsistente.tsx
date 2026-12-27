import { useState, type FormEvent } from 'react';
import { api, type Asistente, type Configuracion } from '../api';
import type { Acceso } from './Marco';
import { CampoMedio, mediosDe } from './CampoMedio';
import { CamposPersona } from './CamposPersona';
import { Dialogo } from './Dialogo';

interface Props {
  asistente: Asistente;
  pideMedio: boolean;
  marca: Configuracion;
  acceso: Acceso;
  alCerrar: () => void;
  alGuardar: (asistente: Asistente) => void;
}

export function EditarAsistente({ asistente, pideMedio, marca, acceso, alCerrar, alGuardar }: Props) {
  // Ya aceptó al registrarse; corregir sus datos no cambia lo que autorizó.
  const [datos, setDatos] = useState({ ...asistente, mayorDeEdad: true, autoriza: true });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const cambiar = (cambio: Partial<typeof datos>) => setDatos((actual) => ({ ...actual, ...cambio }));
  // La opción que eligió pudo quitarse después de Configuración.
  const medios = [...new Set([asistente.medio, ...mediosDe(marca)])].filter(Boolean);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError('');
    try {
      const guardado = await api.editarAsistente({ ...datos, autorizacionVersion: marca.autorizacionVersion }, acceso.token);
      acceso.avisar(`Guardaste los datos de ${guardado.nombre}.`);
      alGuardar(guardado);
    } catch (e) {
      setError(acceso.fallo(e));
      setGuardando(false);
    }
  };

  return (
    <Dialogo titulo="Editar asistente" ancho alCerrar={alCerrar}>
      <form onSubmit={guardar} className="campos">
        <div className="dialogo-cuerpo">
          <p className="nota">El cambio es solo para este evento y quedará marcado con tu correo.</p>
          <div className="rejilla">
            <CamposPersona datos={datos} cambiar={cambiar} />
            {pideMedio && <CampoMedio opcional medios={medios} datos={datos} cambiar={cambiar} />}
          </div>
          <p role="alert" className="aviso error">{error}</p>
        </div>
        <footer>
          <button type="button" className="boton-claro" onClick={alCerrar}>Cancelar</button>
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </footer>
      </form>
    </Dialogo>
  );
}
