/**
 * Lo que se define antes de registrar al personal: los requisitos, los cargos que los exigen y los
 * jefes o dependencias a cargo de cada equipo.
 */
const SECCIONES_REQUISITO = ['Documentos', 'Estudios', 'Experiencia', 'Certificados', 'Seguridad social', 'Otros'];
// [nombre, sección, lo exige a todos, meses de vigencia]. Se crean una sola vez, al instalar.
const REQUISITOS_INICIALES = [
  ['Copia del documento de identidad', 'Documentos', true, 0],
  ['Hoja de vida con soportes', 'Documentos', true, 0],
  ['RUT', 'Documentos', true, 0],
  ['Certificados de estudio', 'Estudios', true, 0],
  ['Tarjeta o matrícula profesional', 'Estudios', false, 0],
  ['Certificados de experiencia laboral', 'Experiencia', true, 0],
  ['Antecedentes disciplinarios (Procuraduría)', 'Certificados', true, 3],
  ['Antecedentes fiscales (Contraloría)', 'Certificados', true, 3],
  ['Antecedentes judiciales (Policía)', 'Certificados', true, 3],
  ['Afiliación a EPS', 'Seguridad social', true, 0],
  ['Afiliación a ARL', 'Seguridad social', true, 0],
  ['Afiliación a fondo de pensiones', 'Seguridad social', true, 0],
];

function crearRequisitosIniciales() {
  const propiedades = PropertiesService.getScriptProperties();
  // Si alguien los borró a propósito, no vuelven al instalar de nuevo.
  if (propiedades.getProperty('REQUISITOS_CREADOS')) return;
  const ahora = new Date().toISOString();
  agregarFilas('Requisitos', REQUISITOS_INICIALES.map(([nombre, seccion, todos, meses]) => ({
    id: Utilities.getUuid(), nombre, seccion, todos: todos ? 'si' : 'no', meses: meses || '', activo: 'si', creado_en: ahora,
  })));
  propiedades.setProperty('REQUISITOS_CREADOS', 'si');
}

const porNombre = (a, b) => a.nombre.localeCompare(b.nombre);

function requisitoParaPanel(fila) {
  return {
    id: fila.id,
    nombre: fila.nombre,
    seccion: fila.seccion,
    detalle: fila.detalle,
    todos: fila.todos === 'si',
    // 0: el soporte no vence.
    meses: Number(fila.meses) || 0,
    activo: fila.activo === 'si',
  };
}

function cargoParaPanel(fila, totales) {
  return {
    id: fila.id,
    nombre: fila.nombre,
    detalle: fila.detalle,
    requisitos: requisitosDeCargo(fila),
    activo: fila.activo === 'si',
    personas: (totales && totales[fila.id]) || 0,
  };
}

function jefeParaPanel(fila, totales) {
  return {
    id: fila.id,
    nombre: fila.nombre,
    dependencia: fila.dependencia,
    activo: fila.activo === 'si',
    personas: (totales && totales[fila.id]) || 0,
  };
}

/** { requisitoId: 'obligatorio' | 'opcional' }, además de los que se exigen a todos. */
function requisitosDeCargo(fila) {
  try {
    return JSON.parse(fila.requisitos) || {};
  } catch (_error) {
    return {};
  }
}

function verCargos() {
  const personal = leerFilas('Personal');
  const porCargo = contar(personal, (fila) => fila.cargo_id);
  const porJefe = contar(personal, (fila) => fila.jefe_id);
  return {
    secciones: SECCIONES_REQUISITO,
    requisitos: leerFilas('Requisitos').map(requisitoParaPanel),
    cargos: leerFilas('Cargos').map((fila) => cargoParaPanel(fila, porCargo)).sort(porNombre),
    jefes: leerFilas('Jefes').map((fila) => jefeParaPanel(fila, porJefe)).sort(porNombre),
  };
}

