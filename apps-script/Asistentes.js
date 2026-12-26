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
  const distancia = exigirUbicacion(evento, datos);
  if (evento.codigo_dictado && textoCorto(datos.codigoDictado, 10) !== String(evento.codigo_dictado)) {
    throw errorApi('codigo_incorrecto', 'El código de la reunión no es correcto. Pídelo al organizador.');
  }

  // En la mesa un mismo equipo registra a todos.
  const maximo = mesa ? 0 : configuracionVigente().maximoPorCelular;
  const equipo = textoCorto(datos.equipoId, 36);
  if (maximo && !equipo) throw errorApi('datos_invalidos', 'Recarga la página e intenta de nuevo.');

  return guardarAsistente(
    evento,
    Object.assign(persona, {
      id,
      latitud: datos.latitud,
      longitud: datos.longitud,
      precision_m: Math.round(datos.precision),
      distancia_m: Math.round(distancia),
      ubicacion_estado: 'en_sitio',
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
    Object.assign(validarPersona(datos), {
      id: Utilities.getUuid(),
      ubicacion_estado: 'manual',
      sin_conexion: 'no',
      registrado_por: admin.correo,
    })
  );
}

/**
 * Guarda sin turnos para que muchas personas se registren a la vez: agrega la
 * fila (Google garantiza que dos no se pisan) y después comprueba si alguien se
 * adelantó con el mismo documento. Si pasó, retira la fila propia.
 * `maximo` es el límite de registros del mismo equipo en el evento; 0 es sin límite.
 */
function guardarAsistente(evento, asistente, maximo) {
  const delEvento = () => leerFilas('Asistentes').filter((fila) => fila.evento_id === evento.id);
  const existente = reciboSiExiste(delEvento(), asistente, maximo);
  if (existente) return existente;

  const hora = new Date().toISOString();
  agregarFila(
    'Asistentes',
    Object.assign(asistente, { evento_id: evento.id, hora_servidor: hora, autorizado_en: asistente.hora_dispositivo || hora })
  );
  SpreadsheetApp.flush();

  const filas = delEvento();
  const posicion = filas.map((fila) => fila.id).lastIndexOf(asistente.id);
  const previas = filas.slice(0, posicion);
  try {
    const repetido = reciboSiExiste(previas, asistente, maximo);
    if (repetido) retirarFila(asistente.id, 1);
    return repetido || recibo(posicion + 1, hora, previas, asistente, maximo, 1);
  } catch (error) {
    retirarFila(asistente.id, 0);
    throw error;
  }
}

/** Falla si la persona ya está o el equipo llegó al límite. El mismo envío repetido devuelve su recibo. */
function reciboSiExiste(filas, asistente, maximo) {
  // El celular reintenta si no recibió respuesta.
  const repetido = filas.findIndex((fila) => fila.id === asistente.id);
  if (repetido >= 0) return recibo(repetido + 1, filas[repetido].hora_servidor, filas, asistente, maximo, 0);
  if (filas.some((fila) => String(fila.documento) === asistente.documento)) {
    throw errorApi('ya_registrado', 'Este número de documento ya está registrado en el evento.');
  }
  if (maximo && contarDelEquipo(filas, asistente) >= maximo) {
    throw errorApi('limite_equipo', 'Este celular ya llegó al máximo de registros permitidos (' + maximo + '). Pide ayuda al organizador.');
  }
  return null;
}

function recibo(numero, hora, filas, asistente, maximo, nuevos) {
  const hechos = contarDelEquipo(filas, asistente) + nuevos;
  return { numero, hora, restantes: maximo ? Math.max(0, maximo - hechos) : null };
}

function contarDelEquipo(filas, asistente) {
  return filas.filter((fila) => asistente.equipo_id && fila.equipo_id === asistente.equipo_id).length;
}

/**
 * Quita la última fila con ese id. Un envío que llega dos veces a la vez conserva una:
 * las dos solicitudes ven la repetición, pero solo la primera en llegar aquí borra.
 */
function retirarFila(id, conservar) {
  conBloqueo(() => {
    const ids = leerFilas('Asistentes').map((fila) => fila.id);
    if (ids.filter((otro) => otro === id).length > conservar) hoja('Asistentes').deleteRow(ids.lastIndexOf(id) + 2);
  });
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
  return distancia;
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
    .map((fila) => ({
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
    }));
}

function eliminarAsistente(id) {
  return conBloqueo(() => {
    eliminarFila('Asistentes', id);
    return { id };
  });
}
