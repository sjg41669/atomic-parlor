import { createFrame } from '../frame';
import { GridView, type PressKind } from './gridview';
import * as M from './minesweeper-rules';
import { fitBoard, isCompact } from '../../ui/shell';
import { pref, setPref, settings } from '../../core/settings';
import { sfx } from '../../core/sound';
import { formatTime } from '../../core/dates';
import { C } from '../../ui/motifs';
import { devHook } from '../../core/dev';
import type { MountGame } from '../types';

type Diff = 'easy' | 'medium' | 'hard';
const SIZES: Record<Diff, { d: [number, number, number]; p: [number, number, number] }> = {
  easy: { d: [9, 9, 10], p: [9, 9, 10] },
  medium: { d: [16, 16, 40], p: [14, 10, 23] },
  hard: { d: [16, 30, 99], p: [20, 12, 45] },
};
const NAMES: Record<Diff, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

const FLAG_SVG = `<svg width="60%" height="60%" viewBox="0 0 24 24" fill="none" stroke="${C.mustard}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V4"/><path d="M6 4h11l-3 4 3 4H6"/></svg>`;

export const mountMinesweeper: MountGame = (host, ctx) => {
  const phone = ctx.phone;
  // A phone held sideways plays the phone board turned on its side, so rotating keeps the same game.
  const sideways = !phone && isCompact();
  const small = phone || sideways;
  const diff: Diff = ctx.daily ? 'medium' : (pref('minesweeper.diff', 'medium') as Diff);
  const [rows, cols, mines] = SIZES[diff][small ? 'p' : 'd'];
  const vRows = sideways ? cols : rows, vCols = sideways ? rows : cols;
  const idx = (r: number, c: number) => (sideways ? c * cols + r : r * cols + c);
  const at = (i: number): [number, number] => (sideways ? [i % cols, Math.floor(i / cols)] : [Math.floor(i / cols), i % cols]);
  const cell = small ? 30 : 32;
  const gap = 3;
  let flagMode = false;
  let hintIdx = -1;
  let hintTimer = 0;

  const choose = (d: Diff) => () => { setPref('minesweeper.diff', d); ctx.reload(); };

  const frame = createFrame<M.MState>(host, ctx, {
    game: 'minesweeper',
    title: 'Minesweeper',
    chip: NAMES[diff],
    kicker: `Minesweeper · ${NAMES[diff]}`,
    variant: `${diff}${small ? '-p' : ''}`,
    slotSuffix: small ? '-p' : '',
    variants: [{ heading: 'Difficulty', options: (Object.keys(SIZES) as Diff[]).map((d) => {
      const [r, c, m] = SIZES[d][small ? 'p' : 'd'];
      return { label: `${NAMES[d]} · ${c} × ${r}, ${m} mines`, active: d === diff, apply: choose(d) };
    }) }],
    statDefs: [{ key: 'left', label: 'Mines left' }, { key: 'time', label: 'Time' }],
    actions: ({ newGame }) => [
      { id: 'hint', label: 'Hint', icon: 'hint', onClick: () => showHint() },
      ...(small ? [{ id: 'flag', label: 'Flag mode', icon: 'flag', onClick: () => toggleFlagMode() }] : []),
      newGame,
    ],
    create: (seed) => M.create(rows, cols, mines, seed),
    validate: (s) => s?.rows === rows && s?.cols === cols && !s.lost,
    isWon: M.isWon,
    stats: (s) => ({ left: String(Math.max(0, s.mines - M.flagsPlaced(s))) }),
    winStats: (s, secs) => [
      { label: 'Time', value: formatTime(secs) },
      { label: 'Board', value: `${s.cols} × ${s.rows}` },
      { label: 'Mines', value: String(s.mines) },
    ],
    onState: () => { grid.refresh(); },
    keys: { hint: () => showHint() },
  });
  const { shell, session } = frame;

  const grid = new GridView({
    rows: vRows, cols: vCols, cell, gap, className: 'ms',
    longPress: () => settings().longPressFlag,
    render: (r, c, el) => {
      const s = session?.state;
      if (!s) return;
      const i = idx(r, c);
      const st = s.cell[i];
      const showMine = s.lost && s.mine?.[i];
      let cls = 'gcell';
      let html = '';
      let label = '';
      if (st === M.OPEN) {
        const n = M.count(s, i);
        cls += ` open${n ? ` n${n}` : ''}`;
        html = n ? String(n) : '';
        label = n ? `${n}` : 'empty';
      } else if (st === M.FLAG) {
        cls += s.lost && !s.mine?.[i] ? ' open wrong' : ' cov';
        html = FLAG_SVG;
        label = 'flagged';
      } else if (showMine) {
        cls += ` open${i === s.boom ? ' boom' : ''}`;
        html = '<div class="mine-dot"></div>';
        label = 'mine';
      } else {
        cls += ' cov';
        label = 'covered';
      }
      if (i === hintIdx) cls += ' hint';
      if (el.className.replace(/\s*(box-[rb]|kbd)/g, '') !== cls) {
        const keep = ['box-r', 'box-b', 'kbd'].filter((k) => el.classList.contains(k));
        el.className = [cls, ...keep].join(' ');
      }
      if (el.innerHTML !== html) el.innerHTML = html;
      const [ar, ac] = at(i);
      el.setAttribute('aria-label', `Row ${ar + 1}, column ${ac + 1}: ${label}`);
    },
    onPress: (r, c, kind) => press(idx(r, c), kind),
  });

  const board = document.createElement('div');
  board.className = 'board';
  const panel = document.createElement('div');
  panel.className = 'grid-panel';
  panel.appendChild(grid.el);
  board.appendChild(panel);
  shell.boardWrap.appendChild(board);
  const W = vCols * cell + (vCols - 1) * gap + 44;
  const H = vRows * cell + (vRows - 1) * gap + 44;
  const stopFit = fitBoard(shell.boardWrap, board, () => ({ w: W, h: H, pad: phone ? 12 : 28, maxScale: phone ? 1.4 : 1.3, valign: 'center', bottom: phone ? 0 : 30 }));

  function press(i: number, kind: PressKind) {
    const s = session.state;
    if (s.lost || session.won) return;
    const flag = kind === 'alt' || kind === 'long' || (kind === 'tap' && flagMode && s.cell[i] !== M.OPEN);
    clearHint();
    const next = flag ? M.toggleFlag(s, i) : M.dig(s, i);
    if (!next) return;
    if (next.lost) {
      sfx.boom();
      session.commit(next);
      lost();
      return;
    }
    if (flag) sfx.tap();
    else sfx.flip();
    session.commit(next);
  }

  function lost() {
    const s = session.state;
    session.lose();
    window.setTimeout(() => {
      const total = s.rows * s.cols - s.mines;
      const opened = s.cell.filter((c, i) => c === M.OPEN && !s.mine?.[i]).length;
      shell.showWin({
        kicker: `Minesweeper · ${NAMES[diff]}`,
        title: 'Kaboom!',
        quiet: true,
        stats: [
          { label: 'Time', value: formatTime(session.seconds) },
          { label: 'Cleared', value: `${Math.floor((opened / total) * 100)}%` },
        ],
        streakText: 'Win streak reset',
        playAgainLabel: ctx.daily ? 'Try again' : 'New game',
        onPlayAgain: () => (ctx.daily ? retry() : frame.newGame(true)),
        extra: ctx.daily ? undefined : { label: 'Try this board again', icon: 'restart', onClick: retry },
        onBack: ctx.exit,
      });
    }, 700);
  }

  function retry() {
    const s = session.state;
    shell.hideWin();
    session.newGame({ ...M.create(s.rows, s.cols, s.mines, s.seed), mine: s.mine });
  }

  function toggleFlagMode() {
    flagMode = !flagMode;
    shell.setActive('flag', flagMode);
  }

  function clearHint() {
    clearTimeout(hintTimer);
    if (hintIdx >= 0) { const i = hintIdx; hintIdx = -1; grid.refresh([at(i)]); }
  }

  function showHint() {
    const h = M.hint(session.state);
    if (!h) return;
    clearHint();
    hintIdx = h.index;
    grid.refresh([at(h.index)]);
    const isWrongFlag = session.state.cell[h.index] === M.FLAG;
    shell.setMessage(
      isWrongFlag ? 'Hint: this flag is on a safe square.'
      : h.action === 'flag' ? 'Hint: this square must be a mine. Flag it.'
      : h.sure ? 'Hint: this square is safe to dig.'
      : 'Hint: nothing is certain here, but this square is safe.',
    );
    hintTimer = window.setTimeout(clearHint, 4000);
  }

  if (small) shell.setActive('flag', false);
  devHook('ms', { session });
  return () => {
    clearTimeout(hintTimer);
    stopFit();
    frame.destroy();
  };
};

