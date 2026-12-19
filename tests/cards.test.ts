import { describe, it, expect } from 'vitest';
import * as F from '../src/games/cards/freecell-rules';
import * as S from '../src/games/cards/spider-rules';
import { RANK_NAMES } from '../src/games/cards/cards';

const name = (c: { rank: number; suit: string }) => `${RANK_NAMES[c.rank].replace('10', 'T')}${c.suit}`;

describe('FreeCell', () => {
  it('matches the classic deal #1', () => {
    const tab = F.msDeal(1);
    expect(tab.map((col) => name(col[0])).join(' ')).toBe('JD 2D 9H JC 5D 7H 7C 5H');
    expect(tab.map((c) => c.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6]);
  });

  it('limits supermoves by free cells and empty columns', () => {
    const s = F.deal(5);
    expect(F.maxMovable(s, false)).toBe(5);
    s.cells = [{ id: 0, suit: 'H', rank: 2, up: true }, null, null, null];
    expect(F.maxMovable(s, false)).toBe(4);
  });

  it('auto-plays aces and twos to the foundations', () => {
    const s = F.deal(1);
    s.cells[0] = s.tab[0].pop()!; // anything
    const ace = { id: 999, suit: 'H' as const, rank: 1, up: true };
    s.tab[1].push(ace);
    const n = F.autoStep(s);
    expect(n?.found[0].length).toBe(1);
  });
});

describe('FreeCell run limit message', () => {
  it('explains a run that is too long and stays quiet otherwise', () => {
    const s = F.deal(1);
    let id = 900;
    const c = (rank: number, suit: any) => ({ id: id++, rank, suit, up: true });
    // The user's report: 2 free cells, no empty columns, a 5-card run 6-5-4-3-2.
    s.cells = [c(9, 'H'), c(13, 'C'), null, null];
    s.tab[3] = [c(10, 'D'), c(6, 'S'), c(5, 'H'), c(4, 'C'), c(3, 'H'), c(2, 'C')];
    expect(F.canPick(s, 't3', 1)).toBe(false);
    expect(F.pickBlocked(s, 't3', 1)).toMatch(/5 cards.*2 empty free cells.*only 3/);
    expect(F.pickBlocked(s, 't3', 3)).toBeNull(); // 3 cards fit
    expect(F.pickBlocked(s, 't3', 0)).toBeNull(); // not a run at all
  });
});

describe('Spider', () => {
  it('deals 54 + 50 cards for every suit count', () => {
    for (const n of [1, 2, 4] as const) {
      const s = S.deal(9, n);
      expect(s.tab.flat().length).toBe(54);
      expect(s.stock.length).toBe(50);
      expect(new Set(s.tab.flat().concat(s.stock).map((c) => c.id)).size).toBe(104);
    }
  });

  it('removes a completed run and scores it', () => {
    const s = S.deal(9, 1);
    s.tab[0] = Array.from({ length: 12 }, (_, i) => ({ id: 500 + i, suit: 'S' as const, rank: 13 - i, up: true }));
    s.tab[1] = [{ id: 600, suit: 'S', rank: 1, up: true }];
    const n = S.move(s, 't1', 0, 't0')!;
    expect(n.done.length).toBe(1);
    expect(n.tab[0].length).toBe(0);
    expect(n.score).toBe(500 - 1 + 100);
  });

  it('refuses to deal while a column is empty', () => {
    const s = S.deal(9, 1);
    s.tab[3] = [];
    expect(S.canDeal(s)).toBe('empty-column');
    expect(S.dealRow(s)).toBeNull();
  });

  it('finds a hint on a fresh deal', () => {
    for (let seed = 1; seed < 20; seed++) expect(S.hint(S.deal(seed, 2))).not.toBeNull();
  });
});
