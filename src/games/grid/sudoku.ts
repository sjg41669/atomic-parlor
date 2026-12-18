import { createFrame } from '../frame';
import { GridView } from './gridview';
import * as S from './sudoku-rules';
import { fitBoard } from '../../ui/shell';
import { pref, setPref, settings } from '../../core/settings';
import { sfx } from '../../core/sound';
import { formatTime } from '../../core/dates';
import { icon } from '../../ui/icons';
import { h } from '../../ui/dom';
import { devHook } from '../../core/dev';
import type { MountGame } from '../types';

const NAMES: Record<S.Diff, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert' };
const MAX_MISTAKES = 3;

export const mountSudoku: MountGame = (host, ctx) => {
  const phone = ctx.phone;
  const diff: S.Diff = ctx.daily ? 'medium' : (pref('sudoku.diff', 'medium') as S.Diff);
  const cell = phone ? 37 : 60;
  let sel = -1;
  let notesMode = false;
  let hintIdx = -1;
  let hintTimer = 0;
  const limitOn = () => settings().sudokuMistakeLimit;

  const choose = (d: S.Diff) => () => { setPref('sudoku.diff', d); ctx.reload(); };

  const frame = createFrame<S.SState>(host, ctx, {
    game: 'sudoku',
    title: 'Sudoku',
    chip: NAMES[diff],
    kicker: `Sudoku · ${NAMES[diff]}`,
    variant: diff,
    variants: [{ heading: 'Difficulty', options: (Object.keys(NAMES) as S.Diff[]).map((d) => ({ label: NAMES[d], active: d === diff, apply: choose(d) })) }],
    statDefs: [{ key: 'mistakes', label: 'Mistakes' }, { key: 'time', label: 'Time' }],
    actions: ({ newGame }) => phone
      ? [
        { id: 'undo', label: 'Undo', icon: 'undo', onClick: () => undo() },
        { id: 'notes', label: 'Notes', icon: 'pencil', onClick: () => toggleNotes() },
        { id: 'erase', label: 'Erase', icon: 'erase', onClick: () => input(0) },
        { id: 'hint', label: 'Hint', icon: 'hint', onClick: () => showHint() },
        { ...newGame, toolbar: false },
      ]
      : [
        { id: 'undo', label: 'Undo', icon: 'undo', onClick: () => undo() },
        { id: 'hint', label: 'Hint', icon: 'hint', onClick: () => showHint() },
        newGame,
      ],
    create: (seed) => S.create(diff, seed),
    validate: (s) => s?.diff === diff && Array.isArray(s.val) && !s.lost,
    isWon: S.isWon,
    stats: (s) => ({ mistakes: limitOn() ? `${s.mistakes} of ${MAX_MISTAKES}` : String(s.mistakes) }),
    winStats: (s, secs) => [
      { label: 'Time', value: formatTime(secs) },
      { label: 'Level', value: NAMES[s.diff] },
      { label: 'Mistakes', value: String(s.mistakes) },
    ],
    onState: (_s, why) => {
      if (why === 'new') sel = -1;
      refresh();
    },
    keys: {
      undo: () => undo(),
      hint: () => showHint(),
      other: (e) => {
        if (/^[1-9]$/.test(e.key)) { input(Number(e.key)); return true; }
        if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { input(0); return true; }
        if (e.key === 'n' || e.key === 'N' || e.key === 'p' || e.key === 'P') { toggleNotes(); return true; }
        return false;
      },
    },
  });
  const { shell, session } = frame;

  const grid = new GridView({
    rows: 9, cols: 9, cell, gap: 0, className: 'sdk', boxEvery: 3,
    render: (r, c, el) => renderCell(r * 9 + c, el),
    onPress: (r, c) => select(r * 9 + c),
    onCursor: (r, c) => select(r * 9 + c),
  });

  // ----- Layout -----
  const board = h('div', { class: 'board' });
  const content = h('div', { class: phone ? 'sdk-phone' : 'sdk-desk' });
  const panel = h('div', { class: 'grid-panel', style: 'padding:14px' });
  panel.appendChild(grid.el);
  content.appendChild(panel);

  const keys: HTMLButtonElement[] = [];
  let notesBtn: HTMLButtonElement | null = null;
  if (phone) {
    const row = h('div', { class: 'numrow', role: 'group', 'aria-label': 'Numbers' });
    for (let d = 1; d <= 9; d++) {
      const b = h('button', { type: 'button', class: 'key', 'aria-label': `Number ${d}` }, String(d)) as HTMLButtonElement;
      b.addEventListener('click', () => input(d));
      keys.push(b);
      row.appendChild(b);
    }
    content.appendChild(row);
  } else {
    const pad = h('div', { class: 'numpad', role: 'group', 'aria-label': 'Numbers' });
    for (let d = 1; d <= 9; d++) {
      const b = h('button', { type: 'button', class: 'key', 'aria-label': `Number ${d}` }, `${d}<span class="left"></span>`) as HTMLButtonElement;
      b.addEventListener('click', () => input(d));
      keys.push(b);
      pad.appendChild(b);
    }
    const wide = h('div', { class: 'wide' });
    notesBtn = h('button', { type: 'button', class: 'btn btn-cream' }, `${icon('pencil', 18)}<span>Notes off</span>`) as HTMLButtonElement;
    notesBtn.addEventListener('click', () => toggleNotes());
    const erase = h('button', { type: 'button', class: 'btn btn-cream' }, `${icon('erase', 18)}Erase`);
    erase.addEventListener('click', () => input(0));
    wide.append(notesBtn, erase);
    pad.appendChild(wide);
    content.appendChild(pad);
  }
  board.appendChild(content);
  shell.boardWrap.appendChild(board);

  // ----- Rendering -----
  function renderCell(i: number, el: HTMLElement) {
    const s = session?.state;
    if (!s) return;
    const v = s.val[i];
    const selV = sel >= 0 ? s.val[sel] : 0;
    const peer = sel >= 0 && i !== sel && S.PEERS[sel].includes(i);
    el.classList.toggle('sel', i === sel);
    el.classList.toggle('peer', peer);
    el.classList.toggle('same', i !== sel && !!selV && v === selV);
    el.classList.toggle('user', !!v && !S.isGiven(s, i));
    el.classList.toggle('bad', S.isWrong(s, i));
    el.classList.toggle('hint', i === hintIdx);
    let html = '';
    if (v) html = String(v);
    else if (s.notes[i]) {
      html = '<div class="notes">' + Array.from({ length: 9 }, (_, k) => `<span>${s.notes[i] & (1 << (k + 1)) ? k + 1 : ''}</span>`).join('') + '</div>';
    }
    if (el.innerHTML !== html) el.innerHTML = html;
    const r = S.ROW(i) + 1, c = S.COL(i) + 1;
    el.setAttribute('aria-label', `Row ${r}, column ${c}: ${v ? v : s.notes[i] ? 'notes' : 'empty'}${S.isGiven(s, i) ? ', given' : ''}`);
  }

  function refresh() {
    grid.refresh();
    const s = session.state;
    keys.forEach((b, k) => {
      const placed = S.placedCount(s, k + 1);
      b.classList.toggle('spent', placed >= 9);
      const left = b.querySelector('.left');
      if (left) left.textContent = placed >= 9 ? '' : String(9 - placed);
    });
  }

  // ----- Input -----
  function select(i: number) {
    if (sel === i) return;
    sel = i;
    clearHint(false);
    refresh();
  }

  function input(d: number) {
    const s = session.state;
    if (sel < 0 || session.won || s.lost) {
      if (sel < 0 && !session.won) shell.setMessage('Pick a square first.');
      return;
    }
    if (S.isGiven(s, sel)) return;
    clearHint(false);
    if (notesMode && d) {
      const n = S.toggleNote(s, sel, d);
      if (n) { session.commit(n); sfx.tap(); }
      return;
    }
    const n = S.place(s, sel, d, settings().sudokuAutoNotes);
    if (!n) return;
    const wrong = d !== 0 && S.isWrong(n, sel);
    if (wrong && limitOn() && n.mistakes >= MAX_MISTAKES) {
      n.lost = true;
      session.commit(n);
      sfx.bad();
      lost();
      return;
    }
    session.commit(n);
    if (session.won) return;
    if (wrong) { sfx.bad(); return; }
    if (d && unitDone(n, sel)) sfx.chime();
    else sfx.tap();
  }

  function unitDone(s: S.SState, i: number): boolean {
    return S.UNITS.some((u) => u.includes(i) && u.every((j) => s.val[j] && !S.isWrong(s, j)));
  }

  function toggleNotes() {
    notesMode = !notesMode;
    shell.setActive('notes', notesMode);
    if (notesBtn) {
      notesBtn.classList.toggle('btn-primary', notesMode); notesBtn.classList.toggle('btn-cream', !notesMode);
      notesBtn.querySelector('span')!.textContent = notesMode ? 'Notes on' : 'Notes off';
      notesBtn.setAttribute('aria-pressed', String(notesMode));
    }
  }

  function undo() {
    clearHint(false);
    if (session.undo()) sfx.tap();
  }

  function clearHint(redraw = true) {
    clearTimeout(hintTimer);
    if (hintIdx >= 0) { hintIdx = -1; if (redraw) refresh(); }
  }

  function showHint() {
    if (session.won || session.state.lost) return;
    const hh = S.hint(session.state);
    if (!hh) return;
    clearHint(false);
    sel = hh.index;
    hintIdx = hh.index;
    if (hh.wrong) {
      // Clear the wrong number so the player can try again.
      const n = { ...session.state, val: session.state.val.slice(), moves: session.state.moves + 1 };
      n.val[hh.index] = 0;
      session.commit(n);
      shell.setMessage('Hint: that number was wrong, so it has been cleared.');
    } else {
      shell.setMessage(`Hint: ${hh.text}`);
      refresh();
    }
    hintTimer = window.setTimeout(() => clearHint(), 5000);
  }

  function lost() {
    session.lose();
    window.setTimeout(() => {
      shell.showWin({
        kicker: `Sudoku · ${NAMES[diff]}`,
        title: 'Three mistakes',
        quiet: true,
        stats: [{ label: 'Time', value: formatTime(session.seconds) }, { label: 'Filled', value: `${session.state.val.filter((v, i) => v && !S.isWrong(session.state, i)).length} of 81` }],
        streakText: 'Win streak reset. You can turn the mistake limit off in Settings.',
        playAgainLabel: ctx.daily ? 'Try again' : 'New game',
        onPlayAgain: () => (ctx.daily ? retry() : frame.newGame(true)),
        extra: ctx.daily ? undefined : { label: 'Try this puzzle again', icon: 'restart', onClick: retry },
        onBack: ctx.exit,
      });
    }, 500);
  }

  function retry() {
    const s = session.state;
    shell.hideWin();
    sel = -1;
    session.newGame({ ...s, val: s.given.split('').map(Number), notes: new Array(81).fill(0), mistakes: 0, lost: false, moves: 0 });
  }

  const stopFit = fitBoard(shell.boardWrap, board, () => ({ w: content.offsetWidth || 600, h: content.offsetHeight || 600, pad: phone ? 10 : 28, maxScale: phone ? 1.5 : 1.1, valign: 'center', bottom: phone ? 0 : 30 }));
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));

  devHook('sudoku', { session });
  return () => {
    clearTimeout(hintTimer);
    stopFit();
    frame.destroy();
  };
};
