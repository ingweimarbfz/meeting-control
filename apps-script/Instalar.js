const FILAS_RESERVADAS = 10000;

/**
 * Ejecuta esta función una vez desde el editor de Apps Script. Crea la hoja de
 * cálculo en tu Drive y te deja como administrador.
 * Repetirla no borra nada: solo crea lo que falte.
 */
function instalar() {
  const propiedades = PropertiesService.getScriptProperties();

  if (propiedades.getProperty('HOJA_ID')) {
    libro = SpreadsheetApp.openById(propiedades.getProperty('HOJA_ID'));
  } else {
    libro = SpreadsheetApp.create('Asistencia a eventos');
    propiedades.setProperty('HOJA_ID', libro.getId());
  }

  // Sin este secreto no sirven las contraseñas guardadas: no lo borres ni lo compartas.
  if (!propiedades.getProperty('SECRETO_CUENTAS')) {
    propiedades.setProperty('SECRETO_CUENTAS', Utilities.getUuid() + Utilities.getUuid());
  }

  Object.keys(HOJAS).forEach((nombre) => {
    const existente = libro.getSheetByName(nombre);
    const columnas = HOJAS[nombre];
    // En una pestaña con datos solo se agregan al final las columnas que falten.
    if (existente && existente.getLastRow() > 1) {
      agregarColumnas(existente, columnas);
      return;
    }
    const nueva = existente || libro.insertSheet(nombre);
    nueva.clear();
    // Texto sin formato: conserva celulares, códigos y fechas tal como llegan.
    nueva.getRange(1, 1, nueva.getMaxRows(), columnas.length).setNumberFormat('@');
    nueva.getRange(1, 1, 1, columnas.length).setValues([columnas]).setFontWeight('bold');
    nueva.setFrozenRows(1);
  });

  ['Asistentes', 'Personas'].forEach((nombre) => reservarFilas(libro.getSheetByName(nombre)));

  if (leerFilas('Administradores').length === 0) {
    agregarFila('Administradores', { correo: Session.getEffectiveUser().getEmail(), activo: 'si' });
  }

  estrenarColores();

  console.log('Hoja de cálculo: ' + libro.getUrl());
  if (!propiedades.getProperty('GOOGLE_CLIENT_ID')) {
    console.log('Falta agregar la propiedad GOOGLE_CLIENT_ID en la configuración del proyecto.');
  }
}

/** Deja espacio para muchos registros, así la hoja no tiene que crecer en medio de un evento. */
function reservarFilas(destino) {
  const faltan = FILAS_RESERVADAS - destino.getMaxRows();
  if (faltan > 0) destino.insertRowsAfter(destino.getMaxRows(), faltan);
}

function agregarColumnas(destino, columnas) {
  const actuales = destino.getDataRange().getValues()[0].filter(String);
  if (actuales.some((columna, i) => columna !== columnas[i])) {
    throw new Error('Las columnas de ' + destino.getName() + ' no están en el orden esperado. Revísalas antes de continuar.');
  }
  const nuevas = columnas.slice(actuales.length);
  if (!nuevas.length) return;
  destino.getRange(1, actuales.length + 1, destino.getMaxRows(), nuevas.length).setNumberFormat('@');
  destino.getRange(1, actuales.length + 1, 1, nuevas.length).setValues([nuevas]).setFontWeight('bold');
}

/** Cambia el color inicial de las primeras versiones, si nadie eligió otro. */
function estrenarColores() {
  const anterior = '#0B6068';
  leerConVacias('Configuracion').forEach((fila, i) => {
    if (['colorPrincipal', 'colorBotones'].includes(fila.clave) && String(fila.valor).toUpperCase() === anterior) {
      hoja('Configuracion').getRange(i + 2, 2, 1, 1).setValues([[CONFIGURACION_INICIAL[fila.clave]]]);
    }
  });
  CacheService.getScriptCache().remove(CACHE_CONFIGURACION);
}
