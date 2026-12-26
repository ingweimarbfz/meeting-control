/**
 * Líderes y sus listados. El administrador crea a cada líder con su correo de Google o con
 * un usuario y contraseña; el líder entra con esa cuenta y solo ve y cambia su propio listado.
 */
const ZONAS = ['Casco urbano', 'Barrio', 'Comuna', 'Corregimiento', 'Vereda', 'Caserío', 'Centro poblado', 'Inspección', 'Otro'];

function exigirLider(token) {
  const identidad = verificarToken(token);
  const lider = leerFilas('Lideres').find(
    (fila) => esSuFila(fila, identidad) && String(fila.activo).toLowerCase() === 'si'
  );
  if (!lider) throw errorApi('sin_permiso', 'Esta cuenta no tiene acceso como líder. Pide al administrador que la agregue o la active.');
  return lider;
}

function liderParaPanel(fila) {
  return {
    id: fila.id,
    correo: fila.correo,
    usuario: fila.usuario || '',
    nombre: fila.nombre,
    documento: String(fila.documento),
    celular: String(fila.celular),
    sector: fila.sector,
    departamento: fila.departamento,
    ciudad: fila.ciudad,
    zonaTipo: fila.zona_tipo,
    zonaNombre: fila.zona_nombre,
    activo: fila.activo === 'si',
    completo: perfilCompleto(fila),
  };
}

/** El líder debe tener sus datos completos antes de agregar personas. */
function perfilCompleto(lider) {
  return [lider.nombre, lider.documento, lider.celular, lider.sector, lider.departamento, lider.ciudad, lider.zona_tipo].every(Boolean);
}

/** Lo que necesita la página del líder: sus datos y los sectores que puede elegir. */
function verLider(lider) {
  return Object.assign(liderParaPanel(lider), { sectores: listaDeSectores(configuracionVigente()) });
}

