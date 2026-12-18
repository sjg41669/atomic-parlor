// Plain card data shared by Klondike, Spider and FreeCell.

export type Suit = 'S' | 'H' | 'D' | 'C';
export const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
export const SUIT_NAMES: Record<Suit, string> = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
export const RANK_NAMES = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_WORDS = ['', 'ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'jack', 'queen', 'king'];

export interface Card {
  id: number; // unique within a game (Spider uses 104 cards)
  suit: Suit;
  rank: number; // 1..13
  up: boolean;
}

export function isRed(s: Suit): boolean {
  return s === 'H' || s === 'D';
}

export function cardName(c: Card): string {
  return `${RANK_WORDS[c.rank]} of ${SUIT_NAMES[c.suit]}`;
}

export function makeDeck(suits: Suit[] = SUITS, copies = 1): Card[] {
  const cards: Card[] = [];
  let id = 0;
  for (let k = 0; k < copies; k++) {
    for (const s of suits) {
      for (let r = 1; r <= 13; r++) cards.push({ id: id++, suit: s, rank: r, up: false });
    }
  }
  return cards;
}

export function top<T>(a: T[]): T | undefined {
  return a[a.length - 1];
}

/** Deep copy of nested card arrays (state is treated as immutable for undo). */
export function cloneCards(p: Card[]): Card[] {
  return p.map((c) => ({ ...c }));
}
