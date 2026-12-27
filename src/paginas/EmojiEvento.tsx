import { MdEvent } from 'react-icons/md';
import { ultimoEmoji } from '../emoji';

const SUGERIDOS = ['🎉', '🤝', '📣', '🎤', '📚', '💡', '🎯', '🏆', '🎄', '🎂', '🎁', '🎵', '🍽️', '☕', '⚽', '🌳', '🏡', '🩺', '❤️', '⭐'];

/** El cuadro que identifica al evento: su emoji o, si no tiene, un calendario. */
export function AvatarEvento({ emoji }: { emoji?: string }) {
  return <span className={emoji ? 'cuadro emoji' : 'cuadro'} aria-hidden="true">{emoji || <MdEvent />}</span>;
}

export function SelectorEmoji({ emoji, cambiar }: { emoji: string; cambiar: (emoji: string) => void }) {
  return (
    <fieldset className="selector-emoji">
      <legend>Emoji del evento <small>(opcional)</small></legend>
      <div>
        <button type="button" aria-label="Sin emoji" title="Sin emoji" aria-pressed={!emoji} onClick={() => cambiar('')}><MdEvent /></button>
        {SUGERIDOS.map((uno) => (
          <button key={uno} type="button" aria-label={`Emoji ${uno}`} aria-pressed={emoji === uno} onClick={() => cambiar(uno)}>{uno}</button>
        ))}
        <input
          aria-label="Otro emoji"
          placeholder="Otro"
          autoComplete="off"
          value={SUGERIDOS.includes(emoji) ? '' : emoji}
          onChange={(e) => {
            const nuevo = ultimoEmoji(e.target.value);
            if (nuevo || !e.target.value) cambiar(nuevo);
          }}
        />
      </div>
      <small>Para usar otro, haz clic en «Otro» y abre los emojis: Control + Comando + Espacio en Mac, Windows + punto en Windows, o el teclado del celular.</small>
    </fieldset>
  );
}
