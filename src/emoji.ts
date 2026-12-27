/** Un solo emoji, con su tono de piel o sus uniones (👩‍🏫), o una bandera. El servidor lo comprueba igual en Eventos.js. */
const EMOJI = /\p{Regional_Indicator}{2}|\p{Extended_Pictographic}[\p{Emoji_Modifier}\ufe0f]*(?:\u200d\p{Extended_Pictographic}[\p{Emoji_Modifier}\ufe0f]*)*/gu;

/** El último que se escribió, para que uno nuevo reemplace al anterior. Vacío si no hay ninguno. */
export const ultimoEmoji = (texto: string) => (texto.match(EMOJI) ?? []).at(-1) ?? '';
