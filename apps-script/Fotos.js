/**
 * Las fotografías van en libros aparte, en el Drive de la misma cuenta, para que la hoja
 * de datos siga liviana. Cada fila es [id del asistente, foto]; `foto_libro` dice en cuál está.
 */
const FOTOS_POR_LIBRO = 500;
// Una celda admite 50.000 caracteres.
const LARGO_MAXIMO_FOTO = 45000;

/** Qué se pide al registrarse. Lo apagado en Configuración no se pide en ningún evento. */
function loQuePide(evento) {
  const { usarUbicacion, usarFoto } = configuracionVigente();
  return {
    // Los eventos creados antes de esta opción siempre pidieron ubicación y nunca fotografía.
    ubicacion: usarUbicacion && evento.pide_ubicacion !== 'no',
    foto: usarFoto && evento.pide_foto === 'si',
  };
}

function validarFoto(foto) {
  if (!foto) throw errorApi('sin_foto', 'Falta la fotografía. Tómala e intenta de nuevo; si no ves la opción, recarga la página.');
  if (typeof foto !== 'string' || foto.length > LARGO_MAXIMO_FOTO || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(foto)) {
    throw errorApi('datos_invalidos', 'No pudimos leer la fotografía. Tómala de nuevo.');
  }
  return foto;
}

/** Necesita el turno. Guarda la propiedad `foto` de cada fila y anota en ella el libro. */
function guardarFotos(filas) {
  if (!filas.length) return;
  const libroFotos = libroDeFotos();
  const destino = libroFotos.getSheets()[0];
  destino.getRange(destino.getLastRow() + 1, 1, filas.length, 2).setNumberFormat('@').setValues(filas.map((fila) => [fila.id, fila.foto]));
  filas.forEach((fila) => { fila.foto_libro = libroFotos.getId(); });
}

function libroDeFotos() {
  const propiedades = PropertiesService.getScriptProperties();
  const id = propiedades.getProperty('FOTOS_ID');
  try {
    const actual = id && SpreadsheetApp.openById(id);
    if (actual && actual.getSheets()[0].getLastRow() < FOTOS_POR_LIBRO) return actual;
  } catch (error) {
    // Alguien borró el libro: el registro de asistencia no puede detenerse por eso.
    console.error(error);
  }
  const nuevo = SpreadsheetApp.create('Asistencia a eventos: fotografías');
  propiedades.setProperty('FOTOS_ID', nuevo.getId());
  return nuevo;
}

function verFoto(asistenteId) {
  const asistente = leerFilas('Asistentes').find((fila) => fila.id === asistenteId);
  if (!asistente || !asistente.foto_libro) throw errorApi('no_existe', 'Esta persona no tiene fotografía.');
  const { hojaFotos, numero } = buscarFoto(asistente);
  if (!numero) throw errorApi('no_existe', 'No encontramos la fotografía. Puede que alguien la haya borrado del Drive.');
  return { foto: hojaFotos.getRange(numero, 2, 1, 1).getValues()[0][0] };
}

/** Necesita el turno. */
function eliminarFoto(asistente) {
  if (!asistente || !asistente.foto_libro) return;
  const { hojaFotos, numero } = buscarFoto(asistente);
  if (numero) hojaFotos.deleteRow(numero);
}

function buscarFoto(asistente) {
  let hojaFotos;
  try {
    hojaFotos = SpreadsheetApp.openById(asistente.foto_libro).getSheets()[0];
  } catch (error) {
    console.error(error);
    return { numero: 0 };
  }
  const ultima = hojaFotos.getLastRow();
  // Solo se lee la columna de los id: las fotos de todos pesan demasiado.
  const ids = ultima ? hojaFotos.getRange(1, 1, ultima, 1).getValues() : [];
  return { hojaFotos, numero: ids.findIndex(([id]) => id === asistente.id) + 1 };
}
