// The card table view: draws piles of cards on a logical board, animates moves,
// and turns pointer input into drag-drop and tap events. It knows nothing about rules.
import type { Card, Suit } from './cards';
import { cardName } from './cards';
import { faceHtml, backHtml, backColour, suitSvg } from './render';
import { icon } from '../../ui/icons';

export interface PileSpec {
  id: string;
  x: number;
  y: number;
  cards: Card[];
  /** down = tableau column; right3 = waste showing up to three cards; none = square stack. */
  fan: 'none' | 'down' | 'right3';
  slot?: 'plain' | 'suit' | 'stock' | 'recycle' | 'none';
  suit?: Suit;
  /** Lowest logical y a card in this pile may reach; the fan compresses to fit. */
  maxY?: number;
  badge?: string;
  /** Square stacks only: shift every `groupSize` cards right by `groupDx` (Spider's stock deals). */
  groupSize?: number;
  groupDx?: number;
  /** Accessible name for the empty slot. */
  label?: string;
}

export interface TableHandlers {
  canDrag(pile: string, index: number): boolean;
  drop(from: string, index: number, to: string): boolean;
  tap(pile: string, index: number): void;
}

export interface TableOptions {
  cardW: number;
  cardH: number;
  phone: boolean;
  downGap: number; // offset under a face-down card
  upGap: number; // offset under a face-up card
  fanRight: number; // waste fan spacing
}

interface Placed { pile: string; index: number; x: number; y: number }

export class CardTable {
  private els = new Map<number, HTMLElement>();
  private slots = new Map<string, HTMLElement>();
  private badges = new Map<string, HTMLElement>();
  private placed = new Map<number, Placed>();
  private piles: PileSpec[] = [];
  private pileRects = new Map<string, { x: number; y: number; w: number; h: number }>();
  private ringed = new Set<HTMLElement>();
  private drag: null | {
    pointerId: number; pile: string; index: number; ids: number[]; sx: number; sy: number; scale: number; active: boolean; tapId: number | null;
  } = null;
  private zTimers = new Map<number, number>();
  private fontSize: number;

  constructor(private board: HTMLElement, private o: TableOptions, private on: TableHandlers) {
    this.fontSize = o.phone ? (o.cardW / 48) * 16 : (o.cardW / 120) * 16;
    board.addEventListener('pointerdown', this.onDown);
    board.addEventListener('pointermove', this.onMove);
    board.addEventListener('pointerup', this.onUp);
    board.addEventListener('pointercancel', this.onCancel);
    board.addEventListener('contextmenu', (e) => e.preventDefault());
    board.style.setProperty('--card-back', backColour());
  }

  destroy() {
    this.zTimers.forEach((t) => clearTimeout(t));
    this.board.innerHTML = '';
  }

