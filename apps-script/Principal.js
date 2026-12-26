/**
 * Entrada del servidor. La web envía { accion, datos, token } y recibe
 * { ok: true, datos } o { ok: false, error: { codigo, mensaje } }.
 *
 * Toda acción que no esté marcada como pública exige un administrador.
 */
const ACCIONES = {
  'configuracion.ver': { publica: true, ejecutar: () => verConfiguracion() },
  'evento.ver': { publica: true, ejecutar: (datos) => verEventoPublico(datos.codigo) },
  'asistencia.registrar': { publica: true, ejecutar: (datos, _admin, token) => registrarAsistencia(datos, token) },
  // Pública porque quien atiende la mesa no es administrador: exigirMesa comprueba su correo.
  'mesa.ver': { publica: true, ejecutar: (_datos, _admin, token) => exigirMesa(token) },
  'sesion.ver': { ejecutar: (_datos, admin) => admin },
  'panel.ver': { ejecutar: (datos) => verPanel(datos) },
  'eventos.listar': { ejecutar: () => listarEventos() },
  'eventos.guardar': { ejecutar: (datos, admin) => guardarEvento(datos, admin) },
  'eventos.cerrar': { ejecutar: (datos) => cerrarEvento(datos.id) },
  'asistentes.listar': { ejecutar: (datos) => listarAsistentes(datos.eventoId) },
  'asistentes.agregar': { ejecutar: (datos, admin) => agregarAsistente(datos, admin) },
  'asistentes.eliminar': { ejecutar: (datos) => eliminarAsistente(datos.id) },
  'configuracion.completa': { ejecutar: () => leerConfiguracion() },
  'configuracion.guardar': { ejecutar: (datos) => guardarConfiguracion(datos) },
};

function doPost(e) {
  try {
    const solicitud = leerSolicitud(e);
    const accion = Object.prototype.hasOwnProperty.call(ACCIONES, solicitud.accion)
      ? ACCIONES[solicitud.accion]
      : null;
    if (!accion) throw errorApi('accion_desconocida', 'La acción solicitada no existe.');
    const admin = accion.publica === true ? null : exigirAdministrador(solicitud.token);
    return responder({ ok: true, datos: accion.ejecutar(solicitud.datos || {}, admin, solicitud.token) });
  } catch (error) {
    if (error.codigo) {
      return responder({ ok: false, error: { codigo: error.codigo, mensaje: error.message } });
    }
    // El detalle queda en el registro de Apps Script; al navegador no se le revela.
    console.error(error.stack || error);
    return responder({
      ok: false,
      error: { codigo: 'interno', mensaje: 'Algo falló en el servidor. Intenta de nuevo.' },
    });
  }
}

function leerSolicitud(e) {
  try {
    const solicitud = JSON.parse(e.postData.contents);
    if (solicitud && typeof solicitud === 'object') return solicitud;
  } catch (_error) {
    // Cae al error de abajo.
  }
  throw errorApi('solicitud_invalida', 'La solicitud no tiene un formato válido.');
}

function responder(cuerpo) {
  return ContentService.createTextOutput(JSON.stringify(cuerpo)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function errorApi(codigo, mensaje) {
  const error = new Error(mensaje);
  error.codigo = codigo;
  return error;
}
