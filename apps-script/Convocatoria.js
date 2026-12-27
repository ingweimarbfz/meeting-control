/** Cómo se enteró cada persona de la convocatoria. La pregunta se activa en cada evento. */
const MEDIO_LIDER = 'Un líder';
const MEDIO_OTRO = 'Otro';

/** Los de Configuración, más los dos que abren una casilla para escribir. */
function mediosDeConvocatoria(configuracion) {
  return configuracion.mediosConvocatoria.split(', ').filter(Boolean).concat(MEDIO_LIDER, MEDIO_OTRO);
}

function validarMedio(evento, datos, obligatorio) {
  const invalido = (mensaje) => errorApi('datos_invalidos', mensaje);
  // Una web anterior no conoce la pregunta y no la envía: no se le impide registrarse.
  if (evento.pide_medio !== 'si' || datos.medio === undefined) return { medio: '', medio_detalle: '' };
  const medio = textoCorto(datos.medio, 60);
  const detalle = textoCorto(datos.medioDetalle, 100).replace(/\s+/g, ' ');
  if (!medio && obligatorio) throw invalido('Elige cómo te enteraste de la convocatoria.');
  if (medio === MEDIO_LIDER && detalle.length < 3) throw invalido('Escribe el nombre del líder que te invitó.');
  if (medio === MEDIO_LIDER || medio === MEDIO_OTRO) return { medio, medio_detalle: detalle };
  // La opción pudo cambiar en Configuración mientras el registro esperaba internet.
  if (medio && !mediosDeConvocatoria(configuracionVigente()).includes(medio)) return { medio: MEDIO_OTRO, medio_detalle: medio };
  return { medio, medio_detalle: '' };
}

/** Totales por evento, para que la web los sume según el filtro. No incluye datos de los asistentes. */
function verConvocatoria() {
  const lideres = leerFilas('Lideres').map((fila) => ({ nombre: fila.nombre, palabras: palabrasDe(fila.nombre) }));
  const porEvento = {};
  leerFilas('Asistentes').forEach((fila) => { (porEvento[fila.evento_id] = porEvento[fila.evento_id] || []).push(fila); });
  return leerFilas('Eventos')
    .map((evento) => ({ evento, filas: porEvento[evento.id] || [] }))
    .filter(({ evento, filas }) => evento.pide_medio === 'si' || filas.some((fila) => fila.medio))
    .map(({ evento, filas }) => ({
      id: evento.id,
      nombre: evento.nombre,
      emoji: evento.emoji || '',
      inicia: evento.inicia,
      asistentes: filas.length,
      medios: contar(filas.filter((fila) => fila.medio), (fila) => fila.medio),
      lideres: filas.filter((fila) => fila.medio === MEDIO_LIDER).map((fila) => reconocerLider(fila.medio_detalle, lideres)),
      otros: filas.filter((fila) => fila.medio === MEDIO_OTRO && fila.medio_detalle).map((fila) => fila.medio_detalle),
    }))
    .sort((a, b) => Date.parse(b.inicia) - Date.parse(a.inicia));
}

/** Une lo que cada quien escribió ("carolina restrepo") con el líder registrado, si solo puede ser uno. */
function reconocerLider(escrito, lideres) {
  const palabras = palabrasDe(escrito);
  const posibles = lideres.filter((lider) => palabras.length > 1 && palabras.every((palabra) => lider.palabras.includes(palabra)));
  return posibles.length === 1 ? { nombre: posibles[0].nombre, registrado: true } : { nombre: escrito, registrado: false };
}

function palabrasDe(texto) {
  return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}
