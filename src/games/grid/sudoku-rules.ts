// Sudoku: generator (unique solution, graded by the techniques needed), moves, notes, hints.
import { rngFrom, shuffle } from '../../core/rng';

export type Diff = 'easy' | 'medium' | 'hard' | 'expert';

export interface SState {
  diff: Diff;
  given: string; // 81 chars, '0' = empty
  sol: string; // 81 chars
  val: number[]; // current digits (givens included), 0 = empty
  notes: number[]; // bitmask of pencil marks per cell (bit d = digit d)
  mistakes: number;
  lost: boolean;
  moves: number;
}

export const ROW = (i: number) => Math.floor(i / 9);
export const COL = (i: number) => i % 9;
export const BOX = (i: number) => Math.floor(ROW(i) / 3) * 3 + Math.floor(COL(i) / 3);

/** The 20 cells that share a row, column or box with cell i. */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const out: number[] = [];
  for (let j = 0; j < 81; j++) if (j !== i && (ROW(j) === ROW(i) || COL(j) === COL(i) || BOX(j) === BOX(i))) out.push(j);
  return out;
});
export const UNITS: number[][] = [
  ...Array.from({ length: 9 }, (_, r) => Array.from({ length: 9 }, (_, c) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, c) => Array.from({ length: 9 }, (_, r) => r * 9 + c)),
  ...Array.from({ length: 9 }, (_, b) => Array.from({ length: 9 }, (_, k) => (Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3))),
];
const ALL = 0b1111111110;
const bits = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const lowDigit = (m: number) => 31 - Math.clz32(m & -m);

export function candidates(g: number[], i: number): number {
  let m = ALL;
  for (const p of PEERS[i]) if (g[p]) m &= ~(1 << g[p]);
  return m;
}

/** Count solutions up to `limit` (backtracking on the cell with fewest options). */
export function countSolutions(g0: number[], limit = 2): number {
  const g = g0.slice();
  let count = 0;
  const go = (): void => {
    if (count >= limit) return;
    let best = -1, bestM = 0, bestN = 10;
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const m = candidates(g, i);
      const n = bits(m);
      if (n === 0) return;
      if (n < bestN) { best = i; bestM = m; bestN = n; if (n === 1) break; }
    }
    if (best < 0) { count++; return; }
    for (let d = 1; d <= 9; d++) if (bestM & (1 << d)) { g[best] = d; go(); g[best] = 0; if (count >= limit) return; }
  };
  go();
  return count;
}

function fullGrid(rng: () => number): number[] {
  const g = new Array(81).fill(0);
  const go = (i: number): boolean => {
    if (i === 81) return true;
    const m = candidates(g, i);
    for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng)) {
      if (!(m & (1 << d))) continue;
      g[i] = d;
      if (go(i + 1)) return true;
    }
    g[i] = 0;
    return false;
  };
  go(0);
  return g;
}

// ----- Logical solving, for grading and hints -----

export interface Step { index: number; digit: number; why: 'naked' | 'hidden'; unit?: number }

/** The next cell provable by a naked single or hidden single, using candidates from the given grid (and optional eliminations). */
export function nextSingle(g: number[], elim?: number[]): Step | null {
  const cand = (i: number) => candidates(g, i) & ~(elim?.[i] ?? 0);
  for (let u = 0; u < 27; u++) {
    for (let d = 1; d <= 9; d++) {
      let spot = -1, n = 0, placed = false;
      for (const i of UNITS[u]) {
        if (g[i] === d) { placed = true; break; }
        if (!g[i] && cand(i) & (1 << d)) { spot = i; n++; }
      }
      if (!placed && n === 1) return { index: spot, digit: d, why: 'hidden', unit: u };
    }
  }
  for (let i = 0; i < 81; i++) {
    if (g[i]) continue;
    const m = cand(i);
    if (bits(m) === 1) return { index: i, digit: lowDigit(m), why: 'naked' };
  }
  return null;
}

/** Pointing pairs / box-line reduction and naked pairs: extra eliminations used by "hard" grading. */
function eliminate(g: number[], elim: number[]): boolean {
  let changed = false;
  const cand = (i: number) => candidates(g, i) & ~elim[i];
  for (let b = 18; b < 27; b++) {
    for (let d = 1; d <= 9; d++) {
      const spots = UNITS[b].filter((i) => !g[i] && cand(i) & (1 << d));
      if (spots.length < 2 || spots.length > 3) continue;
      const rows = new Set(spots.map(ROW)), cols = new Set(spots.map(COL));
      const line = rows.size === 1 ? UNITS[ROW(spots[0])] : cols.size === 1 ? UNITS[9 + COL(spots[0])] : null;
      if (!line) continue;
      for (const i of line) if (!g[i] && BOX(i) !== b - 18 && cand(i) & (1 << d)) { elim[i] |= 1 << d; changed = true; }
    }
  }
  for (let u = 0; u < 27; u++) {
    const cells = UNITS[u].filter((i) => !g[i]);
    for (let a = 0; a < cells.length; a++) {
      const ma = cand(cells[a]);
      if (bits(ma) !== 2) continue;
      for (let b = a + 1; b < cells.length; b++) {
        if (cand(cells[b]) !== ma) continue;
        for (const i of cells) if (i !== cells[a] && i !== cells[b] && cand(i) & ma) { elim[i] |= ma; changed = true; }
      }
    }
  }
  return changed;
}

