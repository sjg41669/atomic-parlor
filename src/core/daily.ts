// Daily challenge: one game and one seed per date. With every game ticked in Settings,
// everyone gets the same game and deal on the same day. A missed day breaks the daily streak.
import { GAMES, type GameId } from './catalog';
import { hashString } from './rng';
import { settings } from './settings';
import { allDaily } from './stats';
import { addDays, todayKey } from './dates';

const ORDER: GameId[] = GAMES.map((g) => g.id);

export interface Daily {
  date: string;
  game: GameId;
  seed: string;
}

export function dailyFor(date = todayKey(), enabled: GameId[] = settings().dailyGames): Daily {
  const pool = ORDER.filter((g) => enabled.includes(g));
  const list = pool.length ? pool : ORDER;
  // Rotate through the full list by day number so the same game doesn't repeat day after day,
  // then skip games the player has switched off.
  const [y, m, d] = date.split('-').map(Number);
  const dayNum = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const offset = hashString('atomic-parlor') % ORDER.length;
  let idx = (dayNum + offset) % ORDER.length;
  let game = ORDER[idx];
  let guard = 0;
  while (!list.includes(game) && guard++ < ORDER.length) {
    idx = (idx + 1) % ORDER.length;
    game = ORDER[idx];
  }
  return { date, game, seed: `daily:${date}:${game}` };
}

/** Days in a row with the daily solved, ending today (or yesterday if today isn't solved yet). */
export function dailyStreak(today = todayKey()): number {
  const days = allDaily();
  let cursor = days[today]?.solved ? today : addDays(today, -1);
  let n = 0;
  while (days[cursor]?.solved) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function bestDailyStreak(): number {
  const solved = Object.entries(allDaily()).filter(([, r]) => r.solved).map(([d]) => d).sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of solved) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}
