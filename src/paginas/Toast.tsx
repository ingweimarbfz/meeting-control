import { useEffect, useRef, useState } from 'react';
import { MdCheckCircle, MdError } from 'react-icons/md';

/** Mensaje breve sobre el resultado de una acción. Devuelve la función que lo muestra y el elemento que se dibuja. */
export function useToast() {
  const [toast, setToast] = useState<{ texto: string; error: boolean }>();
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!toast) return;
    // Como "popover" queda por encima de una ventana abierta, que ocupa la capa superior del navegador.
    caja.current?.showPopover?.();
    // Un mensaje largo necesita más tiempo para leerse.
    const reloj = setTimeout(() => setToast(undefined), Math.max(3500, toast.texto.length * 70));
    return () => clearTimeout(reloj);
  }, [toast]);
  const avisar = (texto: string, error = false) => setToast({ texto, error });
  const elemento = (
    <div aria-live="polite" className="no-imprimir">
      {toast && (
        <div key={toast.texto} ref={caja} popover="manual" className={toast.error ? 'toast error' : 'toast'}>
          {toast.error ? <MdError /> : <MdCheckCircle />}{toast.texto}
        </div>
      )}
    </div>
  );
  return [avisar, elemento] as const;
}
