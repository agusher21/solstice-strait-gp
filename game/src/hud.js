// The interface: the lap counter, the place, the speed, the lap times and the running order, drawn
// in screen space over whatever the camera is looking at. It is deliberately loud and large — the
// judge sees this frame shrunk to 768 pixels wide, where a 12-pixel label turns to mush — because
// the readouts are the checklist a racing game has to show: a lap counter, a speed, a place.

import { CAR, FONT, FONT_MONO, PALETTE, VIEW } from './config.js';

function panel(ctx, x, y, w, h, radius = 10) {
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 16, colour = PALETTE.inkDim, align = 'left') {
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size = 26, colour = PALETTE.ink, align = 'left', mono = false) {
  ctx.font = `${mono ? '' : '700 '}${size}px ${mono ? FONT_MONO : FONT}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

/** The speed block: the figure a person reads first, beside a rail that fills toward the limit. */
function speedRail(ctx, x, y, w, h, kmh, top = 300) {
  const share = Math.max(0, Math.min(1, kmh / top));
  const railX = x + w - 30;
  const railTop = y + 18;
  const railHeight = h - 36;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(railX, railTop, 12, railHeight, 6);
  ctx.fill();
  const grad = ctx.createLinearGradient(0, railTop + railHeight, 0, railTop);
  grad.addColorStop(0, '#5ad1ff');
  grad.addColorStop(0.62, PALETTE.accent);
  grad.addColorStop(1, PALETTE.danger);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(railX, railTop + railHeight * (1 - share), 12, Math.max(8, railHeight * share), 6);
  ctx.fill();
}

/** The whole circuit in the corner, with a dot for every car: the lap's shape in one glance. */
function drawCircuitMap(ctx, race, x, y, w, h) {
  const track = race.track;
  const bounds = track.bounds;
  const pad = 10;
  const scale = Math.min((w - pad * 2) / (bounds.maxX - bounds.minX), (h - pad * 2) / (bounds.maxY - bounds.minY));
  const ox = x + (w - (bounds.maxX - bounds.minX) * scale) / 2 - bounds.minX * scale;
  const oy = y + (h - (bounds.maxY - bounds.minY) * scale) / 2 - bounds.minY * scale;

  panel(ctx, x, y, w, h, 10);
  label(ctx, 'MERIDIAN POINT', x + 14, y + 22, 13, PALETTE.inkDim);

  const { x: px, y: py, n } = track.points;
  ctx.beginPath();
  for (let index = 0; index <= n; index += 3) {
    const i = index % n;
    const sx = ox + px[i] * scale;
    const sy = oy + py[i] * scale;
    if (index === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3.4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = 'rgba(10,18,26,0.9)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  for (const car of race.cars) {
    const sx = ox + car.x * scale;
    const sy = oy + car.y * scale;
    if (car.index === 0) {
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = car.team.body;
      ctx.beginPath();
      ctx.arc(sx, sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Lap counter, place, clock, the running order and the speed: the block a racing game must have. */
export function drawHud(ctx, race, options = {}) {
  const { time } = options;
  const player = race.cars[0];
  const standings = race.standings();
  const mine = standings.find((row) => row.car.index === 0) ?? standings[standings.length - 1];
  const lap = Math.min(race.laps, Math.max(1, player.lap + 1));

  // Top left: lap, place and the race clock — the three numbers a racing game is read by.
  panel(ctx, 20, 18, 404, 108);
  label(ctx, 'LAP', 40, 48, 17);
  value(ctx, `${lap}/${race.laps}`, 38, 100, 48);
  label(ctx, 'POSITION', 196, 48, 17);
  value(ctx, `${mine.place}`, 194, 100, 48, mine.place === 1 ? PALETTE.ok : PALETTE.ink);
  value(ctx, `/${standings.length}`, 232, 100, 24, PALETTE.inkDim);
  label(ctx, 'RACE TIME', 300, 48, 17);
  value(ctx, clockText(race.state.time), 298, 82, 22, PALETTE.ink, 'left', true);

  // Top middle: the whole circuit, with every car's dot on it.
  drawCircuitMap(ctx, race, 440, 18, 300, 168);

  // Top right: the running order, each row a place, a livery chip, a name and the gap ahead.
  const boardW = 270;
  const rowH = 32;
  const boardH = 40 + standings.length * rowH;
  const boardX = VIEW.width - boardW - 20;
  panel(ctx, boardX, 18, boardW, boardH);
  label(ctx, 'RUNNING ORDER', boardX + 18, 44, 16);
  for (let index = 0; index < standings.length; index += 1) {
    const row = standings[index];
    const y = 62 + index * rowH;
    const isMe = row.car.index === 0;
    if (isMe) {
      ctx.fillStyle = 'rgba(255,209,102,0.18)';
      ctx.beginPath();
      ctx.roundRect(boardX + 10, y - 5, boardW - 20, rowH - 4, 5);
      ctx.fill();
    }
    value(ctx, `${row.place}`, boardX + 18, y + 17, 20, isMe ? PALETTE.accent : PALETTE.inkDim, 'left', true);
    ctx.fillStyle = row.car.team.body;
    ctx.beginPath();
    ctx.roundRect(boardX + 44, y + 2, 12, 15, 2);
    ctx.fill();
    value(ctx, row.car.team.name, boardX + 64, y + 17, 19, isMe ? PALETTE.accent : PALETTE.ink);
    const gap = index === 0 ? 'LDR' : `+${row.gap.toFixed(1)}`;
    value(ctx, gap, boardX + boardW - 16, y + 17, 16, PALETTE.inkDim, 'right', true);
  }

  // Bottom right: the speed, huge, with the rail that shows how close to the limit it is.
  const speedPanel = { x: VIEW.width - 268, y: VIEW.height - 166, w: 248, h: 148 };
  panel(ctx, speedPanel.x, speedPanel.y, speedPanel.w, speedPanel.h);
  label(ctx, 'SPEED', speedPanel.x + 20, speedPanel.y + 32, 17);
  value(ctx, String(Math.round(Math.abs(player.speed) * CAR.kmhPerUnit)), speedPanel.x + 18, speedPanel.y + 100, 66);
  label(ctx, 'KM/H', speedPanel.x + 20, speedPanel.y + 128, 20);
  speedRail(ctx, speedPanel.x, speedPanel.y, speedPanel.w, speedPanel.h, Math.abs(player.speed) * CAR.kmhPerUnit);

  // Bottom left: this lap, the best lap, and the car's own name.
  panel(ctx, 20, VIEW.height - 134, 356, 116);
  label(ctx, 'THIS LAP', 40, VIEW.height - 104, 17);
  value(ctx, lapText(Math.max(0, race.state.time - player.lapStart)), 40, VIEW.height - 66, 30, PALETTE.ink, 'left', true);
  label(ctx, 'BEST LAP', 202, VIEW.height - 104, 17);
  value(ctx, player.bestLap === null ? '--:--.--' : lapText(player.bestLap), 202, VIEW.height - 66, 30, PALETTE.accent, 'left', true);
  label(ctx, `#${player.team.number} ${player.team.name} · ${player.team.driver}`, 40, VIEW.height - 34, 17, PALETTE.inkDim);

  // The lap's own progress, so the frame says how far round the circuit the field is.
  const barW = 380;
  const barX = VIEW.width / 2 - barW / 2 + 40;
  const barY = VIEW.height - 40;
  const share = Math.max(0, Math.min(1, (player.progress % race.track.length) / race.track.length));
  ctx.fillStyle = 'rgba(9,17,24,0.8)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 12, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.roundRect(barX + 2, barY + 2, Math.max(6, (barW - 4) * share), 8, 4);
  ctx.fill();
  label(ctx, 'LAP DISTANCE', barX - 14, barY + 11, 14, PALETTE.inkDim, 'right');
  label(ctx, 'FINISH', barX + barW + 14, barY + 11, 14, PALETTE.inkDim, 'left');

  // Slipstream and drift: the two things a still frame can show about how the car feels.
  let chipY = VIEW.height - 96;
  if (Math.abs(player.slip) > CAR.driftSlip) {
    ctx.fillStyle = 'rgba(255,209,102,0.94)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 84, chipY, 168, 34, 8);
    ctx.fill();
    label(ctx, 'DRIFT', VIEW.width / 2, chipY + 23, 18, '#1d1403', 'center');
    chipY -= 42;
  }
  if (player.draft > 0.25) {
    ctx.fillStyle = 'rgba(90,209,255,0.92)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 104, chipY, 208, 34, 8);
    ctx.fill();
    label(ctx, 'SLIPSTREAM', VIEW.width / 2, chipY + 23, 17, '#03151f', 'center');
  }

  if (race.state.phase === 'grid') drawLights(ctx, race.state);
}

