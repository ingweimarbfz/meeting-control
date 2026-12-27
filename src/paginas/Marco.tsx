import { useEffect, useState, type ReactNode } from 'react';
import { MdInsights, MdLock, MdLogout, MdMenu, MdQrCode2, MdVerifiedUser } from 'react-icons/md';
import type { IconType } from 'react-icons';
import { ErrorApi, type Aviso, type Avisos, type Configuracion } from '../api';
import { leerIdentidad, olvidarSesionGoogle } from '../google';
import { guardarSesion, leerSesion } from '../sesion';
import { Avatar } from './Avatar';
import { BotonGoogle } from './BotonGoogle';
import { Campana } from './Campana';
import { Marca } from './Marca';
import { Mensaje } from './Mensaje';
import { useToast } from './Toast';

/** Acceso que recibe cada sección. */
export interface Acceso {
  token: string;
  /** Devuelve el mensaje o cierra la sesión si venció. */
  fallo: (error: unknown) => string;
  /** Muestra un toast con el resultado de una acción. */
  avisar: (texto: string, error?: boolean) => void;
  /** Falso si solo puede ver el módulo. El servidor lo comprueba en cada acción. */
  editar: boolean;
}

export type Menu = readonly (readonly [string, readonly (readonly [string, string, IconType])[]])[];

interface Props<Usuario> {
  /** Parte de la dirección antes de la sección: "admin" o "lider". */
  base: string;
  rol: (usuario: Usuario) => string;
  titulo: string;
  texto: string;
  menu: (usuario: Usuario) => Menu;
  seccion?: string;
  marca: Configuracion;
  entrar: (token: string) => Promise<Usuario>;
  /** Sin avisos no hay campana. */
  avisos: (usuario: Usuario) => { consultar: (token: string) => Promise<Avisos>; destinos: Partial<Record<Aviso['tipo'], string>> } | undefined;
  children: (acceso: Acceso, usuario: Usuario, seccion: string, cambiar: (usuario: Usuario) => void) => ReactNode;
}

const enPantallaAncha = () => window.innerWidth > 1024;

/** Ingreso con Google, menú y barra superior que comparten el administrador y los líderes. */
export function Marco<Usuario extends { nombre: string; correo: string }>({ base, rol, titulo, texto, menu, seccion, marca, entrar, avisos, children }: Props<Usuario>) {
  const [sesion, setSesion] = useState<{ token: string; usuario: Usuario; foto: string }>();
  const [retomando, setRetomando] = useState(() => leerSesion(base));
  const [aviso, setAviso] = useState('');
  const [abierto, setAbierto] = useState(enPantallaAncha);
  const [avisar, toast] = useToast();
  const [cambios, setCambios] = useState(0);

  const salir = (mensaje = '') => {
    olvidarSesionGoogle();
    guardarSesion(base, '');
    setAviso(mensaje);
    setSesion(undefined);
  };

  const abrir = async (token: string) => {
    const usuario = await entrar(token);
    guardarSesion(base, token);
    setSesion({ token, usuario, foto: leerIdentidad(token).foto });
  };

  const retomar = () => {
    abrir(retomando).then(() => setRetomando(''), (error) => {
      // Sin internet la sesión sigue sirviendo: se puede intentar de nuevo.
      if (error instanceof ErrorApi && ['sesion_invalida', 'sin_permiso'].includes(error.codigo)) {
        salir(error.message);
        setRetomando('');
      } else {
        setAviso((error as Error).message);
      }
    });
  };
  useEffect(() => { if (retomando) retomar(); }, []);

  if (!sesion && retomando) {
    return aviso
      ? <Mensaje titulo="No pudimos abrir el panel" texto={aviso} alReintentar={() => { setAviso(''); retomar(); }} />
      : <Mensaje titulo="Cargando…" />;
  }

  if (!sesion) {
    return (
      <Ingreso
        marca={marca}
        titulo={titulo}
        texto={texto}
        aviso={aviso}
        entrar={abrir}
      />
    );
  }

  const acceso: Acceso = {
    token: sesion.token,
    editar: true,
    fallo: (error) => {
      if (error instanceof ErrorApi && error.codigo === 'sesion_invalida') {
        salir('Tu sesión venció. Entra de nuevo para continuar.');
      }
      return (error as Error).message;
    },
    avisar: (texto, error) => {
      avisar(texto, error);
      if (!error) setCambios((total) => total + 1);
    },
  };
  const { usuario, foto } = sesion;
  const grupos = menu(usuario);
  const secciones = grupos.flatMap(([, enlaces]) => enlaces);
  const [clave, nombreSeccion] = secciones.find(([otra]) => otra === seccion) ?? secciones[0] ?? ['', 'Panel'];
  const campana = avisos(usuario);
  const nombre = usuario.nombre || usuario.correo;
  return (
    <div className={abierto ? 'panel con-menu' : 'panel'}>
      <aside className="menu no-imprimir" id="menu">
        <div className="menu-marca"><Marca marca={marca} /></div>
        <nav aria-label="Principal">
          {grupos.map(([grupo, enlaces]) => (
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
          <span><strong>{nombre}</strong><small>{rol(usuario)}</small></span>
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
          {campana && <Campana cuenta={usuario.correo} consultar={() => campana.consultar(sesion.token)} cambios={cambios} destinos={campana.destinos} />}
          <span className="superior-correo">{usuario.correo}</span>
          <Avatar nombre={nombre} foto={foto} />
        </header>
        {clave
          ? children(acceso, usuario, clave, (nuevo) => setSesion({ ...sesion, usuario: nuevo }))
          : <main><section className="tarjeta vacio"><MdLock /><p>Tu cuenta todavía no tiene módulos asignados. Pídeselos a un administrador.</p></section></main>}
      </div>
      {toast}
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
      </main>
    </div>
  );
}
