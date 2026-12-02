// Boot, the one loop, and the screens: title, race, paused, results. The world advances in fixed
// steps whatever the display does, the camera decides what is in shot, and the renderer paints what
// is there. ?seed= fixes the field's moods; ?shot=<scene> stages a screenshot instead of playing.

import { BEST_KEY, PALETTE, STEP, VIEW, WORLD } from './config.js';
import { createRandom, hashSeed } from './random.js';
import { createTrack } from './track.js';
import { createRace, PHASE_DONE, PHASE_GRID, PHASE_RACING } from './race.js';
import { createTrackPainter } from './render-track.js';
import { createEffects, createMarkLayer, drawField } from './render-cars.js';
import { createCamera, applyCamera, frameChase, frameOverview } from './camera.js';
import { drawHud, drawLights, drawResults } from './hud.js';
import { poseScene } from './shots.js';

const MAX_FRAME = 0.2;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = params.get('seed') ?? '';
const seed = seedParam === '' ? 20261203 : /^\d+$/.test(seedParam) ? Number(seedParam) >>> 0 : hashSeed(seedParam);

const canvas = document.getElementById('game');
const stage = document.getElementById('stage');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const track = createTrack();
const painter = createTrackPainter(track, createRandom(seed ^ 0x5eed));
const marks = createMarkLayer(WORLD.width, WORLD.height);
const effects = createEffects(createRandom(seed ^ 0xa11ce));
const race = createRace(track, seed);
let framed = race;
const camera = createCamera();

