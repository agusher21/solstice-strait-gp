# solstice-strait-gp

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/agusher21/solstice-strait-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/agusher21/solstice-strait-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Solstice Strait Grand Prix** — a top-down racing championship over three circuits:

| Round | Circuit | World | Weather |
| --- | --- | --- | --- |
| 1 | Meridian Point | the cape at dusk | clear |
| 2 | Cinder Row | a neon street grid | rain, wet grip, spray |
| 3 | Hollow Mesa | a canyon in the heat haze | dust |

Three laps and six cars a round, points to the top six, and a championship table that carries between
them. The cape has a long pit straight, a fast right at Turn 1, the tight Lighthouse hairpin and the
esses through its middle; Cinder Row is square street corners with chamfered fillets and a long back
straight; Hollow Mesa is fast, wide and flowing with a hairpin at the mesa. Each circuit has three
boost pads on its kerbs — chevrons on the tarmac that shove a car along — and the rivals will cross the
road to take one. Running wide costs grip, the handbrake turns a tidy line into a drift with tyre smoke
and rubber left on the road, a held slide pays back as a drift boost, and tucking in behind a rival
pulls you along in its slipstream. Tyres wear and fuel burns across a race, and both bite into the
car's pace, so a tidy line wins. The HUD times each third of the lap against the car's best, and the
map in the corner carries every car's dot.

Five rivals drive the same car with their own pace, their own line and their own idea of when to pass.

Everything is plain static files: no build step, no network request, no library.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Then open <http://localhost:8080>. **↑ / W** throttle, **↓ / S** brake, **← → / A D** steer,
**Space** handbrake (drift), **P** pause, **R** restart. A mouse click starts the race and steers
toward the pointer.

## The entry

- `game/` — the game: `index.html` plus ES modules in `game/src/` (the three circuits and their
  worlds, track geometry, car physics with wear and fuel, the rivals' driver, the race, the
  championship, the cameras, the track and world painters, the weather, the cars, the HUD, the staged
  shots).
- `screenshots/` — four frames of the game itself, captured from `?shot=` scenes at 1280×720.
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
  with `vendor/makefun-game.ts`, unchanged from the kit.
- `shots.json` — the scenes each screenshot was taken from (`?shot=cover|drift|night|results`).

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts     # writes out/game, out/screenshots, out/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=w513bxaz&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
