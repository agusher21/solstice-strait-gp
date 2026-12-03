// Boot, the one loop, and the screens: title, race, paused, results — three races to a championship.
// The world advances in fixed steps whatever the display does, the camera decides what is in shot,
// and the renderer paints what is there. ?seed= fixes the field's moods and the scenery;
// ?shot=<scene> stages a screenshot instead of playing.

import { BEST_KEY, PALETTE, STEP, VIEW, WORLD } from './config.js';
import { createRandom, hashSeed } from './random.js';
import { createTrack } from './track.js';
import { createRace, PHASE_DONE, PHASE_GRID } from './race.js';
import { createTrackPainter } from './render-track.js';
import { createWeather } from './render-weather.js';
import { createEffects, createMarkLayer, drawField } from './render-cars.js';
import { createCamera, applyCamera, frameOverview } from './camera.js';
import { drawHud, drawResults } from './hud.js';
import { poseScene } from './shots.js';
import { ROUNDS, ROUND_CIRCUITS, createChampionship, awardRound, championshipTable } from './championship.js';
import { TEAMS } from './config.js';

const MAX_FRAME = 0.2;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = params.get('seed') ?? '';
const seed = seedParam === '' ? 20261203 : /^\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : hashSeed(seedParam);

const canvas = document.getElementById('game');
const stage = document.getElementById('stage');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const marks = createMarkLayer(WORLD.width, WORLD.height);
const effects = createEffects(createRandom(seed ^ 0xa11ce));
const camera = createCamera();
const championship = createChampionship();

let round = 0;
let track = createTrack();
let painter = createTrackPainter(track, createRandom(seed ^ 0x5eed));
let weather = createWeather(track.weather);
let race = createRace(track, seed);
let framed = race;
let awarded = false;

/** A round is a circuit, its picture, its weather and its race — all replaced together. */
function loadRound(index) {
  round = index;
  track = createTrack(roundCircuit(index));
  painter = createTrackPainter(track, createRandom(seed ^ (0x5eed + index * 7919)));
  weather = createWeather(track.weather);
  race = createRace(track, seed + index * 101);
  framed = race;
  awarded = false;
  marks.clear();
  camera.zoom = 0.6;
}


function roundCircuit(index) {
  return ROUND_CIRCUITS[index % ROUNDS];
}

function layOut() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  const w = Math.round(VIEW.width * scale);
  const h = Math.round(VIEW.height * scale);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  stage.style.width = `${w}px`;
  stage.style.height = `${h}px`;
  if (shot !== null) {
    canvas.style.width = `${VIEW.width}px`;
    canvas.style.height = `${VIEW.height}px`;
    stage.style.width = `${VIEW.width}px`;
    stage.style.height = `${VIEW.height}px`;
  }
}

/** Paint one frame: the world through the camera, the weather over it, then the interface. */
function paint(screen, time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05090d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.save();
  applyCamera(ctx, camera);
  painter.draw(ctx, camera, time);
  marks.draw(ctx, camera);
  effects.draw(ctx);
  drawField(ctx, framed, time, { night: painter.theme.night });
  weather.spray(ctx, framed.cars);
  ctx.restore();

  weather.draw(ctx, time);

  if (screen === 'title') drawTitle(time);
  else if (screen === 'results') {
    drawResults(ctx, framed, time, {
      round,
      rounds: ROUNDS,
      championship,
      table: championshipTable(championship, TEAMS),
    });
  } else drawHud(ctx, framed, { time, round, rounds: ROUNDS, weather: framed.track.weather });
  if (screen === 'paused') drawPaused();
}

