import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { MdCameraAlt, MdPerson } from 'react-icons/md';
import { prepararFoto } from '../foto';

interface Props {
  foto: string;
  cambiar: (foto: string) => void;
  /** Cuando otra persona sostiene el equipo, conviene la cámara trasera. */
  trasera?: boolean;
  opcional?: boolean;
}

/** En un celular abre su cámara; en un computador muestra la cámara web en la página. */
export function CampoFoto({ foto, cambiar, trasera, opcional }: Props) {
  const [enVivo, setEnVivo] = useState(false);
  const [sinCamara, setSinCamara] = useState(false);
  const [error, setError] = useState('');
  const esCelular = window.matchMedia('(pointer: coarse)').matches;
  const usarArchivo = esCelular || sinCamara || !navigator.mediaDevices;

  const guardar = async (origen: Blob | HTMLVideoElement) => {
    setError('');
    try {
      cambiar(await prepararFoto(origen));
      setEnVivo(false);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const elegir = (e: ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (archivo) void guardar(archivo);
  };

  const texto = foto ? 'Repetir la foto' : 'Tomar la foto';
  return (
    <div className="campo-foto" role="group" aria-label="Fotografía">
      {enVivo ? (
        <Camara
          alCapturar={guardar}
          alCancelar={() => setEnVivo(false)}
          alFallar={() => {
            setEnVivo(false);
            setSinCamara(true);
            setError('No pudimos usar la cámara. Permítela en el navegador y recarga la página, o elige una imagen.');
          }}
        />
      ) : (
        <>
          {foto ? <img src={foto} alt="Fotografía tomada" /> : <span className="silueta"><MdPerson /></span>}
          <div>
            <strong>Fotografía {opcional && <small>(opcional)</small>}</strong>
            <p className="nota">Que se vea bien la cara. Solo la ve el equipo autorizado.</p>
            {usarArchivo ? (
              <label className="boton-claro">
                <MdCameraAlt />{sinCamara ? 'Elegir una imagen' : texto}
                <input className="oculto" type="file" accept="image/*" capture={trasera ? 'environment' : 'user'} onChange={elegir} />
              </label>
            ) : (
              <button type="button" className="boton-claro" onClick={() => { setError(''); setEnVivo(true); }}><MdCameraAlt />{texto}</button>
            )}
          </div>
        </>
      )}
      {error && <p role="alert" className="aviso error">{error}</p>}
    </div>
  );
}

interface CamaraProps {
  alCapturar: (video: HTMLVideoElement) => void;
  alCancelar: () => void;
  alFallar: () => void;
}

function Camara({ alCapturar, alCancelar, alFallar }: CamaraProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [lista, setLista] = useState(false);

  useEffect(() => {
    let abierta = true;
    let flujo: MediaStream | undefined;
    const apagar = () => flujo?.getTracks().forEach((pista) => pista.stop());
    navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 } } }).then((nuevo) => {
      flujo = nuevo;
      // La persona pudo cancelar mientras el navegador pedía el permiso.
      if (!abierta) return apagar();
      video.current!.srcObject = nuevo;
    }).catch(() => { if (abierta) alFallar(); });
    return () => {
      abierta = false;
      apagar();
    };
  }, []);

  return (
    <div className="camara">
      <video ref={video} autoPlay playsInline muted onLoadedData={() => setLista(true)} />
      <div className="fila">
        <button type="button" className="boton" disabled={!lista} onClick={() => alCapturar(video.current!)}><MdCameraAlt />{lista ? 'Capturar' : 'Abriendo la cámara…'}</button>
        <button type="button" className="boton-claro" onClick={alCancelar}>Cancelar</button>
      </div>
    </div>
  );
}
