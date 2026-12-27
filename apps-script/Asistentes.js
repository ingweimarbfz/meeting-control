const SEXOS = ['Mujer', 'Hombre', 'Otro', 'Prefiero no decir'];
const HORA_MS = 3600000;
// Un registro guardado sin internet puede llegar hasta dos días después del cierre.
const ESPERA_SIN_CONEXION_MS = 48 * HORA_MS;
// El GPS de un celular se equivoca más bajo techo; se tolera hasta este margen.
const MARGEN_GPS_M = 100;

function registrarAsistencia(datos, token) {
  const evento = buscarEventoPorCodigo(datos.codigo);
  const mesa = modoDeRegistro(evento) === 'mesa' ? exigirMesa(token) : null;
  const persona = validarPersona(datos);
  const id = textoCorto(datos.id, 36);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw errorApi('datos_invalidos', 'Recarga la página e intenta de nuevo.');

  const ahora = Date.now();
  const capturado = Date.parse(datos.capturadoEn);
  const sinConexion = ahora - capturado > 2 * 60000;
  exigirHorario(evento, ahora, sinConexion ? capturado : ahora);
  const pide = loQuePide(evento);
  const ubicacion = pide.ubicacion ? exigirUbicacion(evento, datos) : { ubicacion_estado: 'sin_pedir' };
  if (evento.codigo_dictado && textoCorto(datos.codigoDictado, 10) !== String(evento.codigo_dictado)) {
    throw errorApi('codigo_incorrecto', 'El código de la reunión no es correcto. Pídelo al organizador.');
  }

  const foto = pide.foto ? validarFoto(datos.foto) : '';

  // En la mesa un mismo equipo registra a todos.
  const maximo = mesa ? 0 : configuracionVigente().maximoPorCelular;
  const equipo = textoCorto(datos.equipoId, 36);
  if (maximo && !equipo) throw errorApi('datos_invalidos', 'Recarga la página e intenta de nuevo.');

  return guardarAsistente(
    evento,
    Object.assign(persona, ubicacion, validarMedio(evento, datos, true), {
      id,
      foto,
      hora_dispositivo: Number.isNaN(capturado) ? '' : new Date(capturado).toISOString(),
      sin_conexion: sinConexion ? 'si' : 'no',
      equipo_id: equipo,
      registrado_por: mesa ? mesa.correo : '',
    }),
    maximo
  );
}

function agregarAsistente(datos, admin) {
  const evento = leerFilas('Eventos').find((fila) => fila.id === datos.eventoId);
  if (!evento) throw errorApi('no_existe', 'Ese evento ya no existe. Recarga la página.');
  return guardarAsistente(
    evento,
    Object.assign(validarPersona(datos), validarMedio(evento, datos, false), {
      id: Utilities.getUuid(),
      // Al agregar a mano la fotografía es opcional.
      foto: loQuePide(evento).foto && datos.foto ? validarFoto(datos.foto) : '',
      ubicacion_estado: 'manual',
      sin_conexion: 'no',
      registrado_por: admin.correo,
    })
  );
}

/** `maximo` es el límite de registros del mismo equipo en el evento; 0 es sin límite. */
function guardarAsistente(evento, asistente, maximo) {
  return guardarEnTurno({ maximo: maximo || 0, asistente: Object.assign(asistente, { evento_id: evento.id }) });
}

// Puestos de la cola en la caché. Apps Script atiende como máximo 30 solicitudes a la vez.
const PUESTOS = Array.from({ length: 200 }, (_valor, i) => 'cola_' + i);
const SEGUNDOS_EN_COLA = 60;

/**
 * Guarda por lotes para que muchas personas se registren a la vez. Cada solicitud
 * deja su registro en la cola; la que obtiene el turno escribe todo lo que haya y
 * las demás recogen su respuesta. Escribir sin turnos pierde filas.
 *
 * La cola solo ahorra tiempo: si un puesto se pierde o se pisa, su solicitud no
 * encuentra respuesta y guarda el registro ella misma al obtener el turno.
 * La solicitud trae un `asistente` de un evento o una `persona` que se registra en una lista.
 */
function guardarEnTurno(solicitud) {
  const cache = CacheService.getScriptCache();
  const propia = Object.assign({ turno: Utilities.getUuid() }, solicitud);
  const encolar = () =>
    cache.put(PUESTOS[Math.floor(Math.random() * PUESTOS.length)], JSON.stringify(propia), SEGUNDOS_EN_COLA);
  encolar();

  const bloqueo = LockService.getScriptLock();
  const limite = Date.now() + 20000;
  let revisar = Date.now() + 2500;
  while (Date.now() < limite) {
    const guardada = cache.get('respuesta_' + propia.turno);
    if (guardada) return abrirRespuesta(JSON.parse(guardada));
    // Si tarda, su puesto pudo pisarse. Repetirlo no duplica: el id del registro es el mismo.
    if (Date.now() > revisar) {
      encolar();
      revisar = Date.now() + 2500;
    }
    if (!bloqueo.tryLock(500)) continue;
    try {
      // Pudo guardarla otra solicitud mientras esta esperaba.
      const reciente = cache.get('respuesta_' + propia.turno);
      return abrirRespuesta(reciente ? JSON.parse(reciente) : guardarLote(propia, cache));
    } finally {
      bloqueo.releaseLock();
    }
  }
  throw errorApi('ocupado', 'Hay muchas solicitudes en este momento. Intenta de nuevo.');
}

