// Mahjong solitaire rules. Every function takes the layout being played (see mahjong-layouts.ts).
import { rngFrom, shuffle } from '../../core/rng';

export { getLayout, type Layout, type LayoutId, type Pos } from './mahjong-layouts';
import type { Layout } from './mahjong-layouts';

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

export function isFree(L: Layout, s: { gone: boolean[] }, i: number): boolean {
  if (s.gone[i]) return false;
  if (L.above[i].some((j) => !s.gone[j])) return false;
  const l = L.left[i].some((j) => !s.gone[j]);
  const r = L.right[i].some((j) => !s.gone[j]);
  return !l || !r;
}

/** Fill the given positions with faces so the board can be cleared, by removing random free pairs and assigning matching faces to them. */
function solvableFill(L: Layout, positions: number[], pairs: [string, string][], rng: () => number, order: number[] = []): Map<number, string> | null {
  const gone = new Array(L.pos.length).fill(true);
  for (const i of positions) gone[i] = false;
  const st = { gone };
  const out = new Map<number, string>();
  const pool = shuffle(pairs.slice(), rng);
  let left = positions.length;
  while (left > 0) {
    const free = positions.filter((i) => !gone[i] && isFree(L, st, i));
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

/** Pairs for a layout of n tiles: every face four times for the full 144; smaller layouts use a random set of whole groups of four. */
function pairsFor(n: number, rng: () => number): [string, string][] {
  const all = allPairs();
  if (n >= all.length * 2) return all;
  const groups: [string, string][][] = [];
  for (let k = 0; k < all.length; k += 2) groups.push([all[k], all[k + 1]]);
  return shuffle(groups, rng).slice(0, n / 4).flat();
}

export function deal(L: Layout, seed: string | number, order: number[] = []): MState {
  const rng = rngFrom(L.id === 'turtle' ? `mahjong:${seed}` : `mahjong-${L.id}:${seed}`);
  const positions = L.pos.map((_, i) => i);
  const pairs = pairsFor(positions.length, rng);
  for (let attempt = 0; attempt < 200; attempt++) {
    order.length = 0;
    const fill = solvableFill(L, positions, pairs, rng, order);
    if (fill) return { face: positions.map((i) => fill.get(i)!), gone: new Array(positions.length).fill(false), moves: 0, shuffles: 0 };
  }
  throw new Error('Could not deal');
}

/** Rearrange the remaining tiles into a layout that can still be cleared. */
export function reshuffle(L: Layout, s: MState, seed: string | number): MState | null {
  const rng = rngFrom(`mahjong-shuffle:${seed}:${s.moves}:${s.shuffles}`);
  const positions = L.pos.map((_, i) => i).filter((i) => !s.gone[i]);
  // Pair up the remaining faces by group.
  const byGroup = new Map<string, string[]>();
  for (const i of positions) { const g = group(s.face[i]); byGroup.set(g, [...(byGroup.get(g) ?? []), s.face[i]]); }
  const pairs: [string, string][] = [];
  for (const list of byGroup.values()) for (let k = 0; k + 1 < list.length; k += 2) pairs.push([list[k], list[k + 1]]);
  for (let attempt = 0; attempt < 200; attempt++) {
    const fill = solvableFill(L, positions, pairs, rng);
    if (fill) {
      const face = s.face.slice();
      for (const [i, f] of fill) face[i] = f;
      return { ...s, face, moves: s.moves + 1, shuffles: s.shuffles + 1 };
    }
  }
  return null;
}

export function remove(L: Layout, s: MState, a: number, b: number): MState | null {
  if (a === b || !isFree(L, s, a) || !isFree(L, s, b) || !matches(s.face[a], s.face[b])) return null;
  const gone = s.gone.slice();
  gone[a] = true;
  gone[b] = true;
  return { ...s, gone, moves: s.moves + 1 };
}

export const tilesLeft = (s: MState) => s.gone.filter((g) => !g).length;
export const isWon = (s: MState) => tilesLeft(s) === 0;

/** All currently removable pairs. */
export function openPairs(L: Layout, s: MState): [number, number][] {
  const free = L.pos.map((_, i) => i).filter((i) => isFree(L, s, i));
  const out: [number, number][] = [];
  for (let x = 0; x < free.length; x++) for (let y = x + 1; y < free.length; y++) if (matches(s.face[free[x]], s.face[free[y]])) out.push([free[x], free[y]]);
  return out;
}

/** A pair to suggest: prefer one that frees the most tiles (tops of stacks, long rows' ends). */
export function hint(L: Layout, s: MState): [number, number] | null {
  const pairs = openPairs(L, s);
  if (!pairs.length) return null;
  const weight = (i: number) => L.pos[i].z * 10 + L.above.filter((list) => list.includes(i)).length;
  pairs.sort((p, q) => weight(q[0]) + weight(q[1]) - weight(p[0]) - weight(p[1]));
  return pairs[0];
}
