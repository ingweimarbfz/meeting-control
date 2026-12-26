/** Para buscar sin importar tildes ni mayúsculas. */
export const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
