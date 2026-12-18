import { mountCardGame, fmtScore, type CardRules } from './cardgame';
import * as S from './spider-rules';
import { cardName } from './cards';
import { pref, setPref } from '../../core/settings';
import { formatTime } from '../../core/dates';
import type { PileSpec } from './table';
import type { MountGame } from '../types';

export const mountSpider: MountGame = (host, ctx) => {
  const suits: S.SuitCount = ctx.daily ? 2 : (pref('spider.suits', 1) as S.SuitCount);
  const choose = (n: S.SuitCount) => () => { setPref('spider.suits', n); ctx.reload(); };
  const label = (n: number) => `${n} ${n === 1 ? 'suit' : 'suits'}`;

  const rules: CardRules<S.SState> = {
    game: 'spider',
    title: 'Spider',
    variant: `suits${suits}`,
    chip: label(suits),
    kicker: `Spider · ${label(suits)}`,
    variants: [{ heading: 'Difficulty', options: ([1, 2, 4] as S.SuitCount[]).map((n) => ({
      label: `${label(n)}${n === 1 ? ' (easiest)' : n === 4 ? ' (hardest)' : ''}`, active: suits === n, apply: choose(n),
    })) }],
    statDefs: [{ key: 'moves', label: 'Moves' }, { key: 'time', label: 'Time' }, { key: 'score', label: 'Score' }],
    stats: (s) => ({ moves: String(s.moves), score: fmtScore(s.score) }),
    create: (seed) => S.deal(seed, suits),
    validate: (s) => Array.isArray(s?.tab) && s.tab.length === 10,
    layout: (phone) => phone
      ? { boardW: 367, minH: 62 + 48 * 3, cardW: 34, cardH: 48, downGap: 6, upGap: 18, fanRight: 0, pad: 8, maxScale: 1.6 }
      : { boardW: 1086, minH: 164 + 134 * 3, cardW: 96, cardH: 134, downGap: 16, upGap: 34, fanRight: 0, pad: 28, maxScale: 1 },
    piles: (s, phone, maxY) => {
      const step = phone ? 37 : 110;
      const tabY = phone ? 62 : 164;
      const deals = Math.ceil(s.stock.length / 10);
      const out: PileSpec[] = [
        { id: 'stock', x: 0, y: 0, cards: s.stock, fan: 'none', slot: 'stock', groupSize: 10, groupDx: phone ? 3 : 6,
          badge: deals ? String(deals) : undefined, label: 'Stock (empty)' },
      ];
      for (let i = 0; i < 8; i++) out.push({ id: `f${i}`, x: step * (2 + i), y: 0, cards: s.done[i] ?? [], fan: 'none', slot: 'plain', label: 'Completed run' });
      for (let i = 0; i < 10; i++) out.push({ id: `t${i}`, x: step * i, y: tabY, cards: s.tab[i], fan: 'down', slot: 'plain', maxY, label: 'Empty column' });
      return out;
    },
    canPick: S.canPick,
    move: S.move,
    tapPile: (s, pile) => {
      if (pile !== 'stock') return null;
      const why = S.canDeal(s);
      if (why === 'empty-column') { msg('Fill every column before dealing a new row.'); return null; }
      return S.dealRow(s);
    },
    autoTarget: S.autoTarget,
    hint: (s) => {
      const h = S.hint(s);
      if (!h) return null;
      if (h === 'deal') return { tap: 'stock', text: 'deal a new row from the stock' };
      const col = S.pile(s, h.from);
      const c = col[h.index];
      const t = S.pile(s, h.to);
      const what = h.index < col.length - 1 ? `the ${cardName(c)} run` : `the ${cardName(c)}`;
      const onto = t.length ? `onto the ${cardName(t[t.length - 1])}` : 'to the empty column';
      return { ...h, text: `move ${what} ${onto}` };
    },
    isWon: S.isWon,
    score: (s) => s.score,
    moveSound: (_to, before, after) => (after.done.length > before.done.length ? 'chime' : 'tap'),
    winStats: (s, secs) => [
      { label: 'Time', value: formatTime(secs) },
      { label: 'Moves', value: String(s.moves) },
      { label: 'Score', value: fmtScore(s.score) },
    ],
  };
  let msg: (t: string) => void = () => {};
  const stop = mountCardGame(host, ctx, rules);
  const m = host.querySelector('.table-msg') as HTMLElement | null;
  msg = (t) => { if (m) { m.textContent = t; window.setTimeout(() => { if (m.textContent === t) m.textContent = ''; }, 3500); } };
  return stop;
};
