// Un solo emoji, igual que en src/emoji.ts.
const EMOJI_EVENTO = /^(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}[\p{Emoji_Modifier}\ufe0f]*(?:\u200d\p{Extended_Pictographic}[\p{Emoji_Modifier}\ufe0f]*)*)$/u;

/** Un evento recibe registros solo entre su hora de inicio y la de cierre. */
function buscarEventoPorCodigo(codigo) {
  const buscado = String(codigo || '').trim().toUpperCase();
  const cache = CacheService.getScriptCache();
  const guardado = buscado && cache.get('evento_' + buscado);
  if (guardado) return JSON.parse(guardado);
  const evento = buscado && leerFilas('Eventos').find((fila) => fila.codigo === buscado);
  if (!evento) throw errorApi('evento_no_existe', 'No encontramos este evento. Revisa el código QR.');
  cache.put('evento_' + buscado, JSON.stringify(evento), 120);
  return evento;
}

/** Nunca incluye quién se registró, el punto GPS ni el código que se dice en la reunión. */
function verEventoPublico(codigo) {
  const evento = buscarEventoPorCodigo(codigo);
  const pide = loQuePide(evento);
  const pideMedio = evento.pide_medio === 'si';
  return {
    codigo: evento.codigo,
    nombre: evento.nombre,
    emoji: evento.emoji || '',
    lugar: evento.lugar,
    direccion: evento.direccion,
    inicia: evento.inicia,
    termina: evento.termina,
    estado: estadoEvento(evento, Date.now()),
    pideCodigo: Boolean(evento.codigo_dictado),
    pideUbicacion: pide.ubicacion,
    pideFoto: pide.foto,
    // Vacío: el evento no pregunta cómo se enteraron.
    medios: pideMedio ? mediosDeConvocatoria(configuracionVigente()) : [],
    modo: modoDeRegistro(evento),
    maximoPorCelular: configuracionVigente().maximoPorCelular,
  };
}

/** Cada evento puede apartarse de la regla general de Configuración. */
function modoDeRegistro(evento) {
  return evento.modo_registro || configuracionVigente().modoRegistro;
}

function estadoEvento(evento, momento) {
  if (momento < Date.parse(evento.inicia)) return 'programado';
  return momento < Date.parse(evento.termina) ? 'abierto' : 'cerrado';
}

function listarEventos() {
  const totales = {};
  leerFilas('Asistentes').forEach((fila) => {
    totales[fila.evento_id] = (totales[fila.evento_id] || 0) + 1;
  });
  return leerFilas('Eventos')
    .map((evento) => eventoParaPanel(evento, totales[evento.id] || 0))
    .sort((a, b) => Date.parse(b.inicia) - Date.parse(a.inicia));
}

function eventoParaPanel(evento, asistentes) {
  return {
    id: evento.id,
    codigo: evento.codigo,
    nombre: evento.nombre,
    emoji: evento.emoji || '',
    tipo: evento.tipo,
    lugar: evento.lugar,
    direccion: evento.direccion,
    inicia: evento.inicia,
    termina: evento.termina,
    latitud: evento.latitud === '' ? null : Number(evento.latitud),
    longitud: evento.longitud === '' ? null : Number(evento.longitud),
    radioM: Number(evento.radio_m),
    codigoDictado: String(evento.codigo_dictado || ''),
    responsable: evento.responsable || '',
    modoRegistro: evento.modo_registro || '',
    pideUbicacion: evento.pide_ubicacion !== 'no',
    pideFoto: evento.pide_foto === 'si',
    pideMedio: evento.pide_medio === 'si',
    estado: estadoEvento(evento, Date.now()),
    asistentes,
  };
}

function guardarEvento(datos, admin) {
  const campos = validarEvento(datos);
  return conBloqueo(() => {
    const eventos = leerFilas('Eventos');
    let evento;
    if (datos.id) {
      const actual = eventos.find((fila) => fila.id === datos.id);
      evento = Object.assign({}, actual, campos);
      reemplazarFila('Eventos', datos.id, evento);
      CacheService.getScriptCache().remove('evento_' + evento.codigo);
    } else {
      evento = Object.assign(campos, {
        id: Utilities.getUuid(),
        codigo: codigoNuevo(eventos.map((fila) => fila.codigo)),
        creado_por: admin.correo,
        creado_en: new Date().toISOString(),
      });
      agregarFila('Eventos', evento);
    }
    const asistentes = leerFilas('Asistentes').filter((fila) => fila.evento_id === evento.id).length;
    return eventoParaPanel(evento, asistentes);
  });
}

