# Harbor Derby — Five-a-Side

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/udinudin893/best-soccer-game-20261207-1600-v3/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/udinudin893/best-soccer-game-20261207-1600-v3/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Harbor Derby** is an original two-minute five-a-side soccer game that
runs entirely in the browser from static files — no build step, no
network calls. Ember City (red, you) take on the Port Mariners (blue)
on a striped harbor-side pitch with full markings, two goals, a
scoreboard and a running clock.

## How to play

Serve the `game/` folder with any static file server (for example
`node serve.ts` from this repository) and open it in desktop Chrome.

- **Move:** WASD or arrow keys — the marker picks your nearest player,
  and control switches automatically as the ball moves.
- **Sprint:** hold Shift. Sprinting drains the stamina arc around your
  player; tired legs are slower legs.
- **Pass:** J or right-click. Passes are led into your team-mate's run,
  and the receiver is picked for forward position and openness.
- **Shoot:** K, or left-click to shoot toward the mouse pointer.
- Goals bring confetti, a roaring crowd and a kickoff for the other
  side. When the two minutes run out, the full-time screen shows the
  score and the shot counts — press Enter for a rematch.

## What's inside

- `game/src/config.js` — pitch, goal, match and team definitions.
- `game/src/match.js` — the match state machine: title, kickoffs,
  open play, goal celebrations and full time; possession, tackles,
  keeper handling and scoring.
- `game/src/ai.js` — team brains: formation shape, pressing, support
  runs, pass selection and the goalkeeper's positioning.
- `game/src/players.js` and `game/src/ball.js` — the two physics
  bodies: steering, stamina and ball control; friction, bounces and
  goal detection.
- `game/src/render.js` — every pixel: the striped pitch and its
  markings, kits with numbers, the scoreboard bar, banners and
  confetti.
- `game/src/input.js` and `game/src/audio.js` — keyboard/mouse, and a
  fully synthesized WebAudio soundscape (kicks, whistle, crowd).
- `main.ts` hands the game in: it copies `game/` and `screenshots/`
  to the output directory and writes the dossier with the kit's
  `buildDossier`.

Sounds are synthesized, names and art are original, and the whole
game is plain ES modules — open `game/index.html` and play.
