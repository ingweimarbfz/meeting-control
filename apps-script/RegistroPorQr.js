/**
 * Registro en la lista de un líder con su QR. El código de la lista no cambia nunca, así que el QR
 * impreso sigue sirviendo al cambiar la fecha de cierre. Sin fecha, el QR no recibe registros.
 */
function verListaPublica(codigo) {
  const { lista, lider } = buscarListaPorCodigo(codigo);
  return {
    codigo: lista.codigo,
    nombre: lista.nombre,
    lider: lider.nombre,
    departamento: lista.departamento,
    ciudad: lista.ciudad,
    zonaTipo: lista.zona_tipo,
    zonaNombre: lista.zona_nombre,
    cierra: lista.cierra,
    abierta: listaAbierta(lista, lider),
  };
}

function registrarEnLista(datos) {
  const { lista, lider } = buscarListaPorCodigo(datos.codigo);
  if (!listaAbierta(lista, lider)) throw errorApi('lista_cerrada', 'El registro en esta lista ya cerró. Habla con ' + lider.nombre + '.');
  const id = textoCorto(datos.id, 36);
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw errorApi('datos_invalidos', 'Recarga la página e intenta de nuevo.');
  const ahora = new Date().toISOString();
  return guardarEnTurno({
    persona: Object.assign(validarPersona(datos), validarTerritorio(datos, true), {
      id, lider_id: lider.id, lista_id: lista.id, origen: 'qr', autorizado_en: ahora, creado_en: ahora,
    }),
  });
}

function buscarListaPorCodigo(codigo) {
  const buscado = String(codigo || '').trim().toUpperCase();
  const lista = buscado && leerFilas('Listas').find((fila) => fila.codigo === buscado);
  const lider = lista && leerFilas('Lideres').find((fila) => fila.id === lista.lider_id);
  if (!lider) throw errorApi('lista_no_existe', 'No encontramos esta lista. Revisa el código QR.');
  return { lista, lider };
}

function listaAbierta(lista, lider) {
  return lider.activo === 'si' && Date.now() < Date.parse(lista.cierra);
}

/** Comprueba a la persona contra las de su líder y, si es nueva, la agrega a `filas`. */
function resolverPersona({ persona }, filas) {
  const recibo = (fila) => ({ recibo: { hora: fila.creado_en } });
  // El celular reintenta si no recibió respuesta: el mismo envío no se guarda dos veces.
  const repetido = filas.find((fila) => fila.id === persona.id);
  if (repetido) return recibo(repetido);
  if (filas.some((fila) => fila.lider_id === persona.lider_id && String(fila.documento) === persona.documento)) {
    return { error: { codigo: 'ya_registrado', mensaje: 'Este número de documento ya está registrado con este líder. No hace falta hacerlo de nuevo.' } };
  }
  filas.push(persona);
  return recibo(persona);
}

/** Las listas creadas antes del registro por QR no tienen código. */
function darCodigosAListas() {
  conBloqueo(() => {
    const listas = leerConVacias('Listas');
    if (!listas.some((fila) => fila.id && !fila.codigo)) return;
    const usados = listas.map((fila) => fila.codigo).filter(Boolean);
    listas.forEach((fila) => {
      if (!fila.id || fila.codigo) return;
      fila.codigo = codigoNuevo(usados);
      usados.push(fila.codigo);
    });
    escribirColumnas('Listas', ['codigo'], listas);
  });
}
