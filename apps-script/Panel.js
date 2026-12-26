/** Resumen para el dashboard, desde la fecha indicada o de toda la historia. */
function verPanel(datos) {
  const desde = datos.desde ? Date.parse(datos.desde) : -Infinity;
  const eventos = leerFilas('Eventos').filter(
    (evento) => Date.parse(evento.inicia) >= desde && Date.parse(evento.inicia) <= Date.now()
  );
  const incluidos = new Set(eventos.map((evento) => evento.id));
  const historia = leerFilas('Asistentes');
  const asistencias = historia.filter((fila) => incluidos.has(fila.evento_id));
  // Quien vino antes del periodo y vuelve en él también es recurrente.
  const veces = {};
  historia.forEach((fila) => {
    veces[fila.documento] = (veces[fila.documento] || 0) + 1;
  });

  const porEvento = {};
  const personas = {};
  const sexos = {};
  asistencias.forEach((fila) => {
    porEvento[fila.evento_id] = (porEvento[fila.evento_id] || 0) + 1;
    const documento = String(fila.documento);
    if (!personas[documento]) sexos[fila.sexo] = (sexos[fila.sexo] || 0) + 1;
    personas[documento] = { nombre: fila.nombre, eventos: personas[documento] ? personas[documento].eventos + 1 : 1 };
  });
  const lista = Object.values(personas);

  return {
    eventos: eventos
      .map((evento) => ({ id: evento.id, nombre: evento.nombre, inicia: evento.inicia, asistentes: porEvento[evento.id] || 0 }))
      .sort((a, b) => Date.parse(b.inicia) - Date.parse(a.inicia)),
    asistencias: asistencias.length,
    personas: lista.length,
    recurrentes: Object.keys(personas).filter((documento) => veces[documento] > 1).length,
    frecuentes: lista.sort((a, b) => b.eventos - a.eventos || a.nombre.localeCompare(b.nombre)).slice(0, 8),
    sexos,
    manuales: asistencias.filter((fila) => fila.ubicacion_estado === 'manual').length,
    sinConexion: asistencias.filter((fila) => fila.sin_conexion === 'si').length,
  };
}
