/**
 * Ingreso con usuario y contraseña, para quien no tiene cuenta de Google.
 *
 * El navegador nunca envía la contraseña: envía una clave derivada de ella (PBKDF2, en
 * src/cuentas.ts). Aquí se guarda solo la huella de esa clave, con una sal por cuenta y un
 * secreto que no está en la hoja; quien copie la hoja no puede entrar ni probar contraseñas.
 */
const INTENTOS_MAXIMOS = 5;
const BLOQUEO_S = 15 * 60;
const DURACION_SESION_S = 8 * 3600;
const PREFIJO_SESION = 'mc1';

/** Una contraseña temporal solo sirve para crear la definitiva: no abre sesión. */
function entrarConClave(datos) {
  const cuenta = comprobarClave(datos);
  return cuenta.temporal === 'si' ? { temporal: true } : { token: crearSesion(cuenta) };
}

function cambiarClave(datos) {
  const cuenta = comprobarClave(datos);
  exigirClave(datos.nueva);
  if (datos.nueva === datos.clave) throw errorApi('datos_invalidos', 'La contraseña nueva debe ser distinta de la anterior.');
  return conBloqueo(() => {
    // Si el administrador la cambió mientras tanto, vale la suya.
    const actual = buscarCuenta(cuenta.id);
    if (!actual || actual.huella !== cuenta.huella) throw claveIncorrecta();
    return { token: crearSesion(guardarCuenta(cuenta.id, datos.nueva, false)) };
  });
}

/** Devuelve la cuenta si la clave es correcta. Responde igual si el usuario no existe. */
function comprobarClave(datos) {
  const usuario = normalizarUsuario(datos.usuario);
  if (!usuarioValido(usuario) || !/^[0-9a-f]{64}$/.test(datos.clave)) throw claveIncorrecta();
  const cache = CacheService.getScriptCache();
  const intentos = 'intentos_' + usuario;
  // Se cuenta antes de comprobar: varias solicitudes a la vez no consiguen intentos de más.
  conBloqueo(() => {
    const usados = Number(cache.get(intentos)) || 0;
    if (usados >= INTENTOS_MAXIMOS) {
      throw errorApi('bloqueado', 'Demasiados intentos. Espera 15 minutos o pide al administrador una contraseña nueva.');
    }
    cache.put(intentos, String(usados + 1), BLOQUEO_S);
  });
  const cuenta = buscarCuenta(usuario);
  if (!cuenta || huellaDeClave(datos.clave, cuenta.sal) !== cuenta.huella) throw claveIncorrecta();
  cache.remove(intentos);
  return cuenta;
}

function claveIncorrecta() {
  return errorApi('clave_incorrecta', 'El usuario o la contraseña no son correctos.');
}

function normalizarUsuario(valor) {
  return textoCorto(valor, 60).toLowerCase();
}

/** Sin arroba, para que nunca se confunda con un correo. */
function usuarioValido(usuario) {
  return /^[a-z0-9][a-z0-9._-]{2,29}$/.test(usuario);
}

function exigirClave(clave) {
  if (!/^[0-9a-f]{64}$/.test(clave)) throw errorApi('datos_invalidos', 'Escribe una contraseña válida.');
}

function buscarCuenta(usuario) {
  return leerFilas('Cuentas').find((fila) => fila.id === usuario && fila.huella);
}

/** Úsala dentro de `conBloqueo`. Cambiar la clave cierra las sesiones abiertas de esa cuenta. */
function guardarCuenta(usuario, clave, temporal) {
  const sal = Utilities.getUuid();
  const cuenta = {
    id: usuario,
    sal,
    huella: huellaDeClave(clave, sal),
    temporal: temporal ? 'si' : 'no',
    cambiada_en: new Date().toISOString(),
  };
  if (buscarCuenta(usuario)) reemplazarFila('Cuentas', usuario, cuenta);
  else agregarFila('Cuentas', cuenta);
  return cuenta;
}

