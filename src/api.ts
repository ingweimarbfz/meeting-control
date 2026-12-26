export interface Configuracion {
  nombre: string;
  correoDatos: string;
  logo: string;
  colorPrincipal: string;
  colorBotones: string;
  pedirFoto: boolean;
  pedirUbicacion: boolean;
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
  abierto: boolean;
  latitud: number | null;
  longitud: number | null;
  radioM: number | null;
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
  verSesion: (token: string) => pedir<Administrador>('sesion.ver', {}, token),
  guardarConfiguracion: (datos: Configuracion, token: string) =>
    pedir<Configuracion>('configuracion.guardar', datos, token),
};
