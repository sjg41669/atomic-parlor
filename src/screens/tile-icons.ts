// Launcher tile icons, drawn at the artboard's base size (they are scaled by CSS).
import { C, kidney } from '../ui/motifs';
import type { GameId } from '../core/catalog';

const mini = (left: number, top: number, rot: number, face: boolean, letter = 'A') =>
  `<div class="mini-card" style="left:${left}px;top:${top}px;transform:rotate(${rot}deg);${face ? '' : `background:${C.tomato};box-shadow:inset 0 0 0 3px ${C.paper};`}">${face ? letter : ''}</div>`;

const cell = (bg: string, txt = '') =>
  `<div class="mini-cell" style="background:${bg};${bg === C.paper ? `box-shadow:inset 0 0 0 1px ${C.charcoal};` : ''}">${txt}</div>`;

export const TILE_ICONS: Record<GameId | 'stats', string> = {
  klondike: `<div class="mini" style="width:96px;height:72px">${mini(18, 12, -10, true)}${mini(44, 10, 8, false)}</div>`,
  spider: `<div class="mini" style="width:96px;height:72px">${mini(10, 14, -14, true)}${mini(31, 8, 0, true)}${mini(52, 14, 14, true)}</div>`,
  freecell: `<div class="mini" style="width:96px;height:72px">${[6, 28, 50, 72].map((x) => `<div class="mini-free" style="left:${x}px;top:6px"></div>`).join('')}${mini(31, 30, 0, true)}</div>`,
  minesweeper: `<div class="mini-grid" style="grid-template-columns:repeat(3,1fr);grid-auto-rows:16px;width:54px">${[
    cell(C.paper, '1'), cell(C.tomato), cell(C.paper, '1'), cell(C.paper, '1'), cell(C.paper, '1'), cell(C.teal), cell(C.paper), cell(C.teal), cell(C.teal)].join('')}</div>`,
  mahjong: `<div class="mini-tile"><div class="pips"><i style="background:${C.teal};align-self:flex-start"></i><i style="background:${C.tomato};align-self:center"></i><i style="background:${C.teal};align-self:flex-end"></i></div></div>`,
  nonograms: `<div class="mini-grid" style="grid-template-columns:repeat(4,1fr);grid-auto-rows:13px;width:61px">${
    [1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1].map((f) => cell(f ? C.teal : C.paper)).join('')}</div>`,
  sudoku: `<div class="mini-grid" style="grid-template-columns:repeat(3,1fr);grid-auto-rows:16px;width:54px">${
    ['5', '', '3', '', '7', '', '9', '', '1'].map((t) => cell(C.paper, t)).join('')}</div>`,
  stats: `<div style="display:flex;align-items:flex-end;gap:6px;height:56px">${[
    [22, C.teal], [38, C.mustard], [30, C.teal], [52, C.tomato]].map(([hh, c]) => `<div style="width:12px;height:${hh}px;background:${c};border-radius:2px"></div>`).join('')}</div>`,
};

/** The tint shape behind each icon (desktop only): kidneys and circles alternate. */
export const TILE_TINTS: Record<GameId | 'stats', { shape: 'kidney' | 'circle'; color: string }> = {
  klondike: { shape: 'kidney', color: C.tintMustard },
  spider: { shape: 'circle', color: C.tintTeal },
  freecell: { shape: 'kidney', color: C.tintTomato },
  minesweeper: { shape: 'circle', color: C.tintTeal },
  mahjong: { shape: 'circle', color: C.tintMustard },
  nonograms: { shape: 'kidney', color: C.tintTomato },
  sudoku: { shape: 'circle', color: C.tintMustard },
  stats: { shape: 'kidney', color: C.tintTeal },
};

export function tintHtml(id: GameId | 'stats', size: number): string {
  const t = TILE_TINTS[id];
  return t.shape === 'kidney'
    ? kidney(Math.round(size * 1.34), t.color)
    : `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${t.color}"></div>`;
}