/** Returns the hardest level of technique needed: 1 = singles, 2 = pairs/pointing, 3 = beyond. */
export function grade(g0: number[]): number {
  const g = g0.slice();
  const elim = new Array(81).fill(0);
  let level = 1;
  for (;;) {
    if (!g.includes(0)) return level;
    const s = nextSingle(g, level > 1 ? elim : undefined);
    if (s) { g[s.index] = s.digit; continue; }
    if (eliminate(g, elim)) { level = 2; continue; }
    return 3;
  }
}

const TARGET: Record<Diff, { clues: number; maxLevel: number; minLevel: number }> = {
  easy: { clues: 38, maxLevel: 1, minLevel: 1 },
  medium: { clues: 30, maxLevel: 1, minLevel: 1 },
  hard: { clues: 26, maxLevel: 2, minLevel: 2 },
  expert: { clues: 23, maxLevel: 3, minLevel: 3 },
};

export function generate(diff: Diff, seed: string | number): { given: string; sol: string } {
  const rng = rngFrom(`sudoku:${diff}:${seed}`);
  const t = TARGET[diff];
  let best: { given: string; sol: string; score: number } | null = null;
  const t0 = Date.now();
  for (let attempt = 0; attempt < 60; attempt++) {
    const sol = fullGrid(rng);
    const g = sol.slice();
    let clues = 81;
    const tryRemove = (cells: number[]) => {
      const keep = cells.map((c) => g[c]);
      cells.forEach((c) => (g[c] = 0));
      if (countSolutions(g) !== 1 || grade(g) > t.maxLevel) { cells.forEach((c, k) => (g[c] = keep[k])); return; }
      clues -= cells.length;
    };
    // Symmetric pairs first (nicer looking), then single squares to go lower.
    for (const i of shuffle(Array.from({ length: 41 }, (_, k) => k), rng)) {
      if (clues <= t.clues) break;
      tryRemove(i === 40 ? [40] : [i, 80 - i]);
    }
    for (const i of shuffle(Array.from({ length: 81 }, (_, k) => k), rng)) {
      if (clues <= t.clues) break;
      if (g[i]) tryRemove([i]);
    }
    const level = grade(g);
    const res = { given: g.join(''), sol: sol.join(''), score: (level >= t.minLevel ? 100 : 0) - Math.abs(clues - t.clues) };
    if (!best || res.score > best.score) best = res;
    if (level >= t.minLevel && clues <= t.clues + 1) break;
    if (Date.now() - t0 > 1500) break;
  }
  return { given: best!.given, sol: best!.sol };
}

export function create(diff: Diff, seed: string | number): SState {
  const { given, sol } = generate(diff, seed);
  return { diff, given, sol, val: given.split('').map(Number), notes: new Array(81).fill(0), mistakes: 0, lost: false, moves: 0 };
}

export const isGiven = (s: SState, i: number) => s.given[i] !== '0';
export const isWrong = (s: SState, i: number) => s.val[i] !== 0 && s.val[i] !== Number(s.sol[i]);
export const isWon = (s: SState) => s.val.every((v, i) => v === Number(s.sol[i]));

/** Place a digit (or clear with 0). Counts a mistake for a wrong digit. Clears that digit from peers' notes when autoNotes is on. */
export function place(s: SState, i: number, d: number, autoNotes: boolean): SState | null {
  if (isGiven(s, i) || s.lost) return null;
  if (s.val[i] === d && d !== 0) return null;
  if (d === 0 && s.val[i] === 0 && s.notes[i] === 0) return null;
  const n: SState = { ...s, val: s.val.slice(), notes: s.notes.slice(), moves: s.moves + 1 };
  n.val[i] = d;
  n.notes[i] = 0;
  if (d && d !== Number(s.sol[i])) n.mistakes = s.mistakes + 1;
  if (d && d === Number(s.sol[i]) && autoNotes) for (const p of PEERS[i]) n.notes[p] &= ~(1 << d);
  return n;
}

export function toggleNote(s: SState, i: number, d: number): SState | null {
  if (isGiven(s, i) || s.val[i] || s.lost) return null;
  const n: SState = { ...s, notes: s.notes.slice(), moves: s.moves + 1 };
  n.notes[i] ^= 1 << d;
  return n;
}

/** How many of digit d are correctly placed. */
export function placedCount(s: SState, d: number): number {
  let n = 0;
  for (let i = 0; i < 81; i++) if (s.val[i] === d && s.sol[i] === String(d)) n++;
  return n;
}

export interface Hint { index: number; digit: number; text: string; wrong?: boolean }

const UNIT_NAME = (u: number) => (u < 9 ? `row ${u + 1}` : u < 18 ? `column ${u - 8}` : 'box');

export function hint(s: SState): Hint | null {
  for (let i = 0; i < 81; i++) if (isWrong(s, i)) return { index: i, digit: Number(s.sol[i]), text: 'This square has the wrong number.', wrong: true };
  const g = s.val.slice();
  const st = nextSingle(g);
  if (st) {
    return {
      index: st.index, digit: st.digit,
      text: st.why === 'naked'
        ? `Only ${st.digit} fits in this square.`
        : `This is the only place a ${st.digit} can go in its ${UNIT_NAME(st.unit!)}.`,
    };
  }
  const i = g.findIndex((v) => v === 0);
  return i >= 0 ? { index: i, digit: Number(s.sol[i]), text: `No simple step here, so here's a ${s.sol[i]}.` } : null;
}
