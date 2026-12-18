import { load, save } from './storage';
import { GAMES, type GameId } from './catalog';

export type MotionPref = 'system' | 'reduce' | 'full';
export type CardBack = 'atomic' | 'tomato' | 'mustard';

export interface Settings {
  sound: boolean;
  volume: number; // 0..1
  motion: MotionPref;
  /** Games that may come up as the daily challenge. Never empty. */
  dailyGames: GameId[];
  cardBack: CardBack;
  /** Tap a card to send it to the best place automatically. */
  tapToMove: boolean;
  /** Klondike Draw 1: only deal games the solver can win. */
  klondikeWinnable: boolean;
  /** Minesweeper: long-press flags on touch screens. */
  longPressFlag: boolean;
  /** Sudoku: show mistakes immediately (counts towards the 3-mistake limit). */
  sudokuMistakeLimit: boolean;
  /** Sudoku: remove matching notes when a number is placed. */
  sudokuAutoNotes: boolean;
  /** Nonograms: cross out cells automatically when a row's clue is done. */
  nonogramAutoCross: boolean;
  /** Prefs remembered per game: draw count, suits, difficulty… */
  prefs: Record<string, string | number>;
}

const DEFAULTS: Settings = {
  sound: true,
  volume: 0.6,
  motion: 'system',
  dailyGames: GAMES.map((g) => g.id),
  cardBack: 'atomic',
  tapToMove: true,
  klondikeWinnable: true,
  longPressFlag: true,
  sudokuMistakeLimit: true,
  sudokuAutoNotes: true,
  nonogramAutoCross: false,
  prefs: {},
};

let current: Settings = { ...DEFAULTS, ...load<Partial<Settings>>('settings', {}) };
if (!current.dailyGames?.length) current.dailyGames = DEFAULTS.dailyGames.slice();
const listeners = new Set<(s: Settings) => void>();

export function settings(): Settings {
  return current;
}

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...current, ...patch };
  if (!current.dailyGames.length) current.dailyGames = DEFAULTS.dailyGames.slice();
  save('settings', current);
  applyMotion();
  listeners.forEach((fn) => fn(current));
}

export function pref<T extends string | number>(key: string, fallback: T): T {
  const v = current.prefs[key];
  return (v === undefined ? fallback : v) as T;
}

export function setPref(key: string, value: string | number): void {
  updateSettings({ prefs: { ...current.prefs, [key]: value } });
}

export function onSettings(fn: (s: Settings) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function reducedMotion(): boolean {
  if (current.motion === 'reduce') return true;
  if (current.motion === 'full') return false;
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function applyMotion(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('reduce-motion', reducedMotion());
}
