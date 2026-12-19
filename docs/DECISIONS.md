# Atomic Parlor: decisions log

These are the choices made while building the first version. Some came from the handoff and your answers; the rest are Claude's decisions on items the design left open. Anything here can be changed. Mark the ones you want changed and say so.

## Set up and hosting

| # | Decision | Why |
|---|----------|-----|
| 1 | One web app (PWA) built with Vite and plain TypeScript, no framework. | Small, fast, works offline, installs on phones and computers from the browser. |
| 2 | Hosted free on GitHub Pages from the public repo `atomic-parlor`. | Your choice ("Public with Pages"). The repo holds only code. The design canvas and the handoff stay off GitHub. |
| 3 | Commits use your GitHub "noreply" address, not your Gmail. | Keeps your email out of a public repo. |
| 4 | Fonts (Righteous, Josefin Sans and a tiny Noto Serif subset with only 中) are bundled with the app. | Offline play, and no calls to Google Fonts. |
| 5 | Progress, stats and settings are saved in the browser on each device. No accounts, nothing sent anywhere. | From the handoff. It also means phone and computer keep separate progress. |
| 6 | Phone layout is used when the window is narrower than 760 px; otherwise desktop. Rotating a phone to landscape switches to the desktop layout. | Matches the two sets of artboards. |

## Daily challenge

| # | Decision | Why |
|---|----------|-----|
| 7 | Settings has a tick box per game for the daily; all are ticked to start. At least one must stay ticked. | Your request: not everyone plays every game. |
| 8 | The daily rotates through the 7 games in a fixed order, skipping unticked ones. Everyone with the same games ticked gets the same game and deal on the same day. | Fair and predictable; no server needed. |
| 9 | Daily variants: Klondike Draw 1, Spider 2 suits, FreeCell (a numbered deal), Minesweeper Medium, Mahjong Turtle, Nonograms 10 × 10 picture, Sudoku Medium. | Middle difficulty so the daily suits most players. |
| 10 | A missed day breaks the daily streak. The streak counts today if solved, or up to yesterday if today isn't done yet. | Usual daily-streak rule. |
| 11 | Losing a daily (Minesweeper mine, Sudoku third mistake) offers "Try again" on the same board; there's no "new game" for a daily. | The daily is one fixed puzzle per day. |
| 12 | Each game keeps its own daily save, separate from its regular game. | Switching games or settings mid-day can't mix saves up. |

## Stats and streaks

| # | Decision | Why |
|---|----------|-----|
| 13 | A game counts as "played" on its first move, not when opened. | Opening a game to look shouldn't count. |
| 14 | Starting a new game while one is in progress counts as a loss and asks first ("this one counts as a loss"). Dailies never count as losses. | Keeps win rates honest. |
| 15 | Win streak = regular games won in a row, per game. Best time and best score are kept per variant (for example Draw 1 and Draw 3 separately). | Times aren't comparable across variants. |
| 16 | "New best time" only shows when it beats a previous record, not on the very first win. | A first win isn't a record broken. |
| 17 | Stats page: daily streak, best daily streak, dailies solved, a 4-week strip of squares, then one card per game. "Reset all stats" is at the bottom with a confirmation. | No artboard for this screen. |

## Cards (Klondike, Spider, FreeCell)

