/**
 * Contratos y soportes en una carpeta privada del Drive de la cuenta dueña. El permiso `drive.file`
 * solo alcanza los archivos que crea esta aplicación, no el resto del Drive.
 */
const NOMBRE_CARPETA = 'Talento Humano: contratos y soportes';
const MEGAS_MAXIMAS = 5;
// Cada formato con el comienzo de su contenido en base64.
const FORMATOS = {
  'application/pdf': { extension: 'pdf', inicio: 'JVBERi' },
  'image/jpeg': { extension: 'jpg', inicio: '/9j/' },
  'image/png': { extension: 'png', inicio: 'iVBORw0KGgo' },
};

/** `archivo` llega como { tipo, contenido }, con el contenido en base64. */
function validarArchivo(archivo) {
  const formato = Object.prototype.hasOwnProperty.call(FORMATOS, archivo.tipo) && FORMATOS[archivo.tipo];
  const contenido = archivo.contenido;
  if (!formato || typeof contenido !== 'string' || !contenido.startsWith(formato.inicio)) {
    throw errorApi('datos_invalidos', 'El archivo debe ser un PDF o una imagen JPG o PNG.');
  }
  if (contenido.length > Math.ceil(MEGAS_MAXIMAS * 1024 * 1024 / 3) * 4) {
    throw errorApi('datos_invalidos', 'El archivo pesa más de ' + MEGAS_MAXIMAS + ' MB. Redúcelo e intenta de nuevo.');
  }
  try {
    return { tipo: archivo.tipo, extension: formato.extension, bytes: Utilities.base64Decode(contenido) };
  } catch (_error) {
    throw errorApi('datos_invalidos', 'No pudimos leer el archivo. Elígelo de nuevo.');
  }
}

/** Tarda unos segundos: llámala sin el turno de `conBloqueo`. Devuelve el id en Drive. */
function subirArchivo({ tipo, extension, bytes }, nombre) {
  const completo = nombre.replace(/[\\/:*?"<>|]/g, ' ') + '.' + extension;
  return Drive.Files.create(
    { name: completo, mimeType: tipo, parents: [carpetaDeArchivos()] },
    Utilities.newBlob(bytes, tipo, completo),
    { fields: 'id' }
  ).id;
}

function carpetaDeArchivos() {
  const propiedades = PropertiesService.getScriptProperties();
  const id = propiedades.getProperty('ARCHIVOS_ID');
  try {
    if (id && !Drive.Files.get(id, { fields: 'trashed' }).trashed) return id;
  } catch (error) {
    // Alguien borró la carpeta: se crea otra.
    console.error(error);
  }
  const nueva = Drive.Files.create({ name: NOMBRE_CARPETA, mimeType: 'application/vnd.google-apps.folder' }, null, { fields: 'id' }).id;
  propiedades.setProperty('ARCHIVOS_ID', nueva);
  return nueva;
}

function descargarArchivo(id, tipo) {
  const respuesta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    muteHttpExceptions: true,
  });
  if (respuesta.getResponseCode() === 404) throw errorApi('no_existe', 'No encontramos el archivo. Puede que alguien lo haya borrado del Drive.');
  if (respuesta.getResponseCode() !== 200) throw new Error('Drive respondió ' + respuesta.getResponseCode() + ' al leer un archivo.');
  return { tipo, contenido: Utilities.base64Encode(respuesta.getContent()) };
}

/** Va a la papelera de Drive, donde se puede recuperar durante 30 días. */
function descartarArchivo(id) {
  if (!id) return;
  try {
    Drive.Files.update({ trashed: true }, id);
  } catch (error) {
    // El registro ya cambió: un archivo suelto en el Drive no debe detener la respuesta.
    console.error(error);
  }
}
