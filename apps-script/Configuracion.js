/** Marca, textos y reglas del registro. Lo que está en CLAVES_PRIVADAS solo lo ve un administrador. */
const CONFIGURACION_INICIAL = {
  nombre: 'Tu organización',
  // Frase corta que acompaña al nombre. Vacía: no se muestra.
  lema: '',
  correoDatos: '',
  logo: '',
  colorPrincipal: '#4F46E5',
  colorBotones: '#DB2777',
  textoAutorizacion:
    'Autorizo el uso de mis datos y mi ubicación para registrar mi asistencia a este evento. ' +
    'Puedo consultar, corregir o eliminar mis datos escribiendo al correo de contacto.',
  // Lo que acepta cada persona que un líder agrega a su listado.
  textoListados:
    'Autorizo que mis datos de contacto se guarden en el listado de mi líder para recibir información de la organización. ' +
    'Puedo consultar, corregir o eliminar mis datos escribiendo al correo de contacto.',
  autorizacionVersion: 1,
  // El mensaje al final del registro que dice a qué correo escribir por los datos.
  mostrarContacto: true,
  // Lo que se puede pedir al registrarse. Cada evento elige entre lo que esté encendido.
  usarUbicacion: true,
  usarFoto: true,
  // Opciones de «¿Cómo te enteraste de la convocatoria?». Convocatoria.js agrega «Un líder» y «Otro».
  mediosConvocatoria: 'Redes sociales, WhatsApp, Un amigo o familiar, Medios de comunicación, Volante o afiche, Llamada telefónica',
  // 'abierto': cada quien se registra. 'mesa': solo registran los correos autorizados.
  modoRegistro: 'abierto',
  // Registros que puede hacer un mismo celular en cada evento. 0 es sin límite.
  maximoPorCelular: 0,
  correosMesa: '',
  // Si desde el panel se pueden corregir los datos de asistentes y los de las listas de los líderes.
  // Un líder siempre puede corregir sus propias listas.
  editarAsistentes: false,
  editarPersonas: true,
  // Sectores que puede elegir un líder. Vacío: cada líder escribe el suyo.
  sectores: '',
  // Resumen semanal de contratos y soportes por vencer, para quienes ven las hojas de vida.
  correoPersonal: true,
};
const CLAVES_PRIVADAS = ['correosMesa', 'sectores', 'correoPersonal'];
// Cambia el número al agregar claves: la versión publicada antes pudo dejar una copia sin ellas.
const CACHE_CONFIGURACION = 'configuracion_6';
// Una celda admite 50.000 caracteres.
const LARGO_MAXIMO_LOGO = 45000;

function verConfiguracion() {
  const publica = Object.assign({}, configuracionVigente());
  CLAVES_PRIVADAS.forEach((clave) => delete publica[clave]);
  return publica;
}

function configuracionVigente() {
  const cache = CacheService.getScriptCache();
  const guardada = cache.get(CACHE_CONFIGURACION);
  if (guardada) return JSON.parse(guardada);
  const configuracion = leerConfiguracion();
  cache.put(CACHE_CONFIGURACION, JSON.stringify(configuracion), 300);
  return configuracion;
}

function leerConfiguracion() {
  const configuracion = Object.assign({}, CONFIGURACION_INICIAL);
  leerFilas('Configuracion').forEach(({ clave, valor }) => {
    if (!Object.prototype.hasOwnProperty.call(CONFIGURACION_INICIAL, clave)) return;
    const inicial = CONFIGURACION_INICIAL[clave];
    if (typeof inicial === 'number') configuracion[clave] = Number(valor);
    else if (typeof inicial === 'boolean') configuracion[clave] = String(valor).toLowerCase() !== 'false';
    else configuracion[clave] = String(valor);
  });
  return configuracion;
}

function guardarConfiguracion(datos) {
  const nueva = validarConfiguracion(datos);
  return conBloqueo(() => {
    const actual = leerConfiguracion();
    // Cada registro guardará qué versión del texto aceptó la persona.
    nueva.autorizacionVersion =
      actual.autorizacionVersion + (['textoAutorizacion', 'textoListados'].every((clave) => nueva[clave] === actual[clave]) ? 0 : 1);
    const filas = Object.keys(CONFIGURACION_INICIAL).map((clave) => [clave, celdaSegura(String(nueva[clave]))]);
    hoja('Configuracion').getRange(2, 1, filas.length, 2).setValues(filas);
    CacheService.getScriptCache().remove(CACHE_CONFIGURACION);
    return nueva;
  });
}

