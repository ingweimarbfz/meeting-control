/**
 * Estructura de la hoja de cálculo. El orden de las columnas es el de la hoja:
 * una columna nueva va siempre al final, y `instalar` la agrega a las hojas ya creadas.
 */
const HOJAS = {
  Eventos: [
    'id', 'codigo', 'nombre', 'tipo', 'lugar', 'direccion', 'inicia', 'termina',
    'latitud', 'longitud', 'radio_m', 'codigo_dictado', 'creado_por', 'creado_en',
    'responsable', 'modo_registro',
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

let libro;

function hoja(nombre) {
  // Abrir el libro tarda; se hace una sola vez por solicitud.
  libro = libro || SpreadsheetApp.openById(propiedad('HOJA_ID'));
  return libro.getSheetByName(nombre);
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

/** Agrega un objeto como fila. Todo se guarda como texto para conservar ceros y signos. */
function agregarFila(nombre, datos) {
  // El apóstrofo inicial le indica a la hoja que es texto; no queda guardado en la celda.
  // Con appendRow cada registro tarda cerca de la mitad que dando formato y escribiendo aparte.
  hoja(nombre).appendRow(valoresDeFila(HOJAS[nombre], datos).map((valor) => valor && "'" + valor));
}

function reemplazarFila(nombre, id, datos) {
  escribirFila(hoja(nombre), numeroDeFila(nombre, id), HOJAS[nombre], datos);
}

function eliminarFila(nombre, id) {
  hoja(nombre).deleteRow(numeroDeFila(nombre, id));
}

function escribirFila(destino, numero, columnas, datos) {
  destino.getRange(numero, 1, 1, columnas.length).setNumberFormat('@').setValues([valoresDeFila(columnas, datos)]);
}

function valoresDeFila(columnas, datos) {
  return columnas.map((columna) => celdaSegura(String(datos[columna] == null ? '' : datos[columna])));
}

function numeroDeFila(nombre, id) {
  const posicion = leerFilas(nombre).findIndex((fila) => fila.id === id);
  if (!id || posicion < 0) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
  return posicion + 2;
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