| # | Decision | Why |
|---|----------|-----|
| 18 | Drag and drop, plus tap to move: tapping a card sends it to the best legal place. Tap to move can be turned off in Settings. | Easiest on phones. |
| 19 | Klondike uses Windows-style scoring (shown as Score). Draw 1 recycling costs 100; Draw 3 recycling is free for 3 passes, then costs 20. | Familiar scoring. |
| 20 | Cards finish themselves when only face-up cards are left (Klondike) or when safe (FreeCell). Undo pauses the automatic moves. | Saves tedious clicks without fighting Undo. |
| 21 | FreeCell uses the classic Microsoft numbered deals (1 to 1,000,000). "Choose a deal number" is in the menu. Deal 11982, the one known unsolvable deal, is skipped for random games and the daily. | Players know these deal numbers. |
| 22 | Draw 1 deals, and every daily, are checked by a solver so a win is always possible (it tries the next deal if it can't find a win in a fraction of a second). This can be turned off in Settings. Draw 3 deals are random and some can't be won. | Avoids impossible deals without making you wait. |
| 23 | Spider won't deal a new row while a column is empty, with a message saying why. | Standard rule. |
| 24 | Three card backs in Themes: Atomic teal (default), Tomato atom, Mustard burst. | The design had one back. These use the same palette and motifs. |

## Logic games

| # | Decision | Why |
|---|----------|-----|
| 25 | Minesweeper sizes: Easy 9 × 9 with 10 mines; Medium 16 × 16 with 40; Hard 30 × 16 with 99. On phones Medium is 10 × 14 with 23 mines and Hard 12 × 20 with 45, so squares stay big enough to tap. | Matches the phone artboard (10 × 14). |
| 26 | The first tap in Minesweeper is always safe and opens an area. Right-click or long-press flags; phones also get a Flag mode button. | Standard and friendly. |
| 27 | Minesweeper hint: shows a square that logic proves safe or a mine. If nothing can be proved, it reveals a safe square and says so. | Avoids forced guessing. |
| 28 | Losing at Minesweeper shows "Kaboom!" with "Try this board again" (same mines). | Lets you learn from the board. |
| 29 | Nonograms: a pack of 50 hand-drawn 10 × 10 pictures, played in order. Each one is checked by the tests to be solvable by logic alone, with no guessing. The picture's name appears when solved. | The design shows "Puzzle 12 of 50". |
| 30 | Nonograms also offers 5 × 5 and 15 × 15 random puzzles, also checked to be solvable by logic. | More variety. |
| 31 | Nonograms: drag to fill a line; right-click crosses (phones use the Cross/Fill switch). The hint fills one square that logic proves, or fixes a wrong square. Auto-cross of finished lines is off by default (Settings). | Auto-cross gives too much away for some players. |
| 32 | Sudoku has Easy, Medium, Hard and Expert. Each puzzle has exactly one solution and is graded by the techniques needed: Easy and Medium need only "singles", Hard needs pairs, Expert needs more. | Difficulty feels right rather than just fewer numbers. |
| 33 | Sudoku shows wrong numbers in red and counts mistakes; three mistakes ends the game. The limit can be turned off in Settings. | From the artboard ("Mistakes 1 of 3"). |
| 34 | Sudoku notes are cleared automatically from the row, column and box when you place a number (can be turned off). | Saves busywork. |
| 35 | Sudoku hint explains the reason ("only 7 fits here", "the only place for a 4 in this row") and selects the square. | Teaches rather than just filling in. |

## Mahjong

| # | Decision | Why |
|---|----------|-----|
| 36 | Real Turtle layout: 144 tiles on 5 layers. | From the handoff. |
| 37 | Every deal can be cleared. Deals are built backwards from a solved board, and the tests replay them to check. | Nothing is more annoying than an impossible deal. |
| 38 | Tile set: dots, bamboo, a "numbers" suit (big tomato numeral, since only 中 is used from Chinese), winds N E S W, red dragon 中, green dragon as a teal atom, white dragon as a teal frame, 4 flowers (starbursts) and 4 seasons (twinkles). Any flower matches any flower; same for seasons. | The artboard shows dots, bamboo, winds, 中, the frame and starbursts. The rest were filled in with the same motifs. |
| 39 | Shuffle rearranges the remaining tiles into a board that can still be cleared. It's unlimited; the win panel shows how many were used. | Friendly. |
| 40 | When no matches are left, a sheet offers Shuffle, Undo or New game. | Clear next step. |
| 41 | Tapping a blocked tile gives a little shake and explains the "free tile" rule. | Helps new players. |

## Look and feel

| # | Decision | Why |
|---|----------|-----|
| 42 | Phone launcher uses one-row tiles (icon, name, group), no tints. | Your approval of the open items. |
| 43 | Stats, Settings and Themes screens were designed to match the rest: cream page, white panels with charcoal borders, Righteous headings, one decorative shape. | No artboards existed for them. |
| 44 | Sounds are soft synthesized "xylophone" chimes, made in code (no audio files). Sound can be turned off and the volume set in Settings. | Small, works offline. |
| 45 | Animation follows the device's "reduce motion" setting, with an override in Settings (Match device / Less / Full). | Accessibility. |
| 46 | Keyboard: Ctrl+Z or U undo, H hint, N new game, Esc back. Grid games support arrow keys and Enter/Space; Sudoku takes number keys, with N for notes (instead of new game) and Delete to erase; Mahjong S shuffles. | Desktop convenience. |
| 47 | A phone held sideways (any screen wider than tall and at most 520 px high) gets its own layout: the top bar becomes a slim rail on the right, so the board gets almost the full height. Mahjong tiles go from about 23 px wide (upright) to about 29 px. | Mahjong's wide Turtle board needs the width; the computer layout's top bar used most of a sideways phone's height. |
| 48 | Minesweeper keeps the phone-sized board when the phone is turned, laid on its side, so rotating mid-game keeps the same game. | Turning the phone shouldn't lose a game in progress. |
| 49 | Each game has a short "How to play" sheet (goal, steps, tips). It opens by itself the first time you open that game, then from the ? button (computer and sideways phone) or the ⋯ menu (upright phone). The Mahjong sheet's tips include "turn your phone sideways", replacing the earlier separate banner. | Not every player knows every game; one sheet beats two pop-ups. |
| 50 | Mahjong on an upright phone has a Zoom button that shows the board at twice the size (tiles about 47 px wide); slide with a finger to reach the ends. The setting is remembered. | Playable but tight at 23 px, per device testing. |
| 51 | The Stats four-week strip starts with today at the top left and goes back in time in reading order. | Filling from the bottom right felt backwards in testing. |
| 52 | Screens size to the part of the screen the browser leaves visible (dvh), so a browser bar at the bottom (Firefox on Android) no longer hides buttons. | Firefox keeps its address bar at the bottom. |
| 53 | Android app: the web code wrapped with Capacitor, app ID io.github.sjg41669.atomicparlor, sideloaded for now. GitHub builds and signs it, because this PC has no Android tools. The signing key lives outside the repo (with a password file) and as two repo secrets. | Installing through Firefox was too fiddly; the same key lets a later Play Store version update sideloaded copies. |
| 54 | In the app, the phone's Back button closes an open menu first, then goes back a screen, then leaves the app from the launcher. The offline helper is skipped, since the app carries its files. | Matches how Android apps behave. |
| 55 | The website and the app keep separate saves and stats. | Android keeps each app's storage apart from the browser's. |
| 56 | The app takes the size of the phone's own bars from Android (Capacitor's injected --safe-area-inset-* values), falling back to the browser's env() values on the website. | On a Galaxy S9 with on-screen Back/Home buttons, env() reported nothing, so those buttons covered the app's bottom row (a tap on Mahjong's Zoom hit Back). |
| 57 | FreeCell explains a refused run move: how long the run is, how many cards can move now, and that emptying a free cell or column allows more. | Testers took the run limit for a bug. |
| 58 | Mahjong has five more layouts sized for phones: Totem (96 tiles), Lantern (84) and Twin Towers (88) are 7 tiles wide by 8 tall, for a phone held upright; Bridge (104, 14 by 5) and Twin Pyramids (140, 13 by 5) are for a phone held sideways. On a Galaxy S9 their tiles are about 45 px and 38 px wide, against 22 to 25 px for the Turtle. | Testers found the Turtle's tiles too small on a phone. Every deal on every layout can be cleared, as before. |
| 59 | The player picks the layout from the options (the chip on a computer, the menu on a phone); Turtle stays the default and nothing switches by itself. Each layout keeps its own game in progress, so switching is not a loss, and best times are kept per layout. | An automatic switch would hide a Turtle game already under way. |
| 60 | Layouts smaller than 144 tiles use a random set of whole groups of four faces. Turtle deals are exactly the same as before. | Keeps each face in fours, and keeps saved games and seeds working. |
| 61 | The Mahjong daily uses the player's chosen layout, and the launcher banner names it. Zoom is shown only for the wide layouts (Turtle, Bridge, Twin Pyramids) on a phone held upright. | The daily is played on the player's own device, so it should be comfortable there; the phone layouts don't need Zoom. |
| 62 | On a computer, when the window is too narrow for the title, stats and buttons on one line, the buttons move to a second line. | They used to slide under the stats (Mahjong at about 1280 px wide with a long layout name, and every game near 1024 px). |
| 63 | Mahjong tiles in a row now touch, and each is drawn over its left and upper neighbours, so a tile's orange-and-black side shows only where the space beside or below it is empty. | Every tile used to show a side, so tiles packed against each other looked raised and free; a tester kept tapping blocked tiles because of it. |
| 64 | A Mahjong option, Blocked tiles: Dimmed (easier), greys the tiles that can't be taken. Off by default. | Many Mahjong apps offer it; spotting free tiles is part of the challenge, so it is a choice. |

## Known issues to check on real devices

- Mahjong on a phone held upright: the whole Turtle board fits but tiles are small (about 23 px wide), as in the phone artboard. Held sideways they are about 29 px (see 47), and upright there is a Zoom button (see 50). The phone layouts (see 58) need checking on real phones.
- Spider on a phone uses small cards (from the artboard's sizes). Check whether they're easy enough to tap.
- Long-press to flag in Minesweeper and drag-painting in Nonograms need checking on a real touch screen.
- Klondike Draw 3 deals can be unwinnable (see 22).