/**
 * Deja la cuenta de un líder o administrador como pide el formulario. `antes` es la fila
 * guardada, si existe; `campos.usuario` vacío significa que entra con Google.
 * Úsala dentro de `conBloqueo` y antes de guardar la fila.
 */
function actualizarCuenta(antes, campos, clave) {
  const previo = (antes && antes.usuario) || '';
  if (campos.usuario && campos.usuario !== previo && buscarCuenta(campos.usuario)) {
    throw errorApi('ya_registrado', 'Ese nombre de usuario ya existe. Elige otro.');
  }
  // La clave se deriva también del usuario: al cambiarlo, la anterior deja de servir.
  if (campos.usuario && campos.usuario !== previo && !clave) {
    throw errorApi('datos_invalidos', 'Falta la contraseña temporal.');
  }
  if (previo && previo !== campos.usuario) eliminarCuenta(previo);
  if (campos.usuario && clave) {
    guardarCuenta(campos.usuario, clave, true);
    CacheService.getScriptCache().remove('intentos_' + campos.usuario);
  }
}

function eliminarCuenta(usuario) {
  if (usuario && buscarCuenta(usuario)) eliminarFila('Cuentas', usuario);
}

/** Exige un correo o un usuario, no ambos, y comprueba la clave temporal si llega. */
function validarIngreso(datos) {
  const usuario = normalizarUsuario(datos.usuario);
  const correo = usuario ? '' : textoCorto(datos.correo, 120).toLowerCase();
  if (usuario && !usuarioValido(usuario)) {
    throw errorApi('datos_invalidos', 'El usuario debe tener entre 3 y 30 letras sin tilde o números. También puede llevar punto, guion o guion bajo.');
  }
  if (!usuario && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    throw errorApi('datos_invalidos', 'Escribe el correo de Google con el que entrará.');
  }
  if (usuario && datos.clave) exigirClave(datos.clave);
  return { correo, usuario };
}

/** ¿Esta fila de Lideres o Administradores es de quien inició sesión? */
function esSuFila(fila, identidad) {
  return identidad.usuario
    ? fila.usuario === identidad.usuario
    : Boolean(identidad.correo) && String(fila.correo).toLowerCase() === identidad.correo;
}

function crearSesion(cuenta) {
  const contenido = base64Web(JSON.stringify({
    usuario: cuenta.id,
    sello: huellaDeSesion(cuenta),
    exp: Math.floor(Date.now() / 1000) + DURACION_SESION_S,
  }));
  return [PREFIJO_SESION, contenido, firmarSesion(contenido)].join('.');
}

function verificarSesion(partes) {
  const vencida = () => errorApi('sesion_invalida', 'Inicia sesión de nuevo.');
  if (partes.length !== 3 || firmarSesion(partes[1]) !== partes[2]) throw vencida();
  const contenido = JSON.parse(textoBase64(partes[1]));
  if (!(contenido.exp > Date.now() / 1000)) throw vencida();
  const cuenta = buscarCuenta(contenido.usuario);
  if (!cuenta || cuenta.temporal === 'si' || huellaDeSesion(cuenta) !== contenido.sello) throw vencida();
  return { correo: '', usuario: cuenta.id, nombre: '' };
}

// Cada uso del secreto lleva su propio prefijo: una huella nunca sirve como firma.
function huellaDeClave(clave, sal) {
  return firmar('clave:' + sal + ':' + clave);
}

/** Cambia con la contraseña, sin mostrar al navegador la sal guardada. */
function huellaDeSesion(cuenta) {
  return firmar('cuenta:' + cuenta.sal).slice(0, 16);
}

function firmarSesion(contenido) {
  return firmar('sesion:' + contenido);
}

function firmar(texto) {
  return hexDeBytes(Utilities.computeHmacSha256Signature(texto, propiedad('SECRETO_CUENTAS')));
}

function base64Web(texto) {
  return Utilities.base64EncodeWebSafe(texto).replace(/=+$/, '');
}
