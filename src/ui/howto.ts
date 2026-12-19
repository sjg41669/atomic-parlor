// "How to play" cards: a short rules summary for each game, shown the first time a game is
// opened and any time from the ? button (computer) or the ⋯ menu (phone).
import { esc, h } from './dom';
import { pref, setPref } from '../core/settings';

interface HowTo {
  goal: string;
  steps: string[];
  tips: string[];
}

const HOWTO: Record<string, HowTo> = {
  klondike: {
    goal: 'Move all 52 cards onto the four piles at the top, one pile per suit, from Ace up to King.',
    steps: [
      'In the seven columns, build down in alternating colours: a red 6 can go on a black 7.',
      'You can move a whole face-up run at once. Only a King (or a run starting with a King) can go into an empty column.',
      'Tap the deck at top left to turn over cards (1 or 3 at a time: change it from the chip). When it runs out, tap it again to go round.',
      'Drag cards, or tap a card to send it to the best spot.',
    ],
    tips: ['Turn over face-down cards in the columns as early as you can.', 'Don’t rush to empty a column unless you have a King ready for it.', 'Draw 1 games are always winnable.'],
  },
  spider: {
    goal: 'Clear all the cards by building full runs from King down to Ace in one suit. A finished run clears itself.',
    steps: [
      'In the ten columns, put any card on a card one higher: a 6 on any 7.',
      'Only runs of a single suit move together, so try to build in matching suits.',
      'Any card or run can go into an empty column.',
      'Tap the deck to deal one card onto every column. Every column must have at least one card first.',
    ],
    tips: ['Start with 1 suit while learning: change it from the chip.', 'Empty columns are your most useful space. Save them for untangling mixed runs.'],
  },
  freecell: {
    goal: 'Move all 52 cards onto the four piles at top right, one pile per suit, from Ace up to King.',
    steps: [
      'Every card is face up from the start.',
      'In the eight columns, build down in alternating colours: a red 6 can go on a black 7.',
      'The four cells at top left each hold any one card while you work.',
      'You can move a run of several cards at once when there are enough free cells and empty columns to make room.',
    ],
    tips: ['Keep the free cells empty for as long as you can.', 'Nearly every deal can be won. Each deal has a number, so you can replay one.'],
  },
  minesweeper: {
    goal: 'Uncover every square that doesn’t hide a mine.',
    steps: [
      'Tap a square to dig it. Your first tap is always safe.',
      'A number tells you how many mines touch that square, including diagonally.',
      'Long-press (or right-click, or use Flag mode on a phone) to put a flag where you know a mine is.',
      'Tap a number whose mines are all flagged to dig every square around it at once.',
    ],
    tips: ['A 1 touching only one hidden square means that square is a mine.', 'If you’re stuck, Hint points to a square you can work out.'],
  },
  nonograms: {
    goal: 'Fill in the right squares to reveal a hidden picture.',
    steps: [
      'The numbers beside each row and above each column are the lengths of the filled runs in that line, in order.',
      'Runs are separated by at least one empty square. “3 1” means three filled, a gap, then one filled.',
      'Tap to fill a square. Long-press or right-click (or use the Cross switch on a phone) to mark a square you know is empty.',
      'Drag to fill or cross a straight line of squares.',
    ],
    tips: ['Start with the biggest numbers: in a 10-wide row, an 8 must fill the middle 6 squares.', 'Crossing out empty squares makes the other lines easier.', 'Every puzzle can be solved by logic alone, no guessing.'],
  },
  sudoku: {
    goal: 'Fill the grid so each row, each column and each 3 × 3 box holds the numbers 1 to 9 exactly once.',
    steps: [
      'Tap an empty square, then tap a number (or type one).',
      'Turn on Notes to pencil in small numbers you’re considering.',
      'A wrong number turns red and counts as a mistake. Three mistakes ends the game (you can change this in Settings).',
    ],
    tips: ['Look for a number that can only fit in one place in a row, column or box.', 'Easy puzzles need only those steps; harder ones need notes.'],
  },
  mahjong: {
    goal: 'Clear every tile from the board by removing matching pairs.',
    steps: [
      'Tap two matching tiles to remove them.',
      'A tile can only be taken when it’s free: nothing on top of it, and its left or right side is open.',
      'Any flower matches any other flower, and any season matches any other season. Other tiles must match exactly.',
      'Stuck? Shuffle rearranges the tiles left, and every board can still be cleared.',
    ],
    tips: ['Clear the tall middle stack and the ends of long rows early.', 'If two pairs of the same tile are free, think about which pair frees more tiles.', 'A tile with its orange side showing has open space next to it. To grey out the tiles you can’t take, choose Dimmed under Blocked tiles in the game options.', 'On a phone, pick a smaller layout from the ⋯ menu for bigger tiles: Totem, Lantern or Twin Towers held upright, Bridge or Twin Pyramids held sideways.'],
  },
};

export function hasHowTo(game: string): boolean {
  return game in HOWTO;
}

/** Shows the how-to sheet. */
export function showHowTo(game: string, title: string): void {
  const t = HOWTO[game];
  if (!t) return;
  const overlay = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': `How to play ${title}` });
  const sheet = h('div', { class: 'sheet howto' });
  sheet.innerHTML =
    `<h2>How to play ${esc(title)}</h2>` +
    `<p class="howto-goal">${esc(t.goal)}</p>` +
    `<ul>${t.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` +
    `<div class="label">Tips</div><ul class="howto-tips">${t.tips.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>`;
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  const ok = h('button', { type: 'button', class: 'btn btn-primary', style: 'justify-content:center' }, 'Got it');
  ok.addEventListener('click', close);
  sheet.appendChild(ok);
  overlay.appendChild(sheet);
  overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
  ok.focus();
}

/** Shows the how-to sheet the first time a game is opened. */
export function showHowToOnce(game: string, title: string): void {
  if (!hasHowTo(game) || pref(`howto.${game}`, 0)) return;
  setPref(`howto.${game}`, 1);
  showHowTo(game, title);
}
