import type { GameId } from '../core/catalog';
import type { MountGame } from './types';

/** Each game's code loads when it's first opened. */
export const GAME_LOADERS: Record<GameId, () => Promise<MountGame>> = {
  klondike: () => import('./cards/klondike').then((m) => m.mountKlondike),
  spider: () => import('./cards/spider').then((m) => m.mountSpider),
  freecell: () => import('./cards/freecell').then((m) => m.mountFreeCell),
  minesweeper: () => import('./grid/minesweeper').then((m) => m.mountMinesweeper),
  nonograms: () => import('./grid/nonograms').then((m) => m.mountNonograms),
  sudoku: () => import('./grid/sudoku').then((m) => m.mountSudoku),
  mahjong: () => import('./mahjong/mahjong').then((m) => m.mountMahjong),
};