function abrirRespuesta(respuesta) {
  if (respuesta.error) throw errorApi(respuesta.error.codigo, respuesta.error.mensaje);
  return respuesta.recibo;
}

/** Necesita el turno. Devuelve la respuesta de la solicitud propia y deja en la caché las demás. */
function guardarLote(propia, cache) {
  const cola = cache.getAll(PUESTOS);
  // Se vacían de una vez, para no borrar a quien ocupe un puesto mientras se escribe.
  cache.removeAll(Object.keys(cola));
  const ajenas = Object.values(cola).map((texto) => JSON.parse(texto)).filter((otra) => otra.turno !== propia.turno);
  const solicitudes = [propia].concat(ajenas);
  const respuestas = {};
  const guardarNuevas = (nombre, suyas, resolverUna, antes) => {
    if (!suyas.length) return;
    const filas = leerFilas(nombre);
    const guardadas = filas.length;
    suyas.forEach((solicitud) => {
      respuestas['respuesta_' + solicitud.turno] = JSON.stringify(resolverUna(solicitud, filas));
    });
    const nuevas = filas.slice(guardadas);
    if (antes) antes(nuevas);
    agregarFilas(nombre, nuevas);
  };
  guardarNuevas('Asistentes', solicitudes.filter((s) => s.asistente), resolver, (nuevas) => guardarFotos(nuevas.filter((fila) => fila.foto)));
  guardarNuevas('Personas', solicitudes.filter((s) => s.persona), resolverPersona);
  // Nadie recibe una confirmación antes de que su registro esté en la hoja.
  SpreadsheetApp.flush();
  cache.putAll(respuestas, SEGUNDOS_EN_COLA);
  return JSON.parse(respuestas['respuesta_' + propia.turno]);
}

/** Comprueba el registro contra las filas del evento y, si es nuevo, lo agrega a `filas`. */
function resolver({ asistente, maximo }, filas) {
  const delEvento = filas.filter((fila) => fila.evento_id === asistente.evento_id);
  const hechos = delEvento.filter((fila) => asistente.equipo_id && fila.equipo_id === asistente.equipo_id).length;
  const recibo = (numero, hora, total) => ({ recibo: { numero, hora, restantes: maximo ? Math.max(0, maximo - total) : null } });
  const rechazo = (codigo, mensaje) => ({ error: { codigo, mensaje } });

  // El celular reintenta si no recibió respuesta: el mismo envío no se guarda dos veces.
  const repetido = delEvento.findIndex((fila) => fila.id === asistente.id);
  if (repetido >= 0) return recibo(repetido + 1, delEvento[repetido].hora_servidor, hechos);
  if (delEvento.some((fila) => String(fila.documento) === asistente.documento)) {
    return rechazo('ya_registrado', 'Este número de documento ya está registrado en el evento.');
  }
  if (maximo && hechos >= maximo) {
    return rechazo('limite_equipo', 'Este celular ya llegó al máximo de registros permitidos (' + maximo + '). Pide ayuda al organizador.');
  }
  const hora = new Date().toISOString();
  filas.push(Object.assign(asistente, { hora_servidor: hora, autorizado_en: asistente.hora_dispositivo || hora }));
  return recibo(delEvento.length + 1, hora, hechos + 1);
}

function exigirHorario(evento, ahora, momento) {
  const estado = estadoEvento(evento, momento);
  if (estado === 'programado') throw errorApi('evento_programado', 'El registro de este evento todavía no ha empezado.');
  const tarde = ahora > Date.parse(evento.termina) + ESPERA_SIN_CONEXION_MS;
  if (estado === 'cerrado' || tarde) throw errorApi('evento_cerrado', 'El registro de este evento ya cerró.');
}

function exigirUbicacion(evento, datos) {
  const precision = datos.precision;
  if (!coordenadaValida(datos.latitud, 90) || !coordenadaValida(datos.longitud, 180) || !(typeof precision === 'number' && precision >= 0)) {
    throw errorApi('sin_ubicacion', 'Necesitamos tu ubicación para confirmar que estás en el evento.');
  }
  const distancia = distanciaEnMetros(datos.latitud, datos.longitud, Number(evento.latitud), Number(evento.longitud));
  if (distancia - Math.min(precision, MARGEN_GPS_M) > Number(evento.radio_m)) {
    throw precision > 2 * MARGEN_GPS_M
      ? errorApi('gps_impreciso', 'La señal de GPS es débil. Acércate a una ventana o sal un momento e intenta de nuevo.')
      : errorApi('fuera_del_lugar', 'No estás en el lugar del evento. Si crees que es un error, pide ayuda al organizador.');
  }
  return {
    latitud: datos.latitud,
    longitud: datos.longitud,
    precision_m: Math.round(precision),
    distancia_m: Math.round(distancia),
    ubicacion_estado: 'en_sitio',
  };
}

