/**
 * Acceso de administradores. La web envía el token de identidad que entrega
 * "Iniciar sesión con Google", o el de Cuentas.js si entró con usuario y contraseña.
 * Aquí se comprueba su firma y se exige que esté activo en la pestaña Administradores.
 */
const URL_LLAVES_GOOGLE = 'https://www.googleapis.com/oauth2/v3/certs';
// Prefijo ASN.1 de SHA-256 en una firma RSA PKCS#1 v1.5.
const PREFIJO_SHA256 = '3031300d060960864801650304020105000420';

function exigirAdministrador(token) {
  const identidad = verificarToken(token);
  const admin = leerFilas('Administradores').find(
    (fila) => esSuFila(fila, identidad) && String(fila.activo).toLowerCase() === 'si'
  );
  if (!admin) throw errorApi('sin_permiso', 'Esta cuenta no tiene acceso al panel.');
  // `correo` identifica a quien hizo cada cambio; sin correo, es su nombre de usuario.
  return { correo: identidad.correo || identidad.usuario, nombre: admin.nombre || identidad.nombre };
}

/** Quien atiende la mesa solo puede registrar: no ve la lista ni el panel. */
function exigirMesa(token) {
  const identidad = verificarToken(token);
  if (!identidad.correo || !correosDeMesa(configuracionVigente()).includes(identidad.correo)) {
    throw errorApi('sin_permiso', 'Este correo no está autorizado para registrar en la mesa. Pide al administrador que lo agregue en Configuración.');
  }
  return identidad;
}

function verificarToken(token) {
  const vencida = () => errorApi('sesion_invalida', 'Inicia sesión de nuevo.');
  const partes = typeof token === 'string' ? token.split('.') : [];
  if (partes[0] === PREFIJO_SESION) return verificarSesion(partes);
  if (partes.length !== 3) throw vencida();

  let encabezado, contenido, firma;
  try {
    encabezado = JSON.parse(textoBase64(partes[0]));
    contenido = JSON.parse(textoBase64(partes[1]));
    firma = bytesBase64(partes[2]);
  } catch (_error) {
    throw vencida();
  }
  if (encabezado.alg !== 'RS256') throw vencida();
  const llave = llaveGoogle(encabezado.kid);
  if (!llave || !firmaValida(partes[0] + '.' + partes[1], firma, llave)) throw vencida();

  const emisores = ['accounts.google.com', 'https://accounts.google.com'];
  if (!emisores.includes(contenido.iss)) throw vencida();
  if (contenido.aud !== propiedad('GOOGLE_CLIENT_ID')) throw vencida();
  if (!(Number(contenido.exp) > Date.now() / 1000)) throw vencida();

  // Google solo garantiza el dueño del correo en cuentas Gmail o Workspace.
  const correo = String(contenido.email || '').toLowerCase();
  const verificado = contenido.email_verified === true;
  if (!verificado || !(correo.endsWith('@gmail.com') || contenido.hd)) {
    throw errorApi('sin_permiso', 'Usa una cuenta de Gmail o de Google Workspace.');
  }
  return { correo, nombre: String(contenido.name || '') };
}

function llaveGoogle(kid) {
  const cache = CacheService.getScriptCache();
  const buscar = (texto) => JSON.parse(texto).keys.find((llave) => llave.kid === kid);
  const guardadas = cache.get('llaves_google');
  const encontrada = guardadas && buscar(guardadas);
  if (encontrada) return encontrada;
  // Google rota sus llaves, pero un token falso no debe gastar la cuota de consultas.
  if (guardadas && cache.get('llaves_google_recientes')) return null;
  const texto = UrlFetchApp.fetch(URL_LLAVES_GOOGLE).getContentText();
  cache.put('llaves_google', texto, 21600);
  cache.put('llaves_google_recientes', '1', 60);
  return buscar(texto);
}

function firmaValida(mensaje, firma, llave) {
  const modulo = enteroDeBytes(bytesBase64(llave.n));
  const largo = modulo.toString(16).length;
  const valor = enteroDeBytes(firma);
  if (valor >= modulo) return false;
  const obtenido = potenciaModular(valor, enteroDeBytes(bytesBase64(llave.e)), modulo)
    .toString(16)
    .padStart(largo, '0');
  const huella = hexDeBytes(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, mensaje));
  const cola = '00' + PREFIJO_SHA256 + huella;
  return obtenido === '0001' + 'f'.repeat(largo - 4 - cola.length) + cola;
}

function potenciaModular(base, exponente, modulo) {
  const cero = BigInt(0);
  const uno = BigInt(1);
  let resultado = uno;
  let factor = base % modulo;
  for (let resto = exponente; resto > cero; resto >>= uno) {
    if (resto & uno) resultado = (resultado * factor) % modulo;
    factor = (factor * factor) % modulo;
  }
  return resultado;
}

function bytesBase64(texto) {
  return Utilities.base64DecodeWebSafe(texto + '='.repeat((4 - (texto.length % 4)) % 4));
}

function textoBase64(texto) {
  return Utilities.newBlob(bytesBase64(texto)).getDataAsString('UTF-8');
}

// Apps Script entrega bytes con signo (-128 a 127).
function hexDeBytes(bytes) {
  return bytes.map((byte) => (byte & 255).toString(16).padStart(2, '0')).join('');
}

function enteroDeBytes(bytes) {
  return BigInt('0x' + hexDeBytes(bytes));
}
