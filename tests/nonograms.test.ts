import { describe, it, expect } from 'vitest';
import { PACK } from '../src/games/grid/nonogram-pack';
import * as N from '../src/games/grid/nonogram-rules';

describe('Nonogram pack', () => {
  it('has well-formed 10 × 10 pictures', () => {
    for (const p of PACK) {
      expect(p.rows.length, p.name).toBe(10);
      p.rows.forEach((r) => expect(r.length, `${p.name}: ${r}`).toBe(10));
    }
  });

  it('every picture is solvable by line logic alone', () => {
    const bad: string[] = [];
    PACK.forEach((_, i) => {
      const s = N.fromPack(i);
      const g = N.lineSolve(N.rowClues(s), N.colClues(s));
      if (!g || g.join('') !== s.sol) bad.push(s.name);
    });
    expect(bad).toEqual([]);
  });
});

describe('Nonogram rules', () => {
  it('solves a line', () => {
    expect(N.solveLine([3], [-1, -1, -1, -1])).toEqual([-1, 1, 1, -1]);
    expect(N.solveLine([0], [-1, -1])).toEqual([0, 0]);
  });

  it('makes random line-solvable puzzles', () => {
    for (const size of [5, 15]) {
      const s = N.random(size, 'x');
      expect(N.lineSolve(N.rowClues(s), N.colClues(s))).not.toBeNull();
    }
  });

  it('detects a win by clues', () => {
    const s = N.fromPack(0);
    const done = { ...s, cell: s.sol.split('').map((v) => (v === '1' ? 1 : 0)) };
    expect(N.isWon(done)).toBe(true);
    expect(N.isWon(s)).toBe(false);
  });
});