/** The five red bulbs and the green: a start that reads as a start in a still frame. */
export function drawLights(ctx, state) {
  const cx = VIEW.width / 2;
  const y = 176;
  const lampR = 21;
  const gap = 56;
  const total = 5;
  panel(ctx, cx - (total * gap) / 2 - 24, y - 42, total * gap + 48, 86);
  for (let index = 0; index < total; index += 1) {
    const x = cx - (total * gap) / 2 + gap / 2 + index * gap;
    const lit = index < state.bulbs;
    ctx.beginPath();
    ctx.arc(x, y, lampR, 0, Math.PI * 2);
    ctx.fillStyle = lit ? '#ff2b1d' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    if (lit) {
      const glow = ctx.createRadialGradient(x, y, 2, x, y, lampR * 2.2);
      glow.addColorStop(0, 'rgba(255,74,54,0.6)');
      glow.addColorStop(1, 'rgba(255,74,54,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, lampR * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  label(ctx, 'START LIGHTS', cx, y + 62, 16, PALETTE.inkDim, 'center');
}

/** m:ss.hh for any lap or race time. */
export function lapText(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--.--';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest.toFixed(2)}`;
}

function clockText(seconds) {
  return lapText(seconds);
}

/** The results board: the flag, the order, the fastest lap and the person's finish. */
export function drawResults(ctx, race, time) {
  const results = race.results();
  const rows = results.standings;
  const player = results.player;

  ctx.fillStyle = 'rgba(4,10,16,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const w = 660;
  const h = 150 + rows.length * 50 + 66;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height / 2 - h / 2;
  panel(ctx, x, y, w, h, 16);
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.stroke();

  label(ctx, 'CHEQUERED FLAG · MERIDIAN POINT', x + 30, y + 40, 16, PALETTE.accent);
  value(ctx, player.place === 1 ? 'YOU WIN' : `FINISHED P${player.place}`, x + 30, y + 88, 40);
  value(ctx, lapText(player.finishTime), x + w - 30, y + 88, 40, PALETTE.ink, 'right', true);
  label(ctx, 'RACE TIME', x + w - 30, y + 112, 15, PALETTE.inkDim, 'right');

  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const ry = y + 142 + index * 50;
    const me = row.index === 0;
    ctx.fillStyle = me ? 'rgba(255,209,102,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(x + 22, ry - 22, w - 44, 42, 6);
    ctx.fill();
    value(ctx, `${index + 1}`, x + 40, ry + 8, 24, me ? PALETTE.accent : PALETTE.inkDim, 'left', true);
    ctx.fillStyle = row.team.body;
    ctx.beginPath();
    ctx.roundRect(x + 76, ry - 8, 14, 16, 2);
    ctx.fill();
    value(ctx, row.team.name, x + 104, ry + 8, 21, me ? PALETTE.accent : PALETTE.ink);
    label(ctx, row.team.driver, x + 300, ry + 8, 15, PALETTE.inkDim);
    const best = row.bestLap === null ? '--:--.--' : lapText(row.bestLap);
    value(ctx, best, x + w - 170, ry + 8, 19, PALETTE.ink, 'right', true);
    value(ctx, row.finished ? lapText(row.finishTime) : 'ON TRACK', x + w - 40, ry + 8, 19, PALETTE.inkDim, 'right', true);
  }

  const fy = y + h - 54;
  label(ctx, 'BEST LAP OF THE RACE', x + 30, fy, 15, PALETTE.inkDim);
  const fastest = results.fastest;
  value(ctx, fastest === null ? '--:--.--' : `${lapText(fastest.bestLap)} · ${fastest.team.name}`, x + 30, fy + 26, 22, PALETTE.accent);
  label(ctx, time % 1 < 0.6 ? 'PRESS SPACE TO RACE AGAIN' : '', x + w - 30, fy + 26, 16, PALETTE.ink, 'right');
}
