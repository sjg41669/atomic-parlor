// Every game screen is this shell with a different board inside.
import { atom, deco, kidney, starburst, tableDecor, twinkle, C } from './motifs';
import { icon } from './icons';
import { esc, h, openSheet, type SheetOption } from './dom';
import { formatTime } from '../core/dates';
import { sfx } from '../core/sound';
import { reducedMotion } from '../core/settings';
import { hasHowTo, showHowTo, showHowToOnce } from './howto';

export interface ShellAction {
  id: string;
  label: string;
  icon: string;
  primary?: boolean;
  /** Show in the phone toolbar (default true). Others go in the ⋯ menu. */
  toolbar?: boolean;
  /** Show in the desktop top bar (default true). */
  desktop?: boolean;
  onClick: () => void;
}

export interface ShellOptions {
  title: string;
  phone: boolean;
  /** Game id, for the How to play sheet. */
  game?: string;
  chip?: string;
  /** Options shown when the chip (desktop) or the ⋯ menu (phone) is opened. */
  variants?: { heading: string; options: SheetOption[] }[];
  stats: { key: string; label: string; value?: string }[];
  actions: ShellAction[];
  /** Extra controls placed in the phone toolbar before the actions (e.g. a segmented toggle). */
  onBack: () => void;
}

export interface Shell {
  root: HTMLElement;
  table: HTMLElement;
  boardWrap: HTMLElement;
  phone: boolean;
  setStat(key: string, value: string | number): void;
  setChip(text: string): void;
  setMessage(text: string): void;
  setDisabled(id: string, disabled: boolean): void;
  setActive(id: string, active: boolean): void;
  setLabel(id: string, label: string): void;
  showWin(opts: WinOptions): void;
  hideWin(): void;
  destroy(): void;
}

export interface WinOptions {
  kicker: string;
  title?: string;
  stats: { label: string; value: string }[];
  best?: string; // e.g. "New best time"
  streakText?: string;
  onPlayAgain: () => void;
  onBack: () => void;
  playAgainLabel?: string;
  /** Skip the fanfare (used for the Minesweeper loss panel). */
  quiet?: boolean;
  /** A third, secondary button (e.g. "Try this board again"). */
  extra?: { label: string; icon: string; onClick: () => void };
}

