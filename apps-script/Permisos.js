/**
 * Permisos de cada usuario del panel, por módulo. Un administrador tiene acceso total, también a
 * los módulos que se creen después. Los demás solo entran a los módulos que se les asignen.
 *
 * Para un módulo nuevo: agrégalo aquí, di su módulo y nivel en cada acción de ACCIONES (Principal.js)
 * y ponlo con la misma clave en el menú de la web (Admin.tsx). Aparece solo en la página de usuarios.
 */
const MODULOS = {
  dashboard: { nombre: 'Dashboard', detalle: 'Resumen de eventos y asistencias', soloVer: true },
  eventos: { nombre: 'Eventos', detalle: 'Crear, editar y cerrar eventos' },
  asistentes: { nombre: 'Asistentes', detalle: 'Datos personales y fotografías de quienes se registran' },
  convocatoria: { nombre: 'Medios de convocatoria', detalle: 'Cómo se enteraron las personas de cada evento', soloVer: true },
  'resumen-lideres': { nombre: 'Dashboard de líderes', detalle: 'Resumen de las listas y personas repetidas', soloVer: true },
  lideres: { nombre: 'Líderes', detalle: 'Crear líderes y darles acceso' },
  listados: { nombre: 'Listados', detalle: 'Listas y datos personales de todos los líderes' },
  'resumen-personal': { nombre: 'Dashboard de personal', detalle: 'Talento Humano: contratos, cumplimiento y pendientes del personal', soloVer: true },
  personal: { nombre: 'Hojas de vida', detalle: 'Talento Humano: datos, contratos, soportes, chequeos y vacaciones del personal vinculado' },
  cargos: { nombre: 'Cargos y requisitos', detalle: 'Talento Humano: cargos, lo que exige cada uno y jefes' },
  configuracion: { nombre: 'Configuración', detalle: 'Nombre, colores, textos y reglas de registro' },
};
// Vacío es acceso total: así siguen los administradores creados antes de los permisos.
const ACCESO_TOTAL = '';

function listarModulos() {
  return Object.keys(MODULOS).map((clave) => Object.assign({ clave, soloVer: false }, MODULOS[clave]));
}

const tieneAccesoTotal = (fila) => String(fila.permisos || '') === ACCESO_TOTAL || esPropietario(fila);

/** { modulo: 'ver' | 'editar' }, sin los módulos a los que no entra. */
function permisosDe(fila) {
  if (tieneAccesoTotal(fila)) {
    return Object.fromEntries(Object.keys(MODULOS).map((clave) => [clave, MODULOS[clave].soloVer ? 'ver' : 'editar']));
  }
  try {
    return limpiarPermisos(JSON.parse(fila.permisos));
  } catch (_error) {
    // Alguien dañó la celda a mano: mejor sin acceso que con acceso de más.
    return {};
  }
}

function limpiarPermisos(permisos) {
  const limpios = {};
  Object.keys(MODULOS).forEach((clave) => {
    const nivel = permisos && permisos[clave];
    if (nivel === 'ver' || nivel === 'editar') limpios[clave] = MODULOS[clave].soloVer ? 'ver' : nivel;
  });
  return limpios;
}

/** Una acción sin módulo asignado queda solo para el acceso total. */
function exigirPermiso(usuario, accion) {
  if (accion.basica || usuario.total) return;
  const permitido = [].concat(accion.modulo || []).some((clave) =>
    usuario.permisos[clave] === 'editar' || (accion.nivel === 'ver' && usuario.permisos[clave] === 'ver'));
  if (!permitido) throw errorApi('sin_permiso', 'Tu cuenta no tiene permiso para hacer esto. Pídeselo a un administrador.');
}

/** Lo que la web necesita al entrar: a qué módulos entra y, si también es líder, sus datos de líder. */
function verSesion(usuario) {
  const lider = leerFilas('Lideres').find((fila) => correoDeFila(fila) === usuario.correo && fila.activo === 'si');
  return Object.assign({ lider: lider ? verLider(lider) : null }, usuario);
}

/** Crea, activa o desactiva al líder de esa misma cuenta. Va dentro del turno de quien la llama. */
function sincronizarLider({ correo, anterior, nombre, esLider }, admin) {
  const lideres = leerFilas('Lideres');
  const lider = lideres.find((fila) => correoDeFila(fila) === (anterior || correo));
  if (lider && anterior && anterior !== correo && lideres.some((fila) => correoDeFila(fila) === correo)) {
    throw errorApi('ya_registrado', 'Ya hay un líder con ese correo.');
  }
  if (lider) {
    const nuevo = Object.assign({}, lider, { correo, activo: esLider === undefined ? lider.activo : esLider ? 'si' : 'no' });
    if (nuevo.correo !== lider.correo || nuevo.activo !== lider.activo) reemplazarFila('Lideres', lider.id, nuevo);
  } else if (esLider) {
    // Completa sus demás datos la primera vez que abre sus listas.
    agregarFila('Lideres', { id: Utilities.getUuid(), correo, nombre, activo: 'si', creado_por: admin.correo, creado_en: new Date().toISOString() });
  }
}
