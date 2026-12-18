// The seven games and their groups. Game code is loaded separately (see games/index.ts).

export type GameId = 'klondike' | 'spider' | 'freecell' | 'minesweeper' | 'nonograms' | 'sudoku' | 'mahjong';
export type Group = 'Cards' | 'Tiles' | 'Logic';

export interface GameInfo {
  id: GameId;
  name: string;
  group: Group;
  /** What today's daily challenge says, e.g. "Mahjong, Turtle layout". */
  dailyLabel: string;
}

export const GAMES: GameInfo[] = [
  { id: 'klondike', name: 'Klondike', group: 'Cards', dailyLabel: 'Klondike, Draw 1' },
  { id: 'spider', name: 'Spider', group: 'Cards', dailyLabel: 'Spider, 2 suits' },
  { id: 'freecell', name: 'FreeCell', group: 'Cards', dailyLabel: 'FreeCell' },
  { id: 'minesweeper', name: 'Minesweeper', group: 'Logic', dailyLabel: 'Minesweeper, Medium' },
  { id: 'mahjong', name: 'Mahjong', group: 'Tiles', dailyLabel: 'Mahjong, Turtle layout' },
  { id: 'nonograms', name: 'Nonograms', group: 'Logic', dailyLabel: 'Nonograms, 10 × 10' },
  { id: 'sudoku', name: 'Sudoku', group: 'Logic', dailyLabel: 'Sudoku, Medium' },
];

export function gameInfo(id: GameId): GameInfo {
  return GAMES.find((g) => g.id === id)!;
}
