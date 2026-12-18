import { createFrame } from '../frame';
import { GridView } from './gridview';
import * as N from './nonogram-rules';
import { PACK } from './nonogram-pack';
import { fitBoard } from '../../ui/shell';
import { pref, setPref, settings } from '../../core/settings';
import { load, save } from '../../core/storage';
import { sfx } from '../../core/sound';
import { formatTime } from '../../core/dates';
import { hashString } from '../../core/rng';
import { icon } from '../../ui/icons';
import { h } from '../../ui/dom';
import { devHook } from '../../core/dev';
import type { MountGame } from '../types';

type Mode = 'pack' | 'small' | 'large';
const MODE_NAMES: Record<Mode, string> = { pack: '10 × 10', small: '5 × 5', large: '15 × 15' };

const CROSS_SVG = (size: number) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#9A8B74" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;

function solvedSet(): number[] { return load<number[]>('nono-solved', []); }
function nextUnsolved(after: number): number {
  const done = new Set(solvedSet());
  for (let k = 1; k <= PACK.length; k++) {
    const i = (after + k) % PACK.length;
    if (!done.has(i)) return i;
  }
  return (after + 1) % PACK.length;
}

export const mountNonograms: MountGame = (host, ctx) => {
  const phone = ctx.phone;
  const mode: Mode = ctx.daily ? 'pack' : (pref('nono.mode', 'pack') as Mode);
  const size = mode === 'small' ? 5 : mode === 'large' ? 15 : 10;
  const cell = phone ? (size === 5 ? 44 : size === 10 ? 25 : 19) : size === 5 ? 64 : size === 10 ? 46 : 34;
  const font = Math.max(11, Math.round(cell * 0.4));
  let crossMode = false;
  let cur = { r: -1, c: -1 };
  let paint: null | { value: number; cells: number[]; axis: 'r' | 'c' | null; r0: number; c0: number } = null;
  let hintIdx = -1;
  let hintTimer = 0;

  const choose = (m: Mode) => () => { setPref('nono.mode', m); ctx.reload(); };
  const startIndex = () => nextUnsolved(pref('nono.last', -1) as number);

  const frame = createFrame<N.NState>(host, ctx, {
    game: 'nonograms',
    title: 'Nonograms',
    chip: MODE_NAMES[mode],
    kicker: `Nonograms · ${MODE_NAMES[mode]}`,
    variant: mode,
    variants: [{ heading: 'Puzzle size', options: [
      { label: '5 × 5 · quick random puzzles', active: mode === 'small', apply: choose('small') },
      { label: `10 × 10 · picture pack (${PACK.length})`, active: mode === 'pack', apply: choose('pack') },
      { label: '15 × 15 · random puzzles', active: mode === 'large', apply: choose('large') },
    ] }],
    menu: mode === 'pack' ? [
      { label: 'Choose a puzzle number…', icon: 'layers', onClick: () => {
        const v = window.prompt(`Puzzle number (1 to ${PACK.length})`, String(frame.session.state.pack + 1));
        const n = Number(v);
        if (v !== null && n >= 1 && n <= PACK.length) frame.confirmNew(() => frame.newGame(true, n - 1));
      } },
    ] : [],
    statDefs: [{ key: 'puzzle', label: 'Puzzle' }, { key: 'time', label: 'Time' }],
    actions: ({ newGame }) => [
      { id: 'undo', label: 'Undo', icon: 'undo', onClick: () => undo() },
      { id: 'hint', label: 'Hint', icon: 'hint', onClick: () => showHint() },
      { ...newGame, label: ctx.daily ? 'Restart' : phone ? 'New' : 'New puzzle' },
    ],
    newSeed: () => (mode === 'pack' ? startIndex() : Math.floor(Math.random() * 2 ** 31)),
    create: (seed) => {
      if (mode !== 'pack') return N.random(size, seed);
      const idx = typeof seed === 'number' ? seed : hashString(seed) % PACK.length;
      return N.fromPack(idx);
    },
    validate: (s) => s?.rows === size && Array.isArray(s.cell),
    isWon: N.isWon,
    stats: (s) => ({ puzzle: s.pack >= 0 ? `${s.pack + 1} of ${PACK.length}` : 'Random' }),
    winStats: (s, secs) => [
      { label: 'Time', value: formatTime(secs) },
      { label: 'Picture', value: s.name || `${s.cols} × ${s.rows}` },
    ],
    onState: (s, why) => {
      if (why === 'new' || why === 'load') { cur = { r: -1, c: -1 }; buildClues(s); }
      if (why === 'move' && s.pack >= 0 && N.isWon(s)) {
        const list = solvedSet();
        if (!list.includes(s.pack)) { list.push(s.pack); save('nono-solved', list); }
        if (!ctx.daily) setPref('nono.last', s.pack);
      }
      refreshAll();
    },
    keys: { undo: () => undo(), hint: () => showHint() },
  });
  const { shell, session } = frame;

  // ----- Board: clues + grid (+ phone toggle) -----
  const board = h('div', { class: 'board' });
  const content = h('div', { style: 'display:inline-flex;flex-direction:column;align-items:center;gap:16px' });
  const panel = h('div', { class: 'grid-panel' });
  const layout = h('div', { class: 'nono-wrap' });
  const corner = h('div');
  const colWrap = h('div', { class: 'clues-col' });
  const rowWrap = h('div', { style: 'display:flex;flex-direction:column' });
  let colEls: HTMLElement[] = [];
  let rowEls: HTMLElement[] = [];

  const grid = new GridView({
    rows: size, cols: size, cell, gap: 0, className: 'nono', boxEvery: 5,
    render: (r, c, el) => renderCell(r, c, el),
    paint: {
      start: (r, c, kind) => startPaint(r, c, kind),
      enter: (r, c) => enterPaint(r, c),
      end: () => endPaint(),
    },
    onCursor: (r, c) => { cur = { r, c }; refreshAll(); },
  });
  grid.el.style.border = '2px solid var(--charcoal)';

  layout.append(corner, colWrap, rowWrap, grid.el);
  panel.appendChild(layout);
  content.appendChild(panel);

  let seg: HTMLElement | null = null;
  if (phone) {
    seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Tap mode' });
    const bx = h('button', { type: 'button' }, `${icon('cross', 18)}Cross`);
    const bf = h('button', { type: 'button', class: 'on' }, `${icon('fill', 18)}Fill`);
    const set = (x: boolean) => { crossMode = x; bx.classList.toggle('on', x); bf.classList.toggle('on', !x); bx.setAttribute('aria-pressed', String(x)); bf.setAttribute('aria-pressed', String(!x)); };
    bx.addEventListener('click', () => set(true));
    bf.addEventListener('click', () => set(false));
    seg.append(bx, bf);
    content.appendChild(seg);
  }
  board.appendChild(content);
  shell.boardWrap.appendChild(board);

  function buildClues(s: N.NState) {
    const rc = N.rowClues(s), cc = N.colClues(s);
    const maxR = Math.max(...rc.map((x) => x.length));
    const maxC = Math.max(...cc.map((x) => x.length));
    const rowW = Math.max(cell, maxR * (font * 0.8 + 7) + 12);
    const colH = Math.max(cell, maxC * font * 1.18 + 10);
    layout.style.gridTemplateColumns = `${rowW}px auto`;
    layout.style.gridTemplateRows = `${colH}px auto`;
    colWrap.innerHTML = '';
    rowWrap.innerHTML = '';
    colWrap.style.paddingLeft = '2px';
    rowWrap.style.paddingTop = '2px';
    colEls = cc.map((clue) => {
      const d = h('div', { class: 'clue-col', style: `width:${cell}px;height:${colH}px;font-size:${font}px;` }, clue.map((n) => `<span>${n}</span>`).join(''));
      colWrap.appendChild(d);
      return d;
    });
    rowEls = rc.map((clue) => {
      const d = h('div', { class: 'clue-row', style: `height:${cell}px;font-size:${font}px;` }, clue.map((n) => `<span>${n}</span>`).join(''));
      rowWrap.appendChild(d);
      return d;
    });
  }

  function valueAt(i: number): number {
    if (paint && paint.cells.includes(i)) return paint.value;
    return session.state.cell[i];
  }

  function renderCell(r: number, c: number, el: HTMLElement) {
    const s = session?.state;
    if (!s) return;
    const i = r * size + c;
    const v = valueAt(i);
    el.classList.toggle('fill', v === N.FILL);
    el.classList.toggle('cross', false);
    el.classList.toggle('hl', (r === cur.r || c === cur.c) && !(r === cur.r && c === cur.c));
    el.classList.toggle('cur', r === cur.r && c === cur.c);
    el.classList.toggle('hint', i === hintIdx);
    const html = v === N.CROSS ? CROSS_SVG(Math.round(cell * 0.43)) : v === N.FILL ? '<div class="f"></div>' : '';
    if (el.innerHTML !== html) el.innerHTML = html;
    el.setAttribute('aria-label', `Row ${r + 1}, column ${c + 1}: ${v === N.FILL ? 'filled' : v === N.CROSS ? 'crossed' : 'blank'}`);
  }

  function refreshAll() {
    const s = session.state;
    grid.refresh();
    const rc = N.rowClues(s), cc = N.colClues(s);
    rowEls.forEach((el, r) => {
      el.classList.toggle('done', N.rowDone(s, r, rc));
      el.classList.toggle('cur', r === cur.r);
    });
    colEls.forEach((el, c) => {
      el.classList.toggle('done', N.colDone(s, c, cc));
      el.classList.toggle('cur', c === cur.c);
    });
  }

  // ----- Painting -----
  function startPaint(r: number, c: number, kind: 'tap' | 'alt') {
    if (session.won) return;
    clearHint();
    const i = r * size + c;
    const want = kind === 'alt' || crossMode ? N.CROSS : N.FILL;
    const value = session.state.cell[i] === want ? N.BLANK : want;
    paint = { value, cells: [i], axis: null, r0: r, c0: c };
    cur = { r, c };
    refreshAll();
  }

  function enterPaint(r: number, c: number) {
    if (!paint) return;
    // Lock to the first direction dragged so a line stays straight.
    if (!paint.axis) paint.axis = r === paint.r0 ? 'r' : c === paint.c0 ? 'c' : Math.abs(r - paint.r0) > Math.abs(c - paint.c0) ? 'c' : 'r';
    const rr = paint.axis === 'r' ? paint.r0 : r;
    const cc = paint.axis === 'c' ? paint.c0 : c;
    const lo = paint.axis === 'r' ? Math.min(paint.c0, cc) : Math.min(paint.r0, rr);
    const hi = paint.axis === 'r' ? Math.max(paint.c0, cc) : Math.max(paint.r0, rr);
    paint.cells = [];
    for (let k = lo; k <= hi; k++) paint.cells.push(paint.axis === 'r' ? paint.r0 * size + k : k * size + paint.c0);
    cur = { r: rr, c: cc };
    refreshAll();
  }

  function endPaint() {
    if (!paint) return;
    const p = paint;
    paint = null;
    // Never paint over the other mark when dragging (a fill drag skips crosses and vice versa).
    const s = session.state;
    const cells = p.cells.filter((i, k) => k === 0 || p.value === N.BLANK ? s.cell[i] !== N.BLANK || k === 0 : s.cell[i] === N.BLANK);
    let next = N.setCells(s, cells, p.value);
    if (!next) { refreshAll(); return; }
    if (settings().nonogramAutoCross) next = N.autoCross(next);
    const doneBefore = countDone(s);
    session.commit(next);
    if (!session.won) {
      if (countDone(next) > doneBefore) sfx.chime();
      else sfx.tap();
    }
  }

  function countDone(s: N.NState): number {
    const rc = N.rowClues(s), cc = N.colClues(s);
    let n = 0;
    for (let r = 0; r < size; r++) if (N.rowDone(s, r, rc)) n++;
    for (let c = 0; c < size; c++) if (N.colDone(s, c, cc)) n++;
    return n;
  }

  function undo() {
    clearHint();
    if (session.undo()) sfx.tap();
  }

  function clearHint() {
    clearTimeout(hintTimer);
    if (hintIdx >= 0) { hintIdx = -1; refreshAll(); }
  }

  function showHint() {
    if (session.won) return;
    const hh = N.hint(session.state);
    if (!hh) return;
    clearHint();
    const next = N.setCells(session.state, [hh.index], hh.value);
    hintIdx = hh.index;
    cur = { r: Math.floor(hh.index / size), c: hh.index % size };
    shell.setMessage(hh.wrong ? 'Hint: that square was wrong, so it has been fixed.' : 'Hint: this square must be filled.');
    if (next) session.commit(next);
    else refreshAll();
    hintTimer = window.setTimeout(clearHint, 3000);
  }

  const stopFit = fitBoard(shell.boardWrap, board, () => ({ w: content.offsetWidth || 400, h: content.offsetHeight || 400, pad: phone ? 12 : 28, maxScale: phone ? 1.5 : 1.25, valign: 'center', bottom: phone ? 0 : 30 }));
  // Clue sizes are only known after the first render.
  requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  const ro = new ResizeObserver(() => window.dispatchEvent(new Event('resize')));
  ro.observe(content);

  devHook('nono', { session });
  return () => {
    clearTimeout(hintTimer);
    ro.disconnect();
    stopFit();
    frame.destroy();
  };
};
