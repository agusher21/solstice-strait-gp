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

  const grip = input.handbrake ? CAR.gripHandbrake : onTrack ? CAR.gripTrack : CAR.gripGrass;
  const topSpeed = onTrack ? CAR.topSpeed : CAR.topSpeed * 0.58;

  // Engine and brakes act along the nose; a car that is already sliding loses some of the pull.
  let speed = forward;
  const traction = 1 - Math.min(0.55, Math.abs(lateral) / 260);
  if (input.throttle > 0 && speed < topSpeed) {
    const headroom = Math.max(0, 1 - Math.max(0, speed) / topSpeed);
    speed += CAR.accel * input.throttle * traction * headroom * dt;
  }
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
