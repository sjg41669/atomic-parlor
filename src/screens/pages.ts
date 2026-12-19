// Stats, Settings and Themes. Not in the design canvas, so built from the same parts:
// cream page, paper panels with charcoal borders, Righteous headings, one bold shape per page.
import { h, esc, confirmSheet, toast } from '../ui/dom';
import { icon } from '../ui/icons';
import { atom, deco, kidney, starburst, twinkle, C } from '../ui/motifs';
import { GAMES, type GameId } from '../core/catalog';
import { gameStats, allDaily, resetStats } from '../core/stats';
import { dailyStreak, bestDailyStreak, dailyFor } from '../core/daily';
import { addDays, formatTime, todayKey } from '../core/dates';
import { settings, updateSettings, type CardBack, type MotionPref } from '../core/settings';
import { clearAll } from '../core/storage';
import { sfx } from '../core/sound';
import { backHtml, backColour, faceHtml } from '../games/cards/render';
import { TILE_ICONS } from './tile-icons';

type Mount = (host: HTMLElement, phone: boolean, back: () => void, extra?: () => void) => () => void;

function page(host: HTMLElement, phone: boolean, title: string, back: () => void, decoHtml: string): { root: HTMLElement; body: HTMLElement } {
  const root = h('div', { class: `ap-page ${phone ? 'phone' : 'desktop'}` });
  root.innerHTML = `<div class="deco-layer" aria-hidden="true">${decoHtml}</div>`;
  const inner = h('div', { class: 'ap-page-inner' });
  const head = h('header', { class: 'ap-page-head' });
  const b = h('button', { type: 'button', class: phone ? 'icon-btn' : 'btn', 'aria-label': 'Back to games' }, phone ? icon('back', 24) : `${icon('back', 18)}Games`);
  b.addEventListener('click', back);
  head.append(b, h('h1', {}, `${atom(phone ? 30 : 40)}<span>${esc(title)}</span>`));
  inner.appendChild(head);
  const body = h('div', { class: 'ap-page-body' });
  inner.appendChild(body);
  root.appendChild(inner);
  host.appendChild(root);
  return { root, body };
}

function panel(title: string, sub?: string): HTMLElement {
  const p = h('section', { class: 'ap-panel' });
  p.appendChild(h('h2', {}, esc(title)));
  if (sub) p.appendChild(h('p', { class: 'ap-sub-text' }, esc(sub)));
  return p;
}

// ---------- Stats ----------

const VARIANT_NAMES: Record<string, string> = {
  draw1: 'Draw 1', draw3: 'Draw 3', suits1: '1 suit', suits2: '2 suits', suits4: '4 suits', daily: 'Daily',
  easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert', 'easy-p': 'Easy (phone)', 'medium-p': 'Medium (phone)', 'hard-p': 'Hard (phone)',
  pack: '10 × 10', small: '5 × 5', large: '15 × 15', turtle: 'Turtle', standard: 'Standard',
  totem: 'Totem', lantern: 'Lantern', towers: 'Twin Towers', bridge: 'Bridge', pyramids: 'Twin Pyramids',
};
const vName = (v: string) => VARIANT_NAMES[v] ?? v.replace(/^./, (c) => c.toUpperCase());

