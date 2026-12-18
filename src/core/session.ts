// One game in progress: state, undo history, clock, saved progress and stats.
// Shared by every game so they all resume, undo and count wins the same way.
import { load, save, remove } from './storage';
import { recordDaily, recordLoss, recordStart, recordWin, type WinResult } from './stats';
import type { GameId } from './catalog';
import { GameTimer } from '../ui/shell';

export interface SessionOptions<S> {
  game: GameId;
  /** Storage slot: one per game, plus one for the daily challenge. */
  slot: string;
  variant: string;
  create: () => S;
  isWon: (s: S) => boolean;
  onChange: (s: S, why: 'load' | 'move' | 'undo' | 'new') => void;
  onTick: (seconds: number) => void;
  onWin: (seconds: number, result: WinResult) => void;
  /** Score to record with a win, if the game keeps score. */
  score?: (s: S) => number | undefined;
  daily?: string; // date
  historyLimit?: number;
  /** Optional check that a saved state is still usable (e.g. after a format change). */
  validate?: (s: S) => boolean;
}

interface Saved<S> {
  v: 1;
  variant: string;
  state: S;
  history: S[];
  seconds: number;
  started: boolean;
  daily?: string;
}

export class Session<S> {
  state: S;
  private history: S[] = [];
  private timer: GameTimer;
  private started = false;
  won = false;
  private limit: number;

  constructor(private o: SessionOptions<S>) {
    this.limit = o.historyLimit ?? 300;
    this.timer = new GameTimer((s) => o.onTick(s));
    const saved = load<Saved<S> | null>(this.key, null);
    const ok = saved && saved.v === 1 && saved.variant === o.variant && saved.daily === o.daily && (!o.validate || o.validate(saved.state));
    if (ok && saved) {
      this.state = saved.state;
      this.history = saved.history ?? [];
      this.started = saved.started;
      this.timer.reset(saved.seconds);
      if (this.started) this.timer.start();
    } else {
      // A saved game in another variant that was under way counts as given up.
      if (saved && saved.started && !o.daily) recordLoss(o.game);
      this.state = o.create();
      this.timer.reset(0);
    }
    o.onTick(this.timer.seconds);
    queueMicrotask(() => o.onChange(this.state, 'load'));
    document.addEventListener('visibilitychange', this.onHide);
    window.addEventListener('pagehide', this.onHide);
  }

  private onHide = () => {
    if (document.visibilityState === 'hidden' || !document.hasFocus()) this.persist();
  };

  private get key(): string {
    return `game:${this.o.slot}`;
  }

  get seconds(): number {
    return this.timer.seconds;
  }

  get canUndo(): boolean {
    return this.history.length > 0 && !this.won;
  }

  get isStarted(): boolean {
    return this.started;
  }

  /** Apply a new state. Pass record=false for things that shouldn't be undoable. */
  commit(next: S, record = true): void {
    if (this.won) return;
    if (record) {
      this.history.push(this.state);
      if (this.history.length > this.limit) this.history.shift();
    }
    this.state = next;
    if (!this.started) {
      this.started = true;
      recordStart(this.o.game);
      this.timer.start();
    }
    this.o.onChange(next, 'move');
    if (this.o.isWon(next)) this.finish();
    else this.persist();
  }

  /** Replace the current state without touching history (e.g. hint bookkeeping). */
  patch(next: S): void {
    this.state = next;
    this.persist();
  }

  undo(): boolean {
    if (!this.canUndo) return false;
    this.state = this.history.pop()!;
    this.o.onChange(this.state, 'undo');
    this.persist();
    return true;
  }

  /** Start over with a fresh state. A started, unwon game counts as a loss. */
  newGame(next?: S): void {
    if (this.started && !this.won && !this.o.daily) recordLoss(this.o.game);
    this.state = next ?? this.o.create();
    this.history = [];
    this.started = false;
    this.won = false;
    this.timer.reset(0);
    this.persist();
    this.o.onChange(this.state, 'new');
  }

  /** The player lost outright (e.g. hit a mine). */
  lose(): void {
    if (this.won) return;
    this.timer.stop();
    if (!this.o.daily) recordLoss(this.o.game);
    this.started = false;
    remove(this.key);
  }

  private finish() {
    this.won = true;
    this.timer.stop();
    const secs = this.timer.seconds;
    const result = recordWin(this.o.game, this.o.variant, secs, this.o.score?.(this.state));
    if (this.o.daily) recordDaily(this.o.daily, this.o.game, true, secs);
    remove(this.key);
    this.o.onWin(secs, result);
  }

  persist(): void {
    if (this.won) return;
    // Keep saved history short so seven games fit comfortably in local storage.
    const data: Saved<S> = {
      v: 1, variant: this.o.variant, state: this.state, history: this.history.slice(-40),
      seconds: this.timer.seconds, started: this.started, daily: this.o.daily,
    };
    save(this.key, data);
  }

  destroy(): void {
    this.persist();
    this.timer.destroy();
    document.removeEventListener('visibilitychange', this.onHide);
    window.removeEventListener('pagehide', this.onHide);
  }
}
