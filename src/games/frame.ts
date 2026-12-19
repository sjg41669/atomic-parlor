// Shared wiring for the grid and tile games: shell, session, new-game confirm, win panel, keys.
import { dailyStreak } from '../core/daily';
import { createShell, type Shell, type ShellAction } from '../ui/shell';
import { Session } from '../core/session';
import { formatTime } from '../core/dates';
import { openSheet, type SheetOption } from '../ui/dom';
import { icon } from '../ui/icons';
import { gameKeys } from '../ui/keys';
import { newSeed } from '../core/rng';
import { reducedMotion } from '../core/settings';
import type { GameContext } from './types';
import type { GameId } from '../core/catalog';

export interface FrameOptions<S> {
  game: GameId;
  title: string;
  chip: string;
  kicker: string;
  variant: string;
  /** Save slot suffix, e.g. "-p" so phone and desktop boards of different sizes keep separate games. */
  slotSuffix?: string;
  /** keep: switching keeps the current game saved (its own save slot), so no "counts as a loss" check. */
  variants?: { heading: string; options: { label: string; active: boolean; keep?: boolean; apply: () => void }[] }[];
  menu?: { label: string; icon?: string; onClick: () => void }[];
  statDefs: { key: string; label: string }[];
  /** Actions before the standard ones (e.g. Undo), and the game-specific ones. */
  actions: (std: { newGame: ShellAction }) => ShellAction[];
  create: (seed: number | string) => S;
  isWon: (s: S) => boolean;
  validate?: (s: S) => boolean;
  score?: (s: S) => number | undefined;
  stats: (s: S) => Record<string, string>;
  winStats: (s: S, seconds: number) => { label: string; value: string }[];
  onState: (s: S, why: 'load' | 'move' | 'undo' | 'new') => void;
  newSeed?: () => number | string;
  keys?: { undo?: () => void; hint?: () => void; other?: (e: KeyboardEvent) => boolean };
  /** Text instead of "Solved!" on the win panel. */
  winTitle?: string;
}

export interface Frame<S> {
  shell: Shell;
  session: Session<S>;
  newGame: (force?: boolean, seed?: number | string) => void;
  confirmNew: (fn: () => void) => void;
  destroy: () => void;
}

export function createFrame<S>(host: HTMLElement, ctx: GameContext, o: FrameOptions<S>): Frame<S> {
  const confirmNew = (fn: () => void) => {
    if (session.isStarted && !session.won && !ctx.daily) {
      openSheet('Start a new game?', [{ options: [
        { label: 'New game (this one counts as a loss)', primary: true, icon: icon('plus'), onClick: fn },
      ] }]);
    } else fn();
  };

  const variants: { heading: string; options: SheetOption[] }[] = (o.variants ?? []).map((g) => ({
    heading: g.heading,
    options: g.options.map((op) => ({ label: op.label, active: op.active, onClick: () => (op.keep ? op.apply() : confirmNew(op.apply)) })),
  }));
  if (o.menu?.length) variants.push({ heading: 'This game', options: o.menu.map((m) => ({ label: m.label, icon: m.icon ? icon(m.icon) : '', onClick: m.onClick })) });

  const newGameAction: ShellAction = {
    id: 'new', label: ctx.daily ? 'Restart' : 'New game', icon: ctx.daily ? 'restart' : 'plus', primary: true, onClick: () => newGame(),
  };

  const shell = createShell(host, {
    title: o.title,
    phone: ctx.phone,
    game: o.game,
    chip: ctx.daily ? 'Daily' : o.chip,
    variants: ctx.daily || !variants.length ? undefined : variants,
    stats: o.statDefs,
    onBack: ctx.exit,
    actions: o.actions({ newGame: newGameAction }),
  });

  const seedFn = o.newSeed ?? newSeed;
  const session: Session<S> = new Session<S>({
    game: o.game,
    slot: (ctx.daily ? `daily-${o.game}` : o.game) + (o.slotSuffix ?? ''),
    variant: ctx.daily ? 'daily' : o.variant,
    daily: ctx.daily?.date,
    create: () => o.create(ctx.daily ? ctx.daily.seed : seedFn()),
    isWon: o.isWon,
    validate: o.validate,
    score: o.score,
    onTick: (secs) => shell.setStat('time', formatTime(secs)),
    onChange: (s, why) => {
      for (const [k, v] of Object.entries(o.stats(s))) shell.setStat(k, v);
      shell.setDisabled('undo', !session?.canUndo);
      o.onState(s, why);
    },
    onWin: (secs, res) => {
      window.setTimeout(() => {
        const best = res.newBestTime ? 'New best time' : res.newBestScore ? 'New best score' : undefined;
        shell.showWin({
          kicker: ctx.daily ? `Daily challenge · ${o.title}` : o.kicker,
          title: o.winTitle,
          stats: o.winStats(session.state, secs),
          best,
          streakText: ctx.daily ? dailyStreakText() : `Win streak: ${res.streak} ${res.streak === 1 ? 'game' : 'games'}`,
          onPlayAgain: () => (ctx.daily ? ctx.playRegular() : newGame(true)),
          playAgainLabel: ctx.daily ? 'Play a regular game' : 'Play again',
          onBack: ctx.exit,
        });
      }, reducedMotion() ? 0 : 400);
    },
  });

  function newGame(force = false, seed?: number | string) {
    const go = () => {
      shell.hideWin();
      shell.setMessage('');
      session.newGame(o.create(ctx.daily ? ctx.daily.seed : seed ?? seedFn()));
    };
    if (force) go();
    else confirmNew(go);
  }

  const stopKeys = gameKeys({ undo: o.keys?.undo, hint: o.keys?.hint, other: o.keys?.other, newGame: () => newGame(), back: ctx.exit });

  return {
    shell, session, newGame, confirmNew,
    destroy: () => {
      stopKeys();
      session.destroy();
      shell.destroy();
    },
  };
}

function dailyStreakText(): string {
  const n = dailyStreak();
  return `Daily streak: ${n} ${n === 1 ? 'day' : 'days'}`;
}
