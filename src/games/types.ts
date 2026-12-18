import type { Daily } from '../core/daily';

export interface GameContext {
  phone: boolean;
  daily?: Daily;
  exit: () => void;
  /** Restart this game screen outside the daily challenge (used by "Play again" after a daily). */
  playRegular: () => void;
  /** Re-open this game screen (after a variant change). */
  reload: () => void;
}

/** Mounts a game into host; returns a cleanup function. */
export type MountGame = (host: HTMLElement, ctx: GameContext) => () => void;
