// The four Atomic Parlor motifs, as SVG strings. Every decoration is aria-hidden.
// Boomerangs were rejected in design review: do not add one.

export const C = {
  cream: '#F2E6CF', paper: '#FFFDF7', tileBg: '#FBF3E2', teal: '#2E8C86', deepTeal: '#1F5F5B',
  mustard: '#E0A526', tomato: '#D9512C', redSuit: '#C2401E', charcoal: '#2B2B2B',
  tintMustard: '#F6D9A6', tintTeal: '#CFE6E3', tintTomato: '#F6CDBE', rowHighlight: '#F7E7B8',
} as const;

export function atom(size: number, ink: string = C.charcoal, nucleus: string = C.tomato, electron: string = C.mustard): string {
  const e = (r: number) => `<ellipse cx="50" cy="50" rx="44" ry="15" fill="none" stroke="${ink}" stroke-width="5" transform="rotate(${r} 50 50)"/>`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">${e(0)}${e(60)}${e(120)}` +
    `<circle cx="50" cy="50" r="10" fill="${nucleus}"/><circle cx="94" cy="50" r="5.5" fill="${electron}"/>` +
    `<circle cx="28" cy="12" r="5.5" fill="${electron}"/><circle cx="28" cy="88" r="5.5" fill="${electron}"/></svg>`;
}

/** Sputnik starburst: 12 rays every 30°, long even rays with big balls, short odd rays with small balls. */
export function starburst(size: number, rays: string, balls: string = rays, centre: string = C.tomato): string {
  const width = size < 40 ? 4 : 3;
  let d = '';
  let dots = '';
  for (let i = 0; i < 12; i++) {
    const a = (i * 30 * Math.PI) / 180;
    const len = i % 2 === 0 ? 46 : 31;
    const r = i % 2 === 0 ? 4.6 : 3.4;
    const x = (50 + Math.cos(a) * len).toFixed(1);
    const y = (50 + Math.sin(a) * len).toFixed(1);
    d += `M50 50L${x} ${y}`;
    dots += `<circle cx="${x}" cy="${y}" r="${r}" fill="${balls}"/>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">` +
    `<path d="${d}" stroke="${rays}" stroke-width="${width}" stroke-linecap="round"/>${dots}` +
    `<circle cx="50" cy="50" r="9" fill="${centre}"/></svg>`;
}

export const KIDNEY_PATH = 'M22 62C2 26 46 2 82 14C112 24 136 6 160 32C186 62 150 100 104 88C70 80 56 98 36 88C28 84 25 70 22 62Z';
export function kidney(width: number, fill: string): string {
  const h = Math.round((width * 100) / 180);
  return `<svg width="${width}" height="${h}" viewBox="0 0 180 100" aria-hidden="true"><path d="${KIDNEY_PATH}" fill="${fill}"/></svg>`;
}

export const TWINKLE_PATH = 'M12 0C12.8 8.4 15.6 11.2 24 12C15.6 12.8 12.8 15.6 12 24C11.2 15.6 8.4 12.8 0 12C8.4 11.2 11.2 8.4 12 0Z';
export function twinkle(size: number, fill: string): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${TWINKLE_PATH}" fill="${fill}"/></svg>`;
}

/** Place a decoration absolutely. Coordinates may be px numbers or CSS strings. */
export function deco(svg: string, pos: { left?: number | string; top?: number | string; right?: number | string; bottom?: number | string }, extra = ''): string {
  const v = (n: number | string | undefined) => (typeof n === 'number' ? `${n}px` : n);
  const style = Object.entries(pos).map(([k, n]) => `${k}:${v(n)}`).join(';');
  return `<div class="deco" aria-hidden="true" style="${style};${extra}">${svg}</div>`;
}

/** Faint decorations for the teal game table (rule 3: 7–25% opacity, starbursts in the bottom corners). */
export function tableDecor(phone: boolean): string {
  if (phone) {
    return `<div class="deco-layer" aria-hidden="true">` +
      deco(starburst(160, 'rgba(255,253,247,0.08)', 'rgba(255,253,247,0.08)', 'rgba(224,165,38,0.18)'), { right: -40, bottom: -50 }) +
      deco(twinkle(18, 'rgba(255,253,247,0.18)'), { left: 18, bottom: 40 }) +
      `</div>`;
  }
  return `<div class="deco-layer" aria-hidden="true">` +
    deco(starburst(220, 'rgba(255,253,247,0.08)', 'rgba(255,253,247,0.08)', 'rgba(224,165,38,0.18)'), { left: -70, bottom: -110 }) +
    deco(starburst(230, 'rgba(255,253,247,0.07)', 'rgba(255,253,247,0.07)', 'rgba(217,81,44,0.2)'), { right: -90, bottom: -115 }) +
    deco(atom(30, 'rgba(255,253,247,0.15)', 'rgba(217,81,44,0.2)', 'rgba(224,165,38,0.22)'), { right: 12, top: 12 }) +
    deco(atom(34, 'rgba(255,253,247,0.12)', 'rgba(217,81,44,0.2)', 'rgba(224,165,38,0.2)'), { left: '50%', bottom: 60 }) +
    deco(twinkle(24, 'rgba(255,253,247,0.18)'), { left: 20, top: '42%' }) +
    deco(twinkle(30, 'rgba(224,165,38,0.25)'), { right: 22, top: '40%' }) +
    deco(twinkle(16, 'rgba(255,253,247,0.15)'), { left: '27%', bottom: 50 }) +
    `</div>`;
}
