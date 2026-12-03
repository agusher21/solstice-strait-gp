// The rivals. Each one drives the same car the person does, with the same physics, and differs
// only in what it is willing to risk: how much of the corner's limit it uses, how early it turns
// in, and how much it wobbles. They also look after each other — a rival behind a slower car pulls
// out to pass rather than driving through it — and the race keeps them in touch with the player, so
// a whole three laps stays a fight instead of a procession.

import { CAR, TRACK } from './config.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** One rival's character, fixed by the seed so a staged race always drives the same way. */
export function createDrivers(random, teams) {
  const drivers = [];
  for (let index = 0; index < teams.length; index += 1) {
    drivers.push({
      index,
      /** Share of the corner's limit this driver will use. */
      pace: 0.9 + random() * 0.075,
      /** How far inside the kerb it clips an apex. */
      apex: 0.86 + random() * 0.28,
      /** How far ahead it looks: a calm driver looks further and turns in earlier. */
      vision: 0.42 + random() * 0.2,
      /** A slow sway in the line, so no two rivals take a corner the same way. */
      wobbleRate: 0.35 + random() * 0.5,
      wobblePhase: random() * Math.PI * 2,
      wobbleSize: 4 + random() * 5,
      /** Seconds of this race it has already spent off the road, for the dust it kicks up. */
      dirt: 0,
      /** The side it will pass on when it catches a slower car; it re-picks each time. */
      passSide: random() < 0.5 ? -1 : 1,
      passTimer: 0,
    });
  }
  return drivers;
}

/** The angle from a car's nose to a point, folded into [-PI, PI]. */
function bearing(car, x, y) {
  let delta = Math.atan2(y - car.y, x - car.x) - car.heading;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

/**
 * A rival's input for one step. `race` supplies the clock (for the sway) and the progress leader
 * (for the catch-up that keeps the field honest), `cars` the traffic to look out for.
 */
export function driverInput(driver, car, track, cars, race) {
  const speed = Math.max(0, car.speed);
  const lookahead = 34 + speed * driver.vision;
  const index = track.indexAt(car.s + lookahead);
  const sway = Math.sin(race.time * driver.wobbleRate + driver.wobblePhase) * driver.wobbleSize;

  // Traffic: a car close ahead on a similar line is something to go round.
  let avoid = 0;
  let blocked = false;
  if (driver.passTimer > 0) driver.passTimer -= 1 / 60;
  for (let k = 0; k < cars.length; k += 1) {
    const other = cars[k];
    if (other === car) continue;
    const ahead = other.progress - car.progress;
    if (ahead < 2 || ahead > 96) continue;
    const gap = Math.abs(other.lat - car.lat);
    if (gap > CAR.width * 1.7) continue;
    blocked = ahead < 42 && gap < CAR.width * 1.25;
    if (blocked) {
      // Pick the roomier side once, then commit to it for as long as the pass takes.
      if (driver.passTimer <= 0) {
        const roomLeft = TRACK.width / 2 - (car.lat - 14);
        const roomRight = TRACK.width / 2 + (car.lat + 14);
        driver.passSide = roomLeft > roomRight ? -1 : 1;
        driver.passTimer = 1.4;
      }
      avoid = driver.passSide * (CAR.width * 1.5);
      break;
    }
    avoid = Math.max(avoid, Math.sign(other.lat - car.lat) * -4);
  }

  let lane = clamp(track.lineOffset[index] * driver.apex + sway + avoid, -TRACK.width / 2 + 8, TRACK.width / 2 - 8);

  // A boost pad just up the road is worth crossing the circuit for, if the line allows it.
  if (race.pads !== undefined && avoid === 0) {
    for (const pad of race.pads) {
      const gap = pad.s - car.s;
      if (gap < 20 || gap > 170) continue;
      if (Math.abs(pad.lat - lane) > 34) continue;
      lane += (pad.lat - lane) * 0.6;
      break;
    }
  }
  const target = track.pointAt(car.s + lookahead, lane);
  const wanted = bearing(car, target.x, target.y);
  const steer = clamp(wanted / 0.42, -1, 1);

  // Pace: the geometry's limit, this driver's share of it, and the race's own pull toward a fight.
  const leader = race.leader;
  const behind = leader.progress - car.progress;
  const pull = clamp(behind / 1400, -1, 1) * 0.05;
  let target_speed = track.profile[index] * (driver.pace + pull);
  if (blocked) target_speed *= 0.86;
  const error = target_speed - speed;
  const throttle = clamp(error / 45, 0, 1);
  const brake = clamp(-error / 70, 0, 1);

  // A rival that runs wide lifts and gathers it up instead of ploughing on.
  if (!track.onSurface(car.lat)) {
    driver.dirt = Math.min(1, driver.dirt + 1 / 90);
  } else {
    driver.dirt = Math.max(0, driver.dirt - 1 / 45);
  }

  return {
    throttle: throttle * (1 - brake),
    brake,
    steer,
    handbrake: Math.abs(wanted) > 0.9 && speed > 230 && Math.abs(car.slip) < 30,
  };
}
