import type { EstadoEvento } from './api';

const ZONA = 'America/Bogota';

function formatear(iso: string, opciones: Intl.DateTimeFormatOptions) {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  return new Intl.DateTimeFormat('es-CO', { ...opciones, timeZone: ZONA }).format(fecha);
}

/** "Sábado, 26 de diciembre, 4:00 p. m." en hora de Colombia. */
export function fechaLarga(iso: string) {
  const texto = formatear(iso, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export const fechaCorta = (iso: string) => formatear(iso, { day: 'numeric', month: 'short', year: 'numeric' });
/** Una fecha AAAA-MM-DD, al mediodía de Colombia para que no cambie de día. */
export const dia = (fecha: string) => (fecha ? fechaCorta(`${fecha}T12:00:00-05:00`) : '');
export const hora = (iso: string) => formatear(iso, { hour: 'numeric', minute: '2-digit' });
export const fechaYHora = (iso: string) => `${fechaCorta(iso)}, ${hora(iso)}`;

/** Convierte entre una fecha y el valor de un campo datetime-local en hora de Colombia (UTC-5, sin horario de verano). */
export const aCampo = (iso: string) => new Date(Date.parse(iso) - 5 * 3600000).toISOString().slice(0, 16);
export const deCampo = (valor: string) => (valor ? `${valor}:00-05:00` : '');

/** El QR de una lista recibe registros hasta su cierre; sin fecha está cerrado. */
export const listaAbierta = ({ cierra }: { cierra: string }) => Date.now() < Date.parse(cierra);

export function estadoAhora(evento: { inicia: string; termina: string }): EstadoEvento {
  if (Date.now() < Date.parse(evento.inicia)) return 'programado';
  return Date.now() < Date.parse(evento.termina) ? 'abierto' : 'cerrado';
}

export interface Grupo {
  etiqueta: string;
  eventos: number;
  asistencias: number;
}

/** Suma eventos y asistencias por semana (de lunes a domingo) o por mes, incluidos los periodos sin eventos. */
export function agrupar(eventos: { inicia: string; asistentes: number }[], por: 'semana' | 'mes', maximo = 12): Grupo[] {
  if (!eventos.length) return [];
  const inicioDe = (ms: number) => {
    const local = new Date(ms - 5 * 3600000);
    const [a, m, d] = [local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()];
    return por === 'mes' ? Date.UTC(a, m, 1) : Date.UTC(a, m, d - ((local.getUTCDay() + 6) % 7));
  };
  const siguiente = (ms: number) => {
    const fecha = new Date(ms);
    return por === 'mes' ? Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1, 1) : ms + 7 * 86400000;
  };
  const inicios = eventos.map((evento) => inicioDe(Date.parse(evento.inicia)));
  const etiqueta = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'UTC', month: 'short', ...(por === 'semana' && { day: 'numeric' }),
  });
  const grupos: Grupo[] = [];
  const ultimo = Math.max(...inicios);
  for (let inicio = Math.min(...inicios); inicio <= ultimo; inicio = siguiente(inicio)) {
    const incluidos = eventos.filter((_evento, i) => inicios[i] === inicio);
    grupos.push({
      etiqueta: etiqueta.format(inicio).replace(' de ', ' '),
      eventos: incluidos.length,
      asistencias: incluidos.reduce((suma, evento) => suma + evento.asistentes, 0),
    });
  }
  return grupos.slice(-maximo);
}
