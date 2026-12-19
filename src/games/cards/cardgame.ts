// Shared controller for the three card games: shell, table, session, taps, hints, auto moves, win.
import { dailyStreak } from '../../core/daily';
import { createShell, fitBoard, type Shell } from '../../ui/shell';
import { CardTable, type PileSpec } from './table';
import { Session } from '../../core/session';
import { formatNumber, formatTime } from '../../core/dates';
import { settings, reducedMotion } from '../../core/settings';
import { sfx } from '../../core/sound';
import { openSheet, type SheetOption } from '../../ui/dom';
import { gameKeys } from '../../ui/keys';
import { newSeed } from '../../core/rng';
import type { GameContext } from '../types';
import type { GameId } from '../../core/catalog';
import { icon } from '../../ui/icons';
import { devHook } from '../../core/dev';

export interface CardLayout {
  boardW: number;
  minH: number;
  cardW: number;
  cardH: number;
  downGap: number;
  upGap: number;
  fanRight: number;
  pad: number;
  maxScale: number;
}

export type CardHint = { from: string; index: number; to: string; text: string } | { tap: string; text: string };

export interface CardRules<S> {
  game: GameId;
  title: string;
  variant: string;
  chip: string;
  /** Kicker on the win panel, e.g. "Klondike · Draw 3". */
  kicker: string;
  variants?: { heading: string; options: { label: string; active: boolean; apply: () => void }[] }[];
  /** Extra menu entries that need the running game (e.g. FreeCell "Replay this deal"). */
  menu?: (api: CardApi<S>) => { label: string; icon?: string; onClick: () => void }[];
  /** Chip text that depends on the deal (e.g. "Deal #11982"). */
  chipFor?(s: S): string;
  statDefs: { key: string; label: string }[];
  stats(s: S, seconds: number): Record<string, string>;
  create(seed: number | string): S;
  layout(phone: boolean): CardLayout;
  piles(s: S, phone: boolean, maxY: number): PileSpec[];
  canPick(s: S, pile: string, index: number): boolean;
  /** A message explaining why a pick was refused, if there is a simple reason. */
  pickBlocked?(s: S, pile: string, index: number): string | null;
  move(s: S, from: string, index: number, to: string): S | null;
  /** Taps that aren't moves (stock). Return the new state or null. */
  tapPile?(s: S, pile: string, index: number): S | null;
  autoTarget(s: S, pile: string, index: number): string | null;
  hint(s: S): CardHint | null;
  isWon(s: S): boolean;
  /** One automatic step (auto-finish) or null. */
  autoStep?(s: S): S | null;
  score?(s: S): number | undefined;
  winStats(s: S, seconds: number): { label: string; value: string }[];
  validate?(s: S): boolean;
  /** Sound for a successful move into this pile. */
  moveSound?(to: string, before: S, after: S): 'good' | 'chime' | 'tap';
}

export interface CardApi<S> {
  state(): S;
  newGame(seed?: number | string, confirm?: boolean): void;
}

