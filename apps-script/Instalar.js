/**
 * Ejecuta esta función una vez desde el editor de Apps Script. Crea la hoja de
 * cálculo y la carpeta privada de fotos en tu Drive, y te deja como administrador.
 * Repetirla no borra nada: solo crea lo que falte.
 */
function instalar() {
  const propiedades = PropertiesService.getScriptProperties();

  let libro;
  if (propiedades.getProperty('HOJA_ID')) {
    libro = SpreadsheetApp.openById(propiedades.getProperty('HOJA_ID'));
  } else {
    libro = SpreadsheetApp.create('Asistencia a eventos');
    propiedades.setProperty('HOJA_ID', libro.getId());
  }

  Object.keys(HOJAS).forEach((nombre) => {
    if (libro.getSheetByName(nombre)) return;
    const columnas = HOJAS[nombre];
    const nueva = libro.insertSheet(nombre);
    // Texto sin formato: conserva celulares, códigos y fechas tal como llegan.
    nueva.getRange(1, 1, nueva.getMaxRows(), columnas.length).setNumberFormat('@');
    nueva.getRange(1, 1, 1, columnas.length).setValues([columnas]).setFontWeight('bold');
    nueva.setFrozenRows(1);
  });

  if (!propiedades.getProperty('CARPETA_FOTOS_ID')) {
    // Una carpeta nueva en Drive solo la ve su dueño; no la compartas con enlace.
    const carpeta = DriveApp.createFolder('Asistencia a eventos - Fotos');
    propiedades.setProperty('CARPETA_FOTOS_ID', carpeta.getId());
  }

  if (leerFilas('Administradores').length === 0) {
    hoja('Administradores').appendRow([Session.getEffectiveUser().getEmail(), '', 'si']);
  }

  console.log('Hoja de cálculo: ' + libro.getUrl());
  if (!propiedades.getProperty('GOOGLE_CLIENT_ID')) {
    console.log('Falta agregar la propiedad GOOGLE_CLIENT_ID en la configuración del proyecto.');
  }
}
