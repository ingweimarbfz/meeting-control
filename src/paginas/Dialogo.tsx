import { useEffect, useRef, type ReactNode } from 'react';
import { MdClose } from 'react-icons/md';

interface Props {
  titulo: string;
  ancho?: boolean;
  alCerrar: () => void;
  children: ReactNode;
}

export function Dialogo({ titulo, ancho, alCerrar, children }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => dialogo.current?.showModal(), []);
  return (
    <dialog ref={dialogo} className={ancho ? 'dialogo ancho' : 'dialogo'} aria-label={titulo} onCancel={(e) => { e.preventDefault(); alCerrar(); }}>
      <header>
        <h2>{titulo}</h2>
        <button type="button" className="boton-icono" aria-label="Cerrar ventana" onClick={alCerrar}><MdClose /></button>
      </header>
      {children}
    </dialog>
  );
}

interface ConfirmarProps {
  titulo: string;
  texto: string;
  accion: string;
  ocupado: boolean;
  error?: string;
  alAceptar: () => void;
  alCerrar: () => void;
}

export function Confirmar({ titulo, texto, accion, ocupado, error, alAceptar, alCerrar }: ConfirmarProps) {
  return (
    <Dialogo titulo={titulo} alCerrar={alCerrar}>
      <div className="dialogo-cuerpo">
        <p>{texto}</p>
        {error && <p role="alert" className="aviso error">{error}</p>}
      </div>
      <footer>
        <button type="button" className="boton-claro" onClick={alCerrar}>Cancelar</button>
        <button type="button" className="boton peligro" disabled={ocupado} onClick={alAceptar}>{ocupado ? 'Un momento…' : accion}</button>
      </footer>
    </Dialogo>
  );
}
