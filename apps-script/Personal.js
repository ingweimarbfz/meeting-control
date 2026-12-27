/**
 * Hojas de vida del personal vinculado. Cada persona está a cargo de un jefe, y quien no es
 * administrador solo alcanza los equipos que le autorizaron (`usuario.equipos`).
 */
const TIPOS_DOCUMENTO = ['CC', 'CE', 'PA', 'PPT'];
const ESTADOS_PERSONAL = ['Activo', 'Inactivo'];
const NIVELES_EDUCATIVOS = ['Primaria', 'Bachillerato', 'Técnico', 'Tecnólogo', 'Profesional', 'Especialización', 'Maestría', 'Doctorado'];
const TODOS_LOS_EQUIPOS = 'todos';

/** 'todos' o los id de los jefes cuyos equipos ve. Vacío o dañado: ninguno. */
function equiposDe(fila) {
  if (tieneAccesoTotal(fila) || fila.equipos === TODOS_LOS_EQUIPOS) return TODOS_LOS_EQUIPOS;
  try {
    const equipos = JSON.parse(fila.equipos);
    return Array.isArray(equipos) ? equipos : [];
  } catch (_error) {
    return [];
  }
}

const alcanzaEquipo = (usuario, jefeId) => usuario.equipos === TODOS_LOS_EQUIPOS || usuario.equipos.includes(jefeId);

function trabajadorParaPanel(fila) {
  return {
    id: fila.id,
    tipoDocumento: fila.tipo_documento,
    documento: String(fila.documento),
    nombres: fila.nombres,
    apellidos: fila.apellidos,
    nacimiento: fila.nacimiento,
    sexo: fila.sexo,
    celular: String(fila.celular),
    correo: fila.correo,
    direccion: fila.direccion,
    departamento: fila.departamento,
    ciudad: fila.ciudad,
    zonaTipo: fila.zona_tipo,
    zonaNombre: fila.zona_nombre,
    cargoId: fila.cargo_id,
    jefeId: fila.jefe_id,
    ingreso: fila.ingreso,
    estado: fila.estado,
    nivelEducativo: fila.nivel_educativo,
    profesion: fila.profesion,
    institucion: fila.institucion,
    eps: fila.eps,
    arl: fila.arl,
    pension: fila.pension,
    cesantias: fila.cesantias,
    emergenciaNombre: fila.emergencia_nombre,
    emergenciaCelular: String(fila.emergencia_celular),
    notas: fila.notas,
    actualizadoPor: fila.actualizado_por || fila.creado_por,
    actualizadoEn: fila.actualizado_en || fila.creado_en,
  };
}

/** Las personas, los jefes que alcanza este usuario y los cargos y requisitos para mostrarlas. */
function verPersonal(usuario) {
  const vinculacion = leerVinculacion();
  return {
    niveles: NIVELES_EDUCATIVOS,
    secciones: SECCIONES_REQUISITO,
    tiposContrato: TIPOS_DE_CONTRATO.map(([grupo, nombre, exigeFin]) => ({ grupo, nombre, exigeFin })),
    tiposVacaciones: TIPOS_DE_VACACIONES,
    megasMaximas: MEGAS_MAXIMAS,
    requisitos: vinculacion.requisitos,
    cargos: leerFilas('Cargos').map((fila) => cargoParaPanel(fila)).sort(porNombre),
    jefes: leerFilas('Jefes').filter((fila) => alcanzaEquipo(usuario, fila.id)).map((fila) => jefeParaPanel(fila)).sort(porNombre),
    personas: leerFilas('Personal')
      .filter((fila) => alcanzaEquipo(usuario, fila.jefe_id))
      .map((fila) => trabajadorCompleto(fila, vinculacion))
      .sort((a, b) => a.nombres.localeCompare(b.nombres) || a.apellidos.localeCompare(b.apellidos)),
  };
}

function guardarTrabajador(datos, usuario) {
  const campos = validarTrabajador(datos);
  if (!datos.id && datos.autoriza !== true) throw errorApi('datos_invalidos', 'Falta confirmar que la persona autorizó el uso de sus datos.');
  return conBloqueo(() => {
    const personal = leerFilas('Personal');
    const actual = datos.id && buscarTrabajador(personal, datos.id, usuario);
    const activoOIgual = (nombreHoja, id, anterior) =>
      leerFilas(nombreHoja).some((fila) => fila.id === id && (fila.activo === 'si' || id === anterior));
    if (!activoOIgual('Cargos', campos.cargo_id, actual && actual.cargo_id)) throw errorApi('datos_invalidos', 'Elige el cargo. Si no aparece, recarga la página.');
    if (!alcanzaEquipo(usuario, campos.jefe_id) || !activoOIgual('Jefes', campos.jefe_id, actual && actual.jefe_id)) {
      throw errorApi('datos_invalidos', 'Elige el jefe. Si no aparece, recarga la página.');
    }
    const repetida = personal.find((fila) => String(fila.documento) === campos.documento && fila.id !== datos.id);
    if (repetida) {
      throw errorApi('ya_registrado', alcanzaEquipo(usuario, repetida.jefe_id)
        ? 'Ese documento ya está en la hoja de vida de ' + repetida.nombres + ' ' + repetida.apellidos + '.'
        : 'Ese documento ya está registrado en otro equipo. Pídele a un administrador que lo revise.');
    }
    const ahora = new Date().toISOString();
    const persona = actual
      ? Object.assign({}, actual, campos, { actualizado_por: usuario.correo, actualizado_en: ahora })
      : Object.assign(campos, { id: Utilities.getUuid(), autorizado_en: ahora, creado_por: usuario.correo, creado_en: ahora });
    if (actual) reemplazarFila('Personal', actual.id, persona);
    else agregarFila('Personal', persona);
    return trabajadorCompleto(persona, leerVinculacion());
  });
}

