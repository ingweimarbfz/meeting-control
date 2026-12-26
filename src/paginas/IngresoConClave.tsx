import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { derivarClave } from '../cuentas';

export const CLAVE_MINIMA = 8;

/** Usuario y contraseña. Con una contraseña temporal, antes de entrar pide crear la definitiva. */
export function IngresoConClave({ alEntrar }: { alEntrar: (token: string) => Promise<void> }) {
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [temporal, setTemporal] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const [error, setError] = useState('');

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setEntrando(true);
    setError('');
    try {
      const respuesta = await api.entrar(usuario, await derivarClave(usuario, clave));
      if (respuesta.token) await alEntrar(respuesta.token);
      else setTemporal(true);
    } catch (e) {
      setError((e as Error).message);
    }
    setEntrando(false);
  };

  if (temporal) {
    return (
      <>
        <p>Entraste con una contraseña temporal. Crea la tuya para continuar.</p>
        <NuevaClave usuario={usuario} actual={clave} accion="Guardar y entrar" alGuardar={alEntrar} />
      </>
    );
  }
  return (
    <form onSubmit={entrar} className="campos">
      <label>Usuario
        <input required maxLength={30} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={usuario} onChange={(e) => setUsuario(e.target.value)} />
      </label>
      <CampoClave etiqueta="Contraseña" valor={clave} cambiar={setClave} autoComplete="current-password" />
      <p role="alert" className="aviso error">{error}</p>
      <button className="boton" disabled={entrando}>{entrando ? 'Entrando…' : 'Entrar'}</button>
      <p className="nota">¿La olvidaste? Pide una nueva al administrador.</p>
    </form>
  );
}

interface NuevaClaveProps {
  usuario: string;
  /** Si falta, se pide. */
  actual?: string;
  accion: string;
  alGuardar: (token: string) => void | Promise<void>;
}

/** Cambia la contraseña y entrega una sesión nueva: las anteriores dejan de servir. */
export function NuevaClave({ usuario, actual, accion, alGuardar }: NuevaClaveProps) {
  const [anterior, setAnterior] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetida, setRepetida] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (nueva !== repetida) return setError('Las dos contraseñas nuevas no coinciden.');
    if (nueva.toLowerCase().includes(usuario.trim().toLowerCase())) return setError('La contraseña no puede contener tu usuario.');
    setGuardando(true);
    setError('');
    try {
      const claves = await Promise.all([derivarClave(usuario, actual ?? anterior), derivarClave(usuario, nueva)]);
      const { token } = await api.cambiarClave(usuario, ...claves);
      await alGuardar(token);
    } catch (e) {
      setError((e as Error).message);
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="campos">
      {/* Oculto: así el navegador guarda la contraseña nueva con su usuario. */}
      <input hidden readOnly autoComplete="username" value={usuario} />
      {actual === undefined && <CampoClave etiqueta="Contraseña actual" valor={anterior} cambiar={setAnterior} autoComplete="current-password" />}
      <CampoClave etiqueta="Contraseña nueva" valor={nueva} cambiar={setNueva} autoComplete="new-password" minimo={CLAVE_MINIMA} ayuda={`Mínimo ${CLAVE_MINIMA} caracteres. Una frase corta es fácil de recordar.`} />
      <CampoClave etiqueta="Repite la contraseña nueva" valor={repetida} cambiar={setRepetida} autoComplete="new-password" />
      <p role="alert" className="aviso error">{error}</p>
      <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : accion}</button>
    </form>
  );
}

interface CampoClaveProps {
  etiqueta: string;
  valor: string;
  cambiar: (valor: string) => void;
  autoComplete: string;
  minimo?: number;
  ayuda?: string;
}

function CampoClave({ etiqueta, valor, cambiar, autoComplete, minimo, ayuda }: CampoClaveProps) {
  const [visible, setVisible] = useState(false);
  return (
    <label>{etiqueta}
      <span className="con-accion">
        <input type={visible ? 'text' : 'password'} required minLength={minimo} maxLength={100} autoComplete={autoComplete} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={valor} onChange={(e) => cambiar(e.target.value)} />
        <button type="button" onClick={() => setVisible(!visible)}>{visible ? 'Ocultar' : 'Ver'}</button>
      </span>
      {ayuda && <small>{ayuda}</small>}
    </label>
  );
}
