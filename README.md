# VOIDLIGHT SURVEY

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/ramadansyahp36-cell/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/ramadansyahp36-cell/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A space exploration game for the make.fun bounty
**"Make the best space exploration game"**
(`best-space-exploration-game-20261204-1200`).

Pilot the survey ship **SS Lumen** across the **Kepler Verge** — seven original
star systems, fourteen worlds — scan every planet, harvest Kristal, Data and
Kredit, dodge asteroids, and refuel at gas giants or Relay Lumen station.
Survey all 14 worlds to complete the mission. Hull 0 = ship lost.

## How to play

- **WASD / arrow keys** — thrust
- **E or click** — scan a planet when in range (dashed ring shows the scan)
- **P / Esc** — pause
- Gas giants refuel the ship; Relay Lumen (centre) refuels and repairs.
- Asteroids damage the hull on impact.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Static files only — no network requests, no assets, all sound is synthesised
WebAudio. Screenshots are staged deterministically with
`?shot=start|play|end&seed=1` (see `shots.json`).

## Layout

- `main.ts` — hands `game/` and `screenshots/` in via `vendor/makefun-game.ts`
- `game/index.html`, `game/src/` — the game (canvas 2D, ES modules)
- `screenshots/` — 1-start, 2-play, 3-end (JPEG, each ≤ 256 KiB)

Original work: all names, art, sound and code were created for this entry.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
