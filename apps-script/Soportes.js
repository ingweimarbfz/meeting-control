/**
 * Contratos y soportes de cada persona, y cuánto cumple de lo que exige su cargo.
 * Quien no alcanza el equipo de la persona tampoco alcanza sus archivos.
 */
const DIAS_DE_AVISO = 30;
// [grupo, tipo, exige fecha de terminación]
const TIPOS_DE_CONTRATO = [
  ['Vinculación directa', 'Término indefinido', false],
  ['Vinculación directa', 'Término fijo', true],
  ['Vinculación directa', 'Obra o labor', false],
  ['Vinculación directa', 'Nombramiento', false],
  ['Contratación por servicios', 'Prestación de servicios', true],
  ['Contratación por servicios', 'Contrato por evento', true],
  ['Por medio de otra empresa', 'Empresa temporal', true],
  ['Por medio de otra empresa', 'Cooperativa de trabajo asociado', true],
  ['Por medio de otra empresa', 'Tercerización', true],
  ['Formación y prácticas', 'Contrato de aprendizaje', true],
  ['Formación y prácticas', 'Práctica académica', true],
  ['Otras modalidades', 'Voluntariado', false],
  ['Otras modalidades', 'Comisión de servicios', true],
  ['Otras modalidades', 'Convenio', false],
  ['Otras modalidades', 'Otro', false],
];

/** Suma días a una fecha AAAA-MM-DD. */
const sumarDias = (fecha, dias) => new Date(Date.parse(fecha + 'T00:00:00Z') + dias * 24 * HORA_MS).toISOString().slice(0, 10);

/** Del 31 de enero, un mes después es el último día de febrero. */
function sumarMeses(fecha, meses) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(anio, mes + meses, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes - 1 + meses, Math.min(dia, ultimoDia))).toISOString().slice(0, 10);
}

/** Vale hasta el día del vencimiento inclusive. Sin fecha no vence. */
function estadoPorFecha(vence) {
  const hoy = hoyEnColombia();
  if (!vence) return 'vigente';
  if (vence < hoy) return 'vencido';
  return vence <= sumarDias(hoy, DIAS_DE_AVISO) ? 'por_vencer' : 'vigente';
}

/** Lo que hace falta para calcular el cumplimiento de cualquier persona. Se lee una vez por solicitud. */
function leerVinculacion() {
  const porPersona = (nombreHoja) => {
    const grupos = {};
    leerFilas(nombreHoja).forEach((fila) => { (grupos[fila.persona_id] = grupos[fila.persona_id] || []).push(fila); });
    return grupos;
  };
  return {
    requisitos: leerFilas('Requisitos').map(requisitoParaPanel),
    cargos: Object.fromEntries(leerFilas('Cargos').map((fila) => [fila.id, requisitosDeCargo(fila)])),
    contratos: porPersona('Contratos'),
    soportes: porPersona('Soportes'),
    chequeos: porPersona('Chequeos'),
    vacaciones: porPersona('Vacaciones'),
  };
}

/** Sin fecha de expedición cuenta el día en que se cargó. */
const fechaDeSoporte = (fila) => (fila.expedido || fila.creado_en.slice(0, 10)) + fila.creado_en;

/** Solo cuenta el soporte más reciente de cada requisito: el que se renovó ya no vence. */
function soportesActuales(soportes) {
  const actuales = {};
  soportes.forEach((fila) => {
    const otro = actuales[fila.requisito_id];
    if (fila.requisito_id && (!otro || fechaDeSoporte(fila) > fechaDeSoporte(otro))) actuales[fila.requisito_id] = fila;
  });
  return actuales;
}

