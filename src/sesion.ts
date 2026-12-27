/**
 * Conserva la sesión del panel al recargar la página. Vive en la pestaña: al cerrarla se borra,
 * y no sirve después de la hora que Google le da al token. El servidor lo comprueba siempre.
 */
const clave = (base: string) => `asistencia.sesion.${base}`;

export function leerSesion(base: string): string {
  try {
    return sessionStorage.getItem(clave(base)) ?? '';
  } catch {
    return '';
  }
}

/** Vacío la borra. */
export function guardarSesion(base: string, token: string) {
  try {
    if (token) sessionStorage.setItem(clave(base), token);
    else sessionStorage.removeItem(clave(base));
  } catch {
    // Sin almacenamiento, la sesión dura hasta recargar.
  }
}
