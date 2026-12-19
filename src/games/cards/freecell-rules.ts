// FreeCell rules with the classic numbered deals (the same deal numbers as the
// original Windows game, so "Deal #11982" is the same layout everywhere).
import { type Card, type Suit, isRed, top } from './cards';

export const FOUNDATION_SUITS: Suit[] = ['H', 'S', 'D', 'C'];

export interface FState {
  deal: number;
  cells: (Card | null)[]; // 4
  found: Card[][]; // 4, fixed suit order
  tab: Card[][]; // 8
  moves: number;
}

/** Microsoft FreeCell deal generator (works for any deal number up to 2^31). */
export function msDeal(n: number): Card[][] {
  let seed = n >>> 0;
  const rand = () => {
    seed = (Math.imul(seed, 214013) + 2531011) >>> 0 & 0x7fffffff;
    return seed >>> 16;
  };
  const deck = Array.from({ length: 52 }, (_, i) => i);
  const suitOf: Suit[] = ['C', 'D', 'H', 'S'];
  const tab: Card[][] = Array.from({ length: 8 }, () => []);
  for (let i = 0; i < 52; i++) {
    const left = 52 - i;
    const j = rand() % left;
    const card = deck[j];
    deck[j] = deck[left - 1];
    tab[i % 8].push({ id: card, suit: suitOf[card % 4], rank: Math.floor(card / 4) + 1, up: true });
  }
  return tab;
}

export function deal(n: number): FState {
  return { deal: n, cells: [null, null, null, null], found: [[], [], [], []], tab: msDeal(n), moves: 0 };
}

export function clone(s: FState): FState {
  return {
    ...s,
    cells: s.cells.map((c) => (c ? { ...c } : null)),
    found: s.found.map((p) => p.map((c) => ({ ...c }))),
    tab: s.tab.map((p) => p.map((c) => ({ ...c }))),
  };
}

export function pile(s: FState, id: string): Card[] {
  if (id[0] === 'c') { const c = s.cells[Number(id.slice(1))]; return c ? [c] : []; }
  if (id[0] === 'f') return s.found[Number(id.slice(1))];
  return s.tab[Number(id.slice(1))];
}

function isRun(cards: Card[]): boolean {
  for (let i = 0; i < cards.length - 1; i++) {
    const a = cards[i], b = cards[i + 1];
    if (a.rank !== b.rank + 1 || isRed(a.suit) === isRed(b.suit)) return false;
  }
  return true;
}

/** How many cards can move at once using free cells and empty columns. */
export function maxMovable(s: FState, toEmptyColumn: boolean): number {
  const freeCells = s.cells.filter((c) => !c).length;
  const emptyCols = s.tab.filter((t) => !t.length).length - (toEmptyColumn ? 1 : 0);
  return (freeCells + 1) * 2 ** Math.max(0, emptyCols);
}

/** Why a run can't be picked up, when the only problem is its length (otherwise null). */
export function pickBlocked(s: FState, id: string, index: number): string | null {
  if (id[0] !== 't') return null;
  const run = pile(s, id).slice(index);
  const max = maxMovable(s, false);
  if (run.length < 2 || !isRun(run) || run.length <= max) return null;
  const free = s.cells.filter((c) => !c).length;
  const empty = s.tab.filter((t) => !t.length).length;
  const cells = `${free} empty free cell${free === 1 ? '' : 's'}`;
  const cols = empty ? ` and ${empty} empty column${empty === 1 ? '' : 's'}` : '';
  return `That run is ${run.length} cards, but with ${cells}${cols} you can move only ${max} at a time. Empty a free cell or a column to move more.`;
}

export function canPick(s: FState, id: string, index: number): boolean {
  const p = pile(s, id);
  if (index < 0 || index >= p.length) return false;
  if (id[0] === 'c') return true;
  if (id[0] === 'f') return false; // cards stay on foundations
  const run = p.slice(index);
  return isRun(run) && run.length <= maxMovable(s, false);
}

export function canPlace(s: FState, moving: Card[], to: string): boolean {
  const first = moving[0];
  if (to[0] === 'c') return moving.length === 1 && !s.cells[Number(to.slice(1))];
  if (to[0] === 'f') {
    if (moving.length !== 1) return false;
    const fi = Number(to.slice(1));
    if (FOUNDATION_SUITS[fi] !== first.suit) return false;
    const t = top(s.found[fi]);
    return t ? t.rank + 1 === first.rank : first.rank === 1;
  }
  const col = s.tab[Number(to.slice(1))];
  const t = top(col);
  if (!t) return moving.length <= maxMovable(s, true);
  return t.rank === first.rank + 1 && isRed(t.suit) !== isRed(first.suit) && moving.length <= maxMovable(s, false);
}

