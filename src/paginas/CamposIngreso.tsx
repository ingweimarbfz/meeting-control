import { useState } from 'react';
import { MdContentCopy } from 'react-icons/md';
import { crearClaveTemporal, derivarClave } from '../cuentas';
import { Dialogo } from './Dialogo';

export interface DatosIngreso {
  correo: string;
  usuario: string;
  /** Pide una contraseña temporal nueva para un usuario que ya existe. */
  renovar?: boolean;
}

interface Props {
  datos: DatosIngreso;
  /** Usuario guardado, si ya entra con contraseña. */
  usuarioActual?: string;
  cambiar: (cambio: Partial<DatosIngreso>) => void;
}

/** Elige si la persona entra con Google o con usuario y contraseña. */
export function CamposIngreso({ datos, usuarioActual = '', cambiar }: Props) {
  const [conUsuario, setConUsuario] = useState(Boolean(usuarioActual));
  const elegir = (usuario: boolean) => {
    setConUsuario(usuario);
    cambiar(usuario ? { correo: '', usuario: usuarioActual } : { usuario: '', renovar: false });
  };
  return (
    <>
      <div className="opciones" role="radiogroup" aria-label="Cómo entra">
        <label className="opcion">
          <input type="radio" name="ingreso" checked={!conUsuario} onChange={() => elegir(false)} />
          <span><strong>Con Google</strong><small>Usa su cuenta de Gmail. No necesita otra contraseña.</small></span>
        </label>
        <label className="opcion">
          <input type="radio" name="ingreso" checked={conUsuario} onChange={() => elegir(true)} />
          <span><strong>Con usuario y contraseña</strong><small>Para quien no tiene correo.</small></span>
        </label>
      </div>
      {conUsuario ? (
        <label>Nombre de usuario
          <input required minLength={3} maxLength={30} pattern="[A-Za-z0-9][A-Za-z0-9._\-]*" title="Letras sin tilde, números, punto, guion o guion bajo" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="rosa.diaz" value={datos.usuario} onChange={(e) => cambiar({ usuario: e.target.value.toLowerCase() })} />
          <small>{usuarioActual ? 'Si lo cambias, se crea una contraseña temporal nueva.' : 'Al guardar te mostramos una contraseña temporal para entregarle.'}</small>
        </label>
      ) : (
        <label>Correo de Google con el que entrará
          <input type="email" required maxLength={120} autoComplete="off" placeholder="nombre@gmail.com" value={datos.correo} onChange={(e) => cambiar({ correo: e.target.value })} />
        </label>
      )}
      {conUsuario && usuarioActual && datos.usuario === usuarioActual && (
        <label className="casilla">
          <input type="checkbox" checked={Boolean(datos.renovar)} onChange={(e) => cambiar({ renovar: e.target.checked })} />
          <span>Crear una contraseña temporal nueva, porque la olvidó o la bloqueó</span>
        </label>
      )}
    </>
  );
}

/** Contraseña temporal que se entrega y clave que se envía al servidor; vacías si no hace falta. */
export async function prepararClave(datos: DatosIngreso, usuarioActual = ''): Promise<{ temporal: string; clave: string }> {
  if (!datos.usuario || (datos.usuario === usuarioActual && !datos.renovar)) return { temporal: '', clave: '' };
  const temporal = crearClaveTemporal();
  return { temporal, clave: await derivarClave(datos.usuario, temporal) };
}

export interface Entrega {
  nombre: string;
  usuario: string;
  temporal: string;
}

/** Única vez que se ve la contraseña temporal: después nadie puede consultarla. */
export function EntregarClave({ entrega, enlace, alCerrar }: { entrega: Entrega; enlace: string; alCerrar: () => void }) {
  const [aviso, setAviso] = useState('');
  const mensaje = `Hola, ${entrega.nombre}. Entra en ${enlace}\nUsuario: ${entrega.usuario}\nContraseña temporal: ${entrega.temporal}\nLa primera vez vas a crear tu propia contraseña.`;
  return (
    <Dialogo titulo="Datos de ingreso" alCerrar={alCerrar}>
      <div className="dialogo-cuerpo">
        <p>Entrégale estos datos a {entrega.nombre}. La contraseña solo se muestra ahora.</p>
        <dl className="entrega">
          <div><dt>Usuario</dt><dd>{entrega.usuario}</dd></div>
          <div><dt>Contraseña temporal</dt><dd>{entrega.temporal}</dd></div>
        </dl>
        <p role="status" className="aviso">{aviso}</p>
      </div>
      <footer>
        <button type="button" className="boton-claro" onClick={() => navigator.clipboard.writeText(mensaje).then(() => setAviso('Mensaje copiado. Pégalo donde se lo vayas a enviar.'), () => setAviso('No pudimos copiarlo. Anota los datos.'))}><MdContentCopy />Copiar mensaje</button>
        <button type="button" className="boton" onClick={alCerrar}>Listo</button>
      </footer>
    </Dialogo>
  );
}
