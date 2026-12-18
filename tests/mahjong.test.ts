import { describe, it, expect } from 'vitest';
import * as M from '../src/games/mahjong/mahjong-rules';

describe('Mahjong', () => {
  it('Turtle layout has 144 tiles on 5 layers', () => {
    expect(M.LAYOUT.length).toBe(144);
    expect(new Set(M.LAYOUT.map((p) => p.z)).size).toBe(5);
    expect(M.LAYOUT.filter((p) => p.z === 0).length).toBe(87);
  });

  it('deals 144 faces in matching groups of four', () => {
    const s = M.deal('a');
    const counts = new Map<string, number>();
    s.face.forEach((f) => counts.set(M.group(f), (counts.get(M.group(f)) ?? 0) + 1));
    expect([...counts.values()].every((n) => n === 4)).toBe(true);
    expect(counts.size).toBe(36);
  });

  it('only free tiles can be removed; the cap is free at the start', () => {
    const s = M.deal('b');
    const cap = M.LAYOUT.findIndex((p) => p.z === 4);
    expect(M.isFree(s, cap)).toBe(true);
    const under = M.LAYOUT.findIndex((p) => p.z === 3);
    expect(M.isFree(s, under)).toBe(false);
    expect(M.openPairs(s).length).toBeGreaterThan(0);
  });

  it('deals and shuffles can be cleared', () => {
    for (const seed of ['c', 'd', 'e']) {
      const order: number[] = [];
      let s = M.deal(seed, order);
      for (let k = 0; k < order.length; k += 2) {
        const n = M.remove(s, order[k], order[k + 1]);
        expect(n, `step ${k / 2}`).not.toBeNull();
        s = n!;
      }
      expect(M.isWon(s)).toBe(true);
    }
    let s = M.deal('f');
    for (let k = 0; k < 20; k++) { const h = M.hint(s)!; s = M.remove(s, h[0], h[1])!; }
    const r = M.reshuffle(s, 'x')!;
    expect(M.tilesLeft(r)).toBe(104);
    expect(M.openPairs(r).length).toBeGreaterThan(0);
  });
});
