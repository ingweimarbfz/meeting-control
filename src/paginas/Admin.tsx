import { useState } from 'react';
import { MdDashboard, MdEvent, MdGroups, MdInsights, MdLogout, MdMenu, MdQrCode2, MdSettings, MdVerifiedUser } from 'react-icons/md';
import { api, ErrorApi, type Administrador, type Configuracion as DatosMarca } from '../api';
import { leerIdentidad, olvidarSesionGoogle } from '../google';
import { Asistentes } from './Asistentes';
import { Avatar } from './Avatar';
import { BotonGoogle } from './BotonGoogle';
import { Configuracion } from './Configuracion';
import { Dashboard } from './Dashboard';
import { Eventos } from './Eventos';
import { Marca } from './Marca';

const MENU = [
  ['General', [['dashboard', 'Dashboard', MdDashboard]]],
  ['Reuniones', [['eventos', 'Eventos', MdEvent], ['asistentes', 'Asistentes', MdGroups]]],
  ['Sistema', [['configuracion', 'Configuración', MdSettings]]],
] as const;
const SECCIONES = MENU.flatMap(([, enlaces]) => enlaces.map(([clave, nombre]) => ({ clave: clave as string, nombre })));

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

const enPantallaAncha = () => window.innerWidth > 1024;

export function Admin({ seccion = 'dashboard', id, marca, alCambiarMarca }: Props) {
  // La sesión vive solo en memoria: al cerrar o recargar la página hay que entrar de nuevo.
  const [sesion, setSesion] = useState<{ token: string; admin: Administrador; foto: string }>();
  const [aviso, setAviso] = useState('');
  const [menu, setMenu] = useState(enPantallaAncha);

  const salir = (mensaje = '') => {
    olvidarSesionGoogle();
    setAviso(mensaje);
    setSesion(undefined);
  };

  if (!sesion) {
    return <Ingreso marca={marca} aviso={aviso} alEntrar={(token, admin) => setSesion({ token, admin, foto: leerIdentidad(token).foto })} />;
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
  const actual = SECCIONES.find(({ clave }) => clave === seccion) ?? SECCIONES[0];
  const { admin, foto } = sesion;
  const nombre = admin.nombre || admin.correo;
  return (
    <div className={menu ? 'panel con-menu' : 'panel'}>
      <aside className="menu no-imprimir" id="menu">
        <div className="menu-marca"><Marca marca={marca} /></div>
        <nav aria-label="Principal">
          {MENU.map(([titulo, enlaces]) => (
            <div key={titulo}>
              <p>{titulo}</p>
              {enlaces.map(([clave, texto, Icono]) => (
                <a
                  key={clave}
                  href={`#/admin/${clave}`}
                  aria-current={actual.clave === clave ? 'page' : undefined}
                  onClick={() => { if (!enPantallaAncha()) setMenu(false); }}
                >
                  <Icono />{texto}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="menu-cuenta">
          <Avatar nombre={nombre} foto={foto} />
          <span><strong>{nombre}</strong><small>Administrador</small></span>
          <button className="boton-icono" title="Cerrar sesión" aria-label="Cerrar sesión" onClick={() => salir()}><MdLogout /></button>
        </div>
      </aside>
      <button className="telon no-imprimir" aria-label="Cerrar el menú" tabIndex={-1} onClick={() => setMenu(false)} />
      <div className="cuerpo">
        <header className="superior no-imprimir">
          <button className="boton-icono" title="Mostrar u ocultar el menú" aria-label="Mostrar u ocultar el menú" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}><MdMenu /></button>
          <div>
            <strong>{actual.nombre}</strong>
            <small>{new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</small>
          </div>
          <span className="superior-correo">{admin.correo}</span>
          <Avatar nombre={nombre} foto={foto} />
        </header>
        {actual.clave === 'dashboard' && <Dashboard acceso={acceso} />}
        {actual.clave === 'eventos' && <Eventos acceso={acceso} marca={marca} />}
        {actual.clave === 'asistentes' && <Asistentes key={id} acceso={acceso} eventoId={id} marca={marca} />}
        {actual.clave === 'configuracion' && <Configuracion acceso={acceso} alGuardar={alCambiarMarca} />}
      </div>
    </div>
  );
}

interface IngresoProps {
  marca: DatosMarca;
  aviso: string;
  alEntrar: (token: string, admin: Administrador) => void;
}

function Ingreso({ marca, aviso, alEntrar }: IngresoProps) {
  const [mensaje, setMensaje] = useState(aviso);
  const entrar = (token: string) => {
    setMensaje('Verificando tu acceso…');
    api.verSesion(token).then((admin) => alEntrar(token, admin), (e: Error) => setMensaje(e.message));
  };
  return (
    <div className="ingreso">
      <section className="ingreso-portada">
        <h2>Cada asistencia, registrada en segundos.</h2>
        <ul>
          <li><MdQrCode2 />Un QR por evento, activo solo durante la reunión.</li>
          <li><MdVerifiedUser />La ubicación confirma quién está en el lugar.</li>
          <li><MdInsights />Lista y resultados al instante, solo para administradores.</li>
        </ul>
      </section>
      <main>
        <Marca marca={marca} />
        <h1>Panel de administración</h1>
        <p>Entra con la cuenta de Google autorizada como administrador.</p>
        <BotonGoogle alEntrar={entrar} alFallar={setMensaje} />
        <p role="status" className="aviso">{mensaje}</p>
      </main>
    </div>
  );
}
