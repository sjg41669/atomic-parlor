import { mountCardGame, fmtScore, type CardRules } from './cardgame';
import * as K from './klondike-rules';
import { cardName } from './cards';
import { pref, setPref, settings } from '../../core/settings';
import { winnableDeal } from './klondike-solver';
import { formatTime } from '../../core/dates';
import type { PileSpec } from './table';
import type { MountGame } from '../types';

export const mountKlondike: MountGame = (host, ctx) => {
  const draw: 1 | 3 = ctx.daily ? 1 : (pref('klondike.draw', 1) as 1 | 3);
  const choose = (d: 1 | 3) => () => { setPref('klondike.draw', d); ctx.reload(); };

  const rules: CardRules<K.KState> = {
    game: 'klondike',
    title: 'Klondike',
    variant: `draw${draw}`,
    chip: `Draw ${draw}`,
    kicker: `Klondike · Draw ${draw}`,
    variants: [{ heading: 'Cards dealt from the stock', options: [
      { label: 'Draw 1', active: draw === 1, apply: choose(1) },
      { label: 'Draw 3', active: draw === 3, apply: choose(3) },
    ] }],
    statDefs: [{ key: 'moves', label: 'Moves' }, { key: 'time', label: 'Time' }, { key: 'score', label: 'Score' }],
    stats: (s) => ({ moves: String(s.moves), score: fmtScore(s.score) }),
    // Draw 1 deals (and every daily) are checked by the solver so a win is always possible.
    create: (seed) => (draw === 1 && (ctx.daily || settings().klondikeWinnable) ? winnableDeal(seed) : K.deal(seed, draw)),
    validate: (s) => Array.isArray(s?.tab) && s.tab.length === 7,
    layout: (phone) => phone
      ? { boardW: 366, minH: 86 + 68 * 2, cardW: 48, cardH: 68, downGap: 9, upGap: 21, fanRight: 13, pad: 10, maxScale: 1.6 }
      : { boardW: 1032, minH: 208 + 168 * 2, cardW: 120, cardH: 168, downGap: 20, upGap: 38, fanRight: 44, pad: 28, maxScale: 1 },
    piles: (s, phone, maxY) => {
      const step = phone ? 53 : 152;
      const tabY = phone ? 86 : 208;
      const out: PileSpec[] = [
        { id: 'stock', x: 0, y: 0, cards: s.stock, fan: 'none', slot: s.waste.length ? 'recycle' : 'stock', label: s.waste.length ? 'Turn the waste back over' : 'Stock (empty)' },
        { id: 'waste', x: step, y: 0, cards: s.waste, fan: s.draw === 3 ? 'right3' : 'none', slot: 'none' },
      ];
      for (let i = 0; i < 4; i++) out.push({ id: `f${i}`, x: step * (3 + i), y: 0, cards: s.found[i], fan: 'none', slot: 'suit', suit: K.FOUNDATION_SUITS[i], label: 'Foundation' });
      for (let i = 0; i < 7; i++) out.push({ id: `t${i}`, x: step * i, y: tabY, cards: s.tab[i], fan: 'down', slot: 'plain', maxY, label: 'Empty column' });
      return out;
    },
    canPick: K.canPick,
    move: K.move,
    tapPile: (s, pile) => (pile === 'stock' ? K.drawStock(s) : null),
    autoTarget: K.autoTarget,
    hint: (s) => {
      const h = K.hint(s);
      if (!h) return null;
      if (h === 'draw') return { tap: 'stock', text: s.stock.length ? 'deal from the stock' : 'turn the waste back over' };
      const c = K.pile(s, h.from)[h.index];
      const target = K.pile(s, h.to);
      const onto = h.to[0] === 'f' ? 'to its foundation' : target.length ? `onto the ${cardName(target[target.length - 1])}` : 'to the empty column';
      return { ...h, text: `move the ${cardName(c)} ${onto}` };
    },
    isWon: K.isWon,
    autoStep: (s) => (K.canAutoFinish(s) ? K.autoFinishStep(s) : null),
    score: (s) => s.score,
    winStats: (s, secs) => [
      { label: 'Time', value: formatTime(secs) },
      { label: 'Moves', value: String(s.moves) },
      { label: 'Score', value: fmtScore(s.score) },
    ],
  };
  return mountCardGame(host, ctx, rules);
};
