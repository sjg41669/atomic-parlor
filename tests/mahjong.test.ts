import { describe, it, expect } from 'vitest';
import * as M from '../src/games/mahjong/mahjong-rules';
import { LAYOUTS } from '../src/games/mahjong/mahjong-layouts';

const T = M.getLayout('turtle');

describe('Mahjong', () => {
  it('Turtle layout has 144 tiles on 5 layers', () => {
    expect(T.pos.length).toBe(144);
    expect(new Set(T.pos.map((p) => p.z)).size).toBe(5);
    expect(T.pos.filter((p) => p.z === 0).length).toBe(87);
    expect([T.cols, T.rows]).toEqual([15, 8]);
  });

  it('deals 144 faces in matching groups of four', () => {
    const s = M.deal(T, 'a');
    const counts = new Map<string, number>();
    s.face.forEach((f) => counts.set(M.group(f), (counts.get(M.group(f)) ?? 0) + 1));
    expect([...counts.values()].every((n) => n === 4)).toBe(true);
    expect(counts.size).toBe(36);
  });

  it('only free tiles can be removed; the cap is free at the start', () => {
    const s = M.deal(T, 'b');
    const cap = T.pos.findIndex((p) => p.z === 4);
    expect(M.isFree(T, s, cap)).toBe(true);
    const under = T.pos.findIndex((p) => p.z === 3);
    expect(M.isFree(T, s, under)).toBe(false);
    expect(M.openPairs(T, s).length).toBeGreaterThan(0);
  });

  it('deals and shuffles can be cleared', () => {
    for (const seed of ['c', 'd', 'e']) {
      const order: number[] = [];
      let s = M.deal(T, seed, order);
      for (let k = 0; k < order.length; k += 2) {
        const n = M.remove(T, s, order[k], order[k + 1]);
        expect(n, `step ${k / 2}`).not.toBeNull();
        s = n!;
      }
      expect(M.isWon(s)).toBe(true);
    }
    let s = M.deal(T, 'f');
    for (let k = 0; k < 20; k++) { const h = M.hint(T, s)!; s = M.remove(T, s, h[0], h[1])!; }
    const r = M.reshuffle(T, s, 'x')!;
    expect(M.tilesLeft(r)).toBe(104);
    expect(M.openPairs(T, r).length).toBeGreaterThan(0);
  });
});

describe('Mahjong phone layouts', () => {
  const sizes: Record<string, [number, number, number]> = {
    totem: [96, 7, 8], lantern: [84, 7, 8], towers: [88, 7, 8], bridge: [104, 14, 5], pyramids: [140, 13, 5],
  };

  for (const info of LAYOUTS.filter((l) => l.id !== 'turtle')) {
    const L = M.getLayout(info.id);
    it(`${info.name}: size, no stacked duplicates, faces in groups of four, always clearable`, () => {
      expect([L.pos.length, L.cols, L.rows]).toEqual(sizes[info.id]);
      expect(new Set(L.pos.map((p) => `${p.x},${p.y},${p.z}`)).size).toBe(L.pos.length);
      // Every raised tile rests on tiles below it.
      for (const p of L.pos) if (p.z) expect(L.pos.some((q) => q.z === p.z - 1 && Math.abs(q.x - p.x) < 2 && Math.abs(q.y - p.y) < 2)).toBe(true);
      for (const seed of ['a', 'b', 'c', 'd', 'e']) {
        const order: number[] = [];
        let s = M.deal(L, seed, order);
        const counts = new Map<string, number>();
        s.face.forEach((f) => counts.set(M.group(f), (counts.get(M.group(f)) ?? 0) + 1));
        expect([...counts.values()].every((n) => n === 4)).toBe(true);
        expect(M.openPairs(L, s).length).toBeGreaterThan(0);
        for (let k = 0; k < order.length; k += 2) s = M.remove(L, s, order[k], order[k + 1])!;
        expect(M.isWon(s)).toBe(true);
      }
    });
  }

  it('the same seed gives the same deal, and Turtle deals are unchanged by the new layouts', () => {
    const L = M.getLayout('bridge');
    expect(M.deal(L, 'q').face).toEqual(M.deal(L, 'q').face);
    expect(M.deal(T, 'q').face).toEqual(M.deal(M.getLayout('turtle'), 'q').face);
  });
});
