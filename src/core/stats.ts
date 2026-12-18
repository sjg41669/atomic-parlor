import { load, save } from './storage';
import type { GameId } from './catalog';

export interface GameStats {
  played: number;
  won: number;
  streak: number; // current win streak (games in a row won)
  bestStreak: number;
  totalSeconds: number; // time spent in won games
  /** Best time per variant, e.g. "draw3" → seconds. */
  bestTimes: Record<string, number>;
  bestScores: Record<string, number>;
  lastPlayed?: string;
}

export interface DailyRecord {
  game: GameId;
  solved: boolean;
  seconds?: number;
}

interface AllStats {
  games: Partial<Record<GameId, GameStats>>;
  daily: Record<string, DailyRecord>; // date → record
}

let data: AllStats = load<AllStats>('stats', { games: {}, daily: {} });
if (!data.daily) data.daily = {};
if (!data.games) data.games = {};

function blank(): GameStats {
  return { played: 0, won: 0, streak: 0, bestStreak: 0, totalSeconds: 0, bestTimes: {}, bestScores: {} };
}

function persist() {
  save('stats', data);
}

export function gameStats(id: GameId): GameStats {
  return { ...blank(), ...(data.games[id] ?? {}) };
}

/** A game counts as played once its first move is made. */
export function recordStart(id: GameId): void {
  const s = gameStats(id);
  s.played += 1;
  s.lastPlayed = new Date().toISOString();
  data.games[id] = s;
  persist();
}

/** Giving up on a started game (new deal, or a loss) ends the win streak. */
export function recordLoss(id: GameId): void {
  const s = gameStats(id);
  s.streak = 0;
  data.games[id] = s;
  persist();
}

export interface WinResult {
  newBestTime: boolean;
  newBestScore: boolean;
  streak: number;
}

export function recordWin(id: GameId, variant: string, seconds: number, score?: number): WinResult {
  const s = gameStats(id);
  s.won += 1;
  s.streak += 1;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  s.totalSeconds += seconds;
  const prevTime = s.bestTimes[variant];
  const newBestTime = prevTime === undefined || seconds < prevTime;
  if (newBestTime) s.bestTimes[variant] = seconds;
  let newBestScore = false;
  if (score !== undefined) {
    const prev = s.bestScores[variant];
    if (prev === undefined || score > prev) s.bestScores[variant] = score;
    newBestScore = prev !== undefined && score > prev;
  }
  data.games[id] = s;
  persist();
  return { newBestTime: newBestTime && prevTime !== undefined, newBestScore, streak: s.streak };
}

export function dailyRecord(date: string): DailyRecord | undefined {
  return data.daily[date];
}

export function recordDaily(date: string, game: GameId, solved: boolean, seconds?: number): void {
  const prev = data.daily[date];
  if (prev?.solved) return;
  data.daily[date] = { game, solved, seconds };
  persist();
}

export function allDaily(): Record<string, DailyRecord> {
  return data.daily;
}

export function resetStats(): void {
  data = { games: {}, daily: {} };
  persist();
}
