import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { MdBadge, MdBusiness, MdDescription, MdEdit, MdHowToReg, MdPalette, MdPhotoCamera, MdUpload, MdWork } from 'react-icons/md';
import { api, type Configuracion as DatosMarca, type ConfiguracionCompleta as Datos } from '../api';
import { prepararLogo } from '../logo';
import { variablesDeMarca } from '../marca';
import type { Acceso } from './Marco';
import { LogoInicial, Marca } from './Marca';

const PALETAS = [
  ['Índigo y fucsia', '#4F46E5', '#DB2777'],
  ['Violeta y naranja', '#7C3AED', '#C2410C'],
  ['Azul y violeta', '#2563EB', '#7C3AED'],
  ['Coral y azul noche', '#E11D48', '#1F2A44'],
  ['Verde y azul', '#15803D', '#2563EB'],
  ['Azul noche y ámbar', '#1F2A44', '#F59E0B'],
] as const;

interface Props {
  acceso: Acceso;
  alGuardar: (marca: DatosMarca) => void;
}

export function Configuracion({ acceso, alGuardar }: Props) {
  const [datos, setDatos] = useState<Datos>();
  const [error, setError] = useState('');
  useEffect(() => {
    api.verConfiguracionCompleta(acceso.token).then(setDatos, (e) => setError(acceso.fallo(e)));
  }, []);

  if (datos) return <Formulario inicial={datos} acceso={acceso} alGuardar={alGuardar} />;
  return <main><h1>Configuración</h1><p className={error ? 'aviso error' : 'cargando'} role="status">{error || 'Cargando configuración…'}</p></main>;
}

