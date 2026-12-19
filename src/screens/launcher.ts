// The launcher: daily challenge banner, one tile per game, Stats tile, Themes and Settings.
import { atom, deco, kidney, starburst, twinkle, C } from '../ui/motifs';
import { icon } from '../ui/icons';
import { esc, h } from '../ui/dom';
import { GAMES, gameInfo, type GameId } from '../core/catalog';
import { dailyFor, dailyStreak } from '../core/daily';
import { dailyRecord } from '../core/stats';
import { load } from '../core/storage';
import { TILE_ICONS, tintHtml } from './tile-icons';
import { formatTime } from '../core/dates';
import { pref } from '../core/settings';
import { LAYOUTS, isLayoutId, layoutName } from '../games/mahjong/mahjong-layouts';

export interface LauncherNav {
  play: (id: GameId) => void;
  daily: () => void;
  stats: () => void;
  settings: () => void;
  themes: () => void;
}

const subtitle = (size: number) =>
  `<div class="ap-sub" style="font-size:${size}px">Cards ${twinkle(size - 3, C.tomato)} Tiles ${twinkle(size - 3, C.mustard)} Logic</div>`;

function inProgress(id: GameId): boolean {
  // Minesweeper keeps a separate phone board ("-p") and Mahjong one game per layout, so check every slot.
  const suffixes = ['', '-p', ...LAYOUTS.map((l) => `-${l.id}`)];
  return suffixes.map((x) => `game:${id}${x}`).some((k) => !!load<{ started?: boolean } | null>(k, null)?.started);
}

/** The Mahjong daily uses the layout the player last chose. */
function mahjongDailyLabel(): string {
  const v = pref('mahjong.layout', 'turtle');
  return `Mahjong, ${layoutName(isLayoutId(v) ? v : 'turtle')} layout`;
}

export function mountLauncher(host: HTMLElement, phone: boolean, nav: LauncherNav): () => void {
  const root = h('div', { class: `launcher ${phone ? 'phone' : 'desktop'}` });
  const today = dailyFor();
  const rec = dailyRecord(today.date);
  const info = gameInfo(today.game);
  const streak = dailyStreak();

  // Background shapes: full strength on cream (rule 2), clear of the tiles and text (rule 4).
  root.innerHTML = phone
    ? `<div class="deco-layer">${deco(twinkle(16, 'rgba(217,81,44,0.55)'), { right: 70, top: 14 })}${deco(atom(26, C.mustard, C.teal, C.tomato), { right: 66, top: 56 })}</div>`
    : `<div class="deco-layer">${deco(starburst(170, 'rgba(46,140,134,0.22)', 'rgba(46,140,134,0.22)', 'rgba(217,81,44,0.5)'), { right: -60, top: -90 })}` +
      `${deco(atom(48, C.teal, C.tomato, C.mustard), { left: '47%', top: 46 })}${deco(atom(28, C.mustard, C.teal, C.tomato), { left: '53%', top: 98 })}` +
      `${deco(twinkle(22, 'rgba(217,81,44,0.55)'), { left: '52%', top: 10 })}${deco(twinkle(18, 'rgba(46,140,134,0.5)'), { left: 20, top: 250 })}` +
      `${deco(twinkle(16, 'rgba(224,165,38,0.8)'), { right: 14, top: 420 })}</div>`;

  const inner = h('div', { class: 'launcher-inner' });
  // Header
  const head = h('header', { class: 'l-head' });
  head.innerHTML = `<div class="l-brand">${atom(phone ? 44 : 64)}<div><h1>Atomic Parlor</h1>${subtitle(phone ? 10 : 13)}</div></div>`;
  const hb = h('div', { class: 'l-head-btns' });
  if (phone) {
    const b = h('button', { type: 'button', class: 'l-round', 'aria-label': 'Settings' }, icon('settings', 22, C.paper));
    b.addEventListener('click', nav.settings);
    hb.appendChild(b);
  } else {
    const t = h('button', { type: 'button', class: 'btn btn-primary' }, 'Themes');
    t.addEventListener('click', nav.themes);
    const s = h('button', { type: 'button', class: 'btn btn-primary' }, 'Settings');
    s.addEventListener('click', nav.settings);
    hb.append(t, s);
  }
  head.appendChild(hb);
  inner.appendChild(head);

  // Daily challenge banner — the one bold moment on this screen.
  const banner = h('section', { class: 'l-banner', 'aria-label': 'Daily challenge' });
  const dailyLabel = today.game === 'mahjong' ? mahjongDailyLabel() : info.dailyLabel;
  const label = phone ? dailyLabel.replace(', ', ' · ').replace(' layout', '') : dailyLabel;
  const solvedLine = rec?.solved
    ? `Solved in ${formatTime(rec.seconds ?? 0)}. Daily streak: ${streak} ${streak === 1 ? 'day' : 'days'}.`
    : streak > 0 ? `Daily streak: ${streak} ${streak === 1 ? 'day' : 'days'}. Keep it going!` : 'A new puzzle in a different game every day.';
  banner.innerHTML =
    `<div class="deco-layer">${phone
      ? deco(kidney(130, C.tomato), { right: -24, top: -30 }) + deco(starburst(110, C.mustard, C.mustard, C.paper), { right: 70, top: -40 })
      : deco(kidney(250, C.tomato), { right: -40, top: -26 }) + deco(starburst(140, C.mustard, C.mustard, C.paper), { right: 230, top: -20 })}</div>` +
    `<div class="l-banner-text"><div class="kick">Daily challenge${rec?.solved ? ' · solved' : ''}</div><div class="big">${phone ? '' : 'Today: '}${esc(label)}</div>${phone ? '' : `<div class="small">${esc(solvedLine)}</div>`}</div>`;
  const play = h('button', { type: 'button', class: 'btn btn-primary l-play' }, phone ? (rec?.solved ? 'Replay' : 'Play') : rec?.solved ? 'Play it again' : 'Play today&#39;s puzzle');
  play.addEventListener('click', nav.daily);
  banner.appendChild(play);
  inner.appendChild(banner);

  // Tiles
  const grid = h('nav', { class: 'l-grid', 'aria-label': 'Games' });
  const tile = (id: GameId | 'stats', name: string, group: string, onClick: () => void, progress = false) => {
    const a = h('button', { type: 'button', class: 'l-tile' });
    a.innerHTML =
      `<div class="l-icon">${phone ? '' : `<div class="l-tint" aria-hidden="true">${tintHtml(id, 112)}</div>`}<div class="l-art" aria-hidden="true">${TILE_ICONS[id]}</div></div>` +
      `<div class="l-names"><div class="l-name">${esc(name)}</div><div class="l-group">${esc(group)}</div></div>` +
      (progress ? `<div class="l-badge">In progress</div>` : '');
    a.addEventListener('click', onClick);
    grid.appendChild(a);
  };
  for (const g of GAMES) tile(g.id, g.name, g.group, () => nav.play(g.id), inProgress(g.id));
  tile('stats', 'Stats and streaks', 'All games', nav.stats);
  inner.appendChild(grid);

  if (phone) {
    const foot = h('div', { class: 'l-foot' });
    const t = h('button', { type: 'button', class: 'btn' }, `${icon('palette')}Themes`);
    t.addEventListener('click', nav.themes);
    foot.appendChild(t);
    inner.appendChild(foot);
  }

  root.appendChild(inner);
  host.appendChild(root);
  return () => root.remove();
}