function eliminarTrabajador(id) {
  const archivos = conBloqueo(() => {
    eliminarFila('Personal', id);
    return eliminarVinculacion(id);
  });
  archivos.forEach(descartarArchivo);
  return { id };
}

/** Una persona de otro equipo responde igual que una que no existe. */
function buscarTrabajador(personal, id, usuario) {
  const persona = personal.find((fila) => fila.id === id && alcanzaEquipo(usuario, fila.jefe_id));
  if (!persona) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
  return persona;
}

function validarTrabajador(datos) {
  const invalido = (mensaje) => errorApi('datos_invalidos', mensaje);
  const unaLinea = (valor, maximo) => textoCorto(valor, maximo).replace(/\s+/g, ' ');
  const celular = (valor) => textoCorto(valor, 30).replace(/[^0-9+]/g, '');
  const persona = Object.assign({
    tipo_documento: textoCorto(datos.tipoDocumento, 5),
    documento: textoCorto(datos.documento, 30).replace(/[^0-9a-z]/gi, '').toUpperCase(),
    nombres: unaLinea(datos.nombres, 60),
    apellidos: unaLinea(datos.apellidos, 60),
    nacimiento: textoCorto(datos.nacimiento, 10),
    sexo: textoCorto(datos.sexo, 30),
    celular: celular(datos.celular),
    correo: textoCorto(datos.correo, 120).toLowerCase(),
    direccion: textoCorto(datos.direccion, 150),
    cargo_id: textoCorto(datos.cargoId, 40),
    jefe_id: textoCorto(datos.jefeId, 40),
    ingreso: textoCorto(datos.ingreso, 10),
    estado: textoCorto(datos.estado, 20),
    nivel_educativo: textoCorto(datos.nivelEducativo, 40),
    profesion: unaLinea(datos.profesion, 100),
    institucion: unaLinea(datos.institucion, 120),
    eps: unaLinea(datos.eps, 80),
    arl: unaLinea(datos.arl, 80),
    pension: unaLinea(datos.pension, 80),
    cesantias: unaLinea(datos.cesantias, 80),
    emergencia_nombre: unaLinea(datos.emergenciaNombre, 100),
    emergencia_celular: celular(datos.emergenciaCelular),
    notas: textoCorto(datos.notas, 500),
  }, validarTerritorio(datos, false));
  if (persona.nombres.length < 2 || persona.apellidos.length < 2) throw invalido('Escribe los nombres y los apellidos.');
  if (!TIPOS_DOCUMENTO.includes(persona.tipo_documento)) throw invalido('Elige el tipo de documento.');
  if (!/^[0-9A-Z]{4,15}$/.test(persona.documento)) throw invalido('Escribe un número de documento válido.');
  if (!SEXOS.includes(persona.sexo)) throw invalido('Elige una opción en el campo sexo.');
  [persona.celular, persona.emergencia_celular].forEach((numero) => {
    if (numero && !/^\+?\d{7,15}$/.test(numero)) throw invalido('Escribe un celular válido o deja el campo vacío.');
  });
  if (persona.correo && !correoValido(persona.correo)) throw invalido('Escribe un correo válido o deja el campo vacío.');
  const hoy = hoyEnColombia();
  if (persona.nacimiento) {
    if (!fechaValida(persona.nacimiento)) throw invalido('Escribe una fecha de nacimiento válida.');
    if (Number(persona.nacimiento.slice(0, 4)) + 18 + persona.nacimiento.slice(4) > hoy) throw invalido('Solo se registran personas mayores de 18 años.');
  }
  if (persona.ingreso && !fechaValida(persona.ingreso)) throw invalido('Escribe una fecha de ingreso válida.');
  if (!ESTADOS_PERSONAL.includes(persona.estado)) throw invalido('Elige el estado.');
  if (persona.nivel_educativo && !NIVELES_EDUCATIVOS.includes(persona.nivel_educativo)) throw invalido('Elige el nivel de estudios.');
  return persona;
}

const hoyEnColombia = () => new Date(Date.now() - 5 * HORA_MS).toISOString().slice(0, 10);

/** "2026-02-30" no es válida: al convertirla cambia de día. */
function fechaValida(texto) {
  const fecha = /^(19|20)\d{2}-\d{2}-\d{2}$/.test(texto) ? new Date(texto + 'T00:00:00Z') : new Date(NaN);
  return !isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
}
