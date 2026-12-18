// Klondike rules: deal, legal moves, scoring (Windows-style standard scoring), hints, win check.
// Pure functions on plain data; no drawing code here.
import { type Card, type Suit, makeDeck, isRed, top } from './cards';
import { rngFrom, shuffle } from '../../core/rng';

export const FOUNDATION_SUITS: Suit[] = ['H', 'S', 'D', 'C'];

export interface KState {
  draw: 1 | 3;
  stock: Card[];
  waste: Card[];
  found: Card[][]; // 4, fixed suit order
  tab: Card[][]; // 7
  score: number;
  moves: number;
  passes: number; // times the waste was turned back over
}

export type PileId = 'stock' | 'waste' | `f${number}` | `t${number}`;

export function deal(seed: string | number, draw: 1 | 3): KState {
  const deck = shuffle(makeDeck(), rngFrom(seed));
  const tab: Card[][] = [];
  let k = 0;
  for (let i = 0; i < 7; i++) {
    const col: Card[] = [];
    for (let j = 0; j <= i; j++) col.push({ ...deck[k++], up: j === i });
    tab.push(col);
  }
  const stock = deck.slice(k).map((c) => ({ ...c, up: false }));
  return { draw, stock, waste: [], found: [[], [], [], []], tab, score: 0, moves: 0, passes: 0 };
}

export function clone(s: KState): KState {
  return {
    ...s,
    stock: s.stock.map((c) => ({ ...c })),
    waste: s.waste.map((c) => ({ ...c })),
    found: s.found.map((p) => p.map((c) => ({ ...c }))),
    tab: s.tab.map((p) => p.map((c) => ({ ...c }))),
  };
}

export function pile(s: KState, id: string): Card[] {
  if (id === 'stock') return s.stock;
  if (id === 'waste') return s.waste;
  if (id[0] === 'f') return s.found[Number(id.slice(1))];
  return s.tab[Number(id.slice(1))];
}

/** Can the player pick up the cards from `index` to the end of `id`? */
export function canPick(s: KState, id: string, index: number): boolean {
  const p = pile(s, id);
  if (index < 0 || index >= p.length) return false;
  if (id === 'stock') return false;
  if (id === 'waste' || id[0] === 'f') return index === p.length - 1;
  // Tableau: a face-up run of alternating colours, descending.
  if (!p[index].up) return false;
  for (let i = index; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1];
    if (!b.up || a.rank !== b.rank + 1 || isRed(a.suit) === isRed(b.suit)) return false;
  }
  return true;
}

export function canPlace(s: KState, moving: Card[], to: string): boolean {
  const first = moving[0];
  if (to[0] === 'f') {
    if (moving.length !== 1) return false;
    const fi = Number(to.slice(1));
    if (FOUNDATION_SUITS[fi] !== first.suit) return false;
    const t = top(s.found[fi]);
    return t ? t.rank + 1 === first.rank : first.rank === 1;
  }
  if (to[0] === 't') {
    const t = top(s.tab[Number(to.slice(1))]);
    if (!t) return first.rank === 13;
    return t.up && t.rank === first.rank + 1 && isRed(t.suit) !== isRed(first.suit);
  }
  return false;
}

function adjustScore(s: KState, delta: number) {
  s.score = Math.max(0, s.score + delta);
}

/** Move cards; returns the new state or null if illegal. */
export function move(s: KState, from: string, index: number, to: string): KState | null {
  if (from === to || !canPick(s, from, index)) return null;
  const moving = pile(s, from).slice(index);
  if (!canPlace(s, moving, to)) return null;
  const n = clone(s);
  const src = pile(n, from);
  const cards = src.splice(index);
  pile(n, to).push(...cards);
  // Scoring
  if (from === 'waste' && to[0] === 't') adjustScore(n, 5);
  else if (from === 'waste' && to[0] === 'f') adjustScore(n, 10);
  else if (from[0] === 't' && to[0] === 'f') adjustScore(n, 10);
  else if (from[0] === 'f' && to[0] === 't') adjustScore(n, -15);
  // Turn over the newly exposed tableau card.
  if (from[0] === 't') {
    const t = top(src);
    if (t && !t.up) { t.up = true; adjustScore(n, 5); }
  }
  n.moves++;
  return n;
}

