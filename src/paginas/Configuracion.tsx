import { useState, type ChangeEvent, type FormEvent } from 'react';
import { api, ErrorApi, type Configuracion as Datos } from '../api';
import { prepararLogo } from '../logo';
import { variablesDeMarca } from '../marca';
import { Marca } from './Marca';

const PALETAS = [
  ['Petróleo', '#0B6068', '#0B6068'],
  ['Azul', '#1D4E9E', '#1D4E9E'],
  ['Rojo', '#B3261E', '#B3261E'],
  ['Verde', '#2F6B3A', '#2F6B3A'],
  ['Amarillo', '#F2B705', '#14202B'],
  ['Negro', '#14202B', '#F2B705'],
] as const;

interface Props {
  marca: Datos;
  token: string;
  alGuardar: (marca: Datos) => void;
  alVencerSesion: () => void;
}

export function Configuracion({ marca, token, alGuardar, alVencerSesion }: Props) {
  const [datos, setDatos] = useState(marca);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error?: boolean }>();

  const cambiar = (cambio: Partial<Datos>) => {
    setAviso(undefined);
    setDatos((actual) => ({ ...actual, ...cambio }));
  };

  const elegirLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    try {
      cambiar({ logo: await prepararLogo(archivo) });
    } catch (error) {
      setAviso({ texto: (error as Error).message, error: true });
    }
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setAviso(undefined);
    try {
      const guardada = await api.guardarConfiguracion(datos, token);
      setDatos(guardada);
      alGuardar(guardada);
      setAviso({ texto: 'Cambios guardados.' });
    } catch (error) {
      if (error instanceof ErrorApi && error.codigo === 'sesion_invalida') return alVencerSesion();
      setAviso({ texto: (error as Error).message, error: true });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <main>
      <form onSubmit={guardar}>
        <div className="titulo">
          <div>
            <h1>Configuración</h1>
            <p>Los cambios se aplican al formulario y al panel.</p>
          </div>
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
        </div>
        <p role="status" className={aviso?.error ? 'aviso error' : 'aviso'}>{aviso?.texto}</p>

        <div className="columnas">
          <div className="secciones">
            <section>
              <h2>Organización</h2>
              <label>Nombre visible
                <input required maxLength={80} value={datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
              </label>
              <label>Correo para solicitudes de datos
                <input type="email" required maxLength={120} value={datos.correoDatos} onChange={(e) => cambiar({ correoDatos: e.target.value })} />
              </label>
              <div className="fila">
                <div className="muestra-logo">{datos.logo ? <img src={datos.logo} alt="Logo actual" /> : 'Sin logo'}</div>
                <label className="boton-claro">
                  Subir logo
                  <input className="oculto" type="file" accept="image/png,image/jpeg,image/webp" onChange={elegirLogo} />
                </label>
                {datos.logo && <button type="button" className="boton-claro" onClick={() => cambiar({ logo: '' })}>Quitar</button>}
              </div>
            </section>

            <section>
              <h2>Colores</h2>
              <div className="fila">
                {PALETAS.map(([nombre, principal, botones]) => (
                  <button
                    key={nombre}
                    type="button"
                    className="paleta"
                    aria-pressed={datos.colorPrincipal === principal && datos.colorBotones === botones}
                    onClick={() => cambiar({ colorPrincipal: principal, colorBotones: botones })}
                  >
                    <span style={{ background: principal }} />{nombre}
                  </button>
                ))}
              </div>
              <div className="fila">
                <label>Color principal
                  <input type="color" value={datos.colorPrincipal} onChange={(e) => cambiar({ colorPrincipal: e.target.value })} />
                </label>
                <label>Color de los botones
                  <input type="color" value={datos.colorBotones} onChange={(e) => cambiar({ colorBotones: e.target.value })} />
                </label>
              </div>
            </section>

            <section>
              <h2>Formulario</h2>
              <label className="casilla">
                <input type="checkbox" checked={datos.pedirFoto} onChange={(e) => cambiar({ pedirFoto: e.target.checked })} />Pedir foto
              </label>
              <label className="casilla">
                <input type="checkbox" checked={datos.pedirUbicacion} onChange={(e) => cambiar({ pedirUbicacion: e.target.checked })} />Pedir ubicación
              </label>
              <label>Texto de autorización de datos
                <textarea required rows={6} maxLength={4000} value={datos.textoAutorizacion} onChange={(e) => cambiar({ textoAutorizacion: e.target.value })} />
              </label>
            </section>
          </div>

          <section className="vista" aria-label="Vista previa" style={variablesDeMarca(datos)}>
            <h2>Así lo verán los asistentes</h2>
            <div className="telefono">
              <div className="cabecera-evento">
                <Marca marca={datos} />
                <strong className="nombre-ejemplo">Nombre del evento</strong>
                <span>Fecha, hora y lugar</span>
              </div>
              <div className="cuerpo-evento">
                {['Nombre y apellidos', 'Celular', 'Correo', 'Dirección'].map((campo) => <div key={campo}>{campo}<i /></div>)}
                {datos.pedirFoto && <div>Foto en el momento</div>}
                {datos.pedirUbicacion && <div>Ubicación y hora</div>}
                <div className="boton">Continuar</div>
              </div>
            </div>
          </section>
        </div>
      </form>
    </main>
  );
}
