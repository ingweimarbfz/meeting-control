/**
 * Personas que están en las listas de más de un líder, comparadas por número de documento, y los
 * avisos de la campana. Con `lider`, solo lo que toca a sus listas: de los demás líderes ve el
 * nombre, nunca los datos que guardaron. Sin él, la solicitud es de un administrador.
 */
const MAXIMO_AVISOS = 60;
const HORAS_NUEVAS = 24;

function verRepetidas(lider) {
  return cruzarListas(leerFilas('Personas'), leerFilas('Lideres'), leerFilas('Listas'), lider);
}

function cruzarListas(personas, lideres, listas, lider) {
  const nombreDe = nombresPorId(lideres);
  const listaDe = nombresPorId(listas);
  return Object.values(agruparPorDocumento(personas))
    .filter((filas) => new Set(filas.map((fila) => fila.lider_id)).size > 1 && (!lider || filas.some((fila) => fila.lider_id === lider.id)))
    .map((filas) => {
      const propia = (lider && filas.find((fila) => fila.lider_id === lider.id)) || filas[0];
      return {
        documento: String(propia.documento),
        nombre: propia.nombre,
        desde: filas.map((fila) => fila.creado_en).sort().pop(),
        apariciones: filas.map((fila) => {
          const aparicion = { liderId: fila.lider_id, lider: nombreDe[fila.lider_id] || '' };
          if (lider && fila.lider_id !== lider.id) return aparicion;
          return Object.assign(aparicion, {
            lista: listaDe[fila.lista_id] || '', nombre: fila.nombre, celular: String(fila.celular), creadoEn: fila.creado_en,
          });
        }),
      };
    })
    .sort((a, b) => b.apariciones.length - a.apariciones.length || a.nombre.localeCompare(b.nombre));
}

function agruparPorDocumento(personas) {
  const grupos = {};
  personas.forEach((fila) => { (grupos[fila.documento] = grupos[fila.documento] || []).push(fila); });
  return grupos;
}

function nombresPorId(filas) {
  const nombres = {};
  filas.forEach((fila) => { nombres[fila.id] = fila.nombre; });
  return nombres;
}

/** El id de un aviso cambia cuando hay algo nuevo que contar, y la web lo vuelve a mostrar como no leído. */
function verAvisos(lider) {
  const todas = leerFilas('Personas');
  const lideres = leerFilas('Lideres');
  const listas = leerFilas('Listas');
  const nombreDe = nombresPorId(lideres);
  const repetidas = cruzarListas(todas, lideres, listas, lider).map(({ documento, nombre, desde, apariciones }) => {
    const otros = apariciones.filter((aparicion) => !lider || aparicion.liderId !== lider.id).map((aparicion) => aparicion.lider);
    return {
      id: 'repetida-' + documento + '-' + apariciones.length,
      tipo: 'repetida',
      titulo: nombre + (lider ? ' también está con ' + (otros.length > 1 ? otros.length + ' líderes' : 'otro líder') : ' está con ' + otros.length + ' líderes'),
      mensaje: 'Doc. ' + documento + ': ' + otros.join(', '),
      fecha: desde,
    };
  });
  const desde = new Date(Date.now() - HORAS_NUEVAS * HORA_MS).toISOString();
  const porQr = todas.filter((fila) => fila.origen === 'qr' && fila.creado_en > desde && (!lider || fila.lider_id === lider.id));
  const nuevas = listas
    .map((lista) => ({ lista, filas: porQr.filter((fila) => fila.lista_id === lista.id) }))
    .filter(({ filas }) => filas.length)
    .map(({ lista, filas }) => {
      const ultima = filas.map((fila) => fila.creado_en).sort().pop();
      return {
        id: 'nueva-' + lista.id + '-' + ultima,
        tipo: 'nueva',
        titulo: filas.length === 1 ? filas[0].nombre + ' se registró por QR' : filas.length + ' personas se registraron por QR',
        mensaje: lista.nombre + (lider ? '' : ', de ' + (nombreDe[lista.lider_id] || '')) + ', en las últimas ' + HORAS_NUEVAS + ' horas',
        fecha: ultima,
      };
    });
  const avisos = repetidas.concat(nuevas).sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  return { total: avisos.length, avisos: avisos.slice(0, MAXIMO_AVISOS) };
}
