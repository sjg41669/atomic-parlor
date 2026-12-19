// Mahjong layouts. Positions use half-tile units so tiles can sit between rows.
// Turtle is the classic 144-tile board; the others are sized for phones:
// three tall ones for a phone held upright and two wide ones for a phone held sideways.

export interface Pos { x: number; y: number; z: number } // x, y in half-tile units

export type LayoutId = 'turtle' | 'totem' | 'lantern' | 'towers' | 'bridge' | 'pyramids';

export interface LayoutInfo {
  id: LayoutId;
  name: string;
  /** Short note for the layout list, e.g. "Easy · upright". */
  note: string;
  fit: 'any' | 'upright' | 'sideways';
}

export const LAYOUTS: LayoutInfo[] = [
  { id: 'turtle', name: 'Turtle', note: 'Classic', fit: 'any' },
  { id: 'totem', name: 'Totem', note: 'Easy · upright', fit: 'upright' },
  { id: 'lantern', name: 'Lantern', note: 'Easy · upright', fit: 'upright' },
  { id: 'towers', name: 'Twin Towers', note: 'Medium · upright', fit: 'upright' },
  { id: 'bridge', name: 'Bridge', note: 'Medium · sideways', fit: 'sideways' },
  { id: 'pyramids', name: 'Twin Pyramids', note: 'Hard · sideways', fit: 'sideways' },
];

export const isLayoutId = (v: unknown): v is LayoutId => LAYOUTS.some((l) => l.id === v);
export const layoutName = (id: LayoutId) => LAYOUTS.find((l) => l.id === id)!.name;

type Block = (x0: number, y0: number, w: number, h: number, z: number) => void;
type Rows = (y0: number, widths: number[], z: number, cx: number) => void;

function build(f: (block: Block, rows: Rows, out: Pos[]) => void): Pos[] {
  const out: Pos[] = [];
  // A w × h block of whole tiles whose top-left tile sits at half-unit (x0, y0).
  const block: Block = (x0, y0, w, h, z) => { for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) out.push({ x: x0 + c * 2, y: y0 + r * 2, z }); };
  // One row per width, each centred on half-unit column cx.
  const rows: Rows = (y0, widths, z, cx) => widths.forEach((w, r) => { if (w) block(cx - (w - 1), y0 + r * 2, w, 1, z); });
  f(block, rows, out);
  return out;
}

const DEFS: Record<LayoutId, () => Pos[]> = {
  turtle: () => build((_b, _r, out) => {
    const row = (y: number, from: number, to: number, z = 0) => { for (let c = from; c <= to; c++) out.push({ x: c * 2, y: y * 2, z }); };
    // Layer 0: 87 tiles
    row(0, 1, 12); row(1, 3, 10); row(2, 2, 11); row(3, 1, 12);
    row(4, 1, 12); row(5, 2, 11); row(6, 3, 10); row(7, 1, 12);
    out.push({ x: 0, y: 7, z: 0 }, { x: 26, y: 7, z: 0 }, { x: 28, y: 7, z: 0 });
    // Layers 1-3: 6×6, 4×4, 2×2
    for (let y = 1; y <= 6; y++) row(y, 4, 9, 1);
    for (let y = 2; y <= 5; y++) row(y, 5, 8, 2);
    for (let y = 3; y <= 4; y++) row(y, 6, 7, 3);
    // Cap
    out.push({ x: 13, y: 7, z: 4 });
  }),
  // 96 tiles, 7 × 8: a block with its corners off, stepping up to a pair on top.
  totem: () => build((b, _r, out) => {
    b(0, 0, 7, 8, 0); b(2, 2, 5, 6, 1); b(4, 4, 3, 4, 2); b(6, 6, 1, 2, 3);
    for (const [x, y] of [[0, 0], [12, 0], [0, 14], [12, 14]]) out.splice(out.findIndex((p) => p.x === x && p.y === y && p.z === 0), 1);
  }),
  // 84 tiles, 7 × 8: a rounded lantern shape.
  lantern: () => build((_b, r) => { r(0, [3, 5, 7, 7, 7, 7, 5, 3], 0, 6); r(2, [3, 5, 5, 5, 5, 3], 1, 6); r(4, [3, 3, 3, 3], 2, 6); r(6, [1, 1], 3, 6); }),
  // 88 tiles, 7 × 8: two narrow towers with a gap between them.
  towers: () => build((b) => { for (const ox of [0, 8]) { b(ox, 0, 3, 8, 0); b(ox + 1, 1, 2, 7, 1); b(ox + 2, 2, 1, 6, 2); } }),
  // 104 tiles, 14 × 5: a long low bridge.
  bridge: () => build((b, r) => { r(0, [12, 14, 14, 14, 12], 0, 13); r(2, [10, 10, 10], 1, 13); r(4, [6], 2, 13); b(12, 4, 2, 1, 3); }),
  // 140 tiles, 13 × 5: two five-layer pyramids side by side.
  pyramids: () => build((b) => { for (const ox of [0, 14]) { b(ox, 0, 6, 5, 0); b(ox + 1, 1, 5, 4, 1); b(ox + 2, 2, 4, 3, 2); b(ox + 3, 3, 3, 2, 3); b(ox + 4, 4, 2, 1, 4); } }),
};

export interface Layout {
  id: LayoutId;
  pos: Pos[];
  /** Board size in whole tiles. */
  cols: number;
  rows: number;
  above: number[][];
  left: number[][];
  right: number[][];
}

const cache = new Map<LayoutId, Layout>();

export function getLayout(id: LayoutId): Layout {
  let L = cache.get(id);
  if (!L) {
    const pos = DEFS[id]();
    const near = (dz: number, dx: number | null) => pos.map((p) => pos.flatMap((q, j) =>
      q.z === p.z + dz && (dx === null ? Math.abs(q.x - p.x) < 2 : q.x === p.x + dx) && Math.abs(q.y - p.y) < 2 ? [j] : []));
    L = {
      id, pos,
      cols: Math.max(...pos.map((p) => p.x)) / 2 + 1,
      rows: Math.max(...pos.map((p) => p.y)) / 2 + 1,
      above: near(1, null), left: near(0, -2), right: near(0, 2),
    };
    cache.set(id, L);
  }
  return L;
}
