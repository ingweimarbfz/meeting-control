import type { Archivo } from './api';

export const FORMATOS = 'application/pdf,image/jpeg,image/png';

/** Lee el archivo elegido para enviarlo al servidor. */
export async function leerArchivo(archivo: File, megasMaximas: number): Promise<Archivo> {
  if (!FORMATOS.split(',').includes(archivo.type)) throw new Error('El archivo debe ser un PDF o una imagen JPG o PNG.');
  if (archivo.size > megasMaximas * 1024 * 1024) throw new Error(`El archivo pesa más de ${megasMaximas} MB. Redúcelo e intenta de nuevo.`);
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver({ tipo: archivo.type, contenido: String(lector.result).split(',')[1] ?? '' });
    lector.onerror = () => rechazar(new Error('No pudimos leer el archivo. Elígelo de nuevo.'));
    lector.readAsDataURL(archivo);
  });
}

/** Lo muestra en una pestaña nueva. Llámala al tocar un botón: después de esperar, el navegador la bloquea. */
export async function abrirArchivo(pedir: () => Promise<Archivo>, nombre: string) {
  const pestana = window.open('', '_blank');
  if (pestana) pestana.document.body.textContent = 'Abriendo el archivo…';
  try {
    const { tipo, contenido } = await pedir();
    const direccion = URL.createObjectURL(new Blob([Uint8Array.from(atob(contenido), (letra) => letra.charCodeAt(0))], { type: tipo }));
    if (pestana) {
      pestana.location.href = direccion;
    } else {
      const enlace = document.createElement('a');
      enlace.href = direccion;
      enlace.download = nombre;
      enlace.click();
    }
    setTimeout(() => URL.revokeObjectURL(direccion), 60000);
  } catch (error) {
    pestana?.close();
    throw error;
  }
}
