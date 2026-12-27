/**
 * Entrada del servidor. La web envía { accion, datos, token } y recibe
 * { ok: true, datos } o { ok: false, error: { codigo, mensaje } }.
 *
 * Toda acción que no esté marcada como pública o de líder exige entrar al panel con permiso para
 * su módulo; `basica` basta con entrar. Los módulos están en Permisos.js.
 */
const ACCIONES = {
  'configuracion.ver': { publica: true, ejecutar: () => verConfiguracion() },
  'evento.ver': { publica: true, ejecutar: (datos) => verEventoPublico(datos.codigo) },
  'asistencia.registrar': { publica: true, ejecutar: (datos, _admin, token) => registrarAsistencia(datos, token) },
  // Pública porque quien atiende la mesa no es administrador: exigirMesa comprueba su correo.
  'mesa.ver': { publica: true, ejecutar: (_datos, _admin, token) => exigirMesa(token) },
  'lista.ver': { publica: true, ejecutar: (datos) => verListaPublica(datos.codigo) },
  'lista.registrar': { publica: true, ejecutar: (datos) => registrarEnLista(datos) },
  'sesion.ver': { basica: true, ejecutar: (_datos, admin) => verSesion(admin) },
  'panel.ver': { modulo: 'dashboard', nivel: 'ver', ejecutar: (datos) => verPanel(datos) },
  'convocatoria.ver': { modulo: 'convocatoria', nivel: 'ver', ejecutar: () => verConvocatoria() },
  'eventos.listar': { modulo: ['eventos', 'asistentes'], nivel: 'ver', ejecutar: () => listarEventos() },
  'eventos.guardar': { modulo: 'eventos', nivel: 'editar', ejecutar: (datos, admin) => guardarEvento(datos, admin) },
  'eventos.cerrar': { modulo: 'eventos', nivel: 'editar', ejecutar: (datos) => cerrarEvento(datos.id) },
  'asistentes.listar': { modulo: 'asistentes', nivel: 'ver', ejecutar: (datos) => listarAsistentes(datos.eventoId) },
  'asistentes.foto': { modulo: 'asistentes', nivel: 'ver', ejecutar: (datos) => verFoto(datos.id) },
  'asistentes.agregar': { modulo: 'asistentes', nivel: 'editar', ejecutar: (datos, admin) => agregarAsistente(datos, admin) },
  'asistentes.editar': { modulo: 'asistentes', nivel: 'editar', ejecutar: (datos, admin) => editarAsistente(datos, admin) },
  'asistentes.eliminar': { modulo: 'asistentes', nivel: 'editar', ejecutar: (datos) => eliminarAsistente(datos.id) },
  // Sin módulo: repartir permisos es solo para quien tiene acceso total.
  'usuarios.modulos': { ejecutar: () => listarModulos() },
  'administradores.listar': { ejecutar: () => listarAdministradores() },
  'administradores.guardar': { ejecutar: (datos, admin) => guardarAdministrador(datos, admin) },
  'administradores.eliminar': { ejecutar: (datos, admin) => eliminarAdministrador(datos.correo, admin) },
  'administradores.invitar': { ejecutar: (datos) => invitarAdministrador(datos) },
  'lideres.listar': { modulo: 'lideres', nivel: 'ver', ejecutar: () => listarLideres() },
  'lideres.sectores': { modulo: 'lideres', nivel: 'ver', ejecutar: () => listaDeSectores(configuracionVigente()) },
  'lideres.guardar': { modulo: 'lideres', nivel: 'editar', ejecutar: (datos, admin) => guardarLider(datos, admin) },
  'lideres.eliminar': { modulo: 'lideres', nivel: 'editar', ejecutar: (datos) => eliminarLider(datos.id) },
  'lideres.invitar': { modulo: 'lideres', nivel: 'editar', ejecutar: (datos) => invitarLider(datos) },
  'lideres.panel': { modulo: 'resumen-lideres', nivel: 'ver', ejecutar: () => verPanelLideres() },
  'lideres.repetidas': { modulo: 'resumen-lideres', nivel: 'ver', ejecutar: () => verRepetidas() },
  'avisos.ver': { modulo: 'resumen-lideres', nivel: 'ver', ejecutar: () => verAvisos() },
  'listados.ver': { modulo: 'listados', nivel: 'ver', ejecutar: () => verListados() },
  'listas.guardar': { modulo: 'listados', nivel: 'editar', ejecutar: (datos) => guardarLista(datos) },
  'listas.eliminar': { modulo: 'listados', nivel: 'editar', ejecutar: (datos) => eliminarLista(datos.id) },
  'personas.guardar': { modulo: 'listados', nivel: 'editar', ejecutar: (datos, admin) => guardarPersona(datos, null, admin) },
  'personas.eliminar': { modulo: 'listados', nivel: 'editar', ejecutar: (datos) => eliminarPersona(datos.id) },
  // `equipos` del usuario limita qué personas alcanza; lo comprueba Personal.js.
  'personal.ver': { modulo: 'personal', nivel: 'ver', ejecutar: (_datos, usuario) => verPersonal(usuario) },
  'personal.resumen': { modulo: 'resumen-personal', nivel: 'ver', ejecutar: (_datos, usuario) => verResumenPersonal(usuario) },
  'personal.avisos': { modulo: ['personal', 'resumen-personal'], nivel: 'ver', ejecutar: (_datos, usuario) => verAvisosPersonal(usuario) },
  'personal.guardar': { modulo: 'personal', nivel: 'editar', ejecutar: (datos, usuario) => guardarTrabajador(datos, usuario) },
  // Sin módulo: borrar una hoja de vida es solo para quien tiene acceso total.
  'personal.eliminar': { ejecutar: (datos) => eliminarTrabajador(datos.id) },
  'contratos.guardar': { modulo: 'personal', nivel: 'editar', ejecutar: (datos, usuario) => guardarContrato(datos, usuario) },
  'contratos.eliminar': { modulo: 'personal', nivel: 'editar', ejecutar: (datos, usuario) => eliminarConArchivo('Contratos', datos, usuario) },
  'contratos.archivo': { modulo: 'personal', nivel: 'ver', ejecutar: (datos, usuario) => verArchivo('Contratos', datos, usuario) },
  'soportes.guardar': { modulo: 'personal', nivel: 'editar', ejecutar: (datos, usuario) => guardarSoporte(datos, usuario) },
  'soportes.eliminar': { modulo: 'personal', nivel: 'editar', ejecutar: (datos, usuario) => eliminarConArchivo('Soportes', datos, usuario) },
  'soportes.verificar': { modulo: 'personal', nivel: 'editar', ejecutar: (datos, usuario) => verificarSoporte(datos, usuario) },
  'soportes.archivo': { modulo: 'personal', nivel: 'ver', ejecutar: (datos, usuario) => verArchivo('Soportes', datos, usuario) },
  'chequeos.guardar': { modulo: 'personal', nivel: 'editar', ejecutar: (datos, usuario) => guardarChequeo(datos, usuario) },
  // Sin módulo: es una constancia, y solo la borra quien tiene acceso total.
  'chequeos.eliminar': { ejecutar: (datos, usuario) => eliminarDePersona('Chequeos', datos, usuario) },
  'vacaciones.calcular': { modulo: 'personal', nivel: 'editar', ejecutar: (datos) => validarVacaciones(datos) },
  'vacaciones.guardar': { modulo: 'personal', nivel: 'editar', ejecutar: (datos, usuario) => guardarVacaciones(datos, usuario) },
  'vacaciones.eliminar': { modulo: 'personal', nivel: 'editar', ejecutar: (datos, usuario) => eliminarDePersona('Vacaciones', datos, usuario) },
  'cargos.ver': { modulo: 'cargos', nivel: 'ver', ejecutar: () => verCargos() },
  'cargos.guardar': { modulo: 'cargos', nivel: 'editar', ejecutar: (datos, usuario) => guardarCargo(datos, usuario) },
  'cargos.eliminar': { modulo: 'cargos', nivel: 'editar', ejecutar: (datos) => eliminarCargo(datos.id) },
  'requisitos.guardar': { modulo: 'cargos', nivel: 'editar', ejecutar: (datos, usuario) => guardarRequisito(datos, usuario) },
  'requisitos.eliminar': { modulo: 'cargos', nivel: 'editar', ejecutar: (datos) => eliminarRequisito(datos.id) },
  'jefes.guardar': { modulo: 'cargos', nivel: 'editar', ejecutar: (datos, usuario) => guardarJefe(datos, usuario) },
  'jefes.eliminar': { modulo: 'cargos', nivel: 'editar', ejecutar: (datos) => eliminarJefe(datos.id) },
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
  'configuracion.completa': { modulo: 'configuracion', nivel: 'ver', ejecutar: () => leerConfiguracion() },
  'configuracion.guardar': { modulo: 'configuracion', nivel: 'editar', ejecutar: (datos) => guardarConfiguracion(datos) },
};

function doPost(e) {
  try {
    const solicitud = leerSolicitud(e);
    const accion = Object.prototype.hasOwnProperty.call(ACCIONES, solicitud.accion)
      ? ACCIONES[solicitud.accion]
      : null;
    if (!accion) throw errorApi('accion_desconocida', 'La acción solicitada no existe.');
    const usuario = accion.publica === true ? null : (accion.deLider === true ? exigirLider : exigirAdministrador)(solicitud.token);
    if (!accion.publica && !accion.deLider) exigirPermiso(usuario, accion);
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
