/**
 * Líderes y las personas a su cargo; sus listas están en Listas.js. El administrador crea a cada líder con su correo de Google;
 * el líder entra con esa cuenta y solo ve y cambia lo suyo.
 */
const ZONAS = ['Casco urbano', 'Barrio', 'Comuna', 'Corregimiento', 'Vereda', 'Caserío', 'Centro poblado', 'Inspección', 'Otro'];

function exigirLider(token) {
  const identidad = verificarToken(token);
  const lider = leerFilas('Lideres').find(
    (fila) => String(fila.correo).toLowerCase() === identidad.correo && String(fila.activo).toLowerCase() === 'si'
  );
  if (!lider) throw errorApi('sin_permiso', 'Esta cuenta no tiene acceso como líder. Pide al administrador que la agregue o la active.');
  return lider;
}

function liderParaPanel(fila) {
  return {
    id: fila.id,
    correo: fila.correo,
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
  const listas = contar(leerFilas('Listas'), (fila) => fila.lider_id);
  return leerFilas('Lideres')
    .map((fila) => Object.assign(liderParaPanel(fila), { personas: totales[fila.id] || 0, listas: listas[fila.id] || 0 }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

/** El administrador puede dejar datos en blanco: el líder los completa al entrar. */
function guardarLider(datos, admin) {
  const campos = Object.assign(validarLider(datos, false), {
    correo: textoCorto(datos.correo, 120).toLowerCase(),
    activo: datos.activo === false ? 'no' : 'si',
  });
  if (!correoValido(campos.correo)) throw errorApi('datos_invalidos', 'Escribe el correo de Google con el que entrará el líder.');
  return conBloqueo(() => {
    const lideres = leerFilas('Lideres');
    if (lideres.some((fila) => fila.correo === campos.correo && fila.id !== datos.id)) {
      throw errorApi('ya_registrado', 'Ya hay un líder con ese correo.');
    }
    let lider;
    if (datos.id) {
      lider = Object.assign({}, lideres.find((fila) => fila.id === datos.id), campos);
      reemplazarFila('Lideres', datos.id, lider);
    } else {
      lider = Object.assign(campos, { id: Utilities.getUuid(), creado_por: admin.correo, creado_en: new Date().toISOString() });
      agregarFila('Lideres', lider);
    }
    const cuantas = (nombre) => leerFilas(nombre).filter((fila) => fila.lider_id === lider.id).length;
    return Object.assign(liderParaPanel(lider), { personas: cuantas('Personas'), listas: cuantas('Listas') });
  });
}

/** El líder no puede cambiar su correo ni activarse. */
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
      throw errorApi('con_personas', 'Este líder tiene personas en sus listas. Desactívalo para quitarle el acceso sin perder la información.');
    }
    leerFilas('Listas').filter((fila) => fila.lider_id === id).forEach((fila) => eliminarFila('Listas', fila.id));
    eliminarFila('Lideres', id);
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

function personaParaPanel(fila, lider, tambienEn) {
  return {
    id: fila.id,
    liderId: fila.lider_id,
    listaId: fila.lista_id,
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
    porQr: fila.origen === 'qr',
    tambienEn: tambienEn || [],
  };
}

/** Sin `lider` la solicitud es de `admin`, que solo corrige personas ya creadas. */
function guardarPersona(datos, lider, admin) {
  if (!lider) exigirEdicion('editarPersonas');
  const campos = Object.assign(validarPersona(datos), validarTerritorio(datos, true));
  if (lider && !perfilCompleto(lider)) throw errorApi('perfil_incompleto', 'Completa tus datos antes de agregar personas.');
  if (!lider && !datos.id) throw errorApi('datos_invalidos', 'Solo un líder puede agregar personas a sus listas.');
  return conBloqueo(() => {
    const personas = leerFilas('Personas');
    const actual = datos.id && buscarPersona(personas, datos.id, lider);
    const liderId = actual ? actual.lider_id : lider.id;
    const listas = leerFilas('Listas').filter((fila) => fila.lider_id === liderId);
    const lista = listas.find((fila) => fila.id === datos.listaId);
    if (!lista) throw errorApi('datos_invalidos', 'Elige la lista de esta persona. Si no aparece, recarga la página.');
    campos.lista_id = lista.id;
    const repetida = personas.find((fila) => fila.lider_id === liderId && String(fila.documento) === campos.documento && fila.id !== datos.id);
    if (repetida) {
      const otra = listas.find((fila) => fila.id === repetida.lista_id);
      throw errorApi('ya_registrado', 'Ese número de documento ya está en ' + (otra ? 'la lista «' + otra.nombre + '».' : 'tus listas.'));
    }
    const ahora = new Date().toISOString();
    let persona;
    if (actual) {
      persona = Object.assign({}, actual, campos, {
        // Corregir un dato no es aceptar de nuevo la autorización.
        autorizacion_version: actual.autorizacion_version,
        actualizado_en: ahora,
        actualizado_por: (lider || admin).correo,
      });
      reemplazarFila('Personas', actual.id, persona);
    } else {
      persona = Object.assign(campos, { id: Utilities.getUuid(), lider_id: liderId, autorizado_en: ahora, creado_en: ahora });
      agregarFila('Personas', persona);
    }
    const lideres = {};
    leerFilas('Lideres').forEach((fila) => { lideres[fila.id] = fila; });
    const mismas = personas.filter((fila) => String(fila.documento) === campos.documento);
    return personaParaPanel(persona, lideres[liderId], otrosLideres(persona, mismas, lideres));
  });
}

function eliminarPersona(id, lider) {
  return conBloqueo(() => {
    buscarPersona(leerFilas('Personas'), id, lider);
    eliminarFila('Personas', id);
    return { id };
  });
}

/** Una persona de otro líder responde igual que una que no existe. */
function buscarPersona(personas, id, lider) {
  const persona = personas.find((fila) => fila.id === id && (!lider || fila.lider_id === lider.id));
  if (!persona) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
  return persona;
}

/** Resumen de todos los listados o, con `lider`, solo del suyo. */
function verPanelLideres(lider) {
  const lideres = leerFilas('Lideres').filter((fila) => !lider || fila.id === lider.id);
  const todas = leerFilas('Personas');
  const personas = todas.filter((fila) => !lider || fila.lider_id === lider.id);
  const listados = contar(todas, (fila) => fila.documento);
  const porLider = contar(personas, (fila) => fila.lider_id);
  const porLista = contar(personas, (fila) => fila.lista_id);
  const nombreDe = {};
  lideres.forEach((fila) => { nombreDe[fila.id] = fila.nombre; });
  const sectorDe = {};
  lideres.forEach((fila) => { sectorDe[fila.id] = fila.sector || 'Sin sector'; });
  const documentos = Object.keys(contar(personas, (fila) => fila.documento));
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
    listas: leerFilas('Listas')
      .filter((fila) => nombreDe[fila.lider_id] !== undefined)
      .map((fila) => ({ id: fila.id, nombre: fila.nombre, lider: nombreDe[fila.lider_id], ciudad: fila.ciudad, personas: porLista[fila.id] || 0 })),
    registros: personas.length,
    personas: documentos.length,
    // Un mismo documento en los listados de varios líderes; un líder ve cuántas de las suyas están con otros.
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
