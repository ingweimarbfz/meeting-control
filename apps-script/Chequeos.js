/**
 * Lista de chequeo: la constancia fechada de lo que alguien revisó en la carpeta de una persona.
 * No se corrige: si algo cambia se hace otra, y solo un administrador la borra.
 */
const VALORES_DE_CHEQUEO = ['cumple', 'no_cumple', 'no_aplica'];

/** Hace cuánto debe ser la última para no volver a pedirla. */
const chequeoAlDia = (chequeos) => chequeos.length > 0 && sumarMeses(chequeos[0].fecha, 12) >= hoyEnColombia();

function chequeoParaPanel(fila) {
  return {
    id: fila.id,
    fecha: fila.fecha,
    cumple: fila.resultado === 'cumple',
    cargo: fila.cargo,
    puntos: JSON.parse(fila.puntos),
    observaciones: fila.observaciones,
    hechoPor: fila.creado_por,
  };
}

const chequeosDe = (filas) => filas.map(chequeoParaPanel).reverse().sort((a, b) => b.fecha.localeCompare(a.fecha));

function guardarChequeo(datos, usuario) {
  const fecha = validarFecha(datos.fecha, 'Escribe una fecha válida.');
  if (!fecha || fecha > hoyEnColombia()) throw errorApi('datos_invalidos', 'Escribe la fecha de la revisión, que no puede ser futura.');
  const respuestas = Object.fromEntries((Array.isArray(datos.puntos) ? datos.puntos : []).map((punto) => [String(punto.id), punto]));
  return conBloqueo(() => {
    const persona = buscarTrabajador(leerFilas('Personal'), datos.personaId, usuario);
    const vinculacion = leerVinculacion();
    // Los puntos salen de los requisitos de su cargo, no de lo que envía la web.
    const puntos = cumplimientoDe(persona, vinculacion).requisitos.map(({ id, nombre, seccion, obligatorio }) => {
      const { valor, observacion } = respuestas[id] || {};
      if (!VALORES_DE_CHEQUEO.includes(valor)) throw errorApi('datos_invalidos', 'Falta revisar «' + nombre + '». Si no aparece, recarga la página.');
      const nota = textoCorto(observacion, 200);
      if (valor === 'no_aplica' && !nota) throw errorApi('datos_invalidos', 'Escribe por qué no aplica «' + nombre + '».');
      return { nombre, seccion, obligatorio, valor, observacion: nota };
    });
    if (!puntos.length) throw errorApi('datos_invalidos', 'Su cargo no tiene requisitos por revisar.');
    const cargo = leerFilas('Cargos').find((fila) => fila.id === persona.cargo_id);
    agregarFila('Chequeos', {
      id: Utilities.getUuid(), persona_id: persona.id, fecha, cargo: cargo ? cargo.nombre : '',
      resultado: puntos.some(({ obligatorio, valor }) => obligatorio && valor === 'no_cumple') ? 'no_cumple' : 'cumple',
      puntos: JSON.stringify(puntos), observaciones: textoCorto(datos.observaciones, 500),
      creado_por: usuario.correo, creado_en: new Date().toISOString(),
    });
    return trabajadorCompleto(persona, leerVinculacion());
  });
}

/** Sirve para lo que no tiene archivo: chequeos y vacaciones. */
function eliminarDePersona(nombreHoja, datos, usuario) {
  return conBloqueo(() => {
    const persona = buscarTrabajador(leerFilas('Personal'), datos.personaId, usuario);
    eliminarFila(nombreHoja, buscarDePersona(nombreHoja, datos.id, persona).id);
    return trabajadorCompleto(persona, leerVinculacion());
  });
}
