// El servidor guarda el logo en una celda, que admite 50.000 caracteres.
const LARGO_MAXIMO = 45000;

/** Reduce la imagen elegida hasta que quepa en la configuración. */
export async function prepararLogo(archivo: File): Promise<string> {
  let imagen;
  try {
    imagen = await createImageBitmap(archivo);
  } catch {
    throw new Error('No pudimos abrir esa imagen. Usa un archivo PNG, JPG o WebP.');
  }
  const lienzo = document.createElement('canvas');
  for (const lado of [480, 320, 220, 150]) {
    const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
    lienzo.width = Math.max(1, Math.round(imagen.width * escala));
    lienzo.height = Math.max(1, Math.round(imagen.height * escala));
    lienzo.getContext('2d')!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    const datos = lienzo.toDataURL('image/png');
    if (datos.length <= LARGO_MAXIMO) return datos;
  }
  throw new Error('Esa imagen es muy pesada. Prueba con un logo más sencillo.');
}
