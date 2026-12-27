/** Usuarios del panel: entran con su cuenta de Google. Lo que puede hacer cada uno está en Permisos.js. */

/** Dueño de la hoja. Nadie le quita el acceso desde el panel. */
function esPropietario(fila) {
  return correoDeFila(fila) === Session.getEffectiveUser().getEmail().toLowerCase();
}

function correoDeFila(fila) {
  return String(fila.correo).toLowerCase();
}

function administradorParaPanel(fila, lideres) {
  return {
    correo: correoDeFila(fila),
    nombre: fila.nombre,
    activo: String(fila.activo).toLowerCase() === 'si',
    propietario: esPropietario(fila),
    total: tieneAccesoTotal(fila),
    permisos: permisosDe(fila),
    equipos: equiposDe(fila),
    lider: lideres.includes(correoDeFila(fila)),
  };
}

function listarAdministradores() {
  const lideres = correosDeLideres();
  return leerFilas('Administradores').map((fila) => administradorParaPanel(fila, lideres));
}

function correosDeLideres() {
  return leerFilas('Lideres').filter((fila) => fila.activo === 'si').map(correoDeFila);
}

/** `datos.anterior` es el correo guardado de quien se edita; vacío crea uno nuevo. */
function guardarAdministrador(datos, admin) {
  const campos = {
    correo: textoCorto(datos.correo, 120).toLowerCase(),
    nombre: textoCorto(datos.nombre, 100).replace(/\s+/g, ' '),
    activo: datos.activo === false ? 'no' : 'si',
  };
  if (!correoValido(campos.correo)) throw errorApi('datos_invalidos', 'Escribe el correo de Google con el que entrará.');
  // Una web anterior no envía los permisos: se conservan los que hay.
  if (datos.total === true) campos.permisos = ACCESO_TOTAL;
  else if (datos.total === false) campos.permisos = JSON.stringify(limpiarPermisos(datos.permisos));
  // Qué personal de Talento Humano alcanza. Sin elegirlo no ve a nadie.
  if (datos.equipos !== undefined) {
    campos.equipos = datos.equipos === TODOS_LOS_EQUIPOS ? TODOS_LOS_EQUIPOS : JSON.stringify([].concat(datos.equipos || []).map(String));
  }
  if (campos.nombre.length < 3) throw errorApi('datos_invalidos', 'Escribe el nombre y los apellidos.');
  return conBloqueo(() => {
    const filas = leerConVacias('Administradores');
    const posicion = datos.anterior ? posicionDeAdministrador(filas, datos.anterior) : -1;
    const antes = filas[posicion];
    if (filas.some((fila, i) => i !== posicion && correoDeFila(fila) === campos.correo)) {
      throw errorApi('ya_registrado', 'Ya hay un usuario con ese correo.');
    }
    const cambiaAcceso = antes && (campos.activo !== String(antes.activo).toLowerCase() || campos.correo !== datos.anterior
      || (campos.permisos !== undefined && campos.permisos !== String(antes.permisos || ''))
      || (campos.equipos !== undefined && JSON.stringify(equiposDe(Object.assign({}, antes, campos))) !== JSON.stringify(equiposDe(antes))));
    if (cambiaAcceso) exigirQueNoSea(antes, admin);
    sincronizarLider({ correo: campos.correo, anterior: datos.anterior, nombre: campos.nombre, esLider: datos.lider }, admin);
    const fila = Object.assign({}, antes || { creado_por: admin.correo, creado_en: new Date().toISOString() }, campos);
    if (antes) escribirFilas(hoja('Administradores'), posicion + 2, HOJAS.Administradores, [fila]);
    else agregarFila('Administradores', fila);
    return administradorParaPanel(fila, correosDeLideres());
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