/** Los requisitos activos que se exigen a todos y los que añade su cargo, con el estado de cada uno. */
function cumplimientoDe(persona, vinculacion) {
  const delCargo = vinculacion.cargos[persona.cargo_id] || {};
  const actuales = soportesActuales(vinculacion.soportes[persona.id] || []);
  const requisitos = vinculacion.requisitos
    .filter((requisito) => requisito.activo && (requisito.todos || delCargo[requisito.id]))
    .sort((a, b) => SECCIONES_REQUISITO.indexOf(a.seccion) - SECCIONES_REQUISITO.indexOf(b.seccion))
    .map(({ id, nombre, seccion, todos, meses }) => {
      const soporte = actuales[id];
      return {
        id, nombre, seccion, meses,
        obligatorio: todos || delCargo[id] === 'obligatorio',
        estado: soporte ? estadoPorFecha(soporte.vence) : 'faltante',
        soporteId: soporte ? soporte.id : '',
      };
    });
  const obligatorios = requisitos.filter((requisito) => requisito.obligatorio);
  const cumplidos = obligatorios.filter(({ estado }) => estado === 'vigente' || estado === 'por_vencer').length;
  return {
    requisitos,
    obligatorios: obligatorios.length,
    cumplidos,
    // Hacia abajo: 100 solo si no falta nada.
    porcentaje: obligatorios.length ? Math.floor(cumplidos * 100 / obligatorios.length) : 100,
  };
}

const estadoDeContrato = (fila) => (fila.inicia > hoyEnColombia() ? 'por_iniciar' : estadoPorFecha(fila.termina));

/** El contrato en curso; si no hay, el próximo, y si tampoco, el último que venció. */
function resumenDeContrato(contratos) {
  const conEstado = contratos.map((fila) => ({ fila, estado: estadoDeContrato(fila) }));
  const masReciente = (lista) => lista.sort((a, b) => b.fila.inicia.localeCompare(a.fila.inicia))[0];
  const futuros = conEstado.filter(({ estado }) => estado === 'por_iniciar').sort((a, b) => a.fila.inicia.localeCompare(b.fila.inicia));
  const actual = masReciente(conEstado.filter(({ estado }) => estado === 'vigente' || estado === 'por_vencer'))
    || futuros[0] || masReciente(conEstado.filter(({ estado }) => estado === 'vencido'));
  if (!actual) return { id: '', estado: 'sin_contrato', tipo: '', termina: '' };
  // Si ya hay otro que empieza a más tardar al día siguiente, no hay nada que renovar.
  const renovado = actual.estado === 'por_vencer' && futuros.some(({ fila }) => fila.inicia <= sumarDias(actual.fila.termina, 1));
  return { id: actual.fila.id, estado: renovado ? 'vigente' : actual.estado, tipo: actual.fila.tipo, termina: actual.fila.termina };
}

/** La hoja de vida con todo lo que se lleva de la persona. */
function trabajadorCompleto(fila, vinculacion) {
  const contratos = vinculacion.contratos[fila.id] || [];
  const soportes = vinculacion.soportes[fila.id] || [];
  const actuales = soportesActuales(soportes);
  return Object.assign(trabajadorParaPanel(fila), {
    contrato: resumenDeContrato(contratos),
    cumplimiento: cumplimientoDe(fila, vinculacion),
    chequeos: chequeosDe(vinculacion.chequeos[fila.id] || []),
    vacaciones: vacacionesDe(contratos, vinculacion.vacaciones[fila.id] || []),
    contratos: contratos.map(contratoParaPanel).sort((a, b) => b.inicia.localeCompare(a.inicia)),
    soportes: soportes
      .sort((a, b) => fechaDeSoporte(b).localeCompare(fechaDeSoporte(a)))
      .map((soporte) => Object.assign(soporteParaPanel(soporte), {
        reemplazado: Boolean(soporte.requisito_id) && actuales[soporte.requisito_id] !== soporte,
      })),
  });
}

function contratoParaPanel(fila) {
  return {
    id: fila.id,
    tipo: fila.tipo,
    numero: fila.numero,
    inicia: fila.inicia,
    termina: fila.termina,
    horas: Number(fila.horas) || 0,
    cargo: fila.cargo,
    notas: fila.notas,
    estado: estadoDeContrato(fila),
    conArchivo: Boolean(fila.archivo_id),
  };
}