function distanciaEnMetros(lat1, lon1, lat2, lon2) {
  const rad = (grados) => (grados * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function validarPersona(datos) {
  const invalido = (mensaje) => errorApi('datos_invalidos', mensaje);
  const persona = {
    nombre: textoCorto(datos.nombre, 100).replace(/\s+/g, ' '),
    documento: textoCorto(datos.documento, 30).replace(/[^0-9a-z]/gi, '').toUpperCase(),
    celular: textoCorto(datos.celular, 30).replace(/[^0-9+]/g, ''),
    correo: textoCorto(datos.correo, 120).toLowerCase(),
    sexo: textoCorto(datos.sexo, 30),
    direccion: textoCorto(datos.direccion, 150),
    mayor_de_edad: 'si',
    autorizacion_version: Number(datos.autorizacionVersion) || 1,
  };
  if (persona.nombre.length < 3) throw invalido('Escribe el nombre y los apellidos.');
  if (!/^[0-9A-Z]{4,15}$/.test(persona.documento)) throw invalido('Escribe un número de documento válido.');
  if (persona.celular && !/^\+?\d{7,15}$/.test(persona.celular)) throw invalido('Escribe un celular válido o deja el campo vacío.');
  if (persona.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(persona.correo)) throw invalido('Escribe un correo válido o deja el campo vacío.');
  if (!SEXOS.includes(persona.sexo)) throw invalido('Elige una opción en el campo sexo.');
  if (datos.mayorDeEdad !== true) throw invalido('Solo pueden registrarse personas mayores de 18 años.');
  if (datos.autoriza !== true) throw invalido('Falta aceptar la autorización de datos.');
  return persona;
}

function listarAsistentes(eventoId) {
  return leerFilas('Asistentes')
    .filter((fila) => fila.evento_id === eventoId)
    .map(asistenteParaPanel);
}

function asistenteParaPanel(fila) {
  return {
    id: fila.id,
    nombre: fila.nombre,
    documento: String(fila.documento),
    celular: String(fila.celular),
    correo: fila.correo,
    sexo: fila.sexo,
    direccion: fila.direccion,
    distanciaM: fila.distancia_m === '' ? null : Number(fila.distancia_m),
    ubicacion: fila.ubicacion_estado,
    hora: fila.sin_conexion === 'si' ? fila.hora_dispositivo : fila.hora_servidor,
    sinConexion: fila.sin_conexion === 'si',
    equipoId: fila.equipo_id,
    registradoPor: fila.registrado_por,
    conFoto: Boolean(fila.foto_libro),
    medio: fila.medio || '',
    medioDetalle: fila.medio_detalle || '',
    actualizadoPor: fila.actualizado_por || '',
    actualizadoEn: fila.actualizado_en || '',
  };
}

/** Corrige los datos que dio la persona. La hora, la ubicación, la foto y lo que autorizó no cambian. */
function editarAsistente(datos, admin) {
  exigirEdicion('editarAsistentes');
  const campos = validarPersona(Object.assign({}, datos, { mayorDeEdad: true, autoriza: true }));
  delete campos.mayor_de_edad;
  delete campos.autorizacion_version;
  return conBloqueo(() => {
    const filas = leerFilas('Asistentes');
    const actual = filas.find((fila) => fila.id === datos.id);
    if (!actual) throw errorApi('no_existe', 'Ese registro ya no existe. Recarga la página.');
    if (filas.some((fila) => fila.evento_id === actual.evento_id && fila.id !== actual.id && String(fila.documento) === campos.documento)) {
      throw errorApi('ya_registrado', 'Otra persona de este evento ya tiene ese número de documento.');
    }
    const evento = leerFilas('Eventos').find((fila) => fila.id === actual.evento_id);
    const cambioMedio = datos.medio !== undefined && (datos.medio !== actual.medio || datos.medioDetalle !== actual.medio_detalle);
    // Si el evento ya no lo pregunta, se conserva lo que respondió.
    if (cambioMedio && evento && evento.pide_medio === 'si') Object.assign(campos, validarMedio(evento, datos, false));
    const nuevo = Object.assign({}, actual, campos, { actualizado_por: admin.correo, actualizado_en: new Date().toISOString() });
    reemplazarFila('Asistentes', actual.id, nuevo);
    return asistenteParaPanel(nuevo);
  });
}

function eliminarAsistente(id) {
  return conBloqueo(() => {
    eliminarFoto(leerFilas('Asistentes').find((fila) => fila.id === id));
    eliminarFila('Asistentes', id);
    return { id };
  });
}
