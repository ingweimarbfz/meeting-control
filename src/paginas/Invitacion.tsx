import { useState } from 'react';
import type { Acceso } from './Marco';

/** Envía el correo de ingreso y guarda el aviso para mostrarlo en la página. */
export function useInvitacion(acceso: Acceso) {
  const [aviso, setAviso] = useState<{ texto: string; error?: boolean }>();
  const enviar = async (nombre: string, pedir: () => Promise<{ correo: string }>) => {
    setAviso({ texto: `Enviando el correo a ${nombre}…` });
    try {
      const { correo } = await pedir();
      setAviso({ texto: `Le enviamos a ${nombre} el correo de ingreso, a ${correo}. Si no lo ve, que revise la carpeta de spam.` });
    } catch (e) {
      setAviso({ texto: acceso.fallo(e), error: true });
    }
  };
  return { aviso, enviar };
}

export function AvisoInvitacion({ aviso }: { aviso?: { texto: string; error?: boolean } }) {
  return <p role="status" className={aviso?.error ? 'aviso error' : 'aviso'}>{aviso?.texto}</p>;
}

export function CasillaInvitacion({ enviar, cambiar }: { enviar: boolean; cambiar: (enviar: boolean) => void }) {
  return (
    <label className="casilla">
      <input type="checkbox" checked={enviar} onChange={(e) => cambiar(e.target.checked)} />
      <span>Enviarle un correo con el enlace y los pasos para entrar</span>
    </label>
  );
}
