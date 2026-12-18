// Nonogram rules plus a line-logic solver, used to check that puzzles have one logical solution
// and to make random puzzles. Cells: 0 = blank, 1 = filled, 2 = crossed (marked empty).
import { PACK } from './nonogram-pack';
import { rngFrom } from '../../core/rng';

export const BLANK = 0, FILL = 1, CROSS = 2;

export interface NState {
  rows: number;
  cols: number;
  pack: number; // index into PACK, or -1 for a random puzzle
  name: string;
  sol: string; // rows*cols of '0'/'1'
  cell: number[];
  moves: number;
}

export function cluesOf(line: number[]): number[] {
  const out: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v === 1) run++;
    else if (run) { out.push(run); run = 0; }
  }
  if (run) out.push(run);
  return out.length ? out : [0];
}

export function solRow(s: NState, r: number): number[] {
  return Array.from({ length: s.cols }, (_, c) => (s.sol[r * s.cols + c] === '1' ? 1 : 0));
}
export function solCol(s: NState, c: number): number[] {
  return Array.from({ length: s.rows }, (_, r) => (s.sol[r * s.cols + c] === '1' ? 1 : 0));
}
export function rowClues(s: NState): number[][] {
  return Array.from({ length: s.rows }, (_, r) => cluesOf(solRow(s, r)));
}
export function colClues(s: NState): number[][] {
  return Array.from({ length: s.cols }, (_, c) => cluesOf(solCol(s, c)));
}

const filledRow = (s: NState, r: number) => Array.from({ length: s.cols }, (_, c) => (s.cell[r * s.cols + c] === FILL ? 1 : 0));
const filledCol = (s: NState, c: number) => Array.from({ length: s.rows }, (_, r) => (s.cell[r * s.cols + c] === FILL ? 1 : 0));
const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export function rowDone(s: NState, r: number, clues = rowClues(s)): boolean {
  return same(cluesOf(filledRow(s, r)), clues[r]);
}
export function colDone(s: NState, c: number, clues = colClues(s)): boolean {
  return same(cluesOf(filledCol(s, c)), clues[c]);
}

export function isWon(s: NState): boolean {
  const rc = rowClues(s), cc = colClues(s);
  for (let r = 0; r < s.rows; r++) if (!rowDone(s, r, rc)) return false;
  for (let c = 0; c < s.cols; c++) if (!colDone(s, c, cc)) return false;
  return true;
}

export function fromPack(i: number): NState {
  const p = PACK[((i % PACK.length) + PACK.length) % PACK.length];
  const sol = p.rows.join('').replace(/#/g, '1').replace(/\./g, '0');
  return { rows: 10, cols: 10, pack: PACK.indexOf(p), name: p.name, sol, cell: new Array(100).fill(BLANK), moves: 0 };
}

/** A random picture that line logic can solve on its own (so it never needs guessing). */
export function random(size: number, seed: string | number): NState {
  const rng = rngFrom(`nono:${size}:${seed}`);
  for (let attempt = 0; attempt < 400; attempt++) {
    const density = 0.52 + rng() * 0.12;
    const bits = Array.from({ length: size * size }, () => (rng() < density ? 1 : 0));
    const sol = bits.join('');
    const s: NState = { rows: size, cols: size, pack: -1, name: '', sol, cell: new Array(size * size).fill(BLANK), moves: 0 };
    if (lineSolve(rowClues(s), colClues(s)) !== null) return s;
  }
  // Extremely unlikely: fall back to a picture from the pack.
  return fromPack(Math.floor(rng() * PACK.length));
}

// ---------- Line solver ----------

/** Returns, for one line, the cells forced by its clue given what's known (-1 unknown), or null if impossible. */
export function solveLine(clue: number[], known: number[]): number[] | null {
  const blocks = clue[0] === 0 ? [] : clue;
  const n = known.length, k = blocks.length;
  const memo = new Map<number, boolean>();
  const fits = (i: number, j: number): boolean => {
    const key = i * 64 + j;
    const m = memo.get(key);
    if (m !== undefined) return m;
    let ok = false;
    if (j === k) {
      ok = true;
      for (let x = i; x < n; x++) if (known[x] === 1) { ok = false; break; }
    } else if (i < n) {
      if (known[i] !== 1 && fits(i + 1, j)) ok = true;
      if (!ok) ok = canBlock(i, j) && fits(Math.min(n, i + blocks[j] + 1), j + 1);
    }
    memo.set(key, ok);
    return ok;
  };
  const canBlock = (i: number, j: number): boolean => {
    const len = blocks[j];
    if (i + len > n) return false;
    for (let x = i; x < i + len; x++) if (known[x] === 0) return false;
    return i + len === n || known[i + len] !== 1;
  };
  if (!fits(0, 0)) return null;
  const canFill = new Array(n).fill(false), canEmpty = new Array(n).fill(false);
  const seen = new Set<number>();
  const walk = (i: number, j: number) => {
    const key = i * 64 + j;
    if (seen.has(key)) return;
    seen.add(key);
    if (j === k) { for (let x = i; x < n; x++) canEmpty[x] = true; return; }
    if (i >= n) return;
    if (known[i] !== 1 && fits(i + 1, j)) { canEmpty[i] = true; walk(i + 1, j); }
    if (canBlock(i, j) && fits(Math.min(n, i + blocks[j] + 1), j + 1)) {
      for (let x = i; x < i + blocks[j]; x++) canFill[x] = true;
      if (i + blocks[j] < n) canEmpty[i + blocks[j]] = true;
      walk(Math.min(n, i + blocks[j] + 1), j + 1);
    }
  };
  walk(0, 0);
  return known.map((v, x) => (v !== -1 ? v : canFill[x] && !canEmpty[x] ? 1 : canEmpty[x] && !canFill[x] ? 0 : -1));
}

/** Solve a whole puzzle with line logic only. Returns the grid, or null if it needs guessing. */
export function lineSolve(rows: number[][], cols: number[][]): number[] | null {
  const R = rows.length, Cn = cols.length;
  const g = new Array(R * Cn).fill(-1);
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < R; r++) {
      const line = g.slice(r * Cn, r * Cn + Cn);
      const res = solveLine(rows[r], line);
      if (!res) return null;
      res.forEach((v, c) => { if (g[r * Cn + c] !== v) { g[r * Cn + c] = v; changed = true; } });
    }
    for (let c = 0; c < Cn; c++) {
      const line = Array.from({ length: R }, (_, r) => g[r * Cn + c]);
      const res = solveLine(cols[c], line);
      if (!res) return null;
      res.forEach((v, r) => { if (g[r * Cn + c] !== v) { g[r * Cn + c] = v; changed = true; } });
    }
  }
  return g.includes(-1) ? null : g;
}

