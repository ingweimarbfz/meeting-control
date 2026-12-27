import { api, ErrorApi, type Registro } from './api';

const PENDIENTES = 'asistencia.pendientes';
const EQUIPO = 'asistencia.equipo';

export interface Pendiente {
  registro: Registro;
  evento: string;
  /** Motivo por el que el servidor lo rechazó; reintentar no lo resuelve. */
  rechazo?: string;
}

function leer<T>(clave: string, inicial: T): T {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? '') as T;
  } catch {
    return inicial;
  }
}

/** Consulta al servidor y, si no hay internet, usa la última respuesta guardada en el celular. */
export async function conCopia<T>(clave: string, consultar: () => Promise<T>): Promise<T> {
  try {
    const datos = await consultar();
    try {
      localStorage.setItem(`asistencia.copia.${clave}`, JSON.stringify(datos));
    } catch {
      // Sin espacio o en modo privado: solo se pierde el uso sin internet.
    }
    return datos;
  } catch (error) {
    const copia = leer<T | null>(`asistencia.copia.${clave}`, null);
    if (copia && esTemporal(error)) return copia;
    throw error;
  }
}

/** Agrupa los registros hechos desde un mismo celular, sin identificar a su dueño. */
export function equipoId() {
  let id = leer<string>(EQUIPO, '');
  if (!id) {
    id = crypto.randomUUID();
    try {
      localStorage.setItem(EQUIPO, JSON.stringify(id));
    } catch {
      // Modo privado: el equipo cambia en cada visita.
    }
  }
  return id;
}

export const esTemporal = (error: unknown) =>
  error instanceof ErrorApi && ['sin_red', 'ocupado', 'interno'].includes(error.codigo);

/** Repite una solicitud cuando muchas personas se registran a la vez. */
export async function conReintentos<T>(solicitar: () => Promise<T>): Promise<T> {
  for (let intento = 1; ; intento++) {
    try {
      return await solicitar();
    } catch (error) {
      if (!esTemporal(error) || !navigator.onLine || intento === 3) throw error;
      await new Promise((listo) => setTimeout(listo, intento * 1500 + Math.random() * 1500));
    }
  }
}

export const verPendientes = () => leer<Pendiente[]>(PENDIENTES, []);

function guardarPendientes(pendientes: Pendiente[]) {
  localStorage.setItem(PENDIENTES, JSON.stringify(pendientes));
}

export function agregarPendiente(pendiente: Pendiente) {
  try {
    guardarPendientes([...verPendientes(), pendiente]);
  } catch {
    throw new Error('Este celular ya no tiene espacio para guardar más registros sin internet. Busca señal y envía los que están pendientes.');
  }
}

export function descartarPendiente(id: string) {
  guardarPendientes(verPendientes().filter((p) => p.registro.id !== id));
}

let envio: Promise<void> | undefined;

/** Envía lo guardado en el celular. Se detiene si la conexión vuelve a fallar. Lo hecho en una mesa necesita su token. */
export function enviarPendientes(token?: string): Promise<void> {
  envio ??= (async () => {
    for (const { registro } of verPendientes().filter((p) => !p.rechazo)) {
      try {
        await api.registrar(registro, token);
        descartarPendiente(registro.id);
      } catch (error) {
        if (esTemporal(error)) return;
        // Espera a que la persona de la mesa vuelva a entrar.
        if ((error as ErrorApi).codigo === 'sesion_invalida') continue;
        guardarPendientes(
          verPendientes().map((p) => (p.registro.id === registro.id ? { ...p, registro: { ...registro, foto: undefined }, rechazo: (error as Error).message } : p)),
        );
      }
    }
  })().finally(() => {
    envio = undefined;
  });
  return envio;
}
