/**
 * Estructura de la hoja de cálculo. El orden de las columnas es el de la hoja:
 * una columna nueva va siempre al final, y `instalar` la agrega a las hojas ya creadas.
 */
const HOJAS = {
  Eventos: [
    'id', 'codigo', 'nombre', 'tipo', 'lugar', 'direccion', 'inicia', 'termina',
    'latitud', 'longitud', 'radio_m', 'codigo_dictado', 'creado_por', 'creado_en',
    'responsable', 'modo_registro', 'pide_ubicacion', 'pide_foto', 'pide_medio', 'emoji',
  ],
  Asistentes: [
    'id', 'evento_id', 'nombre', 'documento', 'celular', 'correo', 'sexo', 'direccion',
    'latitud', 'longitud', 'precision_m', 'distancia_m', 'ubicacion_estado',
    'hora_dispositivo', 'hora_servidor', 'sin_conexion', 'equipo_id', 'registrado_por', 'mayor_de_edad',
    'autorizacion_version', 'autorizado_en', 'foto_libro', 'medio', 'medio_detalle',
    'actualizado_por', 'actualizado_en',
  ],
  Lideres: [
    'id', 'correo', 'nombre', 'documento', 'celular', 'sector', 'departamento', 'ciudad', 'zona_tipo', 'zona_nombre',
    'activo', 'creado_por', 'creado_en',
  ],
  Personas: [
    'id', 'lider_id', 'nombre', 'documento', 'celular', 'correo', 'sexo', 'direccion',
    'departamento', 'ciudad', 'zona_tipo', 'zona_nombre', 'mayor_de_edad', 'autorizacion_version', 'autorizado_en',
    'creado_en', 'actualizado_en', 'lista_id', 'origen', 'actualizado_por',
  ],
  Listas: ['id', 'lider_id', 'nombre', 'departamento', 'ciudad', 'zona_tipo', 'zona_nombre', 'creado_en', 'codigo', 'cierra'],
  Configuracion: ['clave', 'valor'],
  Administradores: ['correo', 'nombre', 'activo', 'creado_por', 'creado_en', 'permisos', 'equipos'],
  Requisitos: ['id', 'nombre', 'seccion', 'detalle', 'todos', 'meses', 'activo', 'creado_por', 'creado_en'],
  Cargos: ['id', 'nombre', 'detalle', 'requisitos', 'activo', 'creado_por', 'creado_en'],
  Jefes: ['id', 'nombre', 'dependencia', 'activo', 'creado_por', 'creado_en'],
  Personal: [
    'id', 'tipo_documento', 'documento', 'nombres', 'apellidos', 'nacimiento', 'sexo', 'celular', 'correo', 'direccion',
    'departamento', 'ciudad', 'zona_tipo', 'zona_nombre', 'cargo_id', 'jefe_id', 'ingreso', 'estado',
    'nivel_educativo', 'profesion', 'institucion', 'eps', 'arl', 'pension', 'cesantias',
    'emergencia_nombre', 'emergencia_celular', 'notas', 'autorizado_en',
    'creado_por', 'creado_en', 'actualizado_por', 'actualizado_en',
  ],
  Contratos: [
    'id', 'persona_id', 'tipo', 'numero', 'inicia', 'termina', 'horas', 'cargo', 'notas', 'archivo_id', 'archivo_tipo',
    'creado_por', 'creado_en', 'actualizado_por', 'actualizado_en',
  ],
  Soportes: [
    'id', 'persona_id', 'requisito_id', 'nombre', 'seccion', 'entidad', 'expedido', 'vence', 'horas', 'notas',
    'archivo_id', 'archivo_tipo', 'verificado_por', 'verificado_en',
    'creado_por', 'creado_en', 'actualizado_por', 'actualizado_en',
  ],
  Chequeos: ['id', 'persona_id', 'fecha', 'cargo', 'resultado', 'puntos', 'observaciones', 'creado_por', 'creado_en'],
  Vacaciones: ['id', 'persona_id', 'tipo', 'inicia', 'termina', 'regresa', 'dias', 'notas', 'creado_por', 'creado_en'],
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

/** Devuelve las filas con datos como objetos { columna: valor }. */
function leerFilas(nombre) {
  return leerConVacias(nombre).filter((fila) => Object.values(fila).some((valor) => valor !== ''));
}

/** Incluye las filas vacías, para que la posición corresponda al número de fila de la hoja. */
function leerConVacias(nombre) {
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

/** Agrega un objeto como fila. Úsala con el turno de `conBloqueo`: dos escrituras a la vez se pisan. */
function agregarFila(nombre, datos) {
  agregarFilas(nombre, [datos]);
}

function agregarFilas(nombre, lista) {
  if (!lista.length) return;
  let destino = hoja(nombre);
  const ultima = destino.getLastRow();
  const faltan = () => ultima + lista.length - destino.getMaxRows();
  if (faltan() > 0) {
    // getMaxRows recuerda el tamaño que tenía la hoja al abrir el libro. Si otra solicitud
    // la amplió mientras esta esperaba su turno, insertar aquí dejaría un hueco en medio.
    libro = null;
    destino = hoja(nombre);
    if (faltan() > 0) destino.insertRowsAfter(destino.getMaxRows(), faltan() + 500);
  }
  escribirFilas(destino, ultima + 1, HOJAS[nombre], lista);
}

function reemplazarFila(nombre, id, datos) {
  escribirFilas(hoja(nombre), numeroDeFila(nombre, id), HOJAS[nombre], [datos]);
}

function eliminarFila(nombre, id) {
  hoja(nombre).deleteRow(numeroDeFila(nombre, id));
}

/** Todo se guarda como texto para conservar ceros y signos. */
function escribirFilas(destino, numero, columnas, lista) {
  const valores = lista.map((datos) =>
    columnas.map((columna) => celdaSegura(String(datos[columna] == null ? '' : datos[columna])))
  );
  destino.getRange(numero, 1, valores.length, columnas.length).setNumberFormat('@').setValues(valores);
}

/** Escribe de una vez unas columnas seguidas en todas las filas que devolvió `leerConVacias`. */
function escribirColumnas(nombre, columnas, filas) {
  const valores = filas.map((fila) => columnas.map((columna) => celdaSegura(String(fila[columna]))));
  hoja(nombre).getRange(2, HOJAS[nombre].indexOf(columnas[0]) + 1, valores.length, columnas.length).setNumberFormat('@').setValues(valores);
}

function numeroDeFila(nombre, id) {
  const posicion = leerConVacias(nombre).findIndex((fila) => fila.id === id);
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