// ---------- Moves ----------

export function setCells(s: NState, idx: number[], value: number): NState | null {
  const changed = idx.filter((i) => s.cell[i] !== value);
  if (!changed.length) return null;
  const n = { ...s, cell: s.cell.slice(), moves: s.moves + 1 };
  changed.forEach((i) => (n.cell[i] = value));
  return n;
}

/** Cross out the blanks in any row or column whose clue is now satisfied. */
export function autoCross(s: NState): NState {
  const rc = rowClues(s), cc = colClues(s);
  const cell = s.cell.slice();
  for (let r = 0; r < s.rows; r++) if (rowDone(s, r, rc)) for (let c = 0; c < s.cols; c++) if (cell[r * s.cols + c] === BLANK) cell[r * s.cols + c] = CROSS;
  for (let c = 0; c < s.cols; c++) if (colDone(s, c, cc)) for (let r = 0; r < s.rows; r++) if (cell[r * s.cols + c] === BLANK) cell[r * s.cols + c] = CROSS;
  return { ...s, cell };
}

export interface Hint { index: number; value: number; wrong: boolean }

/** First mistake (a fill that shouldn't be there), else the next square line logic can prove. */
export function hint(s: NState): Hint | null {
  for (let i = 0; i < s.cell.length; i++) if (s.cell[i] === FILL && s.sol[i] === '0') return { index: i, value: CROSS, wrong: true };
  for (let i = 0; i < s.cell.length; i++) if (s.cell[i] === CROSS && s.sol[i] === '1') return { index: i, value: FILL, wrong: true };
  // Use line logic from what the player has placed.
  const rows = rowClues(s), cols = colClues(s);
  const known = s.cell.map((v) => (v === FILL ? 1 : v === CROSS ? 0 : -1));
  for (let pass = 0; pass < 2; pass++) {
    for (let r = 0; r < s.rows; r++) {
      const res = solveLine(rows[r], known.slice(r * s.cols, r * s.cols + s.cols));
      if (!res) break;
      for (let c = 0; c < s.cols; c++) {
        const i = r * s.cols + c;
        if (known[i] === -1 && res[c] === 1) return { index: i, value: FILL, wrong: false };
      }
    }
    for (let c = 0; c < s.cols; c++) {
      const res = solveLine(cols[c], Array.from({ length: s.rows }, (_, r) => known[r * s.cols + c]));
      if (!res) break;
      for (let r = 0; r < s.rows; r++) {
        const i = r * s.cols + c;
        if (known[i] === -1 && res[r] === 1) return { index: i, value: FILL, wrong: false };
      }
    }
  }
  const i = s.cell.findIndex((v, x) => v !== FILL && s.sol[x] === '1');
  return i >= 0 ? { index: i, value: FILL, wrong: false } : null;
}
