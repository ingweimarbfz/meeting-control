import { useEffect, useRef, useState } from 'react';
import { api, ErrorApi, type Administrador, type Configuracion as DatosMarca } from '../api';
import { cargarGoogle, CLIENTE_GOOGLE, olvidarSesionGoogle } from '../google';
import { Asistentes } from './Asistentes';
import { Configuracion } from './Configuracion';
import { Dashboard } from './Dashboard';
import { Eventos } from './Eventos';
import { Marca } from './Marca';

const SECCIONES = [
  ['dashboard', 'Dashboard'],
  ['eventos', 'Eventos'],
  ['asistentes', 'Asistentes'],
  ['configuracion', 'Configuración'],
] as const;

/** Acceso que recibe cada sección. `fallo` devuelve el mensaje o cierra la sesión si venció. */
export interface Acceso {
  token: string;
  fallo: (error: unknown) => string;
}

interface Props {
  seccion?: string;
  id?: string;
  marca: DatosMarca;
  alCambiarMarca: (marca: DatosMarca) => void;
}

export function Admin({ seccion = 'dashboard', id, marca, alCambiarMarca }: Props) {
  // La sesión vive solo en memoria: al cerrar o recargar la página hay que entrar de nuevo.
  const [sesion, setSesion] = useState<{ token: string; admin: Administrador }>();
  const [aviso, setAviso] = useState('');

  const salir = (mensaje = '') => {
    olvidarSesionGoogle();
    setAviso(mensaje);
    setSesion(undefined);
  };

  if (!sesion) {
    return <Ingreso marca={marca} aviso={aviso} alEntrar={(token, admin) => setSesion({ token, admin })} />;
  }

  const acceso: Acceso = {
    token: sesion.token,
    fallo: (error) => {
      if (error instanceof ErrorApi && error.codigo === 'sesion_invalida') {
        salir('Tu sesión venció. Entra de nuevo para continuar.');
      }
      return (error as Error).message;
    },
  };
  const actual = SECCIONES.some(([clave]) => clave === seccion) ? seccion : 'dashboard';
  return (
    <div className="panel">
      <nav aria-label="Principal">
        <Marca marca={marca} />
        {SECCIONES.map(([clave, nombre]) => (
          <a key={clave} href={`#/admin/${clave}`} aria-current={actual === clave ? 'page' : undefined}>{nombre}</a>
        ))}
        <div className="cuenta">
          <span>{sesion.admin.correo}</span>
          <button onClick={() => salir()}>Cerrar sesión</button>
        </div>
      </nav>
      {actual === 'dashboard' && <Dashboard acceso={acceso} />}
      {actual === 'eventos' && <Eventos acceso={acceso} marca={marca} />}
      {actual === 'asistentes' && <Asistentes key={id} acceso={acceso} eventoId={id} marca={marca} />}
      {actual === 'configuracion' && <Configuracion marca={marca} acceso={acceso} alGuardar={alCambiarMarca} />}
    </div>
  );
}

interface IngresoProps {
  marca: DatosMarca;
  aviso: string;
  alEntrar: (token: string, admin: Administrador) => void;
}

function Ingreso({ marca, aviso, alEntrar }: IngresoProps) {
  const boton = useRef<HTMLDivElement>(null);
  const [mensaje, setMensaje] = useState(aviso);
  const entrar = useRef(alEntrar);
  entrar.current = alEntrar;

  useEffect(() => {
    if (!CLIENTE_GOOGLE) {
      setMensaje('Falta configurar el inicio de sesión de Google.');
      return;
    }
    let vigente = true;
    cargarGoogle().then(
      (google) => {
        if (!vigente || !boton.current) return;
        google.initialize({
          client_id: CLIENTE_GOOGLE,
          callback: ({ credential }) => {
            setMensaje('Verificando tu acceso…');
            api.verSesion(credential).then(
              (admin) => vigente && entrar.current(credential, admin),
              (e: Error) => vigente && setMensaje(e.message),
            );
          },
        });
        google.renderButton(boton.current, { theme: 'outline', size: 'large', text: 'continue_with', locale: 'es' });
      },
      (e: Error) => vigente && setMensaje(e.message),
    );
    return () => { vigente = false; };
  }, []);

  return (
    <main className="mensaje">
      <Marca marca={marca} />
      <h1>Panel de administración</h1>
      <p>Entra con la cuenta de Google autorizada como administrador.</p>
      <div ref={boton} />
      <p role="status">{mensaje}</p>
    </main>
  );
}
