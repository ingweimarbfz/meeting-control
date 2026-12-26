export interface Configuracion {
  nombre: string;
  correoDatos: string;
  logo: string;
  colorPrincipal: string;
  colorBotones: string;
  textoAutorizacion: string;
  autorizacionVersion: number;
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
  eventos: { id: string; nombre: string; inicia: string; asistentes: number }[];
  asistencias: number;
  personas: number;
  recurrentes: number;
  frecuentes: { nombre: string; eventos: number }[];
  sexos: Record<string, number>;
  manuales: number;
  sinConexion: number;
}

export interface Administrador {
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
  registrar: (registro: Registro) => pedir<{ numero: number; hora: string }>('asistencia.registrar', registro),
  verSesion: (token: string) => pedir<Administrador>('sesion.ver', {}, token),
  verPanel: (desde: string, token: string) => pedir<Panel>('panel.ver', { desde }, token),
  listarEventos: (token: string) => pedir<Evento[]>('eventos.listar', {}, token),
  guardarEvento: (datos: DatosEvento, token: string) => pedir<Evento>('eventos.guardar', datos, token),
  cerrarEvento: (id: string, token: string) => pedir<Evento>('eventos.cerrar', { id }, token),
  listarAsistentes: (eventoId: string, token: string) => pedir<Asistente[]>('asistentes.listar', { eventoId }, token),
  agregarAsistente: (eventoId: string, datos: Persona, token: string) =>
    pedir<{ numero: number }>('asistentes.agregar', { ...datos, eventoId }, token),
  eliminarAsistente: (id: string, token: string) => pedir<{ id: string }>('asistentes.eliminar', { id }, token),
  guardarConfiguracion: (datos: Configuracion, token: string) =>
    pedir<Configuracion>('configuracion.guardar', datos, token),
};
