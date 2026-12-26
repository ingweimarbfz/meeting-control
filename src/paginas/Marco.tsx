import { useState, type ReactNode } from 'react';
import { MdInsights, MdKey, MdLogout, MdMenu, MdQrCode2, MdVerifiedUser } from 'react-icons/md';
import type { IconType } from 'react-icons';
import { ErrorApi, type Configuracion } from '../api';
import { leerIdentidad, olvidarSesionGoogle } from '../google';
import { usuarioDeSesion } from '../cuentas';
import { Avatar } from './Avatar';
import { BotonGoogle } from './BotonGoogle';
import { Dialogo } from './Dialogo';
import { IngresoConClave, NuevaClave } from './IngresoConClave';
import { Marca } from './Marca';

/** Acceso que recibe cada sección. `fallo` devuelve el mensaje o cierra la sesión si venció. */
export interface Acceso {
  token: string;
  fallo: (error: unknown) => string;
}

export type Menu = readonly (readonly [string, readonly (readonly [string, string, IconType])[]])[];

interface Props<Usuario> {
  /** Parte de la dirección antes de la sección: "admin" o "lider". */
  base: string;
  rol: string;
  titulo: string;
  texto: string;
  menu: Menu;
  seccion?: string;
  marca: Configuracion;
  entrar: (token: string) => Promise<Usuario>;
  children: (acceso: Acceso, usuario: Usuario, seccion: string, cambiar: (usuario: Usuario) => void) => ReactNode;
}

const enPantallaAncha = () => window.innerWidth > 1024;

/** Ingreso, menú y barra superior que comparten el administrador y los líderes. */
export function Marco<Usuario extends { nombre: string; correo: string }>({ base, rol, titulo, texto, menu, seccion, marca, entrar, children }: Props<Usuario>) {
  // La sesión vive solo en memoria: al cerrar o recargar la página hay que entrar de nuevo.
  const [sesion, setSesion] = useState<{ token: string; usuario: Usuario; foto: string }>();
  const [aviso, setAviso] = useState('');
  const [abierto, setAbierto] = useState(enPantallaAncha);
  const [cambiandoClave, setCambiandoClave] = useState(false);

  const salir = (mensaje = '') => {
    olvidarSesionGoogle();
    setAviso(mensaje);
    setSesion(undefined);
  };

  if (!sesion) {
    return (
      <Ingreso
        marca={marca}
        titulo={titulo}
        texto={texto}
        aviso={aviso}
        entrar={async (token) => {
          const usuario = await entrar(token);
          setSesion({ token, usuario, foto: leerIdentidad(token).foto });
        }}
      />
    );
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
  const secciones = menu.flatMap(([, enlaces]) => enlaces);
  const [clave, nombreSeccion] = secciones.find(([otra]) => otra === seccion) ?? secciones[0];
  const { usuario, foto } = sesion;
  const conClave = usuarioDeSesion(sesion.token);
  const cuenta = usuario.correo || conClave;
  const nombre = usuario.nombre || cuenta;
  return (
    <div className={abierto ? 'panel con-menu' : 'panel'}>
      <aside className="menu no-imprimir" id="menu">
        <div className="menu-marca"><Marca marca={marca} /></div>
        <nav aria-label="Principal">
          {menu.map(([grupo, enlaces]) => (
            <div key={grupo}>
              <p>{grupo}</p>
              {enlaces.map(([otra, texto, Icono]) => (
                <a
                  key={otra}
                  href={`#/${base}/${otra}`}
                  aria-current={otra === clave ? 'page' : undefined}
                  onClick={() => { if (!enPantallaAncha()) setAbierto(false); }}
                >
                  <Icono />{texto}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="menu-cuenta">
          <Avatar nombre={nombre} foto={foto} />
          <span><strong>{nombre}</strong><small>{rol}</small></span>
          {conClave && <button className="boton-icono" title="Cambiar contraseña" aria-label="Cambiar contraseña" onClick={() => setCambiandoClave(true)}><MdKey /></button>}
          <button className="boton-icono" title="Cerrar sesión" aria-label="Cerrar sesión" onClick={() => salir()}><MdLogout /></button>
        </div>
      </aside>
      <button className="telon no-imprimir" aria-label="Cerrar el menú" tabIndex={-1} onClick={() => setAbierto(false)} />
      <div className="cuerpo">
        <header className="superior no-imprimir">
          <button className="boton-icono" title="Mostrar u ocultar el menú" aria-label="Mostrar u ocultar el menú" aria-expanded={abierto} aria-controls="menu" onClick={() => setAbierto(!abierto)}><MdMenu /></button>
          <div>
            <strong>{nombreSeccion}</strong>
            <small>{new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</small>
          </div>
          <span className="superior-correo">{cuenta}</span>
          <Avatar nombre={nombre} foto={foto} />
        </header>
        {children(acceso, usuario, clave, (nuevo) => setSesion({ ...sesion, usuario: nuevo }))}
      </div>
      {cambiandoClave && (
        <Dialogo titulo="Cambiar contraseña" alCerrar={() => setCambiandoClave(false)}>
          <div className="dialogo-cuerpo">
            <NuevaClave
              usuario={conClave}
              accion="Guardar contraseña"
              alGuardar={(token) => {
                setSesion({ ...sesion, token });
                setCambiandoClave(false);
              }}
            />
          </div>
        </Dialogo>
      )}
    </div>
  );
}

interface IngresoProps {
  marca: Configuracion;
  titulo: string;
  texto: string;
  aviso: string;
  entrar: (token: string) => Promise<void>;
}

function Ingreso({ marca, titulo, texto, aviso, entrar }: IngresoProps) {
  const [mensaje, setMensaje] = useState(aviso);
  return (
    <div className="ingreso">
      <section className="ingreso-portada">
        <h2>Cada asistencia, registrada en segundos.</h2>
        <ul>
          <li><MdQrCode2 />Un QR por evento, activo solo durante la reunión.</li>
          <li><MdVerifiedUser />La ubicación confirma quién está en el lugar.</li>
          <li><MdInsights />Listas y resultados al instante, solo para quien tiene acceso.</li>
        </ul>
      </section>
      <main>
        <Marca marca={marca} />
        <h1>{titulo}</h1>
        <p>{texto}</p>
        <BotonGoogle
          alEntrar={(token) => {
            setMensaje('Verificando tu acceso…');
            entrar(token).catch((e: Error) => setMensaje(e.message));
          }}
          alFallar={setMensaje}
        />
        <p role="status" className="aviso">{mensaje}</p>
        <p className="separador">o</p>
        <IngresoConClave alEntrar={entrar} />
      </main>
    </div>
  );
}
