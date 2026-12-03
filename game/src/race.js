// The race: the grid, the countdown, the clock, the order of the field and the flag. It owns the
// cars and the rivals and is the only place that knows a lap has a number, so the renderer can stay
// a renderer and the cars can stay cars.

import { RACE, CAR, TRACK, TEAMS } from './config.js';
import { advanceLap, createCar, placeCar, separate, stepCar } from './car.js';
import { createDrivers, driverInput } from './ai.js';
import { createRandom } from './random.js';

export const PHASE_GRID = 'grid';
export const PHASE_RACING = 'racing';
export const PHASE_DONE = 'done';

/**
 * Build the field and lay it out on the grid. The person's car starts at the back of the grid, so
 * the race is a climb, and the screenshot of the start shows a full pack.
 */
export function createRace(track, seed) {
  const random = createRandom(seed);
  const cars = [];
  for (let index = 0; index < RACE.cars; index += 1) {
    cars.push(createCar(track, TEAMS[index % TEAMS.length], index));
  }
  const drivers = createDrivers(random, cars.map((car) => car.team));
  const pads = (track.circuit.pads ?? []).map(([fraction, lat]) => {
    const p = track.pointAt(fraction * track.length, lat);
    return { x: p.x, y: p.y, lat, s: fraction * track.length, heading: p.heading };
  });

  const state = {
    phase: PHASE_GRID,
    time: 0,
    countdown: 0,
    bulbs: 0,
    greenAt: 0,
    leader: cars[0],
    finishOrder: [],
    lastEvents: 0,
  };

  function gridSlot(index) {
    // The last row is the person's; the rest fill from the front, two abreast.
    const row = Math.floor(index / 2);
    const side = index % 2 === 0 ? -1 : 1;
    const s = track.length - RACE.gridGap * (row + 1) - (side > 0 ? 9 : 0);
    return { s, lat: side * RACE.gridSpread * 0.7 };
  }

  function reset() {
    state.phase = PHASE_GRID;
    state.time = 0;
    state.countdown = 0;
    state.bulbs = 0;
    state.greenAt = 0;
    state.finishOrder = [];
    state.lastEvents = 0;
    for (let index = 0; index < cars.length; index += 1) {
      const car = cars[index];
      const slot = gridSlot(cars.length - 1 - index);
      placeCar(car, track, slot.s, slot.lat);
      car.lap = -1; // crossing the line on the way out of the grid starts lap 1
      car.lastS = slot.s;
      car.progress = -track.length + slot.s;
      car.lapStart = 0;
      car.bestLap = null;
      car.lapTime = 0;
      car.finished = false;
      car.finishTime = 0;
      car.place = index + 1;
      car.driftAmount = 0;
      car.slip = 0;
    }
    state.leader = cars[0];
    order();
  }

  /** The field in race order: finished cars by their flag, the rest by the road they have covered. */
  function order() {
    const sorted = [...cars].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      return b.progress - a.progress;
    });
    for (let index = 0; index < sorted.length; index += 1) sorted[index].place = index + 1;
    return sorted;
  }

  /** Seconds between a car and the one ahead of it, from the gap in metres over its own pace. */
  function gapAhead(sorted, index) {
    if (index === 0) return 0;
    const car = sorted[index];
    const ahead = sorted[index - 1];
    if (car.finished && ahead.finished) return car.finishTime - ahead.finishTime;
    const gap = ahead.progress - car.progress;
    const pace = Math.max(120, car.speed);
    return gap / pace;
  }

  /**
   * One step of the whole race. The player's input comes from outside; the rivals decide their own.
   * Returns a bit flag of what happened this step (a lap, a bump, the flag).
   */
  function step(dt, playerInput) {
    let events = 0;

    if (state.phase === PHASE_GRID) {
      state.countdown += dt;
      const lit = Math.min(RACE.bulbCount, Math.floor(state.countdown / RACE.bulbSeconds) + 1);
      if (lit !== state.bulbs) state.bulbs = lit;
      if (state.countdown >= RACE.bulbCount * RACE.bulbSeconds + RACE.greenHold) {
        state.phase = PHASE_RACING;
        state.greenAt = state.countdown;
        state.time = 0;
        for (const car of cars) car.lapStart = 0;
      }
      return events;
    }

    if (state.phase === PHASE_RACING) {
      state.time += dt;
      for (let index = 0; index < cars.length; index += 1) {
        const car = cars[index];
        const input = index === 0 ? playerInput : driverInput(drivers[index], car, track, cars, state);
        const before = car.lap;
        stepCar(car, track, input, dt);
        advanceLap(car, track, state.time);
        if (car.lap > before) events |= 1;

        // A boost pad under the wheels: a shove, and a flash on the car.
        for (const pad of pads) {
          if (Math.hypot(car.x - pad.x, car.y - pad.y) > 24) continue;
          if (Math.abs(car.lat - pad.lat) > CAR.padHalfWidth) continue;
          if (car.boost < CAR.padBoost) {
            car.boost = CAR.padBoost;
            car.padFlash = 0.45;
            if (car.index === 0) events |= 8;
          }
        }

        // Sector timing: each third of the lap, against the car's own best third.
        const third = track.length / 3;
        const sector = Math.min(2, Math.max(0, Math.floor(car.s / third)));
        if (car.lap >= 0 && sector !== car.sector) {
          const sectorTime = state.time - car.sectorStart;
          if (sectorTime > 0.6) {
            const best = car.bestSector[car.sector];
            car.sectorDelta = best === null ? 0 : sectorTime - best;
            if (best === null || sectorTime < best) car.bestSector[car.sector] = sectorTime;
            car.lastSector = sectorTime;
          }
          car.sectorStart = state.time;
          car.sector = sector;
        }
        if (car.lap >= RACE.laps && !car.finished) {
          car.finished = true;
          car.finishTime = state.time;
          state.finishOrder.push(car);
          if (car.index === 0) events |= 4;
        }
      }

      for (let a = 0; a < cars.length; a += 1) {
        for (let b = a + 1; b < cars.length; b += 1) {
          if (separate(cars[a], cars[b], dt)) events |= 2;
        }
      }

      // The slipstream: a car within 90 of the one ahead, on the same line, is being towed.
      for (const car of cars) car.draft = 0;
      for (let a = 0; a < cars.length; a += 1) {
        for (let b = 0; b < cars.length; b += 1) {
          if (a === b) continue;
          const behind = cars[a];
          const ahead = cars[b];
          const gap = ahead.progress - behind.progress;
          if (gap < 6 || gap > 90) continue;
          if (Math.abs(ahead.lat - behind.lat) > CAR.width * 0.9) continue;
          behind.draft = Math.max(behind.draft, 1 - gap / 90);
        }
      }

      const sorted = order();
      state.leader = sorted[0];
      if (cars.every((car) => car.finished)) state.phase = PHASE_DONE;
      else if (state.finishOrder.some((car) => car.index === 0) && state.finishOrder.length >= 4) {
        state.phase = PHASE_DONE;
      }
      state.lastEvents = events;
    }

    return events;
  }

  /** The standings as the HUD draws them: place, team, the gap to the car ahead, the lap. */
  function standings() {
    const sorted = order();
    return sorted.map((car, index) => ({
      car,
      place: index + 1,
      gap: gapAhead(sorted, index),
      leader: index === 0,
    }));
  }

  /** What the results board shows: the flag order, the fastest lap, the person's race. */
  function results() {
    const sorted = order();
    const fastest = cars.reduce((best, car) => (car.bestLap !== null && (best === null || car.bestLap < best.bestLap) ? car : best), null);
    return {
      standings: sorted,
      fastest,
      player: cars[0],
      laps: RACE.laps,
      distance: track.length * RACE.laps,
    };
  }

  reset();

  return {
    track,
    pads,
    cars,
    drivers,
    state,
    reset,
    step,
    order,
    standings,
    results,
    get laps() {
      return RACE.laps;
    },
  };
}

/** The car's speed as the readout shows it. */
export function speedKmh(car) {
  return Math.round(Math.abs(car.speed) * CAR.kmhPerUnit);
}

/** A lap time as m:ss.hh. */
export function formatTime(seconds) {
  if (seconds === null || !Number.isFinite(seconds)) return '--:--.--';
  const whole = Math.max(0, seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole - minutes * 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest.toFixed(2)}`;
}

/** The distance either side of the racing surface that still counts as on the road. */
export const SURFACE = TRACK.width / 2;