function validarConfiguracion(datos) {
  const texto = (clave, maximo) => String(datos[clave] == null ? '' : datos[clave]).trim().slice(0, maximo);
  const invalida = (mensaje) => errorApi('datos_invalidos', mensaje);
  const separados = (clave, largo) =>
    [...new Set(texto(clave, 2000).split(/[\n,;]+/).map((uno) => uno.trim().slice(0, largo)).filter(Boolean))];
  const configuracion = {
    nombre: texto('nombre', 80),
    lema: texto('lema', 70),
    correoDatos: texto('correoDatos', 120),
    logo: String(datos.logo || ''),
    colorPrincipal: texto('colorPrincipal', 7),
    colorBotones: texto('colorBotones', 7),
    textoAutorizacion: texto('textoAutorizacion', 4000),
    // Una web anterior no envía este texto: conserva el inicial.
    textoListados: texto('textoListados', 4000) || CONFIGURACION_INICIAL.textoListados,
    mostrarContacto: datos.mostrarContacto !== false,
    usarUbicacion: datos.usarUbicacion !== false,
    usarFoto: datos.usarFoto !== false,
    editarAsistentes: datos.editarAsistentes === true,
    editarPersonas: datos.editarPersonas !== false,
    modoRegistro: datos.modoRegistro === 'mesa' ? 'mesa' : 'abierto',
    maximoPorCelular: Number(datos.maximoPorCelular),
    correosMesa: texto('correosMesa', 1000).toLowerCase().split(/[\s,;]+/).filter(Boolean).join(', '),
    // Una web anterior no envía esta lista: conserva la inicial.
    mediosConvocatoria: datos.mediosConvocatoria === undefined
      ? CONFIGURACION_INICIAL.mediosConvocatoria
      : separados('mediosConvocatoria', 60).filter((medio) => ![MEDIO_LIDER, MEDIO_OTRO].includes(medio)).join(', '),
    sectores: separados('sectores', 80).join(', '),
    correoPersonal: datos.correoPersonal !== false,
  };
  if (!configuracion.nombre) throw invalida('Escribe el nombre visible.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuracion.correoDatos)) {
    throw invalida('Escribe un correo válido para las solicitudes de datos.');
  }
  if (!(Number.isInteger(configuracion.maximoPorCelular) && configuracion.maximoPorCelular >= 0 && configuracion.maximoPorCelular <= 500)) {
    throw invalida('El máximo de registros por celular debe ser un número entre 1 y 500.');
  }
  const correos = correosDeMesa(configuracion);
  if (!correos.every(correoValido)) {
    throw invalida('Revisa los correos de la mesa de registro.');
  }
  if (configuracion.modoRegistro === 'mesa' && !correos.length) {
    throw invalida('Escribe el correo que registrará a los asistentes en la mesa.');
  }
  if (![configuracion.colorPrincipal, configuracion.colorBotones].every((c) => /^#[0-9a-f]{6}$/i.test(c))) {
    throw invalida('Elige colores válidos.');
  }
  if (!configuracion.textoAutorizacion) throw invalida('Escribe el texto de autorización.');
  const logoValido = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(configuracion.logo);
  if (configuracion.logo && (!logoValido || configuracion.logo.length > LARGO_MAXIMO_LOGO)) {
    throw invalida('El logo debe ser una imagen PNG, JPG o WebP más liviana.');
  }
  return configuracion;
}

/** Se suma al permiso del módulo: ni un administrador corrige datos si está apagado. */
function exigirEdicion(clave) {
  if (!configuracionVigente()[clave]) throw errorApi('sin_permiso', 'La edición de estos datos está apagada. Se enciende en Configuración.');
}

function listaDeSectores(configuracion) {
  return configuracion.sectores.split(', ').filter(Boolean);
}

function correosDeMesa(configuracion) {
  return configuracion.correosMesa.split(', ').filter(Boolean);
}
