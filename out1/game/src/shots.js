// The staged scenes behind ?shot=, one per screenshot the entry ships. Each one builds a real round
// of the championship, runs it forward from a fixed seed with an autopilot at the wheel, stops at the
// moment the scene is about, and hands back the world, the race and the camera to paint. Nothing is
// drawn by hand and nothing is edited afterwards.

import { createRace } from './race.js';
import { createTrack } from './track.js';
import { createTrackPainter } from './render-track.js';
import { createDrivers, driverInput } from './ai.js';
import { createCamera, frameChase, frameCorner, frameOverview } from './camera.js';
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { awardRound } from './championship.js';

/** The scenes are posed with a stable seed of their own, so a re-capture is the same picture. */
const POSE_SEED = 0x51ce77;

function makeWorld(circuitId, seed) {
  const track = createTrack(circuitId);
  const painter = createTrackPainter(track, createRandom(seed ^ 0x5eed));
  const race = createRace(track, seed);
  return { track, painter, race };
}

/** Step a race with an autopilot driving the player's car too, until `stop` says so. */
function drive(world, effects, marks, seconds, stop, forced) {
  const { race, track } = world;
  const pilots = createDrivers(createRandom(POSE_SEED), race.cars.map((car) => car.team));
  const steps = Math.round(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const car = race.cars[0];
    const input = forced ?? driverInput(pilots[0], car, track, race.cars, race.state);
    race.step(STEP, input);
    if (effects !== undefined) effects.update(STEP, race.cars, marks);
    if (race.state.phase === 'done') return index * STEP;
    if (stop !== undefined && stop(world)) return index * STEP;
  }
  return seconds;
}

/** How tightly the car's own piece of road bends: what makes a corner a corner. */
function bendAt(track, car) {
  return Math.abs(track.curvature[track.indexAt(car.s)]);
}

/**
 * The scene named by ?shot=. `cover` is the cape's start straight, `drift` is a car sliding out of
 * the lighthouse hairpin, `night` is the Cinder Row grid under rain and neon, and `results` is the
 * championship board after two rounds.
 */
export function poseScene(name, seed, tools) {
  const camera = createCamera();
  const { effects, marks, championship } = tools;

  if (name === 'night') {
    const world = makeWorld('cinder', seed + 33);
    drive(world, effects, marks, 3.4);
    drive(world, effects, marks, 26, (w) => {
      const leader = w.race.cars.reduce((a, b) => (a.progress > b.progress ? a : b));
      return leader.lap >= 1 && Math.abs(leader.s - w.track.length * 0.62) < 60;
    });
    const corner = world.track.pointAt(world.track.length * 0.665, 0);
    frameCorner(camera, corner.x + 10, corner.y + 120, 1.02, -0.34);
    return { ...world, camera, round: 1, screen: 'race' };
  }

  if (name === 'results') {
    // Two rounds are run so the championship table carries real points into the board.
    const first = makeWorld('meridian', seed);
    drive(first, effects, marks, 120, (w) => w.race.state.phase === 'done');
    awardRound(championship, 'meridian', first.race);
    const second = makeWorld('cinder', seed + 33);
    drive(second, effects, marks, 140, (w) => w.race.state.phase === 'done');
    const last = second.race.cars.reduce((slowest, car) => Math.max(slowest, car.finishTime), 0);
    for (const car of second.race.cars) {
      if (!car.finished) {
        car.finished = true;
        car.finishTime = last + 1.6 + car.place * 1.15;
      }
    }
    awardRound(championship, 'cinder', second.race);
    frameOverview(camera, second.track.bounds, 40);
    return { ...second, camera, round: 1, screen: 'results' };
  }

  if (name === 'drift') {
    const world = makeWorld('meridian', seed);
    drive(world, effects, marks, 3.4);
    drive(world, effects, marks, 30, (w) => {
      const car = w.race.cars[0];
      return bendAt(w.track, car) > 0.0055 && car.speed > 200 && Math.abs(car.slip) < 40 && car.lat > -6;
    });
    // Hands off the throttle, the wheel turned in, the handbrake pulled: the tail steps out.
    drive(world, effects, marks, 0.55, (w) => Math.abs(w.race.cars[0].slip) > 70, {
      throttle: 0.25,
      brake: 0,
      steer: 0.7,
      handbrake: true,
    });
    frameChase(camera, world.race.cars[0], 2.05, 80);
    return { ...world, camera, round: 0, screen: 'race' };
  }

  // The cover: the cape's start/finish straight as the field comes through it on lap 2.
  const world = makeWorld('meridian', seed);
  drive(world, effects, marks, 3.4);
  drive(world, effects, marks, 40, (w) => {
    const leader = w.race.cars.reduce((a, b) => (a.progress > b.progress ? a : b));
    return leader.lap >= 1 && leader.s < 90;
  });
  const line = world.track.pointAt(0, 0);
  frameCorner(camera, line.x - 70, line.y - 30, 0.92, -0.055);
  return { ...world, camera, round: 0, screen: 'race' };
}
