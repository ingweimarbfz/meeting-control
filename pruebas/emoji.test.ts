import { expect, it } from 'vitest';
import { ultimoEmoji } from '../src/emoji';

it.each([['🎉', '🎉'], ['🎉👩🏽‍🏫', '👩🏽‍🏫'], ['hola 🇨🇴', '🇨🇴'], ['hola 12', ''], ['', '']])('de "%s" toma "%s"', (texto, emoji) => {
  expect(ultimoEmoji(texto)).toBe(emoji);
});