function soporteParaPanel(fila) {
  return {
    id: fila.id,
    requisitoId: fila.requisito_id,
    nombre: fila.nombre,
    seccion: fila.seccion,
    entidad: fila.entidad,
    expedido: fila.expedido,
    vence: fila.vence,
    horas: Number(fila.horas) || 0,
    notas: fila.notas,
    estado: estadoPorFecha(fila.vence),
    verificadoPor: fila.verificado_por,
    verificadoEn: fila.verificado_en,
  };
}

function validarFecha(valor, mensaje) {
  const fecha = textoCorto(valor, 10);
  if (fecha && !fechaValida(fecha)) throw errorApi('datos_invalidos', mensaje);
  return fecha;
}

function validarHoras(valor, maximo) {
  const horas = Number(valor) || 0;
  if (!Number.isInteger(horas) || horas < 0 || horas > maximo) throw errorApi('datos_invalidos', 'Las horas van de 1 a ' + maximo + ', sin decimales.');
  return horas || '';
}

function guardarContrato(datos, usuario) {
  const tipo = TIPOS_DE_CONTRATO.find(([, nombre]) => nombre === datos.tipo);
  if (!tipo) throw errorApi('datos_invalidos', 'Elige el tipo de contrato.');
  const inicia = validarFecha(datos.inicia, 'Escribe una fecha de inicio válida.');
  const termina = validarFecha(datos.termina, 'Escribe una fecha de terminación válida.');
  if (!inicia) throw errorApi('datos_invalidos', 'Escribe la fecha de inicio.');
  if (tipo[2] && !termina) throw errorApi('datos_invalidos', 'Este tipo de contrato necesita la fecha de terminación.');
  if (termina && termina < inicia) throw errorApi('datos_invalidos', 'La terminación no puede ser anterior al inicio.');
  const campos = {
    tipo: datos.tipo, inicia, termina, numero: textoCorto(datos.numero, 40), horas: validarHoras(datos.horas, 72), notas: textoCorto(datos.notas, 500),
  };
  return guardarConArchivo('Contratos', datos, usuario, 'Contrato', (persona, actual) => {
    // Queda el cargo que tenía al firmar, aunque después cambie.
    const cargo = actual ? null : leerFilas('Cargos').find((fila) => fila.id === persona.cargo_id);
    return actual ? campos : Object.assign({ cargo: cargo ? cargo.nombre : '' }, campos);
  });
}

function guardarSoporte(datos, usuario) {
  const requisito = datos.requisitoId ? leerFilas('Requisitos').map(requisitoParaPanel).find(({ id }) => id === datos.requisitoId) : null;
  if (datos.requisitoId && !requisito) throw errorApi('datos_invalidos', 'Ese requisito ya no existe. Recarga la página.');
  const nombre = requisito ? requisito.nombre : textoCorto(datos.nombre, 120).replace(/\s+/g, ' ');
  if (nombre.length < 3) throw errorApi('datos_invalidos', 'Escribe el nombre del soporte.');
  const seccion = requisito ? requisito.seccion : datos.seccion;
  if (!SECCIONES_REQUISITO.includes(seccion)) throw errorApi('datos_invalidos', 'Elige la sección del soporte.');
  const expedido = validarFecha(datos.expedido, 'Escribe una fecha de expedición válida.');
  if (expedido > hoyEnColombia()) throw errorApi('datos_invalidos', 'La fecha de expedición no puede ser futura.');
  let vence = validarFecha(datos.vence, 'Escribe una fecha de vencimiento válida.');
  if (!vence && requisito && requisito.meses) {
    if (!expedido) throw errorApi('datos_invalidos', 'Este requisito vence. Escribe la fecha de expedición o la de vencimiento.');
    vence = sumarMeses(expedido, requisito.meses);
  }
  if (expedido && vence && vence < expedido) throw errorApi('datos_invalidos', 'El vencimiento no puede ser anterior a la expedición.');
  if (!datos.id && !datos.archivo) throw errorApi('datos_invalidos', 'Elige el archivo del soporte.');
  // Al corregirlo hay que revisarlo de nuevo contra el original.
  const campos = {
    requisito_id: requisito ? requisito.id : '', nombre, seccion, expedido, vence,
    entidad: textoCorto(datos.entidad, 120), horas: validarHoras(datos.horas, 10000), notas: textoCorto(datos.notas, 500),
    verificado_por: '', verificado_en: '',
  };
  return guardarConArchivo('Soportes', datos, usuario, nombre, () => campos);
}

