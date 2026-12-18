import { describe, it, expect } from 'vitest';
import * as S from '../src/games/grid/sudoku-rules';

describe('Sudoku generator', () => {
  for (const diff of ['easy', 'medium', 'hard', 'expert'] as S.Diff[]) {
    it(`makes a unique ${diff} puzzle quickly`, () => {
      const t0 = performance.now();
      const s = S.create(diff, 'test-' + diff);
      const ms = performance.now() - t0;
      const g = s.given.split('').map(Number);
      const clues = g.filter(Boolean).length;
      console.log(diff, 'clues', clues, 'grade', S.grade(g), 'ms', Math.round(ms));
      expect(S.countSolutions(g)).toBe(1);
      expect(s.sol).not.toContain('0');
      expect(ms).toBeLessThan(4000);
    });
  }

  it('is reproducible from a seed', () => {
    expect(S.create('medium', 'x').given).toBe(S.create('medium', 'x').given);
  });

  it('counts mistakes and wins', () => {
    let s = S.create('easy', 'y');
    const i = s.val.indexOf(0);
    const right = Number(s.sol[i]);
    const wrong = (right % 9) + 1;
    s = S.place(s, i, wrong, true)!;
    expect(s.mistakes).toBe(1);
    expect(S.hint(s)!.wrong).toBe(true);
    s = { ...s, val: s.sol.split('').map(Number) };
    expect(S.isWon(s)).toBe(true);
  });
});
