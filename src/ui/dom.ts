export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number | boolean | undefined> = {},
  html = '',
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  if (html) el.innerHTML = html;
  return el;
}

export function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

let toastTimer = 0;
export function toast(msg: string, ms = 2200): void {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = h('div', { class: 'toast', role: 'status' }, esc(msg));
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.remove(), ms);
}

export interface SheetOption {
  label: string;
  icon?: string;
  active?: boolean;
  primary?: boolean;
  onClick: () => void;
}

/** A simple modal sheet with a title and a list of buttons. Returns a close function. */
export function openSheet(title: string, groups: { heading?: string; options: SheetOption[]; row?: boolean }[]): () => void {
  const overlay = h('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
  const sheet = h('div', { class: 'sheet' });
  sheet.appendChild(h('h2', {}, esc(title)));
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  for (const g of groups) {
    if (g.heading) sheet.appendChild(h('div', { class: 'label', style: 'margin-top:6px' }, esc(g.heading)));
    const wrap = h('div', { class: g.row ? 'opt-row' : '', style: g.row ? '' : 'display:flex;flex-direction:column;gap:8px' });
    for (const o of g.options) {
      const b = h('button', { type: 'button', class: `btn ${o.primary ? 'btn-primary' : ''} ${o.active ? 'is-active' : ''}` }, `${o.icon ?? ''}${esc(o.label)}`);
      b.addEventListener('click', () => { close(); o.onClick(); });
      wrap.appendChild(b);
    }
    sheet.appendChild(wrap);
  }
  const cancel = h('button', { type: 'button', class: 'btn btn-cream', style: 'justify-content:center;margin-top:4px' }, 'Close');
  cancel.addEventListener('click', close);
  sheet.appendChild(cancel);
  overlay.appendChild(sheet);
  overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
  (sheet.querySelector('button') as HTMLButtonElement | null)?.focus();
  return close;
}

export function confirmSheet(title: string, yesLabel: string, onYes: () => void): void {
  openSheet(title, [{ options: [{ label: yesLabel, primary: true, onClick: onYes }] }]);
}
