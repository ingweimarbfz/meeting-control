const ZONA = 'America/Bogota';

/** "sábado, 26 de diciembre, 4:00 p. m." en hora de Colombia. */
export function fechaLarga(iso: string) {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  const texto = new Intl.DateTimeFormat('es-CO', {
    weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: ZONA,
  }).format(fecha);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
