// A grid of cells with touch, mouse and keyboard input. Used by Minesweeper, Nonograms and Sudoku.
// Taps, right-clicks, long-presses and drag-painting are turned into simple callbacks.

export type PressKind = 'tap' | 'alt' | 'long';

export interface GridOptions {
  rows: number;
  cols: number;
  cell: number; // logical px
  gap: number;
  className?: string;
  render: (r: number, c: number, el: HTMLElement) => void;
  onPress?: (r: number, c: number, kind: PressKind) => void;
  /** Drag painting (Nonograms): start on press, enter on each new cell, end on release. */
  paint?: { start: (r: number, c: number, kind: 'tap' | 'alt') => void; enter: (r: number, c: number) => void; end: () => void };
  longPress?: () => boolean;
  /** Called when the keyboard cursor moves (Sudoku selects the cell). */
  onCursor?: (r: number, c: number) => void;
  /** Extra keys while the grid has focus (digits for Sudoku…). Return true if handled. */
  onKey?: (e: KeyboardEvent, r: number, c: number) => boolean;
  /** Extra classes per row/column for thick box lines. */
  boxEvery?: number;
}

export class GridView {
  el: HTMLElement;
  private cells: HTMLElement[] = [];
  private cur = { r: 0, c: 0 };
  private press: null | { id: number; r: number; c: number; timer: number; done: boolean; kind: 'tap' | 'alt'; painting: boolean; x: number; y: number } = null;
  private showCursor = false;

  constructor(private o: GridOptions) {
    const el = document.createElement('div');
    el.className = `grid ${o.className ?? ''}`;
    el.setAttribute('role', 'grid');
    el.tabIndex = 0;
    el.style.gridTemplateColumns = `repeat(${o.cols}, ${o.cell}px)`;
    el.style.gridAutoRows = `${o.cell}px`;
    el.style.gap = `${o.gap}px`;
    for (let r = 0; r < o.rows; r++) {
      for (let c = 0; c < o.cols; c++) {
        const d = document.createElement('div');
        d.className = 'gcell';
        d.dataset.r = String(r);
        d.dataset.c = String(c);
        d.setAttribute('role', 'gridcell');
        if (o.boxEvery) {
          if (c % o.boxEvery === o.boxEvery - 1 && c < o.cols - 1) d.classList.add('box-r');
          if (r % o.boxEvery === o.boxEvery - 1 && r < o.rows - 1) d.classList.add('box-b');
        }
        this.cells.push(d);
        el.appendChild(d);
      }
    }
    this.el = el;
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointercancel', this.onCancel);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('keydown', this.onKey);
    el.addEventListener('blur', () => { this.showCursor = false; this.paintCursor(); });
    this.refresh();
  }

  cellEl(r: number, c: number): HTMLElement {
    return this.cells[r * this.o.cols + c];
  }

  refresh(only?: [number, number][]) {
    if (only) only.forEach(([r, c]) => this.o.render(r, c, this.cellEl(r, c)));
    else for (let r = 0; r < this.o.rows; r++) for (let c = 0; c < this.o.cols; c++) this.o.render(r, c, this.cellEl(r, c));
    this.paintCursor();
  }

  setCursor(r: number, c: number) {
    this.cur = { r, c };
    this.paintCursor();
  }

  private paintCursor() {
    this.cells.forEach((d) => d.classList.remove('kbd'));
    if (this.showCursor) this.cellEl(this.cur.r, this.cur.c)?.classList.add('kbd');
  }

  private at(e: PointerEvent): [number, number] | null {
    const t = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('.gcell') as HTMLElement | null;
    if (!t || !this.el.contains(t)) return null;
    return [Number(t.dataset.r), Number(t.dataset.c)];
  }

  private onDown = (e: PointerEvent) => {
    if (this.press) return;
    const pos = this.at(e);
    if (!pos) return;
    e.preventDefault();
    this.el.focus({ preventScroll: true });
    const [r, c] = pos;
    const kind: 'tap' | 'alt' = e.button === 2 ? 'alt' : 'tap';
    this.press = { id: e.pointerId, r, c, timer: 0, done: false, kind, painting: false, x: e.clientX, y: e.clientY };
    try { this.el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    if (this.o.paint) {
      this.press.painting = true;
      this.o.paint.start(r, c, kind);
      return;
    }
    if (kind === 'tap' && e.pointerType !== 'mouse' && (this.o.longPress?.() ?? false)) {
      this.press.timer = window.setTimeout(() => {
        if (!this.press) return;
        this.press.done = true;
        navigator.vibrate?.(25);
        this.o.onPress?.(r, c, 'long');
      }, 450);
    }
  };

  private onMove = (e: PointerEvent) => {
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    if (p.painting) {
      const pos = this.at(e);
      if (pos && (pos[0] !== p.r || pos[1] !== p.c)) {
        p.r = pos[0];
        p.c = pos[1];
        this.o.paint!.enter(pos[0], pos[1]);
      }
      return;
    }
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 12) {
      clearTimeout(p.timer); // a scroll or drag, not a long-press
    }
  };

  private onUp = (e: PointerEvent) => {
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    this.press = null;
    clearTimeout(p.timer);
    if (p.painting) { this.o.paint!.end(); return; }
    if (p.done) return;
    const pos = this.at(e);
    if (!pos || pos[0] !== p.r || pos[1] !== p.c) return;
    this.cur = { r: p.r, c: p.c };
    this.o.onPress?.(p.r, p.c, p.kind);
  };

  private onCancel = (e: PointerEvent) => {
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    this.press = null;
    clearTimeout(p.timer);
    if (p.painting) this.o.paint!.end();
  };

  private onKey = (e: KeyboardEvent) => {
    const { r, c } = this.cur;
    const moves: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (moves[e.key]) {
      const [dr, dc] = moves[e.key];
      this.cur = { r: Math.min(this.o.rows - 1, Math.max(0, r + dr)), c: Math.min(this.o.cols - 1, Math.max(0, c + dc)) };
      this.showCursor = true;
      this.paintCursor();
      this.o.onCursor?.(this.cur.r, this.cur.c);
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (this.o.onKey?.(e, r, c)) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.key === 'Enter' || e.key === ' ') {
      this.showCursor = true;
      if (this.o.paint) { this.o.paint.start(r, c, 'tap'); this.o.paint.end(); }
      else this.o.onPress?.(r, c, 'tap');
      e.preventDefault();
      e.stopPropagation();
    } else if (e.key.toLowerCase() === 'f' || e.key.toLowerCase() === 'x') {
      this.showCursor = true;
      if (this.o.paint) { this.o.paint.start(r, c, 'alt'); this.o.paint.end(); }
      else this.o.onPress?.(r, c, 'alt');
      e.preventDefault();
      e.stopPropagation();
    }
  };
}
