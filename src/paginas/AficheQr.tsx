import QRCode from 'qrcode';
import { useEffect, useState, type ReactNode } from 'react';
import { MdArrowBack, MdContentCopy, MdDownload, MdPrint } from 'react-icons/md';
import type { Configuracion } from '../api';
import type { Acceso } from './Marco';
import { Marca } from './Marca';

interface Props {
  titulo: string;
  enlace: string;
  /** Nombre del archivo y texto alternativo de la imagen. */
  archivo: string;
  descripcion: string;
  marca: Configuracion;
  acceso: Acceso;
  /** Lo que va antes del afiche y no se imprime. */
  opciones?: ReactNode;
  invitacion: string;
  pasos: string;
  /** Lo que va debajo del QR. */
  children: ReactNode;
  alVolver: () => void;
}

/** Afiche con el QR para imprimir, descargar o copiar el enlace. */
export function AficheQr({ titulo, enlace, archivo, descripcion, marca, acceso, opciones, invitacion, pasos, children, alVolver }: Props) {
  const [qr, setQr] = useState('');
  useEffect(() => {
    void QRCode.toDataURL(enlace, { width: 900, margin: 2, errorCorrectionLevel: 'Q' }).then(setQr);
  }, [enlace]);
  const copiar = () => navigator.clipboard.writeText(enlace).then(() => acceso.avisar('Enlace copiado.'), () => acceso.avisar(`No pudimos copiarlo. El enlace es ${enlace}`, true));

  return (
    <main>
      <div className="titulo no-imprimir">
        <h1>{titulo}</h1>
        <div className="fila">
          <button className="boton" onClick={() => window.print()}><MdPrint />Imprimir afiche</button>
          {qr && <a className="boton-claro" href={qr} download={`${archivo}.png`}><MdDownload />Descargar QR</a>}
          <button className="boton-claro" onClick={copiar}><MdContentCopy />Copiar enlace</button>
          <button className="boton-claro" onClick={alVolver}><MdArrowBack />Volver</button>
        </div>
      </div>
      {opciones}
      <article className="afiche">
        <Marca marca={marca} />
        <h2>{invitacion}</h2>
        <p>{pasos}</p>
        {qr && <img src={qr} alt={descripcion} />}
        {children}
      </article>
    </main>
  );
}
