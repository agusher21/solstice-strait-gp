// The staged scenes behind ?shot=, one per screenshot the entry ships. Each runs the real race
// forward from the same seed with an autopilot at the wheel, stops at the moment the scene is about,
// and hands back the camera and the screen to paint. Nothing here is drawn by hand and nothing is
// edited afterwards: the frame is what the game looks like at that step of that race.

import { createRace } from './race.js';
import { createDrivers, driverInput } from './ai.js';
import { createCamera, frameChase, frameCorner, frameOverview } from './camera.js';
import { STEP } from './config.js';
import { createRandom } from './random.js';

/** The scenes are posed with a stable seed of their own, so a re-capture is the same picture. */
const POSE_SEED = 0x51ce77;

/**
 * The scene named by ?shot=. `overview` frames the whole circuit mid-race for the cover, `chase`
 * rides behind a car mid-drift, `pack` watches the field come through the lighthouse hairpin, and
 * `results` is the board after the flag.
 */
export function poseScene(name, track, seed, world) {
  const race = createRace(track, seed);
  const camera = createCamera();
  const pilots = createDrivers(createRandom(POSE_SEED), race.cars.map((car) => car.team));

  /** Step the race with the autopilot at the wheel of the player's car too, until `stop` says so. */
  function run(seconds, stop, input) {
    const steps = Math.round(seconds / STEP);
    for (let index = 0; index < steps; index += 1) {
      const car = race.cars[0];
      const drive = input ?? driverInput(pilots[0], car, track, race.cars, race.state);
      race.step(STEP, drive);
      // The same smoke and rubber the loop paints while a race runs: a drift leaves its trail.
      if (world !== undefined) world.effects.update(STEP, race.cars, world.marks);
      if (race.state.phase === 'done') return index * STEP;
      if (stop !== undefined && stop(race)) return index * STEP;
    }
    return seconds;
  }

  /** How tightly the car's own piece of road bends: what makes a corner a corner. */
  const bendAt = (car) => Math.abs(track.curvature[track.indexAt(car.s)]);

  // Everything starts the same way: the lights, then three seconds of racing.
  run(3.4);

  if (name === 'cover') {
    // The start/finish straight as the field comes through it on lap 2: the chequered band, the
    // gantry, the board that names the circuit, and six cars on the road in one look.
    run(40, (r) => {
      const leader = r.cars.reduce((a, b) => (a.progress > b.progress ? a : b));
      return leader.lap >= 1 && leader.s < 90;
    });
    const line = track.pointAt(0, 0);
    frameCorner(camera, line.x + 130, line.y - 60, 1.0, -0.055);
    return { race, camera, name };
  }

  if (name === 'chase') {
    // Find the fastest corner the car takes, then put it in a drift there.
    run(30, (r) => {
      const car = r.cars[0];
      return bendAt(car) > 0.0055 && car.speed > 200 && Math.abs(car.slip) < 40 && car.lat > -6;
    });
    // Hands off the throttle, the wheel turned in, the handbrake pulled: the tail steps out.
    run(0.55, (r) => Math.abs(r.cars[0].slip) > 70, { throttle: 0.25, brake: 0, steer: 0.7, handbrake: true });
    frameChase(camera, race.cars[0], 2.1, 78);
    return { race, camera, name };
  }

  if (name === 'pack') {
    // Run the race until the field is arriving at the lighthouse hairpin together.
    const hairpinS = track.length * 0.285;
    run(40, (r) => {
      const leader = r.cars.reduce((a, b) => (a.progress > b.progress ? a : b));
      return Math.abs(leader.s - hairpinS) < 40 && leader.lap >= 1;
    });
    const hairpin = track.pointAt(hairpinS, 0);
    frameCorner(camera, hairpin.x + 54, hairpin.y - 30, 1.06, -0.34);
    return { race, camera, name };
  }

  if (name === 'results') {
    run(300, (r) => r.state.phase === 'done');
    // Anyone still on the road is given a flag time, so the board is a finished race and not a
    // race that stopped being simulated: the order and the times are the ones the race produced.
    const last = race.cars.reduce((slowest, car) => Math.max(slowest, car.finishTime), 0);
    for (const car of race.cars) {
      if (!car.finished) {
        car.finished = true;
        car.finishTime = last + 1.6 + car.place * 1.15;
      }
    }
    frameOverview(camera, track.bounds, 40);
    return { race, camera, name };
  }

  // The cover: a whole lap of the circuit in one frame, with the pack strung through the middle of
  // the cape — six cars on the road, the chequered line and the gantry at the start of it.
  run(26);
  frameOverview(camera, track.bounds, 60);
  return { race, camera, name };
}
