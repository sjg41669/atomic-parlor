import { describe, it, expect } from 'vitest';
import * as K from '../src/games/cards/klondike-rules';

describe('Klondike rules', () => {
  it('deals 28 tableau cards and 24 stock cards, top cards face up', () => {
    const s = K.deal(42, 1);
    expect(s.tab.map((t) => t.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(s.stock.length).toBe(24);
    s.tab.forEach((t) => {
      expect(t[t.length - 1].up).toBe(true);
      t.slice(0, -1).forEach((c) => expect(c.up).toBe(false));
    });
    const ids = new Set([...s.stock, ...s.tab.flat()].map((c) => c.id));
    expect(ids.size).toBe(52);
  });

  it('is repeatable for the same seed', () => {
    expect(K.deal('daily:2026-12-18', 1)).toEqual(K.deal('daily:2026-12-18', 1));
  });

  it('draw 3 moves three cards and recycles the waste', () => {
    let s = K.deal(1, 3);
    s = K.drawStock(s)!;
    expect(s.waste.length).toBe(3);
    for (let i = 0; i < 7; i++) s = K.drawStock(s)!;
    expect(s.stock.length).toBe(0);
    s = K.drawStock(s)!;
    expect(s.stock.length).toBe(24);
    expect(s.waste.length).toBe(0);
    expect(s.passes).toBe(1);
  });

  it('only allows alternating colours one rank lower on the tableau', () => {
    const s = K.deal(7, 1);
    s.tab[0] = [{ id: 100, suit: 'H', rank: 8, up: true }];
    s.tab[1] = [{ id: 101, suit: 'S', rank: 7, up: true }];
    s.tab[2] = [{ id: 102, suit: 'D', rank: 7, up: true }];
    expect(K.move(s, 't1', 0, 't0')).not.toBeNull();
    expect(K.move(s, 't2', 0, 't0')).toBeNull();
  });

  it('only kings go to empty columns, and aces start foundations of their suit', () => {
    const s = K.deal(7, 1);
    s.tab[0] = [];
    s.tab[1] = [{ id: 101, suit: 'S', rank: 13, up: true }];
    s.tab[2] = [{ id: 102, suit: 'D', rank: 12, up: true }];
    s.tab[3] = [{ id: 103, suit: 'H', rank: 1, up: true }];
    expect(K.move(s, 't2', 0, 't0')).toBeNull();
    expect(K.move(s, 't1', 0, 't0')).not.toBeNull();
    expect(K.move(s, 't3', 0, 'f0')).not.toBeNull(); // f0 = hearts
    expect(K.move(s, 't3', 0, 'f1')).toBeNull();
  });

  it('turns over the exposed card and scores it', () => {
    const s = K.deal(7, 1);
    s.tab[0] = [{ id: 90, suit: 'C', rank: 3, up: false }, { id: 91, suit: 'H', rank: 1, up: true }];
    const n = K.move(s, 't0', 1, 'f0')!;
    expect(n.tab[0][0].up).toBe(true);
    expect(n.score).toBe(15);
  });

  it('auto-finishes to a win', () => {
    let s = K.deal(3, 1);
    const all = [...s.stock, ...s.tab.flat()].map((c) => ({ ...c, up: true }));
    s.stock = []; s.waste = [];
    s.found = K.FOUNDATION_SUITS.map((su) => all.filter((c) => c.suit === su && c.rank <= 10).sort((a, b) => a.rank - b.rank));
    s.tab = K.FOUNDATION_SUITS.map((su) => all.filter((c) => c.suit === su && c.rank > 10).sort((a, b) => b.rank - a.rank));
    s.tab.push([], [], []);
    expect(K.canAutoFinish(s)).toBe(true);
    let guard = 0;
    while (!K.isWon(s) && guard++ < 20) s = K.autoFinishStep(s)!;
    expect(K.isWon(s)).toBe(true);
  });
});
