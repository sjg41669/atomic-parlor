// Minesweeper rules. Mines are placed after the first tap so it is never a mine
// (and always opens an area). Pure functions on plain data.
import { rngFrom } from '../../core/rng';

export const COVERED = 0, OPEN = 1, FLAG = 2;

export interface MState {
  rows: number;
  cols: number;
  mines: number;
  seed: string | number;
  mine: number[] | null; // 1 = mine; null until the first tap
  cell: number[]; // COVERED / OPEN / FLAG
  lost: boolean;
  boom: number; // index of the mine that went off, or -1
  moves: number;
}

export function create(rows: number, cols: number, mines: number, seed: string | number): MState {
  return { rows, cols, mines, seed, mine: null, cell: new Array(rows * cols).fill(COVERED), lost: false, boom: -1, moves: 0 };
}

export function neighbors(s: MState, i: number): number[] {
  const r = Math.floor(i / s.cols), c = i % s.cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < s.rows && cc >= 0 && cc < s.cols) out.push(rr * s.cols + cc);
  }
  return out;
}

export function count(s: MState, i: number): number {
  if (!s.mine) return 0;
  return neighbors(s, i).reduce((n, j) => n + s.mine![j], 0);
}

function placeMines(s: MState, first: number): number[] {
  const n = s.rows * s.cols;
  const keepClear = new Set([first, ...neighbors(s, first)]);
  // Small boards may not have room for a clear 3×3 start; fall back to just the tapped cell.
  const forbidden = n - keepClear.size >= s.mines ? keepClear : new Set([first]);
  const rng = rngFrom(`${s.seed}:${first}`);
  const spots: number[] = [];
  for (let i = 0; i < n; i++) if (!forbidden.has(i)) spots.push(i);
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const mine = new Array(n).fill(0);
  spots.slice(0, s.mines).forEach((i) => (mine[i] = 1));
  return mine;
}

function flood(s: MState, start: number) {
  const stack = [start];
  while (stack.length) {
    const i = stack.pop()!;
    if (s.cell[i] !== COVERED) continue;
    s.cell[i] = OPEN;
    if (count(s, i) === 0) for (const j of neighbors(s, i)) if (s.cell[j] === COVERED) stack.push(j);
  }
}

const clone = (s: MState): MState => ({ ...s, cell: s.cell.slice(), mine: s.mine ? s.mine.slice() : null });

/** Dig a cell. Tapping an open number whose flags are all placed digs its neighbours (chording). */
export function dig(s: MState, i: number): MState | null {
  if (s.lost || isWon(s)) return null;
  if (s.cell[i] === FLAG) return null;
  const n = clone(s);
  if (!n.mine) n.mine = placeMines(n, i);
  if (n.cell[i] === OPEN) {
    const num = count(n, i);
    const around = neighbors(n, i);
    const flags = around.filter((j) => n.cell[j] === FLAG).length;
    const covered = around.filter((j) => n.cell[j] === COVERED);
    if (!num || flags !== num || !covered.length) return null;
    for (const j of covered) {
      if (n.mine[j]) { n.lost = true; n.boom = j; }
      else flood(n, j);
    }
    n.moves++;
    return n;
  }
  if (n.mine[i]) {
    n.lost = true;
    n.boom = i;
    n.moves++;
    return n;
  }
  flood(n, i);
  n.moves++;
  return n;
}

export function toggleFlag(s: MState, i: number): MState | null {
  if (s.lost || isWon(s) || s.cell[i] === OPEN) return null;
  const n = clone(s);
  n.cell[i] = n.cell[i] === FLAG ? COVERED : FLAG;
  n.moves++;
  return n;
}

export function flagsPlaced(s: MState): number {
  return s.cell.filter((c) => c === FLAG).length;
}

export function isWon(s: MState): boolean {
  if (!s.mine || s.lost) return false;
  for (let i = 0; i < s.cell.length; i++) if (!s.mine[i] && s.cell[i] !== OPEN) return false;
  return true;
}

export interface Hint { index: number; action: 'dig' | 'flag'; sure: boolean }

/** A cell that simple logic proves safe (or a mine), else a known-safe cell as a free gift. */
export function hint(s: MState): Hint | null {
  if (s.lost || isWon(s)) return null;
  if (!s.mine) {
    const mid = Math.floor(s.rows / 2) * s.cols + Math.floor(s.cols / 2);
    return { index: mid, action: 'dig', sure: true };
  }
  for (let i = 0; i < s.cell.length; i++) {
    if (s.cell[i] !== OPEN) continue;
    const num = count(s, i);
    if (!num) continue;
    const around = neighbors(s, i);
    const flags = around.filter((j) => s.cell[j] === FLAG).length;
    const covered = around.filter((j) => s.cell[j] === COVERED);
    if (!covered.length) continue;
    if (flags === num) {
      const safe = covered.find((j) => !s.mine![j]);
      if (safe !== undefined) return { index: safe, action: 'dig', sure: true };
    }
    if (flags + covered.length === num) return { index: covered[0], action: 'flag', sure: true };
  }
  // A wrong flag is worth pointing out.
  for (let i = 0; i < s.cell.length; i++) if (s.cell[i] === FLAG && !s.mine[i]) return { index: i, action: 'flag', sure: true };
  // No simple deduction: offer a safe cell next to the opened area.
  const frontier: number[] = [];
  for (let i = 0; i < s.cell.length; i++) {
    if (s.cell[i] !== COVERED || s.mine[i]) continue;
    if (neighbors(s, i).some((j) => s.cell[j] === OPEN)) frontier.push(i);
  }
  const pick = frontier[0] ?? s.cell.findIndex((c, i) => c === COVERED && !s.mine![i]);
  return pick >= 0 ? { index: pick, action: 'dig', sure: false } : null;
}
