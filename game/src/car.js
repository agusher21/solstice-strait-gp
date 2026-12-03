// A car: its place, the direction it points, and the speed it carries. The model is arcade, not
// simulation — throttle, brake, steer and a handbrake, with grip that fades sideways into a drift —
// but it always answers the same question the same way: what does one step of input do to it?
// Nothing here draws and nothing here knows about the race.

import { CAR, TRACK } from './config.js';

export function createCar(track, team, index) {
  return {
    index,
    team,
    x: 0,
    y: 0,
    heading: 0,
    vx: 0,
    vy: 0,
    /** Speed along the car's own nose: what the readout shows and what the engine pulls. */
    speed: 0,
    /** Sideways slip: the drift, and what the smoke and the marks are drawn from. */
    slip: 0,
    /** Lap bookkeeping; `progress` is metres of race covered, which orders the field. */
    lap: 0,
    s: 0,
    lat: 0,
    progress: 0,
    lastS: 0,
    lapStart: 0,
    bestLap: null,
    lapTime: 0,
    finished: false,
    finishTime: 0,
    place: index + 1,
    offTrack: false,
    driftAmount: 0,
    throttle: 0,
    braking: 0,
    steer: 0,
    handbrake: false,
    bumpTimer: 0,
    wobble: 0,
    /** 0 to 1: how deep in another car's slipstream this car is. */
    draft: 0,
    /** Tyres left, 1 to 0: a worn set has less grip and a longer slide. */
    tyre: 1,
    /** Fuel left, 1 to 0: the engine is weaker as the tank empties. */
    fuel: 1,
    /** Seconds of drift-boost still to spend, earned by holding a slide. */
    boost: 0,
    /** How long the current slide has lasted, and the boost it is building. */
    slide: 0,
    /** A boost pad just taken: seconds of the flash that says so. */
    padFlash: 0,
    /** Which third of the lap the car is in, when that third began, and the last third's time. */
    sector: 0,
    sectorStart: 0,
    lastSector: 0,
    sectorDelta: 0,
    bestSector: [null, null, null],
  };
}

/** Put a car on the road at a lap distance and an offset, pointing along the road. */
export function placeCar(car, track, s, lat) {
  const p = track.pointAt(s, lat);
  car.x = p.x;
  car.y = p.y;
  car.heading = p.heading;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.slip = 0;
  car.s = s;
  car.lastS = s;
  car.lat = lat;
  return car;
}

/**
 * One fixed step of the car's own physics. `input` is { throttle: 0..1, brake: 0..1, steer: -1..1,
 * handbrake: boolean }. The road's grip is read from the offset the car has from the centre line,
 * so running wide costs speed and steering the same way it would on a real kerb-free corner.
 */