export const mountStats: Mount = (host, phone, back) => {
  const { root, body } = page(host, phone, 'Stats', back,
    phone ? deco(twinkle(16, 'rgba(217,81,44,0.55)'), { right: 24, top: 22 })
      : deco(starburst(160, 'rgba(46,140,134,0.2)', 'rgba(46,140,134,0.2)', 'rgba(217,81,44,0.45)'), { right: -50, top: -70 }) +
        deco(twinkle(20, 'rgba(224,165,38,0.8)'), { left: 30, top: 300 }));

  const render = () => {
    body.innerHTML = '';
    // Daily summary with a four-week strip.
    const d = panel('Daily challenge');
    const days = allDaily();
    const solvedCount = Object.values(days).filter((r) => r.solved).length;
    const nums = h('div', { class: 'ap-nums' });
    for (const [label, val] of [['Current streak', dailyStreak()], ['Best streak', bestDailyStreak()], ['Dailies solved', solvedCount]] as [string, number][]) {
      nums.appendChild(h('div', { class: 'stat' }, `<span class="label">${label}</span><span class="val">${val}</span>`));
    }
    d.appendChild(nums);
    const strip = h('div', { class: 'ap-strip', role: 'list', 'aria-label': 'Last four weeks' });
    const today = todayKey();
    // Today first (top left), then back through the last four weeks in reading order.
    for (let k = 0; k < 28; k++) {
      const date = addDays(today, -k);
      const r = days[date];
      const game = dailyFor(date).game;
      const cls = r?.solved ? 'won' : date === today ? 'today' : 'miss';
      const name = GAMES.find((g) => g.id === (r?.game ?? game))?.name ?? '';
      const label = `${date}: ${r?.solved ? `solved (${name}${r.seconds ? `, ${formatTime(r.seconds)}` : ''})` : date === today ? 'today' : 'not solved'}`;
      strip.appendChild(h('span', { class: `ap-day ${cls}`, role: 'listitem', title: label, 'aria-label': label }));
    }
    d.appendChild(strip);
    d.appendChild(h('p', { class: 'ap-sub-text' }, 'Each square is one day, starting with today at the top left. Solve the daily to keep the streak going; missing a day starts it again.'));
    body.appendChild(d);

    // One card per game.
    const grid = h('div', { class: 'ap-stat-grid' });
    for (const g of GAMES) {
      const s = gameStats(g.id);
      const card = h('section', { class: 'ap-panel ap-game' });
      const head = h('div', { class: 'ap-game-head' }, `<div class="ap-game-icon">${TILE_ICONS[g.id]}</div><div><h2>${esc(g.name)}</h2><div class="l-group">${g.group}</div></div>`);
      card.appendChild(head);
      const pct = s.played ? Math.round((s.won / s.played) * 100) : 0;
      const nums2 = h('div', { class: 'ap-nums small' });
      for (const [label, val] of [['Played', s.played], ['Won', s.won], ['Win rate', s.played ? `${pct}%` : '–'], ['Streak', s.streak], ['Best streak', s.bestStreak]] as [string, string | number][]) {
        nums2.appendChild(h('div', { class: 'stat' }, `<span class="label">${label}</span><span class="val">${val}</span>`));
      }
      card.appendChild(nums2);
      const bests = Object.entries(s.bestTimes);
      if (bests.length) {
        const list = h('ul', { class: 'ap-bests' });
        for (const [v, secs] of bests.sort()) {
          const score = s.bestScores[v];
          list.appendChild(h('li', {}, `<span>${esc(vName(v))}</span><span>Best time <b>${formatTime(secs)}</b>${score !== undefined ? ` · Best score <b>${score}</b>` : ''}</span>`));
        }
        card.appendChild(list);
      } else {
        card.appendChild(h('p', { class: 'ap-sub-text' }, s.played ? 'No wins yet. Best times appear here.' : 'Not played yet.'));
      }
      grid.appendChild(card);
    }
    body.appendChild(grid);

    const reset = h('button', { type: 'button', class: 'btn btn-cream ap-reset' }, `${icon('restart', 18)}Reset all stats`);
    reset.addEventListener('click', () => confirmSheet('Reset all stats? This clears wins, streaks and best times for every game. It cannot be undone.', 'Reset stats', () => {
      resetStats();
      render();
      toast('Stats reset');
    }));
    body.appendChild(reset);
  };
  render();
  return () => root.remove();
};

// ---------- Settings ----------

function toggleRow(label: string, hint: string, value: boolean, onChange: (v: boolean) => void): HTMLElement {
  const id = `t-${Math.random().toString(36).slice(2, 8)}`;
  const row = h('label', { class: 'ap-row', for: id });
  row.innerHTML = `<span class="ap-row-text"><span class="ap-row-label">${esc(label)}</span>${hint ? `<span class="ap-row-hint">${esc(hint)}</span>` : ''}</span>`;
  const input = h('input', { type: 'checkbox', id, class: 'ap-switch', role: 'switch' }) as HTMLInputElement;
  input.checked = value;
  input.addEventListener('change', () => { onChange(input.checked); sfx.tap(); });
  row.appendChild(input);
  return row;
}

