export type ModoRegistro = 'abierto' | 'mesa';

export interface Configuracion {
  nombre: string;
  correoDatos: string;
  logo: string;
  colorPrincipal: string;
  colorBotones: string;
  textoAutorizacion: string;
  /** Lo que acepta cada persona que un líder agrega a su listado. */
  textoListados: string;
  autorizacionVersion: number;
  modoRegistro: ModoRegistro;
  /** 0 es sin límite. */
  maximoPorCelular: number;
}

/** Incluye lo que solo puede ver un administrador. */
export interface ConfiguracionCompleta extends Configuracion {
  correosMesa: string;
  sectores: string;
}

export interface EventoPublico {
  codigo: string;
  nombre: string;
  lugar: string;
  direccion: string;
  inicia: string;
  termina: string;
  estado: EstadoEvento;
  pideCodigo: boolean;
  modo: ModoRegistro;
  maximoPorCelular: number;
}

export type EstadoEvento = 'programado' | 'abierto' | 'cerrado';

export interface DatosEvento {
  id?: string;
  nombre: string;
  tipo: string;
  lugar: string;
  direccion: string;
  inicia: string;
  termina: string;
  latitud: number;
  longitud: number;
  radioM: number;
  codigoDictado: string;
  responsable: string;
  /** Vacío: usa la regla de Configuración. */
  modoRegistro: ModoRegistro | '';
}

export interface Evento extends DatosEvento {
  id: string;
  codigo: string;
  estado: EstadoEvento;
  asistentes: number;
}

export interface Persona {
  nombre: string;
  documento: string;
  celular: string;
  correo: string;
  sexo: string;
  direccion: string;
  mayorDeEdad: boolean;
  autoriza: boolean;
  autorizacionVersion: number;
}

export interface Registro extends Persona {
  id: string;
  codigo: string;
  codigoDictado: string;
  latitud: number;
  longitud: number;
  precision: number;
  capturadoEn: string;
  equipoId: string;
}

export interface Asistente {
  id: string;
  nombre: string;
  documento: string;
  celular: string;
  correo: string;
  sexo: string;
  direccion: string;
  distanciaM: number | null;
  ubicacion: 'en_sitio' | 'manual';
  hora: string;
  sinConexion: boolean;
  equipoId: string;
  registradoPor: string;
}

export interface Panel {
  eventos: EventoPanel[];
  proximos: { id: string; nombre: string; lugar: string; inicia: string }[];
  asistencias: number;
  personas: number;
  recurrentes: number;
  frecuentes: { nombre: string; eventos: number }[];
  sexos: Record<string, number>;
  /** Asistencias por hora (0 a 23) y por día de la semana (0 es domingo). */
  horas: Record<string, number>;
  dias: Record<string, number>;
  conCelular: number;
  conCorreo: number;
  manuales: number;
  enMesa: number;
  sinConexion: number;
  /** El periodo anterior de igual duración; null si se ve toda la historia. */
  anterior: { eventos: number; asistencias: number; personas: number } | null;
}

export interface EventoPanel {
  id: string;
  nombre: string;
  tipo: string;
  responsable: string;
  inicia: string;
  estado: EstadoEvento;
  asistentes: number;
  /** Personas para las que este fue su primer evento. */
  nuevos: number;
}

export interface Recibo {
  numero: number;
  hora: string;
  /** Registros que le quedan a este celular; null si no hay límite. */
  restantes: number | null;
}

export interface Territorio {
  departamento: string;
  ciudad: string;
  zonaTipo: string;
  zonaNombre: string;
}

export interface DatosLider extends Territorio {
  nombre: string;
  documento: string;
  celular: string;
  sector: string;
}

export interface Lider extends DatosLider {
  id: string;
  /** Entra con su correo de Google o con un usuario y contraseña; el otro queda vacío. */
  correo: string;
  usuario: string;
  activo: boolean;
  /** Ya tiene todos sus datos y puede agregar personas. */
  completo: boolean;
  personas: number;
}

export interface PerfilLider extends Omit<Lider, 'personas'> {
  /** Vacío: el líder escribe su sector. */
  sectores: string[];
}

/** Una persona del listado de un líder. */
export interface Integrante extends Omit<Persona, 'mayorDeEdad' | 'autoriza' | 'autorizacionVersion'>, Territorio {
  id: string;
  liderId: string;
  lider: string;
  sector: string;
  creadoEn: string;
}

export type DatosIntegrante = Persona & Territorio & { id?: string };

export interface ResumenLideres {
  lideres: { id: string; nombre: string; sector: string; ciudad: string; activo: boolean; completo: boolean; personas: number }[];
  /** Filas en los listados; una persona repetida cuenta una vez por líder. */
  registros: number;
  personas: number;
  repetidas: number;
  asistieron: number;
  altas: { dia: string; personas: number }[];
  sectores: Record<string, number>;
  departamentos: Record<string, number>;
  ciudades: Record<string, number>;
  zonas: Record<string, number>;
  sexos: Record<string, number>;
  conCelular: number;
  conCorreo: number;
  sinContacto: number;
}

