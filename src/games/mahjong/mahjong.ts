import { createFrame } from '../frame';
import * as M from './mahjong-rules';
import { LAYOUTS, isLayoutId, type LayoutId } from './mahjong-layouts';
import { fitBoard } from '../../ui/shell';
import { sfx } from '../../core/sound';
import { formatTime } from '../../core/dates';
import { atom, starburst, twinkle, C } from '../../ui/motifs';
import { h, openSheet } from '../../ui/dom';
import { icon } from '../../ui/icons';
import { devHook } from '../../core/dev';
import { pref, setPref } from '../../core/settings';
import type { MountGame } from '../types';

const TW = 58, TH = 78; // step between tiles; tiles are the same size, so a row's tiles touch
const LX = -5, LY = -7; // shift per layer, so stacks read as raised
const PAD = 18;

/** The layout the player last chose (Turtle until they pick another). */
export function chosenLayout(): LayoutId {
  const v = pref('mahjong.layout', 'turtle');
  return isLayoutId(v) ? v : 'turtle';
}

const DOT_COLOURS = [C.teal, C.tomato];
const FLOWER_CENTRES = [C.tomato, C.teal, C.charcoal, C.deepTeal];
const SEASON_COLOURS = [C.teal, C.tomato, C.mustard, C.deepTeal];
const NAMES: Record<string, string> = { wN: 'North wind', wE: 'East wind', wS: 'South wind', wW: 'West wind', rd: 'Red dragon', gd: 'Green dragon', wd: 'White dragon' };

export function faceName(f: string): string {
  if (NAMES[f]) return NAMES[f];
  const n = f.slice(1);
  return f[0] === 'd' ? `${n} of dots` : f[0] === 'b' ? `${n} of bamboo` : f[0] === 'n' ? `${n} of numbers` : f[0] === 'f' ? `Flower ${n}` : `Season ${n}`;
}

export function faceHtml(f: string): string {
  const kind = f[0], n = Number(f.slice(1));
  if (kind === 'd' && n) {
    const size = n <= 4 ? 13 : n <= 6 ? 11 : 9;
    const gap = n <= 4 ? 5 : 4;
    const perRow = n === 1 ? 1 : n <= 4 ? 2 : n <= 6 ? 2 : 3;
    const width = perRow * size + (perRow - 1) * gap;
    const dots = Array.from({ length: n }, (_, k) => `<i style="width:${n === 1 ? 22 : size}px;height:${n === 1 ? 22 : size}px;background:${n === 1 ? C.tomato : DOT_COLOURS[k % 2]}"></i>`).join('');
    return `<div class="mj-dots" style="gap:${gap}px;width:${n === 1 ? 22 : width}px">${dots}</div>`;
  }
  if (kind === 'b' && n) {
    const tall = n <= 3 ? 30 : n <= 6 ? 22 : 15;
    const perRow = n <= 3 ? n : n === 4 ? 2 : 3;
    const width = perRow * 7 + (perRow - 1) * 4;
    const bars = Array.from({ length: n }, (_, k) => `<i style="height:${tall}px;${n === 1 || (n === 5 && k === 4) || (n === 9 && k === 4) ? `background:${C.tomato}` : ''}"></i>`).join('');
    return `<div class="mj-bams" style="width:${width}px">${bars}</div>`;
  }
  if (kind === 'n' && n) return `<div class="mj-num">${n}<b></b></div>`;
  if (f === 'rd') return '<div class="mj-han">中</div>';
  if (f === 'gd') return atom(40, C.teal, C.teal, C.mustard);
  if (f === 'wd') return '<div class="mj-frame"></div>';
  if (kind === 'w') return `<div class="mj-wind">${f[1]}</div>`;
  if (kind === 'f') return starburst(40, C.mustard, C.mustard, FLOWER_CENTRES[n - 1]);
  if (kind === 's') return twinkle(36, SEASON_COLOURS[n - 1]);
  return '';
}

