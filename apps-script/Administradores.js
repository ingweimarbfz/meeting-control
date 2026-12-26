/** Administradores: entran con su cuenta de Google y ven todo. */

/** Dueño de la hoja. Nadie le quita el acceso desde el panel. */
function esPropietario(fila) {
  return correoDeFila(fila) === Session.getEffectiveUser().getEmail().toLowerCase();
}

function correoDeFila(fila) {
  return String(fila.correo).toLowerCase();
}

function administradorParaPanel(fila) {
  return {
    correo: correoDeFila(fila),
    nombre: fila.nombre,
    activo: String(fila.activo).toLowerCase() === 'si',
    propietario: esPropietario(fila),
  };
}

function listarAdministradores() {
  return leerFilas('Administradores').map(administradorParaPanel);
}

/** `datos.anterior` es el correo guardado de quien se edita; vacío crea uno nuevo. */
function guardarAdministrador(datos, admin) {
  const campos = {
    correo: textoCorto(datos.correo, 120).toLowerCase(),
    nombre: textoCorto(datos.nombre, 100).replace(/\s+/g, ' '),
    activo: datos.activo === false ? 'no' : 'si',
  };
  if (!correoValido(campos.correo)) throw errorApi('datos_invalidos', 'Escribe el correo de Google con el que entrará.');
  if (campos.nombre.length < 3) throw errorApi('datos_invalidos', 'Escribe el nombre y los apellidos.');
  return conBloqueo(() => {
    const filas = leerConVacias('Administradores');
    const posicion = datos.anterior ? posicionDeAdministrador(filas, datos.anterior) : -1;
    const antes = filas[posicion];
    if (filas.some((fila, i) => i !== posicion && correoDeFila(fila) === campos.correo)) {
      throw errorApi('ya_registrado', 'Ya hay un administrador con ese correo.');
    }
    if (antes && (campos.activo === 'no' || campos.correo !== datos.anterior)) exigirQueNoSea(antes, admin);
    const fila = Object.assign({}, antes || { creado_por: admin.correo, creado_en: new Date().toISOString() }, campos);
    if (antes) escribirFilas(hoja('Administradores'), posicion + 2, HOJAS.Administradores, [fila]);
    else agregarFila('Administradores', fila);
    return administradorParaPanel(fila);
  });
}

function eliminarAdministrador(correo, admin) {
  return conBloqueo(() => {
    const filas = leerConVacias('Administradores');
    const posicion = posicionDeAdministrador(filas, correo);
    exigirQueNoSea(filas[posicion], admin);
    hoja('Administradores').deleteRow(posicion + 2);
    return { correo };
  });
}

function posicionDeAdministrador(filas, correo) {
  const posicion = filas.findIndex((fila) => correoDeFila(fila) === correo);
  if (!correo || posicion < 0) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
  return posicion;
}

/** Así siempre queda alguien que puede entrar. */
function exigirQueNoSea(fila, admin) {
  if (esPropietario(fila)) throw errorApi('sin_permiso', 'Es la cuenta dueña de la hoja de datos: su acceso no se puede cambiar.');
  if (correoDeFila(fila) === admin.correo) throw errorApi('sin_permiso', 'No puedes cambiar tu propio acceso. Pídeselo a otro administrador.');
}
