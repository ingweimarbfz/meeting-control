import { useEffect, useRef } from 'react';
import { cargarGoogle, CLIENTE_GOOGLE } from '../google';

interface Props {
  alEntrar: (token: string) => void;
  alFallar?: (mensaje: string) => void;
}

/** Botón oficial de Google. Abre su ventana emergente y entrega el token de identidad. */
export function BotonGoogle({ alEntrar, alFallar }: Props) {
  const destino = useRef<HTMLDivElement>(null);
  const acciones = useRef({ alEntrar, alFallar });
  acciones.current = { alEntrar, alFallar };

  useEffect(() => {
    if (!CLIENTE_GOOGLE) {
      acciones.current.alFallar?.('Falta configurar el inicio de sesión de Google.');
      return;
    }
    let vigente = true;
    cargarGoogle().then(
      (google) => {
        if (!vigente || !destino.current) return;
        google.initialize({ client_id: CLIENTE_GOOGLE, callback: ({ credential }) => vigente && acciones.current.alEntrar(credential) });
        google.renderButton(destino.current, { theme: 'outline', size: 'large', text: 'continue_with', locale: 'es' });
      },
      (e: Error) => vigente && acciones.current.alFallar?.(e.message),
    );
    return () => { vigente = false; };
  }, []);

  return <div ref={destino} className="boton-google" />;
}
