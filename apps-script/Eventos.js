/** Lo único que un asistente puede ver de un evento: nunca incluye quién se registró. */
function verEventoPublico(codigo) {
  const buscado = String(codigo || '').trim().toUpperCase();
  const evento =
    buscado && leerFilas('Eventos').find((fila) => String(fila.codigo).toUpperCase() === buscado);
  if (!evento) throw errorApi('evento_no_existe', 'No encontramos este evento. Revisa el código QR.');
  return {
    codigo: evento.codigo,
    nombre: evento.nombre,
    lugar: evento.lugar,
    direccion: evento.direccion,
    inicia: evento.inicia,
    termina: evento.termina,
    abierto: evento.estado === 'abierto',
    latitud: evento.latitud === '' ? null : Number(evento.latitud),
    longitud: evento.longitud === '' ? null : Number(evento.longitud),
    radioM: evento.radio_m === '' ? null : Number(evento.radio_m),
  };
}
