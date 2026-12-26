/**
 * Ejecuta esta función una vez desde el editor de Apps Script. Crea la hoja de
 * cálculo en tu Drive y te deja como administrador.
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
    const existente = libro.getSheetByName(nombre);
    // Una pestaña con datos no se toca; una vacía recibe las columnas vigentes.
    if (existente && existente.getLastRow() > 1) return;
    const columnas = HOJAS[nombre];
    const nueva = existente || libro.insertSheet(nombre);
    nueva.clear();
    // Texto sin formato: conserva celulares, códigos y fechas tal como llegan.
    nueva.getRange(1, 1, nueva.getMaxRows(), columnas.length).setNumberFormat('@');
    nueva.getRange(1, 1, 1, columnas.length).setValues([columnas]).setFontWeight('bold');
    nueva.setFrozenRows(1);
  });

  if (leerFilas('Administradores').length === 0) {
    agregarFila('Administradores', { correo: Session.getEffectiveUser().getEmail(), activo: 'si' });
  }

  console.log('Hoja de cálculo: ' + libro.getUrl());
  if (!propiedades.getProperty('GOOGLE_CLIENT_ID')) {
    console.log('Falta agregar la propiedad GOOGLE_CLIENT_ID en la configuración del proyecto.');
  }
}
