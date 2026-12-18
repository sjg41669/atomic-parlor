/** Keyboard shortcuts for a game screen: Ctrl/Cmd+Z undo, H hint, N new game, Esc back. */
export function gameKeys(map: { undo?: () => void; hint?: () => void; newGame?: () => void; back?: () => void; other?: (e: KeyboardEvent) => boolean }): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (document.querySelector('.overlay')) return;
    const t = e.target as HTMLElement;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { map.undo?.(); e.preventDefault(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (map.other?.(e)) { e.preventDefault(); return; }
    const k = e.key.toLowerCase();
    if (k === 'h' && map.hint) { map.hint(); e.preventDefault(); }
    else if (k === 'n' && map.newGame) { map.newGame(); e.preventDefault(); }
    else if (k === 'u' && map.undo) { map.undo(); e.preventDefault(); }
    else if (e.key === 'Escape' && map.back) { map.back(); e.preventDefault(); }
  };
  document.addEventListener('keydown', onKey);
  return () => document.removeEventListener('keydown', onKey);
}