/** Tap on the stock: deal one or three to the waste, or turn the waste back over. */
export function drawStock(s: KState): KState | null {
  if (!s.stock.length && !s.waste.length) return null;
  const n = clone(s);
  if (n.stock.length) {
    const k = Math.min(n.draw, n.stock.length);
    for (let i = 0; i < k; i++) {
      const c = n.stock.pop()!;
      c.up = true;
      n.waste.push(c);
    }
  } else {
    n.stock = n.waste.reverse().map((c) => ({ ...c, up: false }));
    n.waste = [];
    n.passes++;
    if (n.draw === 1) adjustScore(n, -100);
    else if (n.passes > 3) adjustScore(n, -20);
  }
  n.moves++;
  return n;
}

export function isWon(s: KState): boolean {
  return s.found.every((f) => f.length === 13);
}

const TAB_IDS = [0, 1, 2, 3, 4, 5, 6].map((i) => `t${i}`);
const F_IDS = [0, 1, 2, 3].map((i) => `f${i}`);

/** Best place for the card(s) the player tapped, or null. Foundation first, then tableau. */
export function autoTarget(s: KState, from: string, index: number): string | null {
  if (!canPick(s, from, index)) return null;
  const moving = pile(s, from).slice(index);
  if (moving.length === 1 && from[0] !== 'f') {
    for (const f of F_IDS) if (canPlace(s, moving, f)) return f;
  }
  const srcIsBareKing = from[0] === 't' && index === 0;
  let empty: string | null = null;
  for (const t of TAB_IDS) {
    if (t === from) continue;
    if (!canPlace(s, moving, t)) continue;
    if (!pile(s, t).length) { if (!srcIsBareKing && !empty) empty = t; continue; }
    return t;
  }
  return empty;
}

export interface Hint { from: string; index: number; to: string }

/** A useful move, or 'draw' if only the stock helps, or null if stuck. */
export function hint(s: KState): Hint | 'draw' | null {
  // 1. Anything to a foundation.
  for (const from of ['waste', ...TAB_IDS]) {
    const p = pile(s, from);
    if (!p.length) continue;
    const i = p.length - 1;
    if (!p[i].up) continue;
    for (const f of F_IDS) if (canPlace(s, [p[i]], f)) return { from, index: i, to: f };
  }
  // 2. Tableau moves that turn over a face-down card or empty a column for a king.
  for (const from of TAB_IDS) {
    const p = pile(s, from);
    const i = p.findIndex((c) => c.up);
    if (i < 0) continue;
    if (i === 0 && p[0].rank === 13) continue; // king already at the bottom
    for (const to of TAB_IDS) {
      if (to === from) continue;
      if (canPlace(s, p.slice(i), to)) return { from, index: i, to };
    }
  }
  // 3. Waste to tableau.
  if (s.waste.length) {
    const i = s.waste.length - 1;
    for (const to of TAB_IDS) if (canPlace(s, [s.waste[i]], to)) return { from: 'waste', index: i, to };
  }
  // 4. The stock still has cards (or can be turned over).
  if (s.stock.length || s.waste.length) return 'draw';
  return null;
}

/** True when every remaining card is face up and the stock is empty: the rest can finish itself. */
export function canAutoFinish(s: KState): boolean {
  return !s.stock.length && !s.waste.length && s.tab.every((p) => p.every((c) => c.up)) && !isWon(s);
}

/** One step of the automatic finish: the lowest card that can go up. */
export function autoFinishStep(s: KState): KState | null {
  let best: { from: string; index: number; to: string; rank: number } | null = null;
  for (const from of TAB_IDS) {
    const p = pile(s, from);
    if (!p.length) continue;
    const c = p[p.length - 1];
    for (const f of F_IDS) {
      if (canPlace(s, [c], f) && (!best || c.rank < best.rank)) best = { from, index: p.length - 1, to: f, rank: c.rank };
    }
  }
  return best ? move(s, best.from, best.index, best.to) : null;
}