/** Cierra el registro ahora. Para reabrirlo se edita la hora de cierre. */
function cerrarEvento(id) {
  return conBloqueo(() => {
    const evento = leerFilas('Eventos').find((fila) => fila.id === id);
    if (!evento) throw errorApi('no_existe', 'Ese evento ya no existe. Recarga la página.');
    if (estadoEvento(evento, Date.now()) !== 'abierto') {
      throw errorApi('datos_invalidos', 'El registro de este evento no está abierto.');
    }
    evento.termina = new Date().toISOString();
    reemplazarFila('Eventos', id, evento);
    CacheService.getScriptCache().remove('evento_' + evento.codigo);
    const asistentes = leerFilas('Asistentes').filter((fila) => fila.evento_id === id).length;
    return eventoParaPanel(evento, asistentes);
  });
}

function validarEvento(datos) {
  const invalido = (mensaje) => errorApi('datos_invalidos', mensaje);
  const conPunto = coordenadaValida(datos.latitud, 90) && coordenadaValida(datos.longitud, 180);
  const conRadio = typeof datos.radioM === 'number' && datos.radioM >= 50 && datos.radioM <= 2000;
  // Con la ubicación apagada en Configuración, el formulario no muestra el mapa.
  const pideUbicacion = datos.pideUbicacion !== false && (configuracionVigente().usarUbicacion || conPunto);
  const evento = {
    nombre: textoCorto(datos.nombre, 100),
    tipo: textoCorto(datos.tipo, 60),
    lugar: textoCorto(datos.lugar, 100),
    direccion: textoCorto(datos.direccion, 150),
    inicia: textoCorto(datos.inicia, 40),
    termina: textoCorto(datos.termina, 40),
    latitud: conPunto ? datos.latitud : '',
    longitud: conPunto ? datos.longitud : '',
    radio_m: conRadio ? datos.radioM : 200,
    codigo_dictado: textoCorto(datos.codigoDictado, 10),
    responsable: textoCorto(datos.responsable, 100),
    modo_registro: ['abierto', 'mesa'].includes(datos.modoRegistro) ? datos.modoRegistro : '',
    pide_ubicacion: pideUbicacion ? 'si' : 'no',
    pide_foto: datos.pideFoto === true ? 'si' : 'no',
  };
  // Una web anterior no envía estas opciones: se conservan las que hay.
  if (datos.emoji !== undefined) evento.emoji = textoCorto(datos.emoji, 30);
  if (datos.pideMedio !== undefined) evento.pide_medio = datos.pideMedio === true ? 'si' : 'no';
  if (!evento.nombre) throw invalido('Escribe el nombre del evento.');
  if (evento.emoji && !EMOJI_EVENTO.test(evento.emoji)) throw invalido('Elige un solo emoji para el evento.');
  if (!evento.responsable) throw invalido('Escribe el responsable del evento.');
  if (evento.modo_registro === 'mesa' && !correosDeMesa(configuracionVigente()).length) {
    throw invalido('Antes de usar la mesa de registro, agrega el correo autorizado en Configuración.');
  }
  if (!evento.lugar) throw invalido('Escribe el lugar del evento.');
  if (!(Date.parse(evento.inicia) < Date.parse(evento.termina))) {
    throw invalido('La hora de cierre debe ser posterior a la de inicio.');
  }
  if (pideUbicacion && !conPunto) throw invalido('Indica el punto del evento.');
  if (pideUbicacion && !conRadio) throw invalido('El radio debe estar entre 50 y 2.000 metros.');
  if (evento.codigo_dictado && !/^\d{4}$/.test(evento.codigo_dictado)) {
    throw invalido('El código de la reunión debe tener 4 números.');
  }
  return evento;
}

function codigoNuevo(usados) {
  // Sin letras ni números que se confundan al leerlos.
  const letras = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let codigo;
  do {
    codigo = Array.from({ length: 6 }, () => letras[Math.floor(Math.random() * letras.length)]).join('');
  } while (usados.includes(codigo));
  return codigo;
}

function textoCorto(valor, maximo) {
  return String(valor == null ? '' : valor).trim().slice(0, maximo);
}

/** Una sola dirección: MailApp enviaría a varias si llegaran separadas por comas. */
function correoValido(correo) {
  return /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(correo);
}

function coordenadaValida(valor, limite) {
  return typeof valor === 'number' && Math.abs(valor) <= limite;
}
