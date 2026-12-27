// El servidor guarda la foto en una celda, que admite 50.000 caracteres.
const LARGO_MAXIMO = 45000;

/** Reduce lo que muestra la cámara o el archivo elegido hasta que quepa. */
export async function prepararFoto(origen: Blob | HTMLVideoElement): Promise<string> {
  let imagen;
  try {
    imagen = await createImageBitmap(origen);
  } catch {
    throw new Error('No pudimos abrir esa fotografía. Tómala de nuevo.');
  }
  const lienzo = document.createElement('canvas');
  for (const lado of [640, 480, 360]) {
    const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
    lienzo.width = Math.max(1, Math.round(imagen.width * escala));
    lienzo.height = Math.max(1, Math.round(imagen.height * escala));
    lienzo.getContext('2d')!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    for (const calidad of [0.82, 0.7, 0.55]) {
      const datos = lienzo.toDataURL('image/jpeg', calidad);
      if (datos.length <= LARGO_MAXIMO) return datos;
    }
  }
  throw new Error('Esa fotografía es muy pesada. Tómala de nuevo.');
}