function Formulario({ inicial, acceso, alGuardar }: Props & { inicial: Datos }) {
  const [datos, setDatos] = useState(inicial);
  const [varios, setVarios] = useState(inicial.maximoPorCelular !== 1);
  const [guardando, setGuardando] = useState(false);

  const cambiar = (cambio: Partial<Datos>) => {
    setDatos((actual) => ({ ...actual, ...cambio }));
  };

  const elegirLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    try {
      cambiar({ logo: await prepararLogo(archivo) });
    } catch (error) {
      acceso.avisar((error as Error).message, true);
    }
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const guardada = await api.guardarConfiguracion(datos, acceso.token);
      setDatos(guardada);
      alGuardar(guardada);
      acceso.avisar('Cambios guardados.');
    } catch (error) {
      acceso.avisar(acceso.fallo(error), true);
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
            <p>{acceso.editar ? 'Los cambios se aplican al formulario de los asistentes, al panel y a las gráficas.' : 'Tu cuenta solo puede ver la configuración.'}</p>
          </div>
          {acceso.editar && <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>}
        </div>

        <div className="columnas">
          <fieldset className="secciones" disabled={!acceso.editar}>
            <section>
              <h2><MdBusiness />Organización</h2>
              <label>Nombre visible
                <input required maxLength={80} value={datos.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
              </label>
              <label>Lema o descripción corta
                <input maxLength={70} placeholder="Opcional" value={datos.lema ?? ''} onChange={(e) => cambiar({ lema: e.target.value })} />
                <small>Hasta 70 caracteres. Aparece debajo del nombre en el sitio, el afiche del QR y los correos.</small>
              </label>
              <label>Correo para solicitudes de datos
                <input type="email" required maxLength={120} value={datos.correoDatos} onChange={(e) => cambiar({ correoDatos: e.target.value })} />
              </label>
              <label className="interruptor">
                <input type="checkbox" role="switch" checked={datos.mostrarContacto} onChange={(e) => cambiar({ mostrarContacto: e.target.checked })} />
                <span><strong>Mostrar el mensaje final</strong><small>«Para consultar, corregir o eliminar tus datos escribe a…», al terminar el formulario de registro.</small></span>
              </label>
              {!datos.mostrarContacto && <p className="aviso-ojo">Las personas ya no verán a qué correo escribir. Si lo ocultas, incluye ese correo en los textos de autorización, porque tienen derecho a pedir que se corrijan o borren sus datos.</p>}
              <div className="fila">
                <div className="muestra-logo">{datos.logo ? <img src={datos.logo} alt="Logo actual" /> : <LogoInicial />}</div>
                <label className="boton-claro">
                  <MdUpload />Subir logo
                  <input className="oculto" type="file" accept="image/png,image/jpeg,image/webp" onChange={elegirLogo} />
                </label>
                {datos.logo && <button type="button" className="boton-claro" onClick={() => cambiar({ logo: '' })}>Quitar</button>}
              </div>
              {!datos.logo && <p className="nota">Mientras no subas un logo se usa el de Meeting Control, con los colores que elijas.</p>}
            </section>

            <section>
              <h2><MdBadge />Líderes</h2>
              <label>Sectores que puede elegir un líder
                <textarea rows={3} maxLength={2000} placeholder="Comercio, Salud, Educación" value={datos.sectores} onChange={(e) => cambiar({ sectores: e.target.value })} />
                <small>Sepáralos con comas. Si lo dejas vacío, cada líder escribe el suyo.</small>
              </label>
              <label>Autorización de las personas que agrega un líder
                <textarea required rows={4} maxLength={4000} value={datos.textoListados} onChange={(e) => cambiar({ textoListados: e.target.value })} />
                <small>Debe decir para qué se usarán los datos. El líder la lee a cada persona antes de agregarla.</small>
              </label>
            </section>

            <section>
              <h2><MdWork />Talento Humano</h2>
              <label className="interruptor">
                <input type="checkbox" role="switch" checked={datos.correoPersonal ?? true} onChange={(e) => cambiar({ correoPersonal: e.target.checked })} />
                <span><strong>Correo semanal de pendientes</strong><small>Los lunes, contratos, soportes, requisitos, listas de chequeo y vacaciones por resolver. Llega a quienes pueden ver las hojas de vida, solo con lo de sus equipos. Si no hay pendientes no se envía.</small></span>
              </label>
            </section>

            <section>
              <h2><MdPhotoCamera />Qué se puede pedir al registrarse</h2>
              <label className="interruptor">
                <input type="checkbox" role="switch" checked={datos.usarUbicacion} onChange={(e) => cambiar({ usarUbicacion: e.target.checked })} />
                <span><strong>Ubicación (coordenadas)</strong><small>Comprueba que la persona esté en el lugar del evento.</small></span>
              </label>
              <label className="interruptor">
                <input type="checkbox" role="switch" checked={datos.usarFoto} onChange={(e) => cambiar({ usarFoto: e.target.checked })} />
                <span><strong>Fotografía</strong><small>Solo la ve quien tenga permiso en Asistentes.</small></span>
              </label>
              <p className="nota">Lo que esté encendido aparece como opción en cada evento. Lo que apagues deja de pedirse en los registros nuevos de todos los eventos y no aparece en su formulario. Las fotografías y ubicaciones ya guardadas no se borran: las sigues viendo en Asistentes.</p>
              <label>Opciones de «¿Cómo te enteraste de la convocatoria?»
                <textarea rows={3} maxLength={2000} value={datos.mediosConvocatoria} onChange={(e) => cambiar({ mediosConvocatoria: e.target.value })} />
                <small>Sepáralas con comas. Al final siempre están «Un líder», que pide su nombre, y «Otro». La pregunta se activa en cada evento.</small>
              </label>
            </section>

            <section>
              <h2><MdEdit />Edición de datos personales</h2>
              <label className="interruptor">
                <input type="checkbox" role="switch" checked={datos.editarAsistentes} onChange={(e) => cambiar({ editarAsistentes: e.target.checked })} />
                <span><strong>Editar datos de los asistentes</strong><small>Nombre, documento, sexo, celular, correo, dirección y cómo se enteró. La hora, la ubicación y la fotografía no se pueden cambiar.</small></span>
              </label>
              <label className="interruptor">
                <input type="checkbox" role="switch" checked={datos.editarPersonas} onChange={(e) => cambiar({ editarPersonas: e.target.checked })} />
                <span><strong>Editar datos de las personas de las listas</strong><small>Para corregir desde Listados a las personas de cualquier líder.</small></span>
              </label>
              <p className="nota">Podrán editar los administradores y los usuarios con «Ver y editar» en Asistentes o en Listados. Cada cambio guarda quién lo hizo y cuándo. Un líder siempre puede corregir sus propias listas.</p>
            </section>

            <section>
              <h2><MdHowToReg />Quién hace el registro</h2>
              <div className="opciones" role="radiogroup" aria-label="Quién hace el registro">
                <label className="opcion">
                  <input type="radio" name="modo" checked={datos.modoRegistro === 'abierto'} onChange={() => cambiar({ modoRegistro: 'abierto' })} />
                  <span><strong>Cada persona, desde un celular</strong><small>Quien escanea el QR se registra.</small></span>
                </label>
                <label className="opcion">
                  <input type="radio" name="modo" checked={datos.modoRegistro === 'mesa'} onChange={() => cambiar({ modoRegistro: 'mesa' })} />
                  <span><strong>Una mesa de registro</strong><small>Solo el correo autorizado registra a los asistentes, uno por uno.</small></span>
                </label>
              </div>
              <label>Correo de la mesa de registro
                <input
                  required={datos.modoRegistro === 'mesa'}
                  maxLength={1000}
                  placeholder="mesa@gmail.com"
                  value={datos.correosMesa}
                  onChange={(e) => cambiar({ correosMesa: e.target.value })}
                />
                <small>Debe ser una cuenta de Google. Quien entre con ella podrá registrar, pero no ver la lista ni el panel. Si son varias mesas, separa los correos con comas.</small>
              </label>
              <fieldset disabled={datos.modoRegistro === 'mesa'}>
                <label className="interruptor">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={varios}
                    onChange={(e) => { setVarios(e.target.checked); cambiar({ maximoPorCelular: e.target.checked ? 0 : 1 }); }}
                  />
                  <span><strong>Un celular puede registrar a varias personas</strong><small>Útil cuando algunos asistentes no tienen celular.</small></span>
                </label>
                {varios && (
                  <label>Máximo de registros por celular en cada evento
                    <input
                      type="number"
                      min={2}
                      max={500}
                      placeholder="Sin límite"
                      value={datos.maximoPorCelular || ''}
                      onChange={(e) => cambiar({ maximoPorCelular: e.target.valueAsNumber || 0 })}
                    />
                    <small>Déjalo vacío para no poner límite. El conteo es por navegador: alguien podría evitarlo borrando los datos del suyo.</small>
                  </label>
                )}
              </fieldset>
              <p className="nota">Al crear un evento puedes elegir otra forma de registro solo para esa reunión.</p>
            </section>

            <section>
              <h2><MdPalette />Colores</h2>
              <div className="paletas">
                {PALETAS.map(([nombre, principal, botones]) => (
                  <button
                    key={nombre}
                    type="button"
                    className="paleta"
                    aria-pressed={datos.colorPrincipal === principal && datos.colorBotones === botones}
                    onClick={() => cambiar({ colorPrincipal: principal, colorBotones: botones })}
                  >
                    <span><i style={{ background: principal }} /><i style={{ background: botones }} /></span>{nombre}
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
              <h2><MdDescription />Autorización</h2>
              <label>Texto de autorización de datos
                <textarea required rows={6} maxLength={4000} value={datos.textoAutorizacion} onChange={(e) => cambiar({ textoAutorizacion: e.target.value })} />
              </label>
            </section>
          </fieldset>

          <section className="vista" aria-label="Vista previa" style={variablesDeMarca(datos)}>
            <h2>Así lo verán los asistentes</h2>
            <div className="telefono">
              <div className="cabecera-evento">
                <Marca marca={datos} />
                <strong className="nombre-ejemplo">Nombre del evento</strong>
                <span>Fecha, hora y lugar</span>
              </div>
              <div className="cuerpo-evento">
                {['Nombre y apellidos', 'Número de documento', 'Celular', 'Correo'].map((campo) => <div key={campo}>{campo}<i /></div>)}
                <div>Ubicación y hora</div>
                <div className="boton">Continuar</div>
                {datos.mostrarContacto && <small>Para consultar, corregir o eliminar tus datos escribe a {datos.correoDatos}.</small>}
              </div>
            </div>
          </section>
        </div>
      </form>
    </main>
  );
}
