import { useState, type FormEvent } from 'react';
import { api, type PerfilLider } from '../api';
import { CamposLider } from './CamposLider';
import type { Acceso } from './Marco';

interface Props {
  acceso: Acceso;
  lider: PerfilLider;
  alGuardar: (lider: PerfilLider) => void;
}

export function PerfilDeLider({ acceso, lider, alGuardar }: Props) {
  const [datos, setDatos] = useState(lider);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error?: boolean }>();

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setAviso(undefined);
    try {
      alGuardar(await api.guardarPerfil(datos, acceso.token));
      setAviso({ texto: 'Cambios guardados.' });
    } catch (error) {
      setAviso({ texto: acceso.fallo(error), error: true });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <main>
      <div className="titulo">
        <div>
          <h1>Mis datos</h1>
          <p>{lider.completo ? 'Se muestran al administrador junto a tu listado.' : 'Completa tus datos para empezar tu listado.'}</p>
        </div>
      </div>
      <form className="tarjeta campos ancho" onSubmit={guardar}>
        <div className="rejilla">
          <CamposLider datos={datos} sectores={lider.sectores} cambiar={(cambio) => { setAviso(undefined); setDatos((actual) => ({ ...actual, ...cambio })); }} />
        </div>
        <p role="status" className={aviso?.error ? 'aviso error' : 'aviso'}>{aviso?.texto}</p>
        <div className="fila"><button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : lider.completo ? 'Guardar cambios' : 'Guardar y empezar'}</button></div>
      </form>
    </main>
  );
}
