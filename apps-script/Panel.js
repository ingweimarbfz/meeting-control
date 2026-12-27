/** Resumen para el dashboard, desde la fecha indicada o de toda la historia. */
function verPanel(datos) {
  const ahora = Date.now();
  const desde = datos.desde ? Date.parse(datos.desde) : -Infinity;
  const todos = leerFilas('Eventos').sort((a, b) => Date.parse(b.inicia) - Date.parse(a.inicia));
  const historia = leerFilas('Asistentes');
  const entre = (inicio, fin) => {
    const eventos = todos.filter((evento) => Date.parse(evento.inicia) >= inicio && Date.parse(evento.inicia) <= fin);
    const incluidos = new Set(eventos.map((evento) => evento.id));
    const asistencias = historia.filter((fila) => incluidos.has(fila.evento_id));
    return { eventos, asistencias, personas: new Set(asistencias.map((fila) => String(fila.documento))).size };
  };
  const { eventos, asistencias } = entre(desde, ahora);

  // Quien vino antes del periodo y vuelve en él también es recurrente.
  const veces = contar(historia, (fila) => fila.documento);
  const posicion = {};
  todos.forEach((evento, i) => { posicion[evento.id] = i; });
  // El primer evento de cada persona en toda la historia: `todos` va del más reciente al más antiguo.
  const primero = {};
  historia.forEach((fila) => {
    if (!(posicion[fila.evento_id] <= posicion[primero[fila.documento]])) primero[fila.documento] = fila.evento_id;
  });

  const porEvento = contar(asistencias, (fila) => fila.evento_id);
  const nuevos = contar(asistencias.filter((fila) => primero[fila.documento] === fila.evento_id), (fila) => fila.evento_id);
  const personas = {};
  asistencias.forEach((fila) => {
    const anterior = personas[fila.documento];
    personas[fila.documento] = {
      nombre: fila.nombre,
      sexo: anterior ? anterior.sexo : fila.sexo,
      celular: fila.celular || (anterior && anterior.celular),
      correo: fila.correo || (anterior && anterior.correo),
      eventos: anterior ? anterior.eventos + 1 : 1,
    };
  });
  const lista = Object.values(personas);
  // Colombia está siempre a cinco horas de UTC.
  const llegadas = asistencias.map(
    (fila) => new Date(Date.parse(fila.sin_conexion === 'si' ? fila.hora_dispositivo : fila.hora_servidor) - 5 * HORA_MS)
  );
  const previo = desde > 0 ? entre(desde - (ahora - desde), desde - 1) : null;

  return {
    eventos: eventos.map((evento) => ({
      id: evento.id,
      nombre: evento.nombre,
      emoji: evento.emoji || '',
      tipo: evento.tipo || 'Sin tipo',
      responsable: evento.responsable || 'Sin responsable',
      inicia: evento.inicia,
      estado: estadoEvento(evento, ahora),
      asistentes: porEvento[evento.id] || 0,
      nuevos: nuevos[evento.id] || 0,
    })),
    proximos: todos
      .filter((evento) => Date.parse(evento.inicia) > ahora)
      .reverse()
      .slice(0, 4)
      .map((evento) => ({ id: evento.id, nombre: evento.nombre, emoji: evento.emoji || '', lugar: evento.lugar, inicia: evento.inicia })),
    asistencias: asistencias.length,
    personas: lista.length,
    recurrentes: Object.keys(personas).filter((documento) => veces[documento] > 1).length,
    frecuentes: lista
      .sort((a, b) => b.eventos - a.eventos || a.nombre.localeCompare(b.nombre))
      .slice(0, 8)
      .map(({ nombre, eventos: cantidad }) => ({ nombre, eventos: cantidad })),
    sexos: contar(lista, (persona) => persona.sexo),
    horas: contar(llegadas, (hora) => hora.getUTCHours()),
    dias: contar(llegadas, (hora) => hora.getUTCDay()),
    conCelular: lista.filter((persona) => persona.celular).length,
    conCorreo: lista.filter((persona) => persona.correo).length,
    manuales: asistencias.filter((fila) => fila.ubicacion_estado === 'manual').length,
    enMesa: asistencias.filter((fila) => fila.ubicacion_estado !== 'manual' && fila.registrado_por).length,
    sinConexion: asistencias.filter((fila) => fila.sin_conexion === 'si').length,
    anterior: previo && { eventos: previo.eventos.length, asistencias: previo.asistencias.length, personas: previo.personas },
  };
}

function contar(filas, clave) {
  const total = {};
  filas.forEach((fila) => {
    total[clave(fila)] = (total[clave(fila)] || 0) + 1;
  });
  return total;
}