function layOut() {
  // The frame is always the logical size: the canvas is letterboxed into the window, so a capture at
  // 1280x720 and a player's window show the same picture, only bigger.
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

/** Paint one frame: the world through the camera, then the interface over it. */
function paint(screen, time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05090d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.save();
  applyCamera(ctx, camera);
  painter.draw(ctx, camera, time);
  marks.draw(ctx);
  effects.draw(ctx);
  drawField(ctx, framed, time);
  ctx.restore();

  if (screen === 'title') drawTitle(time);
  else if (screen === 'results') drawResults(ctx, framed, time);
  else drawHud(ctx, framed, { time });
  if (screen === 'paused') drawPaused();
}

function drawTitle(time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, 'rgba(4,10,16,0.86)');
  g.addColorStop(0.55, 'rgba(4,10,16,0.35)');
  g.addColorStop(1, 'rgba(4,10,16,0.9)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.fillText('MERIDIAN POINT · 3 LAPS · 6 CARS', VIEW.width / 2, 214);

  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 82px "Trebuchet MS", sans-serif';
  ctx.fillText('SOLSTICE STRAIT', VIEW.width / 2, 296);

  ctx.font = '700 40px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText('GRAND PRIX', VIEW.width / 2, 344);

  ctx.font = '400 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('A circuit along the cape: brake early for the lighthouse hairpin,', VIEW.width / 2, 392);
  ctx.fillText('run wide and the grass will cost you the pack.', VIEW.width / 2, 416);

  const pulse = 0.55 + 0.45 * Math.sin(time * 3);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '700 22px "Trebuchet MS", sans-serif';
  ctx.fillText('PRESS SPACE OR CLICK TO RACE', VIEW.width / 2, 486);
  ctx.globalAlpha = 1;

  ctx.font = '400 14px "Trebuchet MS", sans-serif';
  ctx.fillStyle = PALETTE.inkDim;
  ctx.fillText('↑ / W throttle    ↓ / S brake    ← → / A D steer    SPACE handbrake    P pause    R restart', VIEW.width / 2, 552);
  const best = readBest();
  if (best !== null) {
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText(`YOUR BEST LAP HERE: ${lapClock(best)}`, VIEW.width / 2, 582);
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
  ctx.fillText('P or ESC to resume · R to restart', VIEW.width / 2, VIEW.height / 2 + 34);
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

function onKey(event, down) {
  const code = event.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
  if (down) {
    if (code === 'Space' || code === 'Enter') confirmWanted = true;
    keys.add(code);
  } else {
    keys.delete(code);
  }
  keyScreen(code, down);
}

function keyScreen(code, down) {
  if (!down) return;
  if (code === 'KeyR') startRace();
  if (code === 'KeyP' || code === 'Escape') togglePause();
}

let screen = 'title';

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

function startRace() {
  marks.clear();
  race.reset();
  screen = 'race';
  camera.zoom = 1.5;
  announce('Race started. Three laps.');
}

function playerInput() {
  const up = keys.has('ArrowUp') || keys.has('KeyW');
  const down = keys.has('ArrowDown') || keys.has('KeyS');
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  const handbrake = keys.has('Space') || keys.has('ShiftLeft');
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  if (steer === 0 && pointerDown) steer = pointerSteer;
  return {
    throttle: up ? 1 : 0,
    brake: down ? 1 : 0,
    steer,
    handbrake,
  };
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
let resultsShownAt = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const delta = previous === 0 ? 0 : Math.min((now - previous) / 1000, MAX_FRAME);
  previous = now;
  clock += delta;

  if (confirmWanted) {
    confirmWanted = false;
    if (screen === 'title' || screen === 'results') startRace();
    else if (screen === 'paused') togglePause();
  }

  if (screen === 'race') {
    accumulator += delta;
    while (accumulator >= STEP) {
      const events = race.step(STEP, playerInput());
      if (events & 1) announce(`Lap ${Math.min(race.laps, race.cars[0].lap)} of ${race.laps}.`);
      accumulator -= STEP;
    }
    effects.update(delta, framed.cars, marks);
    if (race.state.phase === PHASE_DONE) {
      const car = race.cars[0];
      if (car.bestLap !== null) {
        const best = readBest();
        if (best === null || car.bestLap < best) saveBest(car.bestLap);
      }
      screen = 'results';
      resultsShownAt = clock;
      announce(`Chequered flag. You finished ${race.cars[0].place}.`);
    } else {
      followPlayer(delta);
    }
  } else if (screen === 'title') {
    // A slow drift over the whole cape, so the title screen shows the circuit it is about.
    frameOverview(camera, track.bounds, 30 + Math.sin(clock * 0.16) * 26);
    camera.rot = Math.sin(clock * 0.08) * 0.015;
    const car = race.cars[0];
    if (race.state.phase === PHASE_GRID && clock > 2) {
      // The grid lights a car at a time while the title sits there.
      race.step(STEP, { throttle: 0, brake: 0, steer: 0, handbrake: false });
    }
    void car;
  } else if (screen === 'results') {
    frameOverview(camera, track.bounds, 30);
  }

  paint(screen, clock);
}

/** The chase camera trails the car, and leans into a corner instead of snapping. */
function followPlayer(delta) {
  const car = race.cars[0];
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
  race,
  track,
  camera,
  startRace,
  get raceNow() {
    return framed;
  },
  get screen() {
    return screen;
  },
  snapshot: () => ({
    phase: framed.state.phase,
    time: Number(framed.state.time.toFixed(2)),
    lapLength: Math.round(track.length),
    screen,
    cars: framed.cars.map((car) => ({
      team: car.team.name,
      place: car.place,
      lap: car.lap,
      speed: Math.round(car.speed),
      lat: Number(car.lat.toFixed(1)),
      slip: Math.round(car.slip),
      off: car.offTrack,
      finished: car.finished,
    })),
  }),
};

layOut();

if (shot !== null) {
  // A staged screenshot: pose the race, paint two frames, and tell the capture it is ready.
  const scene = poseScene(shot, track, seed, { effects, marks });
  framed = scene.race;
  camera.x = scene.camera.x;
  camera.y = scene.camera.y;
  camera.zoom = scene.camera.zoom;
  camera.rot = scene.camera.rot;
  camera.width = scene.camera.width;
  camera.height = scene.camera.height;
  camera.left = scene.camera.left;
  camera.top = scene.camera.top;
  race.state.phase = shot === 'results' ? PHASE_DONE : PHASE_RACING;
  let painted = 0;
  const paintShot = () => {
    paint(shot === 'results' ? 'results' : 'race', 12.0);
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
void PHASE_RACING;
void frameChase;
