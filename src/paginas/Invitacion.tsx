import type { Acceso } from './Marco';

/** Pide enviar el correo de ingreso y cuenta el resultado en un toast. */
export async function enviarInvitacion(acceso: Acceso, nombre: string, pedir: () => Promise<{ correo: string }>) {
  acceso.avisar(`Enviando el correo a ${nombre}…`);
  try {
    const { correo } = await pedir();
    acceso.avisar(`Le enviamos a ${nombre} el correo de ingreso, a ${correo}. Si no lo ve, que revise la carpeta de spam.`);
  } catch (e) {
    acceso.avisar(acceso.fallo(e), true);
  }
}

export function CasillaInvitacion({ enviar, cambiar }: { enviar: boolean; cambiar: (enviar: boolean) => void }) {
  return (
    <label className="casilla">
      <input type="checkbox" checked={enviar} onChange={(e) => cambiar(e.target.checked)} />
      <span>Enviarle un correo con el enlace y los pasos para entrar</span>
    </label>
  );
}
