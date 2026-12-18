// Spider rules: 104 cards, 10 columns, 1, 2 or 4 suits. Build down regardless of suit;
// only same-suit runs move together; a full King-to-Ace run of one suit is removed.
import { type Card, type Suit, makeDeck, top } from './cards';
import { rngFrom, shuffle } from '../../core/rng';

export type SuitCount = 1 | 2 | 4;

export interface SState {
  suits: SuitCount;
  stock: Card[];
  tab: Card[][]; // 10
  done: Card[][]; // completed runs, K on top
  score: number;
  moves: number;
}

export function deckFor(suits: SuitCount): Card[] {
  const set: Suit[] = suits === 1 ? ['S'] : suits === 2 ? ['S', 'H'] : ['S', 'H', 'D', 'C'];
  return makeDeck(set, 8 / set.length);
}

export function deal(seed: string | number, suits: SuitCount): SState {
  const deck = shuffle(deckFor(suits), rngFrom(seed));
  const tab: Card[][] = Array.from({ length: 10 }, () => []);
  let k = 0;
  for (let i = 0; i < 54; i++) tab[i % 10].push({ ...deck[k++], up: false });
  tab.forEach((t) => (t[t.length - 1].up = true));
  const stock = deck.slice(k).map((c) => ({ ...c, up: false }));
  return { suits, stock, tab, done: [], score: 500, moves: 0 };
}

export function clone(s: SState): SState {
  return {
    ...s,
    stock: s.stock.map((c) => ({ ...c })),
    tab: s.tab.map((p) => p.map((c) => ({ ...c }))),
    done: s.done.map((p) => p.map((c) => ({ ...c }))),
  };
}

export function pile(s: SState, id: string): Card[] {
  if (id === 'stock') return s.stock;
  if (id[0] === 'f') return s.done[Number(id.slice(1))] ?? [];
  return s.tab[Number(id.slice(1))];
}

export function canPick(s: SState, id: string, index: number): boolean {
  if (id[0] !== 't') return false;
  const p = pile(s, id);
  if (index < 0 || index >= p.length || !p[index].up) return false;
  for (let i = index; i < p.length - 1; i++) {
    if (p[i].suit !== p[i + 1].suit || p[i].rank !== p[i + 1].rank + 1) return false;
  }
  return true;
}

export function canPlace(s: SState, first: Card, to: string): boolean {
  if (to[0] !== 't') return false;
  const t = top(s.tab[Number(to.slice(1))]);
  return !t || t.rank === first.rank + 1;
}

/** Remove any completed K..A run of one suit, turning over the card underneath. */
function collect(n: SState): number {
  let found = 0;
  for (const col of n.tab) {
    if (col.length < 13) continue;
    const run = col.slice(-13);
    if (run[0].rank !== 13 || !run.every((c) => c.up)) continue;
    let ok = true;
    for (let i = 0; i < 12; i++) {
      if (run[i].suit !== run[i + 1].suit || run[i].rank !== run[i + 1].rank + 1) { ok = false; break; }
    }
    if (!ok) continue;
    col.splice(col.length - 13);
    n.done.push(run.reverse()); // A at the bottom, K on top
    n.score += 100;
    found++;
    const t = top(col);
    if (t) t.up = true;
  }
  return found;
}

export function move(s: SState, from: string, index: number, to: string): SState | null {
  if (from === to || !canPick(s, from, index)) return null;
  const moving = pile(s, from).slice(index);
  if (!canPlace(s, moving[0], to)) return null;
  const n = clone(s);
  const src = pile(n, from);
  pile(n, to).push(...src.splice(index));
  const t = top(src);
  if (t) t.up = true;
  n.moves++;
  n.score = Math.max(0, n.score - 1);
  collect(n);
  return n;
}

export function canDeal(s: SState): 'ok' | 'empty-stock' | 'empty-column' {
  if (!s.stock.length) return 'empty-stock';
  if (s.tab.some((t) => !t.length)) return 'empty-column';
  return 'ok';
}

export function dealRow(s: SState): SState | null {
  if (canDeal(s) !== 'ok') return null;
  const n = clone(s);
  for (let i = 0; i < 10; i++) {
    const c = n.stock.pop()!;
    c.up = true;
    n.tab[i].push(c);
  }
  n.moves++;
  n.score = Math.max(0, n.score - 1);
  collect(n);
  return n;
}

export function isWon(s: SState): boolean {
  return s.done.length === 8;
}

const TAB = Array.from({ length: 10 }, (_, i) => `t${i}`);

/** Where a tapped run should go: same suit first, then any suit, then an empty column. */
export function autoTarget(s: SState, from: string, index: number): string | null {
  if (!canPick(s, from, index)) return null;
  const first = pile(s, from)[index];
  let any: string | null = null;
  let empty: string | null = null;
  for (const t of TAB) {
    if (t === from) continue;
    const tp = top(s.tab[Number(t.slice(1))]);
    if (!tp) { if (!empty && index > 0) empty = t; continue; }
    if (tp.rank !== first.rank + 1) continue;
    if (tp.suit === first.suit) return t;
    if (!any) any = t;
  }
  return any ?? empty;
}

/** Index where the movable run at the bottom of a column starts. */
export function runStart(col: Card[]): number {
  if (!col.length) return -1;
  let i = col.length - 1;
  while (i > 0 && col[i - 1].up && col[i - 1].suit === col[i].suit && col[i - 1].rank === col[i].rank + 1) i--;
  return i;
}

export interface Hint { from: string; index: number; to: string }

export function hint(s: SState): Hint | 'deal' | null {
  let best: (Hint & { score: number }) | null = null;
  for (const from of TAB) {
    const col = pile(s, from);
    const start = runStart(col);
    if (start < 0) continue;
    // Try the whole run and each shorter tail of it.
    for (let i = start; i < col.length; i++) {
      const c = col[i];
      for (const to of TAB) {
        if (to === from) continue;
        const tp = top(pile(s, to));
        if (!tp || tp.rank !== c.rank + 1) continue;
        let score = 0;
        if (tp.suit === c.suit) score += 10; // builds a same-suit run
        if (i === start && i > 0 && !col[i - 1].up) score += 8; // turns a card over
        if (i === 0) score += 6; // empties a column
        if (i > start) {
          // Splitting a run only helps if it joins a same-suit card.
          if (tp.suit !== c.suit) continue;
          score -= 2;
        }
        // Moving onto a same-rank off-suit card from an equally good spot is pointless.
        if (i === start && i > 0 && col[i - 1].up && col[i - 1].rank === c.rank + 1 && (tp.suit !== c.suit || col[i - 1].suit === c.suit)) continue;
        if (!best || score > best.score) best = { from, index: i, to, score };
      }
    }
  }
  if (best && best.score > 0) return { from: best.from, index: best.index, to: best.to };
  if (canDeal(s) === 'ok') return 'deal';
  if (best) return { from: best.from, index: best.index, to: best.to };
  // An empty column can take any run.
  const empty = TAB.find((t) => !pile(s, t).length);
  if (empty) {
    for (const from of TAB) {
      const col = pile(s, from);
      const start = runStart(col);
      if (start > 0) return { from, index: start, to: empty };
    }
  }
  return null;
}
