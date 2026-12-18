# Atomic Parlor

Seven casual games in one mid-century parlor: Klondike, Spider, FreeCell, Minesweeper, Nonograms, Sudoku and Mahjong. There's a daily challenge, shared stats and streaks, themes, and offline play. It installs on phones and computers from the browser. Progress stays on your device, and there are no accounts.

**Play:** https://sjg41669.github.io/atomic-parlor/

## Development

The project folder's path contains "&", which breaks `npm run`, so the tools are run through Node directly:

```
node node_modules/vite/bin/vite.js            # dev server on http://127.0.0.1:5180
node node_modules/typescript/bin/tsc --noEmit -p .
node node_modules/vitest/vitest.mjs run       # tests
node node_modules/vite/bin/vite.js build      # production build into dist/
```

Design choices are listed in [docs/DECISIONS.md](docs/DECISIONS.md).
