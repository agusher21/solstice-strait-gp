# solstice-strait-gp

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/agusher21/solstice-strait-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/agusher21/solstice-strait-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Solstice Strait Grand Prix** — a top-down circuit racer along the Meridian Point cape. Three laps,
six cars, one sunset. The circuit has a long pit straight, a fast right at Turn 1, the tight
Lighthouse hairpin, the esses through the middle of the cape and the Windward sweeper; running wide
costs grip, and the handbrake turns a tidy line into a drift with tyre smoke and rubber left on the
road. Five rivals drive the same car with their own pace, their own line and their own idea of when
to pass.

Everything is plain static files: no build step, no network request, no library.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080>. **↑ / W** throttle, **↓ / S** brake, **← → / A D** steer,
**Space** handbrake (drift), **P** pause, **R** restart. A mouse click starts the race and steers
toward the pointer.

## The entry

- `game/` — the game: `index.html` plus ES modules in `game/src/` (track geometry, car physics, the
  rivals' driver, the race, the cameras, the track painter, the cars, the HUD, the staged shots).
- `screenshots/` — four frames of the game itself, captured from `?shot=` scenes at 1280×720.
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
  with `vendor/makefun-game.ts`, unchanged from the kit.
- `shots.json` — the scenes each screenshot was taken from (`?shot=overview|chase|pack|results`).

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts     # writes out/game, out/screenshots, out/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=w513bxaz&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