export const mountMahjong: MountGame = (host, ctx) => {
  const phone = ctx.phone;
  const layoutId = chosenLayout();
  const L = M.getLayout(layoutId);
  const info = LAYOUTS.find((l) => l.id === layoutId)!;
  const BOARD_W = L.cols * TW + PAD * 2;
  const BOARD_H = L.rows * TH + PAD * 2;
  // Zoom helps only the wide boards on a phone held upright.
  const canZoom = phone && L.cols > 9;
  const choose = (id: LayoutId) => () => { setPref('mahjong.layout', id); ctx.reload(); };
  const dim = pref<number>('mahjong.dim', 0) === 1;
  const setDim = (on: boolean) => () => { setPref('mahjong.dim', on ? 1 : 0); ctx.reload(); };
  let sel = -1;
  let hintPair: [number, number] | null = null;
  let hintTimer = 0;
  let stuckShown = false;

  const frame = createFrame<M.MState>(host, ctx, {
    game: 'mahjong',
    title: 'Mahjong',
    chip: info.name,
    kicker: `Mahjong · ${info.name}`,
    variant: layoutId,
    // Each layout keeps its own game in progress, so switching back picks up where you left off.
    slotSuffix: layoutId === 'turtle' ? '' : `-${layoutId}`,
    variants: [{ heading: 'Layout', options: LAYOUTS.map((l) => ({
      label: `${l.name} · ${l.note}`, active: l.id === layoutId, keep: true, apply: choose(l.id),
    })) }, { heading: 'Blocked tiles', options: [
      { label: 'Look like the others', active: !dim, keep: true, apply: setDim(false) },
      { label: 'Dimmed (easier)', active: dim, keep: true, apply: setDim(true) },
    ] }],
    statDefs: [{ key: 'left', label: 'Tiles left' }, { key: 'pairs', label: 'Open pairs' }, { key: 'time', label: 'Time' }],
    actions: ({ newGame }) => [
      { id: 'undo', label: 'Undo', icon: 'undo', onClick: () => undo() },
      { id: 'shuffle', label: 'Shuffle', icon: 'shuffle', onClick: () => doShuffle() },
      { id: 'hint', label: 'Hint', icon: 'hint', onClick: () => showHint() },
      ...(canZoom ? [{ id: 'zoom', label: 'Zoom', icon: 'zoom', desktop: false, onClick: () => setZoom(!zoomed) }] : []),
      { ...newGame, toolbar: false },
    ],
    create: (seed) => M.deal(L, seed),
    validate: (s) => Array.isArray(s?.face) && s.face.length === L.pos.length,
    isWon: M.isWon,
    stats: (s) => ({ left: String(M.tilesLeft(s)), pairs: String(M.openPairs(L, s).length) }),
    winStats: (s, secs) => [
      { label: 'Time', value: formatTime(secs) },
      { label: 'Shuffles', value: String(s.shuffles) },
    ],
    onState: (_s, why) => {
      if (why !== 'move') sel = -1;
      if (why === 'new' || why === 'load') build();
      else refresh();
      checkStuck();
    },
    keys: { undo: () => undo(), hint: () => showHint(), other: (e) => { if (e.key === 's' || e.key === 'S') { doShuffle(); return true; } return false; } },
  });
  const { shell, session } = frame;

  const board = h('div', { class: 'board' });
  const area = h('div', { class: 'mj-board', style: `width:${BOARD_W}px;height:${BOARD_H}px` });
  board.appendChild(area);
  shell.boardWrap.appendChild(board);
  let tiles: HTMLButtonElement[] = [];

  const baseZ = (p: M.Pos) => p.z * 2000 + p.y * 40 + p.x;

  function build() {
    area.innerHTML = '';
    tiles = L.pos.map((p, i) => {
      const t = h('button', { type: 'button', class: `mj-tile${p.z ? ' up' : ''}` }) as HTMLButtonElement;
      t.style.left = `${PAD + (p.x / 2) * TW + p.z * LX}px`;
      t.style.top = `${PAD + (p.y / 2) * TH + p.z * LY}px`;
      // Lower layers first; within a layer left-to-right and top-to-bottom, so each tile covers the side
      // of its left and upper neighbours and a side shows only where the space next to it is empty.
      t.style.zIndex = String(baseZ(p));
      t.addEventListener('click', () => press(i));
      area.appendChild(t);
      return t;
    });
    refresh();
  }

  function refresh() {
    const s = session.state;
    tiles.forEach((t, i) => {
      const gone = s.gone[i];
      t.classList.toggle('gone', gone);
      t.classList.toggle('sel', i === sel);
      const lit = i === sel || (!!hintPair && hintPair.includes(i));
      t.classList.toggle('hint', !!hintPair && hintPair.includes(i));
      // A selected or hinted tile comes to the front of its layer so its highlight ring shows all round.
      t.style.zIndex = String(baseZ(L.pos[i]) + (lit ? 1000 : 0));
      t.classList.toggle('dim', dim && !gone && !M.isFree(L, s, i));
      if (t.dataset.face !== s.face[i]) { t.dataset.face = s.face[i]; t.innerHTML = faceHtml(s.face[i]); }
      t.tabIndex = gone ? -1 : 0;
      t.setAttribute('aria-label', `${faceName(s.face[i])}${M.isFree(L, s, i) ? '' : ', blocked'}`);
      t.setAttribute('aria-pressed', String(i === sel));
    });
  }

  function press(i: number) {
    const s = session.state;
    if (session.won || s.gone[i]) return;
    clearHint();
    if (!M.isFree(L, s, i)) {
      sfx.bad();
      const t = tiles[i];
      t.classList.remove('blocked-shake');
      void t.offsetWidth;
      t.classList.add('blocked-shake');
      shell.setMessage('That tile is blocked. A tile is free when nothing sits on it and one long side is open.');
      return;
    }
    if (sel === i) { sel = -1; refresh(); return; }
    if (sel >= 0 && M.matches(s.face[sel], s.face[i])) {
      const n = M.remove(L, s, sel, i)!;
      sel = -1;
      session.commit(n);
      if (!session.won) sfx.good();
      return;
    }
    sel = i;
    sfx.tap();
    refresh();
  }

  function undo() {
    clearHint();
    sel = -1;
    stuckShown = false;
    if (session.undo()) sfx.tap();
  }

  function doShuffle() {
    if (session.won) return;
    clearHint();
    const n = M.reshuffle(L, session.state, Date.now());
    if (!n) { shell.setMessage('These tiles cannot be rearranged into a winnable board. Try Undo.'); return; }
    sel = -1;
    stuckShown = false;
    session.commit(n);
    build();
    sfx.flip();
    shell.setMessage('Tiles shuffled.');
  }

  function clearHint() {
    clearTimeout(hintTimer);
    if (hintPair) { hintPair = null; refresh(); }
  }

  function showHint() {
    if (session.won) return;
    const p = M.hint(L, session.state);
    clearHint();
    if (!p) { checkStuck(true); return; }
    hintPair = p;
    sel = -1;
    refresh();
    shell.setMessage(`Hint: match the two ${faceName(session.state.face[p[0]]).replace(/ \d$/, '').toLowerCase()} tiles.`);
    hintTimer = window.setTimeout(clearHint, 4000);
  }

  function checkStuck(force = false) {
    const s = session.state;
    if (session.won || M.isWon(s) || M.openPairs(L, s).length) return;
    if (stuckShown && !force) return;
    stuckShown = true;
    window.setTimeout(() => {
      openSheet('No more matches', [{ options: [
        { label: 'Shuffle the tiles', primary: true, icon: icon('shuffle'), onClick: () => doShuffle() },
        { label: 'Undo the last match', icon: icon('undo'), onClick: () => undo() },
        { label: 'New game', icon: icon('plus'), onClick: () => frame.newGame() },
      ] }]);
    }, 500);
  }

  const fit = () => fitBoard(shell.boardWrap, board, () => ({ w: BOARD_W, h: BOARD_H, pad: phone ? 4 : 16, maxScale: 1.1, valign: 'center', bottom: phone ? 0 : 24 }));
  let stopFit = fit();

  // Zoom (upright phone): the board at twice the size; slide it with a finger to reach the ends.
  let zoomed = false;
  const sizer = h('div', { class: 'mj-sizer' });
  function setZoom(on: boolean) {
    zoomed = on;
    setPref('mahjong.zoom', on ? 1 : 0);
    shell.setActive('zoom', on);
    const wrap = shell.boardWrap;
    stopFit();
    wrap.classList.toggle('mj-zoomed', on);
    if (!on) {
      sizer.remove();
      wrap.scrollTo(0, 0);
      stopFit = fit();
      return;
    }
    const W = wrap.clientWidth, H = wrap.clientHeight;
    const scale = Math.min((W - 8) / BOARD_W, (H - 8) / BOARD_H) * 2;
    const pad = 12;
    const w = BOARD_W * scale + pad * 2, hgt = BOARD_H * scale + pad * 2;
    sizer.style.width = `${w}px`;
    sizer.style.height = `${Math.max(hgt, H)}px`;
    wrap.appendChild(sizer);
    const top = Math.max(pad, (H - BOARD_H * scale) / 2);
    board.style.transform = `translate(${pad}px, ${top}px) scale(${scale})`;
    wrap.scrollLeft = (w - W) / 2;
    stopFit = () => {};
  }
  if (canZoom && pref('mahjong.zoom', 0)) requestAnimationFrame(() => setZoom(true));

  devHook('mj', { session });
  return () => {
    clearTimeout(hintTimer);
    stopFit();
    frame.destroy();
  };
};
