import { describe, it, expect } from 'vitest';
import * as K from '../src/games/cards/klondike-rules';
import { solvable, winnableDeal } from '../src/games/cards/klondike-solver';

describe('Klondike solver', () => {
  it('solves a nearly finished game', () => {
    const s = K.deal('x', 1);
    // Put everything in order on the foundations except the kings, which sit in the tableau.
    const all = [...s.stock, ...s.waste, ...s.tab.flat()];
    const found = K.FOUNDATION_SUITS.map((suit) => all.filter((c) => c.suit === suit && c.rank < 13).sort((a, b) => a.rank - b.rank).map((c) => ({ ...c, up: true })));
    const kings = all.filter((c) => c.rank === 13).map((c) => [{ ...c, up: true }]);
    const near: K.KState = { ...s, stock: [], waste: [], found, tab: [...kings, [], [], []] };
    expect(solvable(near)).toBe(true);
  });

  it('finds most random deals winnable, quickly', { timeout: 60000 }, () => {
    let won = 0;
    const t0 = performance.now();
    const N = 40;
    for (let i = 0; i < N; i++) if (solvable(K.deal(`deal-${i}`, 1))) won++;
    const ms = performance.now() - t0;
    console.log(`solved ${won}/${N} in ${Math.round(ms)} ms (${Math.round(ms / N)} ms each)`);
    expect(won).toBeGreaterThan(N * 0.5);
  });
});

describe('winnable deals', () => {
  it('is the same on every call and solvable', () => {
    const a = winnableDeal('daily:2026-12-18:klondike');
    const b = winnableDeal('daily:2026-12-18:klondike');
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(solvable(a)).toBe(true);
  });
});
