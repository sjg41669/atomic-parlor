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

## Android app

The same code is wrapped as an Android app with Capacitor (`android/` folder, `capacitor.config.json`).
GitHub builds a signed APK on every push to `main` (workflow "Android app"); download it from the run's
**Artifacts** section, copy it to the phone and open it to install.

- App ID: `io.github.sjg41669.atomicparlor` (can never change).
- Signing key: kept outside the repo in the "Atomic Parlor signing key" folder, and as the repo secrets
  `AP_KEYSTORE_B64` and `AP_KEYSTORE_PASSWORD`. Every build must use this key, or a new copy won't install
  over the old one. Use the same key when moving to the Play Store.