export function mountCardGame<S>(host: HTMLElement, ctx: GameContext, rules: CardRules<S>, newSeedFn: () => number | string = newSeed): () => void {
  const phone = ctx.phone;
  const L = rules.layout(phone);
  let maxY = 2000;
  let selected: { pile: string; index: number } | null = null;
  let autoTimer = 0;
  let autoPaused = false; // after Undo, don't immediately redo automatic moves

  const confirmNew = (fn: () => void) => {
    if (session.isStarted && !session.won && !ctx.daily) {
      openSheet('Start a new game?', [{ options: [
        { label: 'New game (this one counts as a loss)', primary: true, icon: icon('plus'), onClick: fn },
      ] }]);
    } else fn();
  };

  const api: CardApi<S> = {
    state: () => session.state,
    newGame: (seed, confirm = true) => newGame(!confirm, seed),
  };
  const variants = rules.variants?.map((g) => ({
    heading: g.heading,
    options: g.options.map<SheetOption>((op) => ({ label: op.label, active: op.active, onClick: () => confirmNew(op.apply) })),
  })) ?? [];
  const extra = rules.menu?.(api) ?? [];
  if (extra.length) variants.push({ heading: 'This game', options: extra.map((e) => ({ label: e.label, icon: e.icon ? icon(e.icon) : '', onClick: e.onClick })) });

  const shell: Shell = createShell(host, {
    title: rules.title,
    phone,
    game: rules.game,
    chip: ctx.daily ? 'Daily' : rules.chip,
    variants: ctx.daily ? undefined : variants.length ? variants : undefined,
    stats: rules.statDefs,
    onBack: ctx.exit,
    actions: [
      { id: 'undo', label: 'Undo', icon: 'undo', onClick: () => undo() },
      { id: 'hint', label: 'Hint', icon: 'hint', onClick: () => showHint() },
      { id: 'new', label: ctx.daily ? 'Restart' : 'New game', icon: ctx.daily ? 'restart' : 'plus', primary: true, onClick: () => newGame() },
    ],
  });

  const board = document.createElement('div');
  board.className = 'board';
  shell.boardWrap.appendChild(board);

  const table = new CardTable(board, { cardW: L.cardW, cardH: L.cardH, phone, downGap: L.downGap, upGap: L.upGap, fanRight: L.fanRight }, {
    canDrag: (p, i) => !session.won && rules.canPick(session.state, p, i),
    drop: (from, i, to) => tryMove(from, i, to),
    tap: (p, i) => onTap(p, i),
  });

  const slot = ctx.daily ? `daily-${rules.game}` : rules.game;
  const session: Session<S> = new Session<S>({
    game: rules.game,
    slot,
    variant: ctx.daily ? `daily` : rules.variant,
    daily: ctx.daily?.date,
    create: () => rules.create(ctx.daily ? ctx.daily.seed : newSeedFn()),
    isWon: rules.isWon,
    validate: rules.validate,
    score: rules.score,
    onTick: (secs) => shell.setStat('time', formatTime(secs)),
    onChange: (s) => draw(s),
    onWin: (secs, res) => {
      window.setTimeout(() => {
        const best = res.newBestTime ? 'New best time' : res.newBestScore ? 'New best score' : undefined;
        shell.showWin({
          kicker: ctx.daily ? `Daily challenge · ${rules.title}` : rules.kicker,
          stats: rules.winStats(session.state, secs),
          best,
          streakText: ctx.daily ? dailyStreakText() : `Win streak: ${res.streak} ${res.streak === 1 ? 'game' : 'games'}`,
          onPlayAgain: () => (ctx.daily ? ctx.playRegular() : newGame(true)),
          playAgainLabel: ctx.daily ? 'Play a regular game' : 'Play again',
          onBack: ctx.exit,
        });
      }, reducedMotion() ? 0 : 450);
    },
  });

  function draw(s: S) {
    table.render(rules.piles(s, phone, maxY));
    const st = rules.stats(s, session.seconds);
    for (const [k, v] of Object.entries(st)) shell.setStat(k, v);
    shell.setDisabled('undo', !session.canUndo);
    if (rules.chipFor && !ctx.daily) shell.setChip(rules.chipFor(s));
    if (selected) table.ring([selected]);
    scheduleAuto();
  }

  function scheduleAuto() {
    clearTimeout(autoTimer);
    if (!rules.autoStep || session.won || autoPaused) return;
    const next = rules.autoStep(session.state);
    if (!next) return;
    autoTimer = window.setTimeout(() => {
      const again = rules.autoStep!(session.state);
      // Automatic moves join the player's last move, so one Undo takes back both.
      if (again) { sfx.good(); session.commit(again, false); }
    }, reducedMotion() ? 30 : 140);
  }

  function tryMove(from: string, index: number, to: string): boolean {
    if (session.won) return false;
    const before = session.state;
    const next = rules.move(before, from, index, to);
    if (!next) return false;
    selected = null;
    autoPaused = false;
    const snd = rules.moveSound?.(to, before, next) ?? (to.startsWith('f') ? 'good' : 'tap');
    sfx[snd]();
    shell.setMessage('');
    session.commit(next);
    return true;
  }

  function onTap(pile: string, index: number) {
    if (session.won) return;
    const s = session.state;
    // Stock and other special piles.
    const special = rules.tapPile?.(s, pile, index);
    if (special) {
      selected = null;
      autoPaused = false;
      sfx.flip();
      session.commit(special);
      return;
    }
    if (selected) {
      const sel = selected;
      selected = null;
      table.clearRing();
      if (sel.pile !== pile && tryMove(sel.pile, sel.index, pile)) return;
      if (sel.pile === pile && sel.index === index) {
        // Second tap on the selection: send it to the best place.
        const t = rules.autoTarget(s, pile, index);
        if (t && tryMove(pile, index, t)) return;
        return;
      }
    }
    if (index < 0 || !rules.canPick(s, pile, index)) {
      if (index >= 0) {
        sfx.bad();
        const why = rules.pickBlocked?.(s, pile, index);
        if (why) shell.setMessage(why);
      }
      return;
    }
    if (settings().tapToMove) {
      const t = rules.autoTarget(s, pile, index);
      if (t && tryMove(pile, index, t)) return;
    }
    selected = { pile, index };
    table.ring([selected]);
  }

  function undo() {
    clearTimeout(autoTimer);
    selected = null;
    autoPaused = true;
    if (session.undo()) { sfx.tap(); shell.setMessage(''); }
  }

  function showHint() {
    if (session.won) return;
    const h = rules.hint(session.state);
    if (!h) {
      shell.setMessage('No moves left. Try Undo, or start a new game.');
      sfx.bad();
      return;
    }
    if ('tap' in h) table.ring([{ pile: h.tap, index: -1 }]);
    else table.ring([{ pile: h.from, index: h.index }, { pile: h.to }]);
    shell.setMessage(`Hint: ${h.text}`);
  }

  function newGame(force = false, seed?: number | string) {
    const go = () => {
      clearTimeout(autoTimer);
      selected = null;
      shell.hideWin();
      shell.setMessage('');
      session.newGame(rules.create(ctx.daily ? ctx.daily.seed : seed ?? newSeedFn()));
    };
    if (force) go();
    else confirmNew(go);
  }

  const stopFit = fitBoard(shell.boardWrap, board, () => ({ w: L.boardW, h: L.minH, pad: L.pad, maxScale: L.maxScale }), (_scale, logicalH) => {
    const reserve = phone ? 8 : 36; // room for the hint line on desktop
    const m = Math.floor(logicalH - reserve);
    if (Math.abs(m - maxY) > 1) {
      maxY = m;
      if (session) draw(session.state);
    }
  });
  devHook('cards', { session, rules, draw: () => draw(session.state) });
  const stopKeys = gameKeys({ undo, hint: showHint, newGame: () => newGame(), back: ctx.exit });

  return () => {
    clearTimeout(autoTimer);
    stopFit();
    stopKeys();
    session.destroy();
    table.destroy();
    shell.destroy();
  };
}

export const fmtScore = (n: number) => formatNumber(n);

function dailyStreakText(): string {
  const n = dailyStreak();
  return `Daily streak: ${n} ${n === 1 ? 'day' : 'days'}`;
}