function drawTitle(time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, 'rgba(4,10,16,0.88)');
  g.addColorStop(0.5, 'rgba(4,10,16,0.30)');
  g.addColorStop(1, 'rgba(4,10,16,0.92)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.fillText(`CHAMPIONSHIP · ${ROUNDS} ROUNDS · 6 CARS · ${track.weather.toUpperCase()}`, VIEW.width / 2, 200);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 74px "Trebuchet MS", sans-serif';
  ctx.fillText('SOLSTICE STRAIT', VIEW.width / 2, 278);

  ctx.font = '700 34px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText('GRAND PRIX', VIEW.width / 2, 322);

  ctx.font = '400 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText(`ROUND 1 · ${track.circuit.title} — brake early, drift the hairpins, draft the leader`, VIEW.width / 2, 366);
  ctx.fillText('Tyres wear and fuel burns over the three races: a tidy line wins the championship.', VIEW.width / 2, 392);

  const pulse = 0.55 + 0.45 * Math.sin(time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 22px "Trebuchet MS", sans-serif';
  ctx.fillText('PRESS SPACE OR CLICK TO RACE', VIEW.width / 2, 462);
  ctx.globalAlpha = 1;

  ctx.font = '400 14px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('↑ / W throttle    ↓ / S brake    ← → / A D steer    SPACE handbrake    P pause    R restart', VIEW.width / 2, 528);
  const best = readBest();
  if (best !== null) {
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`YOUR BEST LAP HERE: ${lapClock(best)}`, VIEW.width / 2, 556);
  }
  ctx.textAlign = 'left';
}

function drawPaused() {
  ctx.fillStyle = 'rgba(4,9,14,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 54px "Trebuchet MS", sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
  ctx.font = '400 16px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('P or ESC to resume · R to restart the round', VIEW.width / 2, VIEW.height / 2 + 34);
  ctx.textAlign = 'left';
}

