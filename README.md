# Aurora Drift

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/JEFF4RICHA/makefun-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/JEFF4RICHA/makefun-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game for make.fun's "Make the best space exploration game" bounty, $175 in USDC.

## The game

Aurora Drift: fly the survey ship Aurora through the Vela Reach, chart six worlds and two lost signals, and bring the log home to Port Vela before the 12-minute window closes. Fuel is the real enemy — every burn is a decision, and the station is the only place to fill up.

- **A real expedition:** six chartable worlds (a lava world, an ocean world, a ringed giant, a hollowed mine, an ice world, a waiting anomaly) plus two hidden sites — a silent colony ship and a signal that sings back — found only by scanning.
- **Decisions, not chores:** thrust burns fuel, scans cost fuel, charting pays fuel back. The outer worlds are richer, but the trip home gets longer.
- **Feel:** inertia and drift you steer through, a scan pulse that answers, a discovery banner that lands, thrust particles, collision sparks, and a synthesised engine hum that follows your speed.
- **Look:** one star system that reads as a place — nebulae, twinkling starfield, ringed Brume, the scorched star at the centre — plus a live minimap, a discovery log, and a mission clock.
- **Endings:** chart everything and dock home for the full score, or run out of time, fuel or hull and keep what the log holds.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No network, no build step — static files under `game/` only.

Controls: W / ↑ thrust · A / D steer · S brake · Space scan · E chart · click plot a course · P pause · R restart · M mute · Enter launch.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` (Node 22, standard library only).
- `game/` — the playable game as static files: `index.html` and ES modules under `game/src/` (world generation, ship physics, mission state, rendering, sound, input, screenshot scenes).
- `screenshots/` — 3 real renders of the game's own code, staged deterministically with `?shot=start|play|end&seed=1`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Local hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=4bv4gnr8&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
