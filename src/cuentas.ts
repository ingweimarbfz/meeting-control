// La contraseña no sale del navegador: al servidor se envía una clave derivada de ella.
const VUELTAS = 600_000;

export async function derivarClave(usuario: string, clave: string): Promise<string> {
  const texto = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', texto.encode(clave.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const sal = texto.encode(`meeting-control:${usuario.trim().toLowerCase()}`);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VUELTAS }, base, 256);
  return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Sin letras ni números que se confundan al dictarlos: 0/o, 1/l/i.
const SIGNOS = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Contraseña temporal fácil de dictar, como "k7mp-w3xq-9hda". */
export function crearClaveTemporal(): string {
  const grupo = () => Array.from({ length: 4 }, signoAlAzar).join('');
  return [grupo(), grupo(), grupo()].join('-');
}

function signoAlAzar(): string {
  // Descarta los valores que harían unos signos más probables que otros.
  const tope = 256 - (256 % SIGNOS.length);
  for (;;) {
    const [valor] = crypto.getRandomValues(new Uint8Array(1));
    if (valor < tope) return SIGNOS[valor % SIGNOS.length];
  }
}

/** Nombre de usuario de una sesión abierta con contraseña; vacío si entró con Google. */
export function usuarioDeSesion(token: string): string {
  const [tipo, contenido] = token.split('.');
  return tipo === 'mc1' ? JSON.parse(atob(contenido.replace(/-/g, '+').replace(/_/g, '/'))).usuario : '';
}