  /** Lay out every pile. Cards keep their element between renders, so moves animate. */
  render(piles: PileSpec[]) {
    this.piles = piles;
    const { cardW: w, cardH: hgt } = this.o;
    const seen = new Set<number>();
    const seenSlots = new Set<string>();
    this.clearRing();

    for (const p of piles) {
      // Slot
      if (p.slot !== 'none') {
        seenSlots.add(p.id);
        let s = this.slots.get(p.id);
        if (!s) {
          s = document.createElement('div');
          s.className = `slot ${this.o.phone ? 'p' : ''}`;
          s.dataset.pile = p.id;
          s.style.fontSize = `${this.fontSize}px`;
          s.style.width = `${w}px`;
          s.style.height = `${hgt}px`;
          s.setAttribute('role', 'button');
          this.board.appendChild(s);
          this.slots.set(p.id, s);
        }
        s.setAttribute('aria-label', p.label ?? 'Empty pile');
        s.style.transform = `translate(${p.x}px, ${p.y}px)`;
        const want = p.slot === 'suit' && p.suit ? `suit:${p.suit}` : p.slot ?? 'plain';
        if (s.dataset.kind !== want) {
          s.dataset.kind = want;
          s.classList.toggle('stock-empty', p.slot === 'stock' || p.slot === 'recycle');
          s.innerHTML =
            p.slot === 'suit' && p.suit ? suitSvg(p.suit, 24, 'rgba(255,253,247,0.45)')
            : p.slot === 'recycle' ? `<span class="recycle">${icon('restart', this.o.phone ? 20 : 40, 'rgba(255,253,247,0.55)')}</span>`
            : '';
        }
      }
      // Badge (e.g. deals remaining)
      let b = this.badges.get(p.id);
      if (p.badge) {
        if (!b) {
          b = document.createElement('div');
          b.className = 'badge';
          b.setAttribute('aria-hidden', 'true');
          this.board.appendChild(b);
          this.badges.set(p.id, b);
        }
        b.textContent = p.badge;
        b.style.transform = `translate(${p.x + w - 14}px, ${p.y - 10}px)`;
        if (this.o.phone) b.style.fontSize = '11px';
      } else if (b) {
        b.remove();
        this.badges.delete(p.id);
      }

      // Cards
      const pos = this.positions(p);
      let bottom = p.y;
      p.cards.forEach((c, i) => {
        seen.add(c.id);
        const el = this.ensure(c);
        const { x, y } = pos[i];
        bottom = Math.max(bottom, y);
        const prev = this.placed.get(c.id);
        const moved = !prev || prev.x !== x || prev.y !== y;
        this.placed.set(c.id, { pile: p.id, index: i, x, y });
        el.dataset.pile = p.id;
        el.dataset.index = String(i);
        el.classList.remove('dragging');
        const z = 10 + i;
        if (moved && prev) {
          // Lift moving cards above everything until they land.
          el.style.zIndex = String(500 + z);
          clearTimeout(this.zTimers.get(c.id));
          this.zTimers.set(c.id, window.setTimeout(() => (el.style.zIndex = String(z)), 260));
        } else if (!this.zTimers.has(c.id)) {
          el.style.zIndex = String(z);
        }
        el.style.transform = `translate(${x}px, ${y}px)`;
      });
      this.pileRects.set(p.id, { x: p.x, y: p.y, w, h: bottom - p.y + hgt });
    }
    for (const [id, el] of this.els) {
      if (!seen.has(id)) { el.remove(); this.els.delete(id); this.placed.delete(id); }
    }
    for (const [id, el] of this.slots) {
      if (!seenSlots.has(id)) { el.remove(); this.slots.delete(id); }
    }
  }

  private positions(p: PileSpec): { x: number; y: number }[] {
    const n = p.cards.length;
    const out: { x: number; y: number }[] = [];
    if (p.fan === 'none') {
      for (let i = 0; i < n; i++) {
        const g = p.groupSize ? Math.floor(i / p.groupSize) * (p.groupDx ?? 0) : 0;
        out.push({ x: p.x + g, y: p.y });
      }
    } else if (p.fan === 'right3') {
      const firstShown = Math.max(0, n - 3);
      for (let i = 0; i < n; i++) out.push({ x: p.x + Math.max(0, i - firstShown) * this.o.fanRight, y: p.y });
    } else {
      let gaps: number[] = [];
      for (let i = 0; i < n - 1; i++) gaps.push(p.cards[i].up ? this.o.upGap : this.o.downGap);
      const total = gaps.reduce((a, b) => a + b, 0);
      if (p.maxY !== undefined && total > 0) {
        const room = p.maxY - this.o.cardH - p.y;
        if (total > room) {
          const f = Math.max(0.2, room / total);
          gaps = gaps.map((g) => g * f);
        }
      }
      let y = p.y;
      for (let i = 0; i < n; i++) {
        out.push({ x: p.x, y: Math.round(y) });
        y += gaps[i] ?? 0;
      }
    }
    return out;
  }

  private ensure(c: Card): HTMLElement {
    let el = this.els.get(c.id);
    const key = c.up ? 'up' : 'down';
    if (!el) {
      el = document.createElement('div');
      el.className = 'card';
      el.dataset.id = String(c.id);
      el.style.width = `${this.o.cardW}px`;
      el.style.height = `${this.o.cardH}px`;
      el.style.fontSize = `${this.fontSize}px`;
      if (this.o.phone) el.classList.add('p');
      if (this.o.cardW < 40) el.classList.add('tiny');
      this.board.appendChild(el);
      this.els.set(c.id, el);
    }
    if (el.dataset.face !== key) {
      el.dataset.face = key;
      el.classList.toggle('down', !c.up);
      el.innerHTML = c.up ? faceHtml(c, this.o.phone) : backHtml();
      el.setAttribute('aria-label', c.up ? cardName(c) : 'Face-down card');
    }
    return el;
  }

