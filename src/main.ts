import './styles.css';
import './games/cards/cards.css';
import './screens/launcher.css';
import './screens/pages.css';
import './games/grid/grid.css';
import './games/mahjong/mahjong.css';
import { mountLauncher } from './screens/launcher';
import { mountStats, mountSettings, mountThemes } from './screens/pages';
import { GAME_LOADERS } from './games';
import { GAMES, type GameId } from './core/catalog';
import { dailyFor } from './core/daily';
import { applyMotion, onSettings } from './core/settings';
import { registerSW } from 'virtual:pwa-register';
import { isCompact } from './ui/shell';

const app = document.getElementById('app')!;
let cleanup: (() => void) | null = null;
let renderToken = 0;
let depth = 0; // screens opened from inside the app, so Back can use history

/** Phone layout: a narrow screen held upright. A phone held sideways gets the side-rail layout instead. */
export function isPhone(): boolean {
  return window.innerWidth < 760 && !isCompact();
}

function go(hash: string) {
  depth++;
  location.hash = hash;
}

function back() {
  if (depth > 0) {
    depth--;
    history.back();
  } else {
    location.replace('#/');
  }
}

async function render() {
  const token = ++renderToken;
  const phone = isPhone();
  document.documentElement.classList.toggle('is-phone', phone);
  cleanup?.();
  cleanup = null;
  app.innerHTML = '';
  const route = location.hash.replace(/^#\/?/, '');
  const [page, arg] = route.split('/');

  if (page === 'play' && GAMES.some((g) => g.id === arg)) {
    await mountGame(arg as GameId, phone, token, false);
  } else if (page === 'daily') {
    await mountGame(dailyFor().game, phone, token, true);
  } else if (page === 'stats') {
    cleanup = mountStats(app, phone, back);
  } else if (page === 'settings') {
    cleanup = mountSettings(app, phone, back, () => go('#/themes'));
  } else if (page === 'themes') {
    cleanup = mountThemes(app, phone, back);
  } else {
    document.title = 'Atomic Parlor';
    cleanup = mountLauncher(app, phone, {
      play: (id) => go(`#/play/${id}`),
      daily: () => go('#/daily'),
      stats: () => go('#/stats'),
      settings: () => go('#/settings'),
      themes: () => go('#/themes'),
    });
  }
}

async function mountGame(id: GameId, phone: boolean, token: number, daily: boolean) {
  const mount = await GAME_LOADERS[id]();
  if (token !== renderToken) return;
  const info = GAMES.find((g) => g.id === id)!;
  document.title = `${info.name} · Atomic Parlor`;
  const d = daily ? dailyFor() : undefined;
  const host = document.createElement('div');
  host.style.height = '100%';
  app.appendChild(host);
  const stop = mount(host, {
    phone,
    daily: d,
    exit: back,
    playRegular: () => location.replace(`#/play/${id}`),
    reload: () => void render(),
  });
  cleanup = () => { stop(); host.remove(); };
}

// Redraw when the phone is turned (games keep their place: they save on every move).
const layoutKey = () => `${isPhone()}${isCompact()}`;
let lastLayout = layoutKey();
window.addEventListener('resize', () => {
  const k = layoutKey();
  if (k !== lastLayout) {
    lastLayout = k;
    void render();
  }
});
window.addEventListener('hashchange', () => void render());
onSettings(() => applyMotion());
applyMotion();
void render();

// The Android app carries its files inside it, so it needs no offline helper; it handles the phone's Back button instead.
const native = !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
if (native) {
  document.documentElement.classList.add('is-app');
  void import('@capacitor/app').then(({ App }) => {
    void App.addListener('backButton', () => {
      // Close an open menu or sheet first (they close on Escape), then go back a screen, then leave the app.
      if (document.querySelector('.overlay')) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      } else if (location.hash.replace(/^#\/?/, '') !== '') {
        back();
      } else {
        void App.exitApp();
      }
    });
  });
} else if (import.meta.env.PROD) {
  registerSW({ immediate: true });
}
