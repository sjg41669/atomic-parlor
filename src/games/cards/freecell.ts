import { mountCardGame, type CardRules } from './cardgame';
import * as F from './freecell-rules';
import { cardName } from './cards';
import { formatTime } from '../../core/dates';
import { hashString } from '../../core/rng';
import type { PileSpec } from './table';
import type { MountGame } from '../types';

const MAX_DEAL = 1_000_000;
const toDeal = (seed: number | string) => {
  if (typeof seed === 'number') return seed;
  const n = (hashString(seed) % 32000) + 1;
  return n === 11982 ? 11983 : n;
};

export const mountFreeCell: MountGame = (host, ctx) => {
  const rules: CardRules<F.FState> = {
    game: 'freecell',
    title: 'FreeCell',
    variant: 'standard',
    chip: 'Deal',
    chipFor: (s) => `Deal #${s.deal}`,
    kicker: 'FreeCell',
    menu: (api) => [
      { label: 'Replay this deal', icon: 'restart', onClick: () => api.newGame(api.state().deal) },
      {
        label: 'Choose a deal number…', icon: 'layers', onClick: () => {
          const v = window.prompt(`Deal number (1 to ${MAX_DEAL.toLocaleString('en-US')})`, String(api.state().deal));
          if (v === null) return;
          const n = Math.floor(Number(v.replace(/[^0-9]/g, '')));
          if (n >= 1 && n <= MAX_DEAL) api.newGame(n);
        },
      },
    ],
    statDefs: [{ key: 'moves', label: 'Moves' }, { key: 'time', label: 'Time' }],
    stats: (s) => ({ moves: String(s.moves) }),
    create: (seed) => F.deal(toDeal(seed)),
    validate: (s) => Array.isArray(s?.tab) && s.tab.length === 8,
    layout: (phone) => phone
      ? { boardW: 364, minH: 74 + 60 * 3, cardW: 42, cardH: 60, downGap: 19, upGap: 19, fanRight: 0, pad: 10, maxScale: 1.6 }
      : { boardW: 1048, minH: 188 + 154 * 2.5, cardW: 110, cardH: 154, downGap: 40, upGap: 40, fanRight: 0, pad: 28, maxScale: 1 },
    piles: (s, phone, maxY) => {
      const step = phone ? 46 : 134;
      const tabY = phone ? 74 : 188;
      const out: PileSpec[] = [];
      for (let i = 0; i < 4; i++) out.push({ id: `c${i}`, x: step * i, y: 0, cards: s.cells[i] ? [s.cells[i]!] : [], fan: 'none', slot: 'plain', label: 'Free cell' });
      for (let i = 0; i < 4; i++) out.push({ id: `f${i}`, x: step * (4 + i), y: 0, cards: s.found[i], fan: 'none', slot: 'suit', suit: F.FOUNDATION_SUITS[i], label: 'Foundation' });
      for (let i = 0; i < 8; i++) out.push({ id: `t${i}`, x: step * i, y: tabY, cards: s.tab[i], fan: 'down', slot: 'plain', maxY, label: 'Empty column' });
      return out;
    },
    canPick: F.canPick,
    pickBlocked: F.pickBlocked,
    move: F.move,
    autoTarget: F.autoTarget,
    autoStep: F.autoStep,
    hint: (s) => {
      const h = F.hint(s);
      if (!h) return null;
      const c = F.pile(s, h.from)[h.index];
      const t = F.pile(s, h.to);
      const onto = h.to[0] === 'f' ? 'to its foundation' : h.to[0] === 'c' ? 'to a free cell'
        : t.length ? `onto the ${cardName(t[t.length - 1])}` : 'to the empty column';
      return { ...h, text: `move the ${cardName(c)} ${onto}` };
    },
    isWon: F.isWon,
    winStats: (s, secs) => [
      { label: 'Time', value: formatTime(secs) },
      { label: 'Moves', value: String(s.moves) },
      { label: 'Deal', value: `#${s.deal}` },
    ],
  };
  // Deal 11982 is the one classic deal that can't be solved, so random deals skip it.
  const randomDeal = () => { let n = 11982; while (n === 11982) n = 1 + Math.floor(Math.random() * 32000); return n; };
  return mountCardGame(host, ctx, rules, randomDeal);
};