  /** Mustard hint/selection ring around cards from `index` to the end of the pile (or the empty slot). */
  ring(targets: { pile: string; index?: number }[]) {
    this.clearRing();
    for (const t of targets) {
      const p = this.piles.find((q) => q.id === t.pile);
      if (!p) continue;
      if (!p.cards.length || t.index === -1) {
        const s = this.slots.get(t.pile);
        if (s) { s.classList.add('ring'); this.ringed.add(s); }
        continue;
      }
      const from = t.index ?? p.cards.length - 1;
      for (let i = from; i < p.cards.length; i++) {
        const el = this.els.get(p.cards[i].id);
        if (el) { el.classList.add('ring'); this.ringed.add(el); }
      }
    }
  }

  clearRing() {
    this.ringed.forEach((el) => el.classList.remove('ring'));
    this.ringed.clear();
  }

  // ---------- Pointer input ----------
  private scale(): number {
    const r = this.board.getBoundingClientRect();
    return r.width / (this.board.offsetWidth || 1) || 1;
  }

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (this.drag) return;
    const t = e.target as HTMLElement;
    const cardEl = t.closest('.card') as HTMLElement | null;
    const slotEl = t.closest('.slot') as HTMLElement | null;
    if (cardEl) {
      const pl = this.placed.get(Number(cardEl.dataset.id));
      if (!pl) return;
      const pile = this.piles.find((p) => p.id === pl.pile)!;
      const ids = pile.cards.slice(pl.index).map((c) => c.id);
      const draggable = this.on.canDrag(pl.pile, pl.index);
      this.drag = { pointerId: e.pointerId, pile: pl.pile, index: pl.index, ids: draggable ? ids : [], sx: e.clientX, sy: e.clientY, scale: this.scale(), active: false, tapId: Number(cardEl.dataset.id) };
      try { this.board.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      e.preventDefault();
    } else if (slotEl) {
      this.drag = { pointerId: e.pointerId, pile: slotEl.dataset.pile!, index: -1, ids: [], sx: e.clientX, sy: e.clientY, scale: 1, active: false, tapId: null };
      e.preventDefault();
    }
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId || !d.ids.length) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.active) {
      if (Math.hypot(dx, dy) < 6) return;
      d.active = true;
      this.clearRing();
      d.ids.forEach((id, i) => {
        const el = this.els.get(id)!;
        el.classList.add('dragging');
        el.style.zIndex = String(2000 + i);
      });
    }
    d.ids.forEach((id) => {
      const p = this.placed.get(id)!;
      const el = this.els.get(id)!;
      el.style.transform = `translate(${p.x + dx / d.scale}px, ${p.y + dy / d.scale}px)`;
    });
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    this.drag = null;
    if (!d.active) {
      this.on.tap(d.pile, d.index);
      return;
    }
    const dx = (e.clientX - d.sx) / d.scale;
    const dy = (e.clientY - d.sy) / d.scale;
    const first = this.placed.get(d.ids[0])!;
    const r = { x: first.x + dx, y: first.y + dy, w: this.o.cardW, h: this.o.cardH };
    // Try piles in order of how much the dragged card overlaps them.
    const cands: { id: string; area: number }[] = [];
    for (const [id, pr] of this.pileRects) {
      if (id === d.pile) continue;
      const ox = Math.min(r.x + r.w, pr.x + pr.w) - Math.max(r.x, pr.x);
      const oy = Math.min(r.y + r.h, pr.y + pr.h + this.o.cardH * 0.3) - Math.max(r.y, pr.y);
      if (ox > 0 && oy > 0) cands.push({ id, area: ox * oy });
    }
    cands.sort((a, b) => b.area - a.area);
    d.ids.forEach((id) => this.els.get(id)?.classList.remove('dragging'));
    for (const c of cands) {
      if (this.on.drop(d.pile, d.index, c.id)) return;
    }
    // Snap back.
    d.ids.forEach((id, i) => {
      const p = this.placed.get(id)!;
      const el = this.els.get(id)!;
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      window.setTimeout(() => (el.style.zIndex = String(10 + p.index)), 220);
      void i;
    });
  };

  private onCancel = (e: PointerEvent) => {
    if (this.drag && e.pointerId === this.drag.pointerId) {
      const ids = this.drag.ids;
      this.drag = null;
      ids.forEach((id) => {
        const p = this.placed.get(id)!;
        const el = this.els.get(id)!;
        el.classList.remove('dragging');
        el.style.transform = `translate(${p.x}px, ${p.y}px)`;
        el.style.zIndex = String(10 + p.index);
      });
    }
  };
}
