/** Marca y opciones del formulario. Todo lo que hay aquí es visible para los asistentes. */
const CONFIGURACION_INICIAL = {
  nombre: 'Tu organización',
  correoDatos: '',
  logo: '',
  colorPrincipal: '#0B6068',
  colorBotones: '#0B6068',
  pedirFoto: true,
  pedirUbicacion: true,
  textoAutorizacion:
    'Autorizo el uso de mis datos, mi foto y mi ubicación para registrar mi asistencia a este evento. ' +
    'Puedo consultar, corregir o eliminar mis datos escribiendo al correo de contacto.',
  autorizacionVersion: 1,
};
const CACHE_CONFIGURACION = 'configuracion';
// Una celda admite 50.000 caracteres.
const LARGO_MAXIMO_LOGO = 45000;

function verConfiguracion() {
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
    if (typeof inicial === 'boolean') configuracion[clave] = valor === 'si';
    else if (typeof inicial === 'number') configuracion[clave] = Number(valor);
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
      actual.autorizacionVersion + (nueva.textoAutorizacion === actual.textoAutorizacion ? 0 : 1);
    const filas = Object.keys(CONFIGURACION_INICIAL).map((clave) => {
      const valor = nueva[clave];
      return [clave, typeof valor === 'boolean' ? (valor ? 'si' : 'no') : celdaSegura(String(valor))];
    });
    hoja('Configuracion').getRange(2, 1, filas.length, 2).setValues(filas);
    CacheService.getScriptCache().remove(CACHE_CONFIGURACION);
    return nueva;
  });
}

function validarConfiguracion(datos) {
  const texto = (clave, maximo) => String(datos[clave] == null ? '' : datos[clave]).trim().slice(0, maximo);
  const invalida = (mensaje) => errorApi('datos_invalidos', mensaje);
  const configuracion = {
    nombre: texto('nombre', 80),
    correoDatos: texto('correoDatos', 120),
    logo: String(datos.logo || ''),
    colorPrincipal: texto('colorPrincipal', 7),
    colorBotones: texto('colorBotones', 7),
    pedirFoto: datos.pedirFoto === true,
    pedirUbicacion: datos.pedirUbicacion === true,
    textoAutorizacion: texto('textoAutorizacion', 4000),
  };
  if (!configuracion.nombre) throw invalida('Escribe el nombre visible.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuracion.correoDatos)) {
    throw invalida('Escribe un correo válido para las solicitudes de datos.');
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
