/** Administradores: entran con Google o con usuario y contraseña, y ven todo. */

/** Identifica cada fila: su correo o su nombre de usuario. */
function claveDeAdministrador(fila) {
  return fila.usuario || String(fila.correo).toLowerCase();
}

/** Dueño de la hoja. Nadie le quita el acceso desde el panel. */
function esPropietario(fila) {
  return !fila.usuario && String(fila.correo).toLowerCase() === Session.getEffectiveUser().getEmail().toLowerCase();
}

function administradorParaPanel(fila) {
  return {
    id: claveDeAdministrador(fila),
    nombre: fila.nombre,
    correo: fila.correo,
    usuario: fila.usuario,
    activo: String(fila.activo).toLowerCase() === 'si',
    propietario: esPropietario(fila),
  };
}

function listarAdministradores() {
  return leerFilas('Administradores').map(administradorParaPanel);
}

function guardarAdministrador(datos, admin) {
  const campos = Object.assign(validarIngreso(datos), {
    nombre: textoCorto(datos.nombre, 100).replace(/\s+/g, ' '),
    activo: datos.activo === false ? 'no' : 'si',
  });
  if (campos.nombre.length < 3) throw errorApi('datos_invalidos', 'Escribe el nombre y los apellidos.');
  return conBloqueo(() => {
    const filas = leerConVacias('Administradores');
    const posicion = datos.id ? posicionDeAdministrador(filas, datos.id) : -1;
    const antes = filas[posicion];
    const clave = claveDeAdministrador(campos);
    if (filas.some((fila, i) => i !== posicion && claveDeAdministrador(fila) === clave)) {
      throw errorApi('ya_registrado', 'Ya hay un administrador con ese ingreso.');
    }
    if (antes && (campos.activo === 'no' || clave !== datos.id || datos.clave)) exigirQueNoSea(antes, admin);
    actualizarCuenta(antes, campos, datos.clave);
    const fila = Object.assign({}, antes || { creado_por: admin.correo, creado_en: new Date().toISOString() }, campos);
    if (antes) escribirFilas(hoja('Administradores'), posicion + 2, HOJAS.Administradores, [fila]);
    else agregarFila('Administradores', fila);
    return administradorParaPanel(fila);
  });
}

function eliminarAdministrador(id, admin) {
  return conBloqueo(() => {
    const filas = leerConVacias('Administradores');
    const posicion = posicionDeAdministrador(filas, id);
    exigirQueNoSea(filas[posicion], admin);
    hoja('Administradores').deleteRow(posicion + 2);
    eliminarCuenta(filas[posicion].usuario);
    return { id };
  });
}

function posicionDeAdministrador(filas, id) {
  const posicion = filas.findIndex((fila) => claveDeAdministrador(fila) === id);
  if (!id || posicion < 0) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
  return posicion;
}

/** Así siempre queda alguien que puede entrar. */
function exigirQueNoSea(fila, admin) {
  if (esPropietario(fila)) throw errorApi('sin_permiso', 'Es la cuenta dueña de la hoja de datos: su acceso no se puede cambiar.');
  if (claveDeAdministrador(fila) === admin.correo) throw errorApi('sin_permiso', 'No puedes cambiar tu propio acceso. Pídeselo a otro administrador.');
}
