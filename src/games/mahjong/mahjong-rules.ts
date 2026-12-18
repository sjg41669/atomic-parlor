// Mahjong solitaire on the classic Turtle layout (144 tiles, 5 layers).
// Positions use half-tile units so end tiles and the cap can sit between rows.
import { rngFrom, shuffle } from '../../core/rng';

export interface Pos { x: number; y: number; z: number } // x, y in half-tile units

function turtle(): Pos[] {
  const out: Pos[] = [];
  const row = (y: number, from: number, to: number, z = 0) => { for (let c = from; c <= to; c++) out.push({ x: c * 2, y: y * 2, z }); };
  // Layer 0: 87 tiles
  row(0, 1, 12); row(1, 3, 10); row(2, 2, 11); row(3, 1, 12);
  row(4, 1, 12); row(5, 2, 11); row(6, 3, 10); row(7, 1, 12);
  out.push({ x: 0, y: 7, z: 0 }, { x: 26, y: 7, z: 0 }, { x: 28, y: 7, z: 0 });
  // Layers 1-3: 6×6, 4×4, 2×2
  for (let y = 1; y <= 6; y++) row(y, 4, 9, 1);
  for (let y = 2; y <= 5; y++) row(y, 5, 8, 2);
  for (let y = 3; y <= 4; y++) row(y, 6, 7, 3);
  // Cap
  out.push({ x: 13, y: 7, z: 4 });
  return out;
}

export const LAYOUT: Pos[] = turtle();
export const COUNT = LAYOUT.length; // 144

// Neighbour tables, worked out once.
const ABOVE: number[][] = LAYOUT.map((p) => LAYOUT.flatMap((q, j) => (q.z === p.z + 1 && Math.abs(q.x - p.x) < 2 && Math.abs(q.y - p.y) < 2 ? [j] : [])));
const LEFT: number[][] = LAYOUT.map((p) => LAYOUT.flatMap((q, j) => (q.z === p.z && q.x === p.x - 2 && Math.abs(q.y - p.y) < 2 ? [j] : [])));
const RIGHT: number[][] = LAYOUT.map((p) => LAYOUT.flatMap((q, j) => (q.z === p.z && q.x === p.x + 2 && Math.abs(q.y - p.y) < 2 ? [j] : [])));

/** Faces: dots d1-9, bamboo b1-9, numbers n1-9, winds wN wE wS wW, dragons rd gd wd, flowers f1-4, seasons s1-4. */
export const KINDS: string[] = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) => [`d${n}`, `b${n}`, `n${n}`]),
  'wN', 'wE', 'wS', 'wW', 'rd', 'gd', 'wd',
];

export const group = (face: string) => (/^[fs]\d$/.test(face) ? face[0] : face);
export const matches = (a: string, b: string) => group(a) === group(b);

export interface MState {
  face: string[]; // per layout position
  gone: boolean[];
  moves: number;
  shuffles: number;
}

export function isFree(s: { gone: boolean[] }, i: number): boolean {
  if (s.gone[i]) return false;
  if (ABOVE[i].some((j) => !s.gone[j])) return false;
  const l = LEFT[i].some((j) => !s.gone[j]);
  const r = RIGHT[i].some((j) => !s.gone[j]);
  return !l || !r;
}

/** Fill the given positions with faces so the board can be cleared, by removing random free pairs and assigning matching faces to them. */
function solvableFill(positions: number[], pairs: [string, string][], rng: () => number, order: number[] = []): Map<number, string> | null {
  const gone = new Array(COUNT).fill(true);
  for (const i of positions) gone[i] = false;
  const st = { gone };
  const out = new Map<number, string>();
  const pool = shuffle(pairs.slice(), rng);
  let left = positions.length;
  while (left > 0) {
    const free = positions.filter((i) => !gone[i] && isFree(st, i));
    if (free.length < 2) return null;
    // Prefer taking from the top layers and the long rows' ends evenly by choosing randomly.
    const a = free[Math.floor(rng() * free.length)];
    let b = a;
    while (b === a) b = free[Math.floor(rng() * free.length)];
    const [fa, fb] = pool.pop()!;
    order.push(a, b);
    out.set(a, fa);
    out.set(b, fb);
    gone[a] = true;
    gone[b] = true;
    left -= 2;
  }
  return out;
}

function allPairs(): [string, string][] {
  const pairs: [string, string][] = [];
  for (const k of KINDS) pairs.push([k, k], [k, k]);
  pairs.push(['f1', 'f2'], ['f3', 'f4'], ['s1', 's2'], ['s3', 's4']);
  return pairs;
}

export function deal(seed: string | number, order: number[] = []): MState {
  const rng = rngFrom(`mahjong:${seed}`);
  const positions = LAYOUT.map((_, i) => i);
  for (let attempt = 0; attempt < 200; attempt++) {
    order.length = 0;
    const fill = solvableFill(positions, allPairs(), rng, order);
    if (fill) return { face: positions.map((i) => fill.get(i)!), gone: new Array(COUNT).fill(false), moves: 0, shuffles: 0 };
  }
  throw new Error('Could not deal');
}

/** Rearrange the remaining tiles into a layout that can still be cleared. */
export function reshuffle(s: MState, seed: string | number): MState | null {
  const rng = rngFrom(`mahjong-shuffle:${seed}:${s.moves}:${s.shuffles}`);
  const positions = LAYOUT.map((_, i) => i).filter((i) => !s.gone[i]);
  // Pair up the remaining faces by group.
  const byGroup = new Map<string, string[]>();
  for (const i of positions) { const g = group(s.face[i]); byGroup.set(g, [...(byGroup.get(g) ?? []), s.face[i]]); }
  const pairs: [string, string][] = [];
  for (const list of byGroup.values()) for (let k = 0; k + 1 < list.length; k += 2) pairs.push([list[k], list[k + 1]]);
  for (let attempt = 0; attempt < 200; attempt++) {
    const fill = solvableFill(positions, pairs, rng);
    if (fill) {
      const face = s.face.slice();
      for (const [i, f] of fill) face[i] = f;
      return { ...s, face, moves: s.moves + 1, shuffles: s.shuffles + 1 };
    }
  }
  return null;
}

export function remove(s: MState, a: number, b: number): MState | null {
  if (a === b || !isFree(s, a) || !isFree(s, b) || !matches(s.face[a], s.face[b])) return null;
  const gone = s.gone.slice();
  gone[a] = true;
  gone[b] = true;
  return { ...s, gone, moves: s.moves + 1 };
}

export const tilesLeft = (s: MState) => s.gone.filter((g) => !g).length;
export const isWon = (s: MState) => tilesLeft(s) === 0;

/** All currently removable pairs. */
export function openPairs(s: MState): [number, number][] {
  const free = LAYOUT.map((_, i) => i).filter((i) => isFree(s, i));
  const out: [number, number][] = [];
  for (let x = 0; x < free.length; x++) for (let y = x + 1; y < free.length; y++) if (matches(s.face[free[x]], s.face[free[y]])) out.push([free[x], free[y]]);
  return out;
}

/** A pair to suggest: prefer one that frees the most tiles (tops of stacks, long rows' ends). */
export function hint(s: MState): [number, number] | null {
  const pairs = openPairs(s);
  if (!pairs.length) return null;
  const weight = (i: number) => LAYOUT[i].z * 10 + ABOVE.filter((list) => list.includes(i)).length;
  pairs.sort((p, q) => weight(q[0]) + weight(q[1]) - weight(p[0]) - weight(p[1]));
  return pairs[0];
}
