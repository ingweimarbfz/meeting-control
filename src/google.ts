interface GoogleId {
  initialize(opciones: { client_id: string; callback: (r: { credential: string }) => void }): void;
  renderButton(destino: HTMLElement, opciones: Record<string, unknown>): void;
  disableAutoSelect(): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

export const CLIENTE_GOOGLE: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';

let carga: Promise<GoogleId> | undefined;

export function cargarGoogle(): Promise<GoogleId> {
  carga ??= new Promise((listo, fallo) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => listo(window.google!.accounts.id);
    script.onerror = () => {
      carga = undefined;
      script.remove();
      fallo(new Error('No pudimos cargar el inicio de sesión de Google. Recarga la página.'));
    };
    document.head.append(script);
  });
  return carga;
}

export function olvidarSesionGoogle() {
  window.google?.accounts.id.disableAutoSelect();
}

export interface Identidad {
  nombre: string;
  correo: string;
  foto: string;
}

/** Lee el token solo para mostrar datos o llenar campos. Quien comprueba la firma es el servidor. */
export function leerIdentidad(token: string): Identidad {
  const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const { name = '', email = '', picture = '' } = JSON.parse(new TextDecoder().decode(bytes));
  return { nombre: name, correo: email, foto: picture };
}
