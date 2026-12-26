/** Estructura de la hoja de cálculo. El orden de las columnas es el de la hoja. */
const HOJAS = {
  Eventos: [
    'id', 'codigo', 'nombre', 'tipo', 'lugar', 'direccion', 'inicia', 'termina',
    'latitud', 'longitud', 'radio_m', 'codigo_dictado', 'estado', 'creado_por', 'creado_en',
  ],
  Asistentes: [
    'id', 'evento_id', 'nombre', 'documento', 'celular', 'correo', 'sexo', 'direccion',
    'latitud', 'longitud', 'precision_m', 'distancia_m', 'ubicacion_estado',
    'hora_dispositivo', 'hora_servidor', 'sin_conexion', 'equipo_id', 'registrado_por', 'mayor_de_edad',
    'autorizacion_version', 'autorizado_en',
  ],
  Configuracion: ['clave', 'valor'],
  Administradores: ['correo', 'nombre', 'activo'],
};

function propiedad(nombre) {
  const valor = PropertiesService.getScriptProperties().getProperty(nombre);
  if (!valor) throw errorApi('sin_instalar', 'Falta configurar el servidor: ' + nombre + '.');
  return valor;
}

function hoja(nombre) {
  return SpreadsheetApp.openById(propiedad('HOJA_ID')).getSheetByName(nombre);
}

/** Devuelve las filas como objetos { columna: valor }. */
function leerFilas(nombre) {
  const [columnas, ...filas] = hoja(nombre).getDataRange().getValues();
  return filas.map((fila) =>
    Object.fromEntries(
      columnas.map((columna, i) => [columna, typeof fila[i] === 'string' ? fila[i].trim() : fila[i]])
    )
  );
}

/**
 * Evita que un texto escrito por una persona se ejecute como fórmula en
 * Hojas de cálculo o en el Excel descargado.
 */
function celdaSegura(valor) {
  return typeof valor === 'string' && /^\s*[=+\-@]/.test(valor) ? ' ' + valor.trim() : valor;
}

function conBloqueo(tarea) {
  const bloqueo = LockService.getScriptLock();
  if (!bloqueo.tryLock(20000)) {
    throw errorApi('ocupado', 'Hay muchas solicitudes en este momento. Intenta de nuevo.');
  }
  try {
    const resultado = tarea();
    SpreadsheetApp.flush();
    return resultado;
  } finally {
    bloqueo.releaseLock();
  }
}