export function createShell(host: HTMLElement, o: ShellOptions): Shell {
  const root = h('div', { class: `shell ${o.phone ? 'phone' : 'desktop'}` });
  const buttons = new Map<string, HTMLButtonElement[]>();
  const reg = (id: string, b: HTMLButtonElement) => {
    const list = buttons.get(id) ?? [];
    list.push(b);
    buttons.set(id, list);
  };
  const statEls = new Map<string, HTMLElement>();
  let chipEl: HTMLElement | null = null;

  const openVariants = () => {
    if (!o.variants?.length) return;
    openSheet(o.title, o.variants);
  };

  const statsHtml = (cls: string) => {
    const wrap = h('div', { class: cls, 'aria-live': 'off' });
    for (const s of o.stats) {
      const st = h('div', { class: 'stat' }, `<div class="label">${esc(s.label)}</div><div class="val">${esc(s.value ?? '')}</div>`);
      statEls.set(s.key, st.querySelector('.val') as HTMLElement);
      wrap.appendChild(st);
    }
    return wrap;
  };

  if (!o.phone) {
    const bar = h('div', { class: 'topbar' });
    const left = h('div', { class: 'topbar-left' });
    const back = h('button', { type: 'button', class: 'btn' }, `${icon('back')}Games`);
    back.addEventListener('click', o.onBack);
    left.appendChild(back);
    left.appendChild(h('div', { class: 'title' }, `${atom(38)}<h1>${esc(o.title)}</h1>`));
    if (o.game && hasHowTo(o.game)) {
      const help = h('button', { type: 'button', class: 'btn help-btn', 'aria-label': 'How to play', title: 'How to play' }, icon('help'));
      help.addEventListener('click', () => showHowTo(o.game!, o.title));
      left.appendChild(help);
    }
    if (o.chip !== undefined) {
      chipEl = h(o.variants?.length ? 'button' : 'div', { class: 'chip', type: 'button', title: o.variants?.length ? 'Change game options' : undefined }, esc(o.chip));
      if (o.variants?.length) chipEl.addEventListener('click', openVariants);
      left.appendChild(chipEl);
    }
    bar.appendChild(left);
    bar.appendChild(statsHtml('stats'));
    const actions = h('div', { class: 'actions' });
    for (const a of o.actions) {
      if (a.desktop === false) continue;
      const b = h('button', { type: 'button', class: `btn ${a.primary ? 'btn-primary' : ''}` }, `${icon(a.icon)}<span>${esc(a.label)}</span>`);
      b.addEventListener('click', a.onClick);
      reg(a.id, b);
      actions.appendChild(b);
    }
    bar.appendChild(actions);
    root.appendChild(bar);
  } else {
    const head = h('div', { class: 'phone-head' });
    const back = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Back to games' }, icon('back', 24));
    back.addEventListener('click', o.onBack);
    head.appendChild(back);
    head.appendChild(h('div', { class: 'title' }, `${atom(28)}<h1>${esc(o.title)}</h1>`));
    const more = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Game menu' }, icon('more', 24));
    more.addEventListener('click', () => {
      const extra = o.actions.filter((a) => a.toolbar === false).map((a) => ({ label: a.label, icon: icon(a.icon), onClick: a.onClick }));
      const groups = [...(o.variants ?? [])];
      if (o.game && hasHowTo(o.game)) extra.push({ label: 'How to play', icon: icon('help'), onClick: () => showHowTo(o.game!, o.title) });
      if (extra.length) groups.unshift({ heading: '', options: extra });
      groups.push({ heading: '', options: [{ label: 'Back to games', icon: icon('back'), onClick: o.onBack }] });
      openSheet(o.chip ? `${o.title} · ${o.chip}` : o.title, groups);
    });
    head.appendChild(more);
    root.appendChild(head);
    root.appendChild(statsHtml('phone-stats'));
  }

  const table = h('div', { class: 'table' });
  table.innerHTML = tableDecor(o.phone);
  const boardWrap = h('div', { class: 'board-wrap' });
  table.appendChild(boardWrap);
  const msg = h('div', { class: 'table-msg', 'aria-live': 'polite' });
  table.appendChild(msg);
  root.appendChild(table);

  if (o.phone) {
    const tb = h('div', { class: 'toolbar' });
    for (const a of o.actions) {
      if (a.toolbar === false) continue;
      const b = h('button', { type: 'button', class: 'tool' }, `${icon(a.icon, 22, C.paper)}<span>${esc(a.label)}</span>`);
      b.addEventListener('click', a.onClick);
      reg(a.id, b);
      tb.appendChild(b);
    }
    root.appendChild(tb);
  }

  host.appendChild(root);
  if (o.game) showHowToOnce(o.game, o.title);
  let winEl: HTMLElement | null = null;
  let msgTimer = 0;

  const shell: Shell = {
    root, table, boardWrap, phone: o.phone,
    setStat(key, value) {
      const el = statEls.get(key);
      if (el) el.textContent = String(value);
    },
    setChip(text) {
      o.chip = text;
      if (chipEl) chipEl.textContent = text;
    },
    setMessage(text) {
      msg.textContent = text;
      clearTimeout(msgTimer);
      if (text) msgTimer = window.setTimeout(() => (msg.textContent = ''), 4000);
    },
    setDisabled(id, disabled) {
      buttons.get(id)?.forEach((b) => (b.disabled = disabled));
    },
    setActive(id, active) {
      buttons.get(id)?.forEach((b) => {
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
    },
    setLabel(id, label) {
      buttons.get(id)?.forEach((b) => {
        const span = b.querySelector('span');
        if (span) span.textContent = label;
      });
    },
    showWin(w) {
      shell.hideWin();
      winEl = renderWin(w, o.phone);
      table.appendChild(winEl);
      if (!w.quiet) sfx.win();
      (winEl.querySelector('.btn-primary') as HTMLElement | null)?.focus();
    },
    hideWin() {
      winEl?.remove();
      winEl = null;
    },
    destroy() {
      clearTimeout(msgTimer);
      root.remove();
    },
  };
  return shell;
}

function renderWin(w: WinOptions, phone: boolean): HTMLElement {
  const ov = h('div', { class: 'win-overlay' });
  const wrap = h('div', { class: `win-wrap ${reducedMotion() ? '' : 'win-pop'}` });
  // The one bold moment on this screen: full-colour starburst and kidneys around the panel.
  const sb = phone ? 200 : 300;
  wrap.innerHTML =
    deco(starburst(sb, C.mustard, C.mustard, C.tomato), { left: '50%', top: phone ? -50 : -60 }, 'transform:translateX(-50%)') +
    deco(kidney(phone ? 120 : 230, C.tomato), phone ? { left: -40, top: 40 } : { left: -90, top: 60 }) +
    deco(kidney(phone ? 110 : 200, C.teal), phone ? { right: -30, bottom: -24 } : { right: -60, bottom: -40 });
  const panel = h('div', { class: 'win-panel', role: 'dialog', 'aria-label': 'Solved' });
  let html = `<div class="kicker">${esc(w.kicker)}</div><h2>${esc(w.title ?? 'Solved!')}</h2>`;
  if (w.best) html += `<div class="best">${twinkle(12, C.charcoal)}${esc(w.best)}</div>`;
  html += `<div class="win-stats">${w.stats.map((s) => `<div class="stat"><div class="label">${esc(s.label)}</div><div class="val">${esc(s.value)}</div></div>`).join('')}</div>`;
  if (w.streakText) html += `<div class="win-streak">${atom(22)}${esc(w.streakText)}</div>`;
  html += `<div class="win-buttons"></div>`;
  panel.innerHTML = html;
  const btns = panel.querySelector('.win-buttons')!;
  const again = h('button', { type: 'button', class: 'btn btn-primary' }, `${icon('plus')}${esc(w.playAgainLabel ?? 'Play again')}`);
  again.addEventListener('click', w.onPlayAgain);
  const back = h('button', { type: 'button', class: 'btn btn-cream' }, `${icon('back')}Back to games`);
  back.addEventListener('click', w.onBack);
  btns.append(again);
  if (w.extra) {
    const x = h('button', { type: 'button', class: 'btn btn-cream' }, `${icon(w.extra.icon)}${esc(w.extra.label)}`);
    x.addEventListener('click', w.extra.onClick);
    btns.append(x);
  }
  btns.append(back);
  wrap.appendChild(panel);
  ov.appendChild(wrap);
  return ov;
}

/** Game clock: starts on the first move, pauses while the app is hidden. */
export class GameTimer {
  private startedAt = 0;
  private base = 0;
  private running = false;
  private iv = 0;
  constructor(private onTick: (s: number) => void, seconds = 0) {
    this.base = seconds;
    document.addEventListener('visibilitychange', this.onVis);
  }
  private onVis = () => {
    if (document.hidden) this.pauseInternal();
    else if (this.wanted) this.resumeInternal();
  };
  private wanted = false;
  get seconds(): number {
    return Math.floor(this.base + (this.running ? (Date.now() - this.startedAt) / 1000 : 0));
  }
  get started(): boolean {
    return this.wanted;
  }
  start() {
    if (this.wanted) return;
    this.wanted = true;
    this.resumeInternal();
  }
  stop() {
    this.wanted = false;
    this.pauseInternal();
  }
  reset(seconds = 0) {
    this.stop();
    this.base = seconds;
    this.onTick(this.seconds);
  }
  private resumeInternal() {
    if (this.running || document.hidden) return;
    this.running = true;
    this.startedAt = Date.now();
    this.iv = window.setInterval(() => this.onTick(this.seconds), 1000);
  }
  private pauseInternal() {
    if (!this.running) return;
    this.base = this.base + (Date.now() - this.startedAt) / 1000;
    this.running = false;
    clearInterval(this.iv);
  }
  destroy() {
    this.pauseInternal();
    document.removeEventListener('visibilitychange', this.onVis);
  }
  static fmt = formatTime;
}

/** A phone held sideways: the desktop layout with a slim side rail (see styles.css). */
export function isCompact(): boolean {
  return window.innerWidth > window.innerHeight && window.innerHeight <= 520;
}

/**
 * Scales a fixed-size logical board to fit the table. Calls back with the scale and the
 * logical size actually available, so games can compress long card fans.
 */
export function fitBoard(
  wrap: HTMLElement,
  board: HTMLElement,
  getSize: (availW: number, availH: number) => { w: number; h: number; pad?: number; maxScale?: number; valign?: 'top' | 'center'; bottom?: number },
  onFit?: (scale: number, logicalH: number) => void,
): () => void {
  const apply = () => {
    const W = wrap.clientWidth;
    const H = wrap.clientHeight;
    if (!W || !H) return;
    const size = getSize(W, H);
    const compact = isCompact();
    const pad = compact ? Math.min(size.pad ?? 24, 8) : size.pad ?? 24;
    const bottom = compact ? 0 : size.bottom ?? 0;
    const scale = Math.min((W - pad * 2) / size.w, (H - pad * 2 - bottom) / size.h, size.maxScale ?? 1.25);
    const left = (W - size.w * scale) / 2;
    const top = size.valign === 'center' ? Math.max(pad, (H - bottom - size.h * scale) / 2) : pad;
    board.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
    board.style.width = `${size.w}px`;
    board.style.height = `${size.h}px`;
    onFit?.(scale, (H - top - pad / 2) / scale);
  };
  const ro = new ResizeObserver(apply);
  ro.observe(wrap);
  apply();
  return () => ro.disconnect();
}