export function move(s: FState, from: string, index: number, to: string): FState | null {
  if (from === to || !canPick(s, from, index)) return null;
  const moving = pile(s, from).slice(index);
  if (!canPlace(s, moving, to)) return null;
  const n = clone(s);
  let cards: Card[];
  if (from[0] === 'c') { cards = [n.cells[Number(from.slice(1))]!]; n.cells[Number(from.slice(1))] = null; }
  else cards = pile(n, from).splice(index);
  if (to[0] === 'c') n.cells[Number(to.slice(1))] = cards[0];
  else pile(n, to).push(...cards);
  n.moves++;
  return n;
}

export function isWon(s: FState): boolean {
  return s.found.every((f) => f.length === 13);
}

const TAB = Array.from({ length: 8 }, (_, i) => `t${i}`);
const CELLS = ['c0', 'c1', 'c2', 'c3'];
const FOUND = ['f0', 'f1', 'f2', 'f3'];

function foundIndex(c: Card): number {
  return FOUNDATION_SUITS.indexOf(c.suit);
}

/** A card is safe to auto-play when no lower card of the other colour could still need it. */
function isSafe(s: FState, c: Card): boolean {
  if (c.rank <= 2) return true;
  const opp = FOUNDATION_SUITS.filter((x) => isRed(x) !== isRed(c.suit));
  return opp.every((x) => s.found[FOUNDATION_SUITS.indexOf(x)].length >= c.rank - 1);
}

/** One safe automatic move to a foundation, or null. */
export function autoStep(s: FState): FState | null {
  const sources = [...CELLS, ...TAB];
  for (const from of sources) {
    const p = pile(s, from);
    if (!p.length) continue;
    const c = p[p.length - 1];
    const f = `f${foundIndex(c)}`;
    if (canPlace(s, [c], f) && isSafe(s, c)) return move(s, from, p.length - 1, f);
  }
  return null;
}

export function autoTarget(s: FState, from: string, index: number): string | null {
  if (!canPick(s, from, index)) return null;
  const moving = pile(s, from).slice(index);
  if (moving.length === 1) {
    const f = `f${foundIndex(moving[0])}`;
    if (canPlace(s, moving, f)) return f;
  }
  for (const t of TAB) if (t !== from && s.tab[Number(t.slice(1))].length && canPlace(s, moving, t)) return t;
  const bareColumn = from[0] === 't' && index === 0;
  if (!bareColumn) for (const t of TAB) if (t !== from && !s.tab[Number(t.slice(1))].length && canPlace(s, moving, t)) return t;
  if (moving.length === 1 && from[0] === 't') for (const c of CELLS) if (canPlace(s, moving, c)) return c;
  return null;
}

export interface Hint { from: string; index: number; to: string }

export function hint(s: FState): Hint | null {
  // Foundation moves first.
  for (const from of [...CELLS, ...TAB]) {
    const p = pile(s, from);
    if (!p.length) continue;
    const i = p.length - 1;
    const f = `f${foundIndex(p[i])}`;
    if (canPlace(s, [p[i]], f)) return { from, index: i, to: f };
  }
  // Free-cell cards back onto the tableau.
  for (const from of CELLS) {
    const p = pile(s, from);
    if (!p.length) continue;
    for (const to of TAB) if (s.tab[Number(to.slice(1))].length && canPlace(s, p, to)) return { from, index: 0, to };
  }
  // Tableau runs onto other columns (the longest run that fits).
  for (const from of TAB) {
    const p = pile(s, from);
    for (let i = 0; i < p.length; i++) {
      if (!canPick(s, from, i)) continue;
      for (const to of TAB) {
        if (to === from || !s.tab[Number(to.slice(1))].length) continue;
        if (canPlace(s, p.slice(i), to)) return { from, index: i, to };
      }
    }
  }
  // Into an empty column, then a free cell.
  for (const from of TAB) {
    const p = pile(s, from);
    if (p.length < 2) continue;
    for (let i = 0; i < p.length; i++) {
      if (!canPick(s, from, i)) continue;
      const empty = TAB.find((t) => !s.tab[Number(t.slice(1))].length);
      if (empty && canPlace(s, p.slice(i), empty)) return { from, index: i, to: empty };
      break;
    }
  }
  const cell = CELLS.find((c) => !pile(s, c).length);
  if (cell) {
    for (const from of TAB) {
      const p = pile(s, from);
      if (p.length) return { from, index: p.length - 1, to: cell };
    }
  }
  void FOUND;
  return null;
}