export function stepCar(car, track, input, dt) {
  const cos = Math.cos(car.heading);
  const sin = Math.sin(car.heading);
  // The car's own frame: forward along its nose, right across its body.
  const forward = car.vx * cos + car.vy * sin;
  const lateral = -car.vx * sin + car.vy * cos;

  const surface = TRACK.offTrack;
  const onTrack = Math.abs(car.lat) <= surface;
  car.offTrack = !onTrack;

  const wet = track.weather === 'rain' ? 0.82 : 1;
  const wear = 0.72 + 0.28 * car.tyre;
  const grip = (input.handbrake ? CAR.gripHandbrake : onTrack ? CAR.gripTrack : CAR.gripGrass) * wear * wet;
  const topSpeed = onTrack ? CAR.topSpeed : CAR.topSpeed * 0.58;

  // Engine and brakes act along the nose; a car that is already sliding loses some of the pull.
  let speed = forward;
  const traction = 1 - Math.min(0.55, Math.abs(lateral) / 260);
  if (input.throttle > 0 && speed < topSpeed) {
    const headroom = Math.max(0, 1 - Math.max(0, speed) / topSpeed);
    // An empty tank and a worn set of tyres both bite into what the engine can put down.
    const power = (0.82 + 0.18 * car.fuel) * (0.9 + 0.1 * car.tyre);
    speed += CAR.accel * input.throttle * traction * headroom * power * dt;
  }
  // Drift boost: a long, held slide pays back as a shove out of the corner.
  if (Math.abs(lateral) > CAR.driftSlip * 1.1 && Math.abs(speed) > 150) {
    car.slide = Math.min(2, car.slide + dt);
    if (car.slide > 0.65 && car.boost <= 0) {
      car.boost = 1.15;
      car.slide = 0;
    }
  } else {
    car.slide = Math.max(0, car.slide - dt * 2);
  }
  if (car.padFlash > 0) car.padFlash = Math.max(0, car.padFlash - dt);
  if (car.boost > 0) {
    car.boost = Math.max(0, car.boost - dt);
    speed += CAR.draftPush * 1.5 * dt;
  }
  // Fuel burns with throttle; tyres wear with slip and with speed through a corner.
  car.fuel = Math.max(0, car.fuel - input.throttle * (0.0052 + 0.0022 * (1 - car.fuel)) * dt);
  car.tyre = Math.max(0, car.tyre - (0.0052 + Math.min(0.012, Math.abs(lateral) / 9000)) * dt);
  if (input.brake > 0) {
    if (speed > 0) speed = Math.max(0, speed - CAR.brake * input.brake * dt);
    else speed = Math.max(-CAR.reverse, speed - CAR.reverse * input.brake * dt);
  }
  if (input.throttle <= 0 && input.brake <= 0) {
    speed -= speed * 0.55 * dt;
  }
  // Tucked in behind another car the air is thinner: the slipstream pulls a car along.
  if (car.draft > 0 && input.throttle > 0.3) speed += CAR.draftPush * car.draft * dt;
  if (!onTrack) speed -= speed * CAR.grassDrag * dt;
  speed = Math.min(topSpeed, Math.max(-CAR.reverse, speed));

  // Steering: the yaw rate tapers with speed, so a fast car turns wide and a slow one turns in.
  const speedShare = Math.min(1, Math.abs(speed) / CAR.topSpeed);
  const bite = Math.min(1, Math.abs(speed) / 90);
  const yaw = CAR.turnRate * (1 - CAR.turnFade * speedShare) * bite * input.steer;
  // A drifting car still rotates: the handbrake keeps the nose lively while the tail goes.
  const rotation = yaw * dt * (input.handbrake ? 1.22 : 1);

  // Grip kills sideways speed; the handbrake lets it live, which is the drift.
  const slipped = lateral * Math.exp(-grip * dt);
  car.slip = slipped;
  car.driftAmount += ((Math.abs(slipped) > CAR.driftSlip ? 1 : 0) - car.driftAmount) * Math.min(1, dt * 8);

  // The velocity is rebuilt in the frame the step started in and the nose then turns under it: the
  // momentum does not turn with the wheel, and the difference between the two is the slip.
  car.vx = cos * speed - sin * slipped;
  car.vy = sin * speed + cos * slipped;
  car.heading += rotation;
  car.speed = speed;

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Where that puts the car on the circuit.
  const at = track.project(car.x, car.y);
  car.s = at.s;
  car.lat = at.lat;
  if (car.bumpTimer > 0) car.bumpTimer = Math.max(0, car.bumpTimer - dt);
  return at;
}

/** Keep two cars from sharing a piece of road: push both apart, and both lose a little speed. */
export function separate(a, b, dt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const reach = (CAR.length + CAR.width) * 0.56;
  const dist = Math.hypot(dx, dy);
  if (dist > reach || dist < 1e-4) return false;
  const overlap = (reach - dist) / reach;
  const ux = dx / dist;
  const uy = dy / dist;
  const push = CAR.bump * overlap * dt * 6;
  a.x -= ux * push;
  a.y -= uy * push;
  b.x += ux * push;
  b.y += uy * push;
  a.bumpTimer = 0.18;
  b.bumpTimer = 0.18;
  return true;
}

/** The lap a car is on, given the distance it was at last step and the one it is at now. */
export function advanceLap(car, track, raceTime) {
  const half = track.length / 2;
  if (car.lastS > half && car.s < half) {
    car.lap += 1;
    const lapTime = raceTime - car.lapStart;
    // The first crossing is the start of lap 1, not a lap finished: it only opens the clock.
    if (car.lap >= 1 && lapTime > 1 && (car.bestLap === null || lapTime < car.bestLap)) {
      car.lapTime = lapTime;
      car.bestLap = lapTime;
    }
    car.lapStart = raceTime;
  }
  car.lastS = car.s;
  car.progress = car.lap * track.length + car.s;
}
