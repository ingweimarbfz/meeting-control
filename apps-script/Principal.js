/**
 * Entrada del servidor. La web envía { accion, datos, token } y recibe
 * { ok: true, datos } o { ok: false, error: { codigo, mensaje } }.
 *
 * Toda acción que no esté marcada como pública o de líder exige un administrador.
 */
const ACCIONES = {
  'configuracion.ver': { publica: true, ejecutar: () => verConfiguracion() },
  'evento.ver': { publica: true, ejecutar: (datos) => verEventoPublico(datos.codigo) },
  'asistencia.registrar': { publica: true, ejecutar: (datos, _admin, token) => registrarAsistencia(datos, token) },
  // Pública porque quien atiende la mesa no es administrador: exigirMesa comprueba su correo.
  'mesa.ver': { publica: true, ejecutar: (_datos, _admin, token) => exigirMesa(token) },
  'lista.ver': { publica: true, ejecutar: (datos) => verListaPublica(datos.codigo) },
  'lista.registrar': { publica: true, ejecutar: (datos) => registrarEnLista(datos) },
  'sesion.ver': { ejecutar: (_datos, admin) => admin },
  'panel.ver': { ejecutar: (datos) => verPanel(datos) },
  'eventos.listar': { ejecutar: () => listarEventos() },
  'eventos.guardar': { ejecutar: (datos, admin) => guardarEvento(datos, admin) },
  'eventos.cerrar': { ejecutar: (datos) => cerrarEvento(datos.id) },
  'asistentes.listar': { ejecutar: (datos) => listarAsistentes(datos.eventoId) },
  'asistentes.foto': { ejecutar: (datos) => verFoto(datos.id) },
  'asistentes.agregar': { ejecutar: (datos, admin) => agregarAsistente(datos, admin) },
  'asistentes.eliminar': { ejecutar: (datos) => eliminarAsistente(datos.id) },
  'administradores.listar': { ejecutar: () => listarAdministradores() },
  'administradores.guardar': { ejecutar: (datos, admin) => guardarAdministrador(datos, admin) },
  'administradores.eliminar': { ejecutar: (datos, admin) => eliminarAdministrador(datos.correo, admin) },
  'administradores.invitar': { ejecutar: (datos) => invitarAdministrador(datos) },
  'lideres.listar': { ejecutar: () => listarLideres() },
  'lideres.guardar': { ejecutar: (datos, admin) => guardarLider(datos, admin) },
  'lideres.eliminar': { ejecutar: (datos) => eliminarLider(datos.id) },
  'lideres.invitar': { ejecutar: (datos) => invitarLider(datos) },
  'lideres.panel': { ejecutar: () => verPanelLideres() },
  'lideres.repetidas': { ejecutar: () => verRepetidas() },
  'avisos.ver': { ejecutar: () => verAvisos() },
  'listados.ver': { ejecutar: () => verListados() },
  'listas.guardar': { ejecutar: (datos) => guardarLista(datos) },
  'listas.eliminar': { ejecutar: (datos) => eliminarLista(datos.id) },
  'personas.guardar': { ejecutar: (datos) => guardarPersona(datos) },
  'personas.eliminar': { ejecutar: (datos) => eliminarPersona(datos.id) },
  // Un líder solo alcanza sus propias listas: siempre se filtra por la fila de quien entró.
  'lider.ver': { deLider: true, ejecutar: (_datos, lider) => verLider(lider) },
  'lider.perfil': { deLider: true, ejecutar: (datos, lider) => guardarPerfil(datos, lider) },
  'lider.panel': { deLider: true, ejecutar: (_datos, lider) => verPanelLideres(lider) },
  'lider.repetidas': { deLider: true, ejecutar: (_datos, lider) => verRepetidas(lider) },
  'lider.avisos': { deLider: true, ejecutar: (_datos, lider) => verAvisos(lider) },
  'lider.listados': { deLider: true, ejecutar: (_datos, lider) => verListados(lider) },
  'lider.guardarLista': { deLider: true, ejecutar: (datos, lider) => guardarLista(datos, lider) },
  'lider.eliminarLista': { deLider: true, ejecutar: (datos, lider) => eliminarLista(datos.id, lider) },
  'lider.guardarPersona': { deLider: true, ejecutar: (datos, lider) => guardarPersona(datos, lider) },
  'lider.eliminarPersona': { deLider: true, ejecutar: (datos, lider) => eliminarPersona(datos.id, lider) },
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
    const usuario = accion.publica === true ? null : (accion.deLider === true ? exigirLider : exigirAdministrador)(solicitud.token);
    return responder({ ok: true, datos: accion.ejecutar(solicitud.datos || {}, usuario, solicitud.token) });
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