function guardarRequisito(datos, usuario) {
  const seccion = textoCorto(datos.seccion, 40);
  if (!SECCIONES_REQUISITO.includes(seccion)) throw errorApi('datos_invalidos', 'Elige la sección del requisito.');
  const meses = Number(datos.meses) || 0;
  if (!Number.isInteger(meses) || meses < 0 || meses > 240) throw errorApi('datos_invalidos', 'La vigencia va de 1 a 240 meses.');
  const fila = guardarEnCatalogo('Requisitos', datos, usuario, {
    seccion, detalle: textoCorto(datos.detalle, 200), todos: datos.todos === true ? 'si' : 'no', meses: meses || '',
  }, 'Ya hay un requisito con ese nombre.');
  return requisitoParaPanel(fila);
}

function guardarCargo(datos, usuario) {
  const pedidos = datos.requisitos || {};
  const requisitos = {};
  leerFilas('Requisitos').forEach(({ id }) => {
    if (pedidos[id] === 'obligatorio' || pedidos[id] === 'opcional') requisitos[id] = pedidos[id];
  });
  const fila = guardarEnCatalogo('Cargos', datos, usuario, {
    detalle: textoCorto(datos.detalle, 200), requisitos: JSON.stringify(requisitos),
  }, 'Ya hay un cargo con ese nombre.');
  return cargoParaPanel(fila, contar(leerFilas('Personal'), (persona) => persona.cargo_id));
}

function guardarJefe(datos, usuario) {
  const fila = guardarEnCatalogo('Jefes', datos, usuario, { dependencia: textoCorto(datos.dependencia, 100) }, 'Ya hay un jefe con ese nombre.');
  return jefeParaPanel(fila, contar(leerFilas('Personal'), (persona) => persona.jefe_id));
}

function guardarEnCatalogo(nombreHoja, datos, usuario, campos, repetido) {
  const nombre = textoCorto(datos.nombre, 120).replace(/\s+/g, ' ');
  if (nombre.length < 3) throw errorApi('datos_invalidos', 'Escribe el nombre.');
  return conBloqueo(() => {
    const filas = leerFilas(nombreHoja);
    if (filas.some((fila) => fila.id !== datos.id && String(fila.nombre).toLowerCase() === nombre.toLowerCase())) {
      throw errorApi('ya_registrado', repetido);
    }
    const actual = datos.id && filas.find((fila) => fila.id === datos.id);
    const fila = Object.assign(
      {}, actual || { id: Utilities.getUuid(), creado_por: usuario.correo, creado_en: new Date().toISOString() },
      campos, { nombre, activo: datos.activo === false ? 'no' : 'si' }
    );
    // Con un id que ya no existe, reemplazarFila responde el error.
    if (datos.id) reemplazarFila(nombreHoja, datos.id, fila);
    else agregarFila(nombreHoja, fila);
    return fila;
  });
}

function eliminarRequisito(id) {
  return conBloqueo(() => {
    if (leerFilas('Cargos').some((fila) => requisitosDeCargo(fila)[id])) {
      throw errorApi('en_uso', 'Hay cargos que piden este requisito. Quítalo de ellos o desactívalo.');
    }
    if (leerFilas('Soportes').some((fila) => fila.requisito_id === id)) {
      throw errorApi('en_uso', 'Hay personas con soportes de este requisito. Desactívalo para que no se pida más.');
    }
    eliminarFila('Requisitos', id);
    return { id };
  });
}

const eliminarCargo = (id) => eliminarSinPersonal('Cargos', 'cargo_id', id, 'Hay personas con este cargo. Desactívalo para que no se asigne a nadie más.');
const eliminarJefe = (id) => eliminarSinPersonal('Jefes', 'jefe_id', id, 'Este jefe tiene personas a su cargo. Pásalas a otro o desactívalo.');

function eliminarSinPersonal(nombreHoja, columna, id, enUso) {
  return conBloqueo(() => {
    if (leerFilas('Personal').some((fila) => fila[columna] === id)) throw errorApi('en_uso', enUso);
    eliminarFila(nombreHoja, id);
    return { id };
  });
}