/** Crea o corrige una fila de la persona. El archivo anterior se descarta solo cuando la fila ya cambió. */
function guardarConArchivo(nombreHoja, datos, usuario, titulo, camposDe) {
  const { documento } = buscarTrabajador(leerFilas('Personal'), datos.personaId, usuario);
  const archivo = datos.archivo && validarArchivo(datos.archivo);
  const nuevoId = archivo && subirArchivo(archivo, documento + ' - ' + titulo);
  let anteriorId;
  let respuesta;
  try {
    respuesta = conBloqueo(() => {
      const persona = buscarTrabajador(leerFilas('Personal'), datos.personaId, usuario);
      const actual = datos.id && buscarDePersona(nombreHoja, datos.id, persona);
      const fila = Object.assign(
        {}, actual || { id: Utilities.getUuid(), persona_id: persona.id, creado_por: usuario.correo, creado_en: new Date().toISOString() },
        camposDe(persona, actual), nuevoId ? { archivo_id: nuevoId, archivo_tipo: archivo.tipo } : {}
      );
      if (actual) {
        Object.assign(fila, { actualizado_por: usuario.correo, actualizado_en: new Date().toISOString() });
        reemplazarFila(nombreHoja, actual.id, fila);
      } else {
        agregarFila(nombreHoja, fila);
      }
      anteriorId = nuevoId && actual && actual.archivo_id;
      return trabajadorCompleto(persona, leerVinculacion());
    });
  } catch (error) {
    descartarArchivo(nuevoId);
    throw error;
  }
  descartarArchivo(anteriorId);
  return respuesta;
}

function buscarDePersona(nombreHoja, id, persona) {
  const fila = leerFilas(nombreHoja).find((otra) => otra.id === id && otra.persona_id === persona.id);
  if (!fila) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
  return fila;
}

function eliminarConArchivo(nombreHoja, datos, usuario) {
  let archivoId;
  const respuesta = conBloqueo(() => {
    const persona = buscarTrabajador(leerFilas('Personal'), datos.personaId, usuario);
    const fila = buscarDePersona(nombreHoja, datos.id, persona);
    eliminarFila(nombreHoja, fila.id);
    archivoId = fila.archivo_id;
    return trabajadorCompleto(persona, leerVinculacion());
  });
  descartarArchivo(archivoId);
  return respuesta;
}

/** Deja constancia de quién lo comparó con el original. */
function verificarSoporte(datos, usuario) {
  return conBloqueo(() => {
    const persona = buscarTrabajador(leerFilas('Personal'), datos.personaId, usuario);
    const fila = buscarDePersona('Soportes', datos.id, persona);
    const verificado = datos.verificado === true;
    reemplazarFila('Soportes', fila.id, Object.assign(fila, {
      verificado_por: verificado ? usuario.correo : '', verificado_en: verificado ? new Date().toISOString() : '',
    }));
    return trabajadorCompleto(persona, leerVinculacion());
  });
}

function verArchivo(nombreHoja, datos, usuario) {
  const persona = buscarTrabajador(leerFilas('Personal'), datos.personaId, usuario);
  const fila = buscarDePersona(nombreHoja, datos.id, persona);
  if (!fila.archivo_id) throw errorApi('no_existe', 'Este contrato no tiene archivo.');
  return descargarArchivo(fila.archivo_id, fila.archivo_tipo);
}

/** Necesita el turno. Borra las filas de la persona y devuelve los archivos por descartar. */
function eliminarVinculacion(personaId) {
  return ['Contratos', 'Soportes', 'Chequeos', 'Vacaciones'].flatMap((nombreHoja) =>
    leerFilas(nombreHoja).filter((fila) => fila.persona_id === personaId).map((fila) => {
      eliminarFila(nombreHoja, fila.id);
      return fila.archivo_id;
    })
  );
}
