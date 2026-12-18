// A Klondike (Draw 1, unlimited passes) solver, used to make sure the daily deal can be won.
// It sees every card ("thoughtful" solitaire), so "solved" means a winning line exists.
// With Draw 1 and unlimited passes every stock card can be reached, so the stock and waste
// are treated as one pool of cards that can be played at any time.
import { FOUNDATION_SUITS, deal as dealFn, type KState } from './klondike-rules';
import { isRed } from './cards';

type C = number; // suit index (FOUNDATION_SUITS order) * 13 + rank - 1
const rank = (c: C) => (c % 13) + 1;
const suit = (c: C) => Math.floor(c / 13);
const red = (c: C) => isRed(FOUNDATION_SUITS[suit(c)]);

interface Col { down: C[]; up: C[] }
interface S { cols: Col[]; found: number[]; pool: Set<C> }

function fromState(k: KState): S {
  const code = (c: { suit: string; rank: number }) => FOUNDATION_SUITS.indexOf(c.suit as never) * 13 + c.rank - 1;
  return {
    cols: k.tab.map((p) => ({ down: p.filter((c) => !c.up).map(code), up: p.filter((c) => c.up).map(code) })),
    found: k.found.map((f) => f.length),
    pool: new Set([...k.stock, ...k.waste].map(code)),
  };
}

const copy = (s: S): S => ({ cols: s.cols.map((c) => ({ down: c.down.slice(), up: c.up.slice() })), found: s.found.slice(), pool: new Set(s.pool) });

function key(s: S): string {
  const cols = s.cols.map((c) => `${c.down.length}:${c.up.join(',')}`).sort().join('|');
  return `${s.found.join(',')}#${[...s.pool].sort((a, b) => a - b).join(',')}#${cols}`;
}

const canFound = (s: S, c: C) => s.found[suit(c)] === rank(c) - 1;
const fits = (onto: C | undefined, c: C) => (onto === undefined ? rank(c) === 13 : rank(onto) === rank(c) + 1 && red(onto) !== red(c));

function flip(col: Col) {
  if (!col.up.length && col.down.length) col.up.push(col.down.pop()!);
}

/** Moves that can never hurt: a card to its foundation when both opposite-colour piles are close behind. */
function autoPlay(s: S): void {
  let moved = true;
  while (moved) {
    moved = false;
    const safe = (c: C) => {
      const r = rank(c);
      if (r <= 2) return true;
      const opp = [0, 1, 2, 3].filter((i) => isRed(FOUNDATION_SUITS[i]) !== red(c));
      return opp.every((i) => s.found[i] >= r - 1);
    };
    for (const col of s.cols) {
      const c = col.up[col.up.length - 1];
      if (c !== undefined && canFound(s, c) && safe(c)) { col.up.pop(); s.found[suit(c)]++; flip(col); moved = true; }
    }
    for (const c of [...s.pool]) {
      if (canFound(s, c) && safe(c)) { s.pool.delete(c); s.found[suit(c)]++; moved = true; }
    }
  }
}

function children(s: S): S[] {
  const out: S[] = [];
  // Tableau to foundation
  s.cols.forEach((col, i) => {
    const c = col.up[col.up.length - 1];
    if (c !== undefined && canFound(s, c)) { const n = copy(s); n.cols[i].up.pop(); n.found[suit(c)]++; flip(n.cols[i]); out.push(n); }
  });
  // Pool to foundation
  for (const c of s.pool) if (canFound(s, c)) { const n = copy(s); n.pool.delete(c); n.found[suit(c)]++; out.push(n); }
  // Tableau runs to other columns
  s.cols.forEach((col, i) => {
    for (let k = 0; k < col.up.length; k++) {
      const c = col.up[k];
      const wholeColumn = k === 0 && !col.down.length;
      s.cols.forEach((to, j) => {
        if (i === j) return;
        const onto = to.up[to.up.length - 1];
        if (onto === undefined && to.down.length) return;
        if (!fits(onto, c)) return;
        if (onto === undefined && wholeColumn) return; // king already at the bottom of its column
        // Moving part of a run only helps if it lets the card underneath go to its foundation.
        if (k > 0 && !canFound(s, col.up[k - 1]) && !(onto === undefined)) return;
        const n = copy(s);
        const run = n.cols[i].up.splice(k);
        n.cols[j].up.push(...run);
        flip(n.cols[i]);
        out.push(n);
      });
    }
  });
  // Pool to tableau
  for (const c of s.pool) {
    s.cols.forEach((to, j) => {
      const onto = to.up[to.up.length - 1];
      if (onto === undefined && to.down.length) return;
      if (!fits(onto, c)) return;
      const n = copy(s); n.pool.delete(c); n.cols[j].up.push(c); out.push(n);
    });
  }
  // Foundation back down to the tableau (occasionally needed to place a lower card)
  for (let f = 0; f < 4; f++) {
    if (s.found[f] < 3) continue;
    const c = f * 13 + s.found[f] - 1;
    s.cols.forEach((to, j) => {
      const onto = to.up[to.up.length - 1];
      if (onto === undefined || !fits(onto, c)) return;
      const n = copy(s); n.found[f]--; n.cols[j].up.push(c); out.push(n);
    });
  }
  return out;
}

const score = (s: S) => s.found.reduce((a, b) => a + b, 0) * 4 - s.cols.reduce((a, c) => a + c.down.length, 0) * 3;

/** True if a winning line was found within the node budget; false if none was found (or the budget ran out). */
export function solvable(k: KState, budget = 20000): boolean {
  const start = fromState(k);
  autoPlay(start);
  const seen = new Set<string>();
  const stack: S[] = [start];
  let nodes = 0;
  while (stack.length) {
    const s = stack.pop()!;
    if (s.found.every((f) => f === 13)) return true;
    const kk = key(s);
    if (seen.has(kk)) continue;
    seen.add(kk);
    if (++nodes > budget) return false;
    const next = children(s);
    for (const n of next) autoPlay(n);
    // Explore the most promising child first (pushed last).
    next.sort((a, b) => score(a) - score(b));
    stack.push(...next);
  }
  return false;
}

/** A Draw 1 deal with a known winning line: tries the seed, then "seed:1", "seed:2"… (same result on every device). */
export function winnableDeal(seed: string | number, tries = 25): KState {
  for (let k = 0; k < tries; k++) {
    const s = dealFn(k ? `${seed}:${k}` : seed, 1);
    if (solvable(s)) return s;
  }
  return dealFn(seed, 1);
}