function listarLideres() {
  const totales = contar(leerFilas('Personas'), (fila) => fila.lider_id);
  return leerFilas('Lideres')
    .map((fila) => Object.assign(liderParaPanel(fila), { personas: totales[fila.id] || 0 }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

/** El administrador puede dejar datos en blanco: el líder los completa al entrar. */
function guardarLider(datos, admin) {
  const campos = Object.assign(validarLider(datos, false), validarIngreso(datos), {
    activo: datos.activo === false ? 'no' : 'si',
  });
  return conBloqueo(() => {
    const lideres = leerFilas('Lideres');
    if (campos.correo && lideres.some((fila) => fila.correo === campos.correo && fila.id !== datos.id)) {
      throw errorApi('ya_registrado', 'Ya hay un líder con ese correo.');
    }
    const antes = lideres.find((fila) => fila.id === datos.id);
    if (datos.id && !antes) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
    actualizarCuenta(antes, campos, datos.clave);
    let lider;
    if (antes) {
      lider = Object.assign({}, antes, campos);
      reemplazarFila('Lideres', datos.id, lider);
    } else {
      lider = Object.assign(campos, { id: Utilities.getUuid(), creado_por: admin.correo, creado_en: new Date().toISOString() });
      agregarFila('Lideres', lider);
    }
    const personas = leerFilas('Personas').filter((fila) => fila.lider_id === lider.id).length;
    return Object.assign(liderParaPanel(lider), { personas });
  });
}

/** El líder no puede cambiar su correo ni su usuario, ni activarse. */
function guardarPerfil(datos, lider) {
  const campos = validarLider(datos, true);
  return conBloqueo(() => {
    const actual = leerFilas('Lideres').find((fila) => fila.id === lider.id);
    const nuevo = Object.assign({}, actual, campos);
    reemplazarFila('Lideres', lider.id, nuevo);
    return verLider(nuevo);
  });
}

function eliminarLider(id) {
  return conBloqueo(() => {
    if (leerFilas('Personas').some((fila) => fila.lider_id === id)) {
      throw errorApi('con_personas', 'Este líder tiene personas en su listado. Desactívalo para quitarle el acceso sin perder la información.');
    }
    const lider = leerFilas('Lideres').find((fila) => fila.id === id);
    eliminarFila('Lideres', id);
    eliminarCuenta(lider.usuario);
    return { id };
  });
}

function validarLider(datos, completo) {
  const invalido = (mensaje) => errorApi('datos_invalidos', mensaje);
  const lider = Object.assign(
    {
      nombre: textoCorto(datos.nombre, 100).replace(/\s+/g, ' '),
      documento: textoCorto(datos.documento, 30).replace(/[^0-9a-z]/gi, '').toUpperCase(),
      celular: textoCorto(datos.celular, 30).replace(/[^0-9+]/g, ''),
      sector: textoCorto(datos.sector, 80),
    },
    validarTerritorio(datos, completo)
  );
  if (lider.nombre.length < 3) throw invalido('Escribe el nombre y los apellidos.');
  if ((completo || lider.documento) && !/^[0-9A-Z]{4,15}$/.test(lider.documento)) throw invalido('Escribe un número de documento válido.');
  if ((completo || lider.celular) && !/^\+?\d{7,15}$/.test(lider.celular)) throw invalido('Escribe un celular válido.');
  if (completo && !lider.sector) throw invalido('Falta el sector al que pertenece.');
  return lider;
}

function validarTerritorio(datos, completo) {
  const invalido = (mensaje) => errorApi('datos_invalidos', mensaje);
  const lugar = {
    departamento: textoCorto(datos.departamento, 60),
    ciudad: textoCorto(datos.ciudad, 60),
    zona_tipo: textoCorto(datos.zonaTipo, 30),
    zona_nombre: textoCorto(datos.zonaNombre, 80),
  };
  if (completo && !(lugar.departamento && lugar.ciudad)) throw invalido('Elige el departamento y la ciudad.');
  if ((completo || lugar.zona_tipo) && !ZONAS.includes(lugar.zona_tipo)) throw invalido('Elige el tipo de zona.');
  if (lugar.zona_tipo === ZONAS[0]) lugar.zona_nombre = '';
  else if (completo && !lugar.zona_nombre) throw invalido('Escribe el nombre de la zona.');
  return lugar;
}

/** Con `liderId` devuelve solo ese listado. */
function listarPersonas(liderId) {
  const lideres = {};
  leerFilas('Lideres').forEach((fila) => { lideres[fila.id] = fila; });
  return leerFilas('Personas')
    .filter((fila) => !liderId || fila.lider_id === liderId)
    .map((fila) => personaParaPanel(fila, lideres[fila.lider_id]))
    .reverse();
}

function personaParaPanel(fila, lider) {
  return {
    id: fila.id,
    liderId: fila.lider_id,
    lider: lider ? lider.nombre : '',
    sector: lider ? lider.sector : '',
    nombre: fila.nombre,
    documento: String(fila.documento),
    celular: String(fila.celular),
    correo: fila.correo,
    sexo: fila.sexo,
    direccion: fila.direccion,
    departamento: fila.departamento,
    ciudad: fila.ciudad,
    zonaTipo: fila.zona_tipo,
    zonaNombre: fila.zona_nombre,
    creadoEn: fila.creado_en,
  };
}

/** Sin `lider` la solicitud es de un administrador, que solo corrige personas ya creadas. */
function guardarPersona(datos, lider) {
  const campos = Object.assign(validarPersona(datos), validarTerritorio(datos, true));
  if (lider && !perfilCompleto(lider)) throw errorApi('perfil_incompleto', 'Completa tus datos antes de agregar personas.');
  if (!lider && !datos.id) throw errorApi('datos_invalidos', 'Solo un líder puede agregar personas a su listado.');
  return conBloqueo(() => {
    const personas = leerFilas('Personas');
    const actual = datos.id && buscarPersona(personas, datos.id, lider);
    const liderId = actual ? actual.lider_id : lider.id;
    if (personas.some((fila) => fila.lider_id === liderId && String(fila.documento) === campos.documento && fila.id !== datos.id)) {
      throw errorApi('ya_registrado', 'Ese número de documento ya está en el listado.');
    }
    const ahora = new Date().toISOString();
    let persona;
    if (actual) {
      persona = Object.assign({}, actual, campos, { actualizado_en: ahora });
      reemplazarFila('Personas', actual.id, persona);
    } else {
      persona = Object.assign(campos, { id: Utilities.getUuid(), lider_id: liderId, autorizado_en: ahora, creado_en: ahora });
      agregarFila('Personas', persona);
    }
    return personaParaPanel(persona, lider || leerFilas('Lideres').find((fila) => fila.id === liderId));
  });
}

function eliminarPersona(id, lider) {
  return conBloqueo(() => {
    buscarPersona(leerFilas('Personas'), id, lider);
    eliminarFila('Personas', id);
    return { id };
  });
}

/** Una persona de otro listado responde igual que una que no existe. */
function buscarPersona(personas, id, lider) {
  const persona = personas.find((fila) => fila.id === id && (!lider || fila.lider_id === lider.id));
  if (!persona) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
  return persona;
}

/** Resumen de todos los listados o, con `lider`, solo del suyo. */
function verPanelLideres(lider) {
  const lideres = leerFilas('Lideres').filter((fila) => !lider || fila.id === lider.id);
  const personas = leerFilas('Personas').filter((fila) => !lider || fila.lider_id === lider.id);
  const porLider = contar(personas, (fila) => fila.lider_id);
  const sectorDe = {};
  lideres.forEach((fila) => { sectorDe[fila.id] = fila.sector || 'Sin sector'; });
  const listados = contar(personas, (fila) => fila.documento);
  const documentos = Object.keys(listados);
  const asistentes = new Set(leerFilas('Asistentes').map((fila) => String(fila.documento)));
  const altas = contar(personas, (fila) => new Date(Date.parse(fila.creado_en) - 5 * HORA_MS).toISOString().slice(0, 10));
  return {
    lideres: lideres.map((fila) => ({
      id: fila.id,
      nombre: fila.nombre,
      sector: sectorDe[fila.id],
      ciudad: fila.ciudad,
      activo: fila.activo === 'si',
      completo: perfilCompleto(fila),
      personas: porLider[fila.id] || 0,
    })),
    registros: personas.length,
    personas: documentos.length,
    // Un mismo documento en los listados de varios líderes.
    repetidas: documentos.filter((documento) => listados[documento] > 1).length,
    asistieron: documentos.filter((documento) => asistentes.has(documento)).length,
    altas: Object.keys(altas).sort().map((dia) => ({ dia, personas: altas[dia] })),
    sectores: contar(personas, (fila) => sectorDe[fila.lider_id] || 'Sin sector'),
    departamentos: contar(personas, (fila) => fila.departamento),
    ciudades: contar(personas, (fila) => fila.ciudad + ', ' + fila.departamento),
    zonas: contar(personas, (fila) => fila.zona_tipo),
    sexos: contar(personas, (fila) => fila.sexo),
    conCelular: personas.filter((fila) => fila.celular).length,
    conCorreo: personas.filter((fila) => fila.correo).length,
    sinContacto: personas.filter((fila) => !fila.celular && !fila.correo).length,
  };
}