function segRow(label: string, options: { value: string; label: string }[], value: string, onChange: (v: string) => void): HTMLElement {
  const row = h('div', { class: 'ap-row' });
  row.innerHTML = `<span class="ap-row-text"><span class="ap-row-label">${esc(label)}</span></span>`;
  const seg = h('div', { class: 'ap-seg', role: 'radiogroup', 'aria-label': label });
  for (const o of options) {
    const b = h('button', { type: 'button', role: 'radio', 'aria-checked': String(o.value === value), class: o.value === value ? 'on' : '' }, esc(o.label));
    b.addEventListener('click', () => {
      seg.querySelectorAll('button').forEach((x) => { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); });
      b.classList.add('on');
      b.setAttribute('aria-checked', 'true');
      onChange(o.value);
    });
    seg.appendChild(b);
  }
  row.appendChild(seg);
  return row;
}

export const mountSettings: Mount = (host, phone, back, openThemes) => {
  const { root, body } = page(host, phone, 'Settings', back,
    phone ? deco(twinkle(16, 'rgba(46,140,134,0.6)'), { right: 24, top: 22 })
      : deco(kidney(260, 'rgba(217,81,44,0.16)'), { right: -80, top: -40 }) + deco(twinkle(20, 'rgba(224,165,38,0.8)'), { left: 26, top: 420 }));
  const s = settings();
  const cols = h('div', { class: 'ap-cols' });
  const left = h('div', { class: 'ap-col' });
  const right = h('div', { class: 'ap-col' });

  // Daily challenge games
  const daily = panel('Daily challenge', 'Choose which games can come up as the daily. Untick any you don’t play. At least one stays on.');
  const checks = h('div', { class: 'ap-checks' });
  const enabled = new Set<GameId>(s.dailyGames);
  const boxes: HTMLInputElement[] = [];
  for (const g of GAMES) {
    const id = `d-${g.id}`;
    const lab = h('label', { class: 'ap-check', for: id });
    const box = h('input', { type: 'checkbox', id }) as HTMLInputElement;
    box.checked = enabled.has(g.id);
    box.addEventListener('change', () => {
      if (box.checked) enabled.add(g.id); else enabled.delete(g.id);
      if (!enabled.size) { box.checked = true; enabled.add(g.id); toast('Keep at least one game in the daily'); return; }
      updateSettings({ dailyGames: GAMES.map((x) => x.id).filter((x) => enabled.has(x)) });
      sfx.tap();
    });
    boxes.push(box);
    lab.append(box, h('span', {}, esc(g.name)));
    checks.appendChild(lab);
  }
  daily.appendChild(checks);
  left.appendChild(daily);

  // Sound and motion
  const sm = panel('Sound and motion');
  sm.appendChild(toggleRow('Sound effects', 'Soft chimes when you move, match and win.', s.sound, (v) => updateSettings({ sound: v })));
  const volRow = h('label', { class: 'ap-row', for: 'vol' });
  volRow.innerHTML = `<span class="ap-row-text"><span class="ap-row-label">Volume</span></span>`;
  const vol = h('input', { type: 'range', id: 'vol', min: '0', max: '100', step: '5', class: 'ap-range' }) as HTMLInputElement;
  vol.value = String(Math.round(s.volume * 100));
  vol.addEventListener('change', () => { updateSettings({ volume: Number(vol.value) / 100 }); sfx.chime(); });
  volRow.appendChild(vol);
  sm.appendChild(volRow);
  sm.appendChild(segRow('Animation', [{ value: 'system', label: 'Match device' }, { value: 'reduce', label: 'Less' }, { value: 'full', label: 'Full' }], s.motion, (v) => updateSettings({ motion: v as MotionPref })));
  left.appendChild(sm);

  // Game options
  const go = panel('Game options');
  go.appendChild(h('h3', {}, 'Cards'));
  go.appendChild(toggleRow('Tap to move', 'Tap a card to send it to the best spot. Dragging always works.', s.tapToMove, (v) => updateSettings({ tapToMove: v })));
  go.appendChild(toggleRow('Winnable Klondike deals', 'Draw 1 deals are checked so a win is always possible. The daily is always winnable.', s.klondikeWinnable, (v) => updateSettings({ klondikeWinnable: v })));
  go.appendChild(h('h3', {}, 'Minesweeper'));
  go.appendChild(toggleRow('Long-press to flag', 'On touch screens, press and hold a square to flag it.', s.longPressFlag, (v) => updateSettings({ longPressFlag: v })));
  go.appendChild(h('h3', {}, 'Sudoku'));
  go.appendChild(toggleRow('Three-mistake limit', 'The game ends after three wrong numbers. Off: mistakes are just counted.', s.sudokuMistakeLimit, (v) => updateSettings({ sudokuMistakeLimit: v })));
  go.appendChild(toggleRow('Tidy notes automatically', 'Placing a number removes it from notes in the same row, column and box.', s.sudokuAutoNotes, (v) => updateSettings({ sudokuAutoNotes: v })));
  go.appendChild(h('h3', {}, 'Nonograms'));
  go.appendChild(toggleRow('Cross out finished lines', 'When a row or column matches its clue, cross out its empty squares.', s.nonogramAutoCross, (v) => updateSettings({ nonogramAutoCross: v })));
  right.appendChild(go);

  // Look and data
  const look = panel('Look');
  const tb = h('button', { type: 'button', class: 'btn btn-cream' }, `${icon('palette', 18)}Themes and card backs`);
  tb.addEventListener('click', () => openThemes?.());
  look.appendChild(tb);
  right.appendChild(look);

  const data = panel('Your data', 'Everything is saved on this device only. There are no accounts and nothing is sent anywhere.');
  const wipe = h('button', { type: 'button', class: 'btn btn-cream' }, `${icon('restart', 18)}Erase everything`);
  wipe.addEventListener('click', () => confirmSheet('Erase all games in progress, stats and settings on this device? This cannot be undone.', 'Erase everything', () => {
    clearAll();
    location.replace('#/');
    location.reload();
  }));
  data.appendChild(wipe);
  data.appendChild(h('p', { class: 'ap-sub-text' }, `Atomic Parlor · version ${__APP_VERSION__} · works offline once loaded.`));
  right.appendChild(data);

  cols.append(left, right);
  body.appendChild(cols);
  return () => root.remove();
};

