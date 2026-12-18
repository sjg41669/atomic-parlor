// Card faces and backs, drawn to the artboard specs.
// Desktop cards: rank + small suit top-left, big suit in the centre, J/Q/K in a coloured circle.
// Phone cards: same top-left, big suit at the bottom.
import { C, starburst, twinkle, atom } from '../../ui/motifs';
import type { Card, Suit } from './cards';
import { isRed, RANK_NAMES } from './cards';
import { settings, type CardBack } from '../../core/settings';

export const SUIT_PATHS: Record<Suit, string> = {
  H: '<path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/>',
  D: '<path d="M12 2l8 10-8 10-8-10z"/>',
  S: '<path d="M12 2C9 6 4 9 4 13a4 4 0 0 0 7 2.6L10 21h4l-1-5.4A4 4 0 0 0 20 13c0-4-5-7-8-11z"/>',
  C: '<circle cx="12" cy="7" r="4.6"/><circle cx="6.8" cy="13.2" r="4.6"/><circle cx="17.2" cy="13.2" r="4.6"/><path d="M10.8 13h2.4l1.6 9h-5.6z"/>',
};

export function suitSvg(s: Suit, size: number | string, fill: string): string {
  const sz = typeof size === 'number' ? `${size}` : size;
  return `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="${fill}" aria-hidden="true">${SUIT_PATHS[s]}</svg>`;
}

const FACE_BG: Record<number, string> = { 11: C.tomato, 12: C.teal, 13: C.mustard };
const FACE_INK: Record<number, string> = { 11: C.paper, 12: C.paper, 13: C.charcoal };

/** Inner HTML for a face-up card. Sizes are in em; the card's font-size sets the scale. */
export function faceHtml(c: Card, phone: boolean): string {
  const ink = isRed(c.suit) ? C.redSuit : C.charcoal;
  const corner = `<div class="cc"><span class="cr" style="color:${ink}">${RANK_NAMES[c.rank]}</span>${suitSvg(c.suit, '1em', ink)}</div>`;
  let mid: string;
  if (c.rank >= 11) {
    mid = `<div class="cf" style="background:${FACE_BG[c.rank]};color:${FACE_INK[c.rank]}">${RANK_NAMES[c.rank]}</div>`;
  } else {
    mid = suitSvg(c.suit, '1em', ink);
  }
  return `${corner}<div class="${phone ? 'cb' : 'cm'}">${mid}</div>`;
}

const fill = (svg: string) => svg.replace(/width="\d+" height="\d+"/, 'width="100%" height="100%"');

let backCache = { key: '', html: '' };
export function backHtml(style: CardBack = settings().cardBack): string {
  if (backCache.key === style) return backCache.html;
  let art: string;
  if (style === 'tomato') art = atom(100, C.paper, C.mustard, C.teal);
  else if (style === 'mustard') art = starburst(100, C.charcoal, C.charcoal, C.tomato);
  else art = starburst(100, C.mustard, C.mustard, C.tomato);
  const tw = fill(twinkle(24, C.paper));
  const html = `<div class="cbk">${fill(art)}</div><div class="ct tl">${tw}</div><div class="ct br">${tw}</div>`;
  backCache = { key: style, html };
  return html;
}

export function backColour(style: CardBack = settings().cardBack): string {
  return style === 'tomato' ? C.tomato : style === 'mustard' ? C.mustard : C.teal;
}
