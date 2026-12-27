/**
 * Listas de un líder: una por barrio, vereda, corregimiento o el grupo que quiera. Cada persona
 * está en una sola lista de su líder. En todo este archivo, sin `lider` la solicitud es de un administrador.
 */
function verListados(lider) {
  const lideres = {};
  leerFilas('Lideres').forEach((fila) => { lideres[fila.id] = fila; });
  const propias = (fila) => !lider || fila.lider_id === lider.id;
  const todas = leerFilas('Personas');
  const personas = todas.filter(propias);
  const porDocumento = agruparPorDocumento(todas);
  const totales = contar(personas, (fila) => fila.lista_id);
  return {
    lideres: Object.values(lideres)
      .filter((fila) => !lider || fila.id === lider.id)
      .map((fila) => ({ id: fila.id, nombre: fila.nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre)),
    listas: leerFilas('Listas')
      .filter(propias)
      .map((fila) => listaParaPanel(fila, totales[fila.id]))
      .sort((a, b) => a.nombre.localeCompare(b.nombre)),
    personas: personas.map((fila) => personaParaPanel(fila, lideres[fila.lider_id], otrosLideres(fila, porDocumento[fila.documento], lideres))).reverse(),
  };
}

function listaParaPanel(fila, personas) {
  return {
    id: fila.id,
    liderId: fila.lider_id,
    nombre: fila.nombre,
    departamento: fila.departamento,
    ciudad: fila.ciudad,
    zonaTipo: fila.zona_tipo,
    zonaNombre: fila.zona_nombre,
    personas: personas || 0,
    codigo: fila.codigo,
    cierra: fila.cierra || '',
  };
}

/** Nombres de los otros líderes que tienen a esta persona, por su documento. */
function otrosLideres(persona, mismas, lideres) {
  return mismas.filter((fila) => fila.lider_id !== persona.lider_id && lideres[fila.lider_id]).map((fila) => lideres[fila.lider_id].nombre);
}

/** "Barrio La Morena", o "Casco urbano de Rionegro" si la zona no tiene nombre propio. */
function nombreDeLugar(lugar) {
  if (lugar.zona_tipo === 'Otro') return lugar.zona_nombre;
  return lugar.zona_nombre ? lugar.zona_tipo + ' ' + lugar.zona_nombre : lugar.zona_tipo + ' de ' + lugar.ciudad;
}

function guardarLista(datos, lider) {
  const lugar = validarTerritorio(datos, true);
  if (datos.cierra && Number.isNaN(Date.parse(datos.cierra))) throw errorApi('datos_invalidos', 'Escribe una fecha de cierre válida.');
  const campos = Object.assign({ nombre: textoCorto(datos.nombre, 80).replace(/\s+/g, ' ') || nombreDeLugar(lugar) }, lugar);
  // Una web anterior no envía la fecha: se conserva la que hay.
  if (datos.cierra !== undefined) campos.cierra = datos.cierra ? new Date(datos.cierra).toISOString() : '';
  if (lider && !perfilCompleto(lider)) throw errorApi('perfil_incompleto', 'Completa tus datos antes de crear una lista.');
  return conBloqueo(() => {
    const listas = leerFilas('Listas');
    const actual = datos.id && buscarLista(listas, datos.id, lider);
    const liderId = actual ? actual.lider_id : lider ? lider.id : datos.liderId;
    if (!leerFilas('Lideres').some((fila) => fila.id === liderId)) throw errorApi('datos_invalidos', 'Elige el líder de esta lista.');
    if (listas.some((fila) => fila.lider_id === liderId && fila.id !== datos.id && mismoTexto(fila.nombre, campos.nombre))) {
      throw errorApi('ya_registrado', 'Ya hay una lista llamada «' + campos.nombre + '». Escribe otro nombre.');
    }
    if (!actual) {
      const nueva = Object.assign(campos, { id: Utilities.getUuid(), lider_id: liderId, creado_en: new Date().toISOString(), codigo: codigoNuevo(listas.map((fila) => fila.codigo)) });
      agregarFila('Listas', nueva);
      return listaParaPanel(nueva);
    }
    const lista = Object.assign({}, actual, campos);
    reemplazarFila('Listas', actual.id, lista);
    if (!mismoLugar(actual, lista)) mudarPersonas(actual, lista);
    return listaParaPanel(lista, leerFilas('Personas').filter((fila) => fila.lista_id === lista.id).length);
  });
}

function eliminarLista(id, lider) {
  return conBloqueo(() => {
    buscarLista(leerFilas('Listas'), id, lider);
    if (leerFilas('Personas').some((fila) => fila.lista_id === id)) {
      throw errorApi('con_personas', 'Esta lista tiene personas. Pásalas a otra lista antes de eliminarla.');
    }
    eliminarFila('Listas', id);
    return { id };
  });
}

/** La lista de otro líder responde igual que una que no existe. */
function buscarLista(listas, id, lider) {
  const lista = listas.find((fila) => fila.id === id && (!lider || fila.lider_id === lider.id));
  if (!lista) throw errorApi('no_existe', 'Esa lista ya no existe. Recarga la página.');
  return lista;
}

const COLUMNAS_LUGAR = ['departamento', 'ciudad', 'zona_tipo', 'zona_nombre'];

function mismoTexto(a, b) {
  const simple = (texto) => String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return simple(a) === simple(b);
}

function mismoLugar(a, b) {
  return COLUMNAS_LUGAR.every((columna) => a[columna] === b[columna]);
}

/** Al corregir el lugar de una lista, cambia también el de las personas que tenían el anterior. */
function mudarPersonas(antes, ahora) {
  const personas = leerConVacias('Personas');
  const mudar = (fila) => fila.lista_id === antes.id && mismoLugar(fila, antes);
  if (!personas.some(mudar)) return;
  const lugares = personas.map((fila) => (mudar(fila) ? ahora : fila));
  escribirColumnas('Personas', COLUMNAS_LUGAR, lugares);
}

/** Las personas guardadas antes de que hubiera listas quedan en una por cada lugar. */
function repartirEnListas() {
  conBloqueo(() => {
    const personas = leerConVacias('Personas');
    if (!personas.some((fila) => fila.id && !fila.lista_id)) return;
    const listas = leerFilas('Listas');
    const nuevas = [];
    personas.forEach((persona) => {
      if (!persona.id || persona.lista_id) return;
      const delLider = listas.concat(nuevas).filter((fila) => fila.lider_id === persona.lider_id);
      let lista = delLider.find((fila) => mismoLugar(fila, persona));
      if (!lista) {
        const nombre = nombreDeLugar(persona);
        lista = { id: Utilities.getUuid(), lider_id: persona.lider_id, creado_en: new Date().toISOString() };
        COLUMNAS_LUGAR.forEach((columna) => { lista[columna] = persona[columna]; });
        // Dos veredas pueden llamarse igual en municipios distintos.
        lista.nombre = delLider.some((fila) => mismoTexto(fila.nombre, nombre)) ? nombre + ', ' + persona.ciudad : nombre;
        nuevas.push(lista);
      }
      persona.lista_id = lista.id;
    });
    agregarFilas('Listas', nuevas);
    escribirColumnas('Personas', ['lista_id'], personas);
    console.log('Listas creadas con las personas que ya estaban: ' + nuevas.length);
  });
}