// ---------- Themes ----------

const BACKS: { id: CardBack; name: string; note: string }[] = [
  { id: 'atomic', name: 'Atomic teal', note: 'Mustard starburst on teal. The original.' },
  { id: 'tomato', name: 'Tomato atom', note: 'Cream atom on tomato red.' },
  { id: 'mustard', name: 'Mustard burst', note: 'Charcoal starburst on mustard.' },
];

export const mountThemes: Mount = (host, phone, back) => {
  const { root, body } = page(host, phone, 'Themes', back,
    phone ? deco(twinkle(16, 'rgba(224,165,38,0.8)'), { right: 24, top: 22 })
      : deco(starburst(150, 'rgba(224,165,38,0.35)', 'rgba(224,165,38,0.35)', 'rgba(46,140,134,0.5)'), { right: -40, top: -60 }));
  const p = panel('Card backs', 'Used in Klondike, Spider and FreeCell.');
  const opts = h('div', { class: 'ap-backs', role: 'radiogroup', 'aria-label': 'Card back' });
  const render = () => {
    opts.innerHTML = '';
    const cur = settings().cardBack;
    for (const b of BACKS) {
      const btn = h('button', { type: 'button', role: 'radio', 'aria-checked': String(b.id === cur), class: `ap-back${b.id === cur ? ' on' : ''}` });
      btn.innerHTML = `<span class="ap-back-cards">` +
        `<span class="card down" style="--card-back:${backColour(b.id)}">${backHtml(b.id)}</span>` +
        `<span class="card face">${faceHtml({ id: 0, suit: 'H', rank: 12, up: true }, false)}</span></span>` +
        `<span class="ap-back-name">${esc(b.name)}${b.id === cur ? ` ${icon('check', 18)}` : ''}</span><span class="ap-row-hint">${esc(b.note)}</span>`;
      btn.addEventListener('click', () => { updateSettings({ cardBack: b.id }); sfx.tap(); render(); });
      opts.appendChild(btn);
    }
  };
  render();
  p.appendChild(opts);
  body.appendChild(p);
  const more = panel('Table and colours', 'Atomic Parlor uses one palette everywhere: cream, teal, tomato, mustard and charcoal. More table themes may come later.');
  more.appendChild(h('div', { class: 'ap-swatches' }, [C.cream, C.teal, C.deepTeal, C.tomato, C.mustard, C.charcoal].map((c) => `<span style="background:${c}"></span>`).join('')));
  body.appendChild(more);
  return () => root.remove();
};