function lapClock(seconds) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest.toFixed(2)}`;
}

function readBest() {
  try {
    const value = Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '');
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private windows keep it for the visit only.
  }
}

// ---------------------------------------------------------------- input

const keys = new Set();
let pointerSteer = 0;
let pointerDown = false;
let confirmWanted = false;
let screen = 'title';

function onKey(event, down) {
  const code = event.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
  if (down) {
    if (code === 'Space' || code === 'Enter') confirmWanted = true;
    keys.add(code);
  } else {
    keys.delete(code);
  }
  if (!down) return;
  if (code === 'KeyR') startRound(round);
  if (code === 'KeyP') togglePause();
}

function togglePause() {
  if (screen === 'race') {
    screen = 'paused';
    announce('Paused.');
  } else if (screen === 'paused') {
    screen = 'race';
    announce('Racing.');
  }
}

function announce(message) {
  status.textContent = message;
}

function startRound(index) {
  loadRound(index);
  screen = 'race';
  announce(`Round ${index + 1}: ${track.circuit.title}.`);
}

function playerInput() {
  const up = keys.has('ArrowUp') || keys.has('KeyW');
  const down = keys.has('ArrowDown') || keys.has('KeyS');
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  const handbrake = keys.has('Space') || keys.has('ShiftLeft');
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  if (steer === 0 && pointerDown) steer = pointerSteer;
  return { throttle: up ? 1 : 0, brake: down ? 1 : 0, steer, handbrake };
}

canvas.addEventListener('pointerdown', (event) => {
  pointerDown = true;
  confirmWanted = true;
  pointerSteer = event.offsetX < VIEW.width / 2 ? -0.6 : 0.6;
  canvas.setPointerCapture?.(event.pointerId);
  event.preventDefault();
});
canvas.addEventListener('pointermove', (event) => {
  if (!pointerDown) return;
  const centre = VIEW.width / 2;
  pointerSteer = Math.max(-1, Math.min(1, (event.offsetX - centre) / 180));
});
window.addEventListener('pointerup', () => {
  pointerDown = false;
});
window.addEventListener('keydown', (event) => onKey(event, true));
window.addEventListener('keyup', (event) => onKey(event, false));
window.addEventListener('resize', layOut);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'race') screen = 'paused';
});

// ---------------------------------------------------------------- the loop

let accumulator = 0;
let previous = 0;
let clock = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const delta = previous === 0 ? 0 : Math.min((now - previous) / 1000, MAX_FRAME);
  previous = now;
  clock += delta;

  if (confirmWanted) {
    confirmWanted = false;
    if (screen === 'title') startRound(0);
    else if (screen === 'results') {
      if (round + 1 < ROUNDS) startRound(round + 1);
      else {
        // The season is over: the next press starts a fresh championship from round 1.
        championship.history.length = 0;
        championship.totals.fill(0);
        championship.round = 0;
        startRound(0);
      }
    } else if (screen === 'paused') togglePause();
  }

  if (screen === 'race') {
    accumulator += delta;
    while (accumulator >= STEP) {
      const events = race.step(STEP, playerInput());
      if (events & 1) announce(`Lap ${Math.min(race.laps, race.cars[0].lap)} of ${race.laps}.`);
      accumulator -= STEP;
    }
    effects.update(delta, framed.cars, marks);
    if (framed.state.phase === PHASE_DONE) {
      if (!awarded) {
        awardRound(championship, framed.track.circuit.id, framed);
        awarded = true;
        const car = framed.cars[0];
        if (car.bestLap !== null) {
          const best = readBest();
          if (best === null || car.bestLap < best) saveBest(car.bestLap);
        }
        announce(`Chequered flag. You finished ${car.place}.`);
      }
      screen = 'results';
    } else {
      followPlayer(delta);
    }
  } else if (screen === 'title') {
    frameOverview(camera, track.bounds, 34 + Math.sin(clock * 0.16) * 24);
    camera.rot = Math.sin(clock * 0.08) * 0.015;
    if (framed.state.phase === PHASE_GRID && clock > 1.5) {
      race.step(STEP, { throttle: 0, brake: 0, steer: 0, handbrake: false });
    }
  } else if (screen === 'results') {
    frameOverview(camera, track.bounds, 30);
  }

  paint(screen, clock);
}

/** The chase camera trails the car, and leans into a corner instead of snapping. */
function followPlayer(delta) {
  const car = framed.cars[0];
  const speedShare = Math.min(1, Math.abs(car.speed) / 320);
  const zoom = 1.85 + speedShare * 0.35;
  const targetRot = -Math.PI / 2 - car.heading;
  const lead = 70 + speedShare * 46;
  const x = car.x + Math.cos(car.heading) * lead;
  const y = car.y + Math.sin(car.heading) * lead;
  const blend = Math.min(1, delta * 9);
  camera.x += (x - camera.x) * blend;
  camera.y += (y - camera.y) * blend;
  let deltaRot = targetRot - camera.rot;
  while (deltaRot > Math.PI) deltaRot -= Math.PI * 2;
  while (deltaRot < -Math.PI) deltaRot += Math.PI * 2;
  camera.rot += deltaRot * Math.min(1, delta * 7);
  camera.zoom += (zoom - camera.zoom) * Math.min(1, delta * 3);
  camera.width = VIEW.width / camera.zoom;
  camera.height = VIEW.height / camera.zoom;
  camera.left = camera.x - camera.width / 2;
  camera.top = camera.y - camera.height / 2;
}

// ---------------------------------------------------------------- start

// A handle for a test harness and a curious player: the state this loop is driving, read-only.
window.__game = {
  get race() {
    return framed;
  },
  get raceNow() {
    return framed;
  },
  get track() {
    return track;
  },
  camera,
  championship,
  startRound,
  get round() {
    return round;
  },
  get screen() {
    return screen;
  },
  snapshot: () => ({
    phase: framed.state.phase,
    time: Number(framed.state.time.toFixed(2)),
    screen,
    round,
    circuit: framed.track.circuit.id,
    lapLength: Math.round(framed.track.length),
    cars: framed.cars.map((car) => ({
      team: car.team.name,
      place: car.place,
      lap: car.lap,
      speed: Math.round(car.speed),
      lat: Number(car.lat.toFixed(1)),
      slip: Math.round(car.slip),
      tyre: Number(car.tyre.toFixed(2)),
      fuel: Number(car.fuel.toFixed(2)),
      draft: Number((car.draft ?? 0).toFixed(2)),
      off: car.offTrack,
      finished: car.finished,
    })),
  }),
};

layOut();

if (shot !== null) {
  // A staged screenshot: pose the round, paint two frames, and tell the capture it is ready.
  const scene = poseScene(shot, seed, { effects, marks, championship });
  round = scene.round ?? 0;
  track = scene.track;
  painter = scene.painter;
  weather = createWeather(track.weather);
  framed = scene.race;
  camera.x = scene.camera.x;
  camera.y = scene.camera.y;
  camera.zoom = scene.camera.zoom;
  camera.rot = scene.camera.rot;
  camera.width = scene.camera.width;
  camera.height = scene.camera.height;
  camera.left = scene.camera.left;
  camera.top = scene.camera.top;
  let painted = 0;
  const paintShot = () => {
    paint(scene.screen ?? 'race', 12.0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paintShot);
} else {
  frameOverview(camera, track.bounds, 34);
  announce('Solstice Strait Grand Prix. Press Space or click to race.');
  requestAnimationFrame(frame);
}

void PHASE_GRID;