/** Lo que se guarda para que alguien pueda entrar. `clave` ya va derivada; vacía no la cambia. */
export interface DatosAcceso {
  id?: string;
  nombre: string;
  correo: string;
  usuario: string;
  clave: string;
  activo: boolean;
}

export interface CuentaAdministrador {
  id: string;
  nombre: string;
  correo: string;
  usuario: string;
  activo: boolean;
  /** Dueño de la hoja de datos: su acceso no se puede quitar. */
  propietario: boolean;
}

export interface Administrador {
  /** Su correo o, si entra con contraseña, su usuario. */
  correo: string;
  nombre: string;
}

export class ErrorApi extends Error {
  constructor(public codigo: string, mensaje: string) {
    super(mensaje);
  }
}

const URL_API: string = import.meta.env.VITE_API_URL ?? '';

async function pedir<T>(accion: string, datos: unknown = {}, token?: string): Promise<T> {
  if (!URL_API) throw new ErrorApi('sin_conectar', 'Falta conectar el servidor de Google.');
  let respuesta;
  try {
    // Un cuerpo de texto evita la consulta previa CORS, que Apps Script no responde.
    const r = await fetch(URL_API, { method: 'POST', body: JSON.stringify({ accion, datos, token }) });
    respuesta = await r.json();
  } catch {
    throw new ErrorApi('sin_red', 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.');
  }
  if (!respuesta.ok) throw new ErrorApi(respuesta.error.codigo, respuesta.error.mensaje);
  return respuesta.datos;
}

export const api = {
  verConfiguracion: () => pedir<Configuracion>('configuracion.ver'),
  verEvento: (codigo: string) => pedir<EventoPublico>('evento.ver', { codigo }),
  registrar: (registro: Registro, token?: string) => pedir<Recibo>('asistencia.registrar', registro, token),
  verMesa: (token: string) => pedir<Administrador>('mesa.ver', {}, token),
  // Las claves llegan derivadas con `derivarClave`: la contraseña no sale del navegador.
  entrar: (usuario: string, clave: string) => pedir<{ token?: string; temporal?: true }>('sesion.entrar', { usuario, clave }),
  cambiarClave: (usuario: string, clave: string, nueva: string) => pedir<{ token: string }>('sesion.cambiarClave', { usuario, clave, nueva }),
  listarAdministradores: (token: string) => pedir<CuentaAdministrador[]>('administradores.listar', {}, token),
  guardarAdministrador: (datos: DatosAcceso, token: string) => pedir<CuentaAdministrador>('administradores.guardar', datos, token),
  eliminarAdministrador: (id: string, token: string) => pedir<{ id: string }>('administradores.eliminar', { id }, token),
  verSesion: (token: string) => pedir<Administrador>('sesion.ver', {}, token),
  verPanel: (desde: string, token: string) => pedir<Panel>('panel.ver', { desde }, token),
  listarEventos: (token: string) => pedir<Evento[]>('eventos.listar', {}, token),
  guardarEvento: (datos: DatosEvento, token: string) => pedir<Evento>('eventos.guardar', datos, token),
  cerrarEvento: (id: string, token: string) => pedir<Evento>('eventos.cerrar', { id }, token),
  listarAsistentes: (eventoId: string, token: string) => pedir<Asistente[]>('asistentes.listar', { eventoId }, token),
  agregarAsistente: (eventoId: string, datos: Persona, token: string) =>
    pedir<{ numero: number }>('asistentes.agregar', { ...datos, eventoId }, token),
  eliminarAsistente: (id: string, token: string) => pedir<{ id: string }>('asistentes.eliminar', { id }, token),
  listarLideres: (token: string) => pedir<Lider[]>('lideres.listar', {}, token),
  guardarLider: (datos: DatosLider & DatosAcceso, token: string) => pedir<Lider>('lideres.guardar', datos, token),
  eliminarLider: (id: string, token: string) => pedir<{ id: string }>('lideres.eliminar', { id }, token),
  verLider: (token: string) => pedir<PerfilLider>('lider.ver', {}, token),
  guardarPerfil: (datos: DatosLider, token: string) => pedir<PerfilLider>('lider.perfil', datos, token),
  // `propio` usa las acciones del líder, que solo alcanzan su listado.
  verResumenLideres: (propio: boolean, token: string) => pedir<ResumenLideres>(propio ? 'lider.panel' : 'lideres.panel', {}, token),
  listarPersonas: (propio: boolean, token: string) => pedir<Integrante[]>(propio ? 'lider.personas' : 'personas.listar', {}, token),
  guardarPersona: (propio: boolean, datos: DatosIntegrante, token: string) =>
    pedir<Integrante>(propio ? 'lider.guardarPersona' : 'personas.guardar', datos, token),
  eliminarPersona: (propio: boolean, id: string, token: string) =>
    pedir<{ id: string }>(propio ? 'lider.eliminarPersona' : 'personas.eliminar', { id }, token),
  verConfiguracionCompleta: (token: string) => pedir<ConfiguracionCompleta>('configuracion.completa', {}, token),
  guardarConfiguracion: (datos: ConfiguracionCompleta, token: string) =>
    pedir<ConfiguracionCompleta>('configuracion.guardar', datos, token),
};
