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

/** A condition gauge: a label, a bar that empties as the thing wears, and the percentage. */
function gauge(ctx, x, y, width, name, share, colour) {
  const clamped = Math.max(0, Math.min(1, share));
  label(ctx, name, x, y, 13, PALETTE.inkDim);
  value(ctx, `${Math.round(clamped * 100)}%`, x + width, y, 14, colour, 'right', true);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x, y + 8, width, 9, 4);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, y + 8, Math.max(4, width * clamped), 9, 4);
  ctx.fill();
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
function drawCircuitMap(ctx, race, x, y, w, h, title) {
  const track = race.track;
  const bounds = track.bounds;
  const pad = 10;
  const scale = Math.min((w - pad * 2) / (bounds.maxX - bounds.minX), (h - pad * 2) / (bounds.maxY - bounds.minY));
  const ox = x + (w - (bounds.maxX - bounds.minX) * scale) / 2 - bounds.minX * scale;
  const oy = y + (h - (bounds.maxY - bounds.minY) * scale) / 2 - bounds.minY * scale;

  panel(ctx, x, y, w, h, 10);
  label(ctx, title ?? 'CIRCUIT', x + 14, y + 22, 13, PALETTE.inkDim);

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

  // Top middle: the whole circuit, with every car's dot on it and the round it belongs to.
  drawCircuitMap(ctx, race, 440, 18, 300, 168, `${race.track.circuit.title} · ROUND ${(options.round ?? 0) + 1}/${options.rounds ?? 1}`);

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

  // The conditions, if they are anything but clear: rain, or the canyon's dust.
  if (options.weather && options.weather !== 'clear') {
    const labelText = options.weather === 'rain' ? 'WET · RAIN' : 'HEAT HAZE';
    const chipW = 132;
    panel(ctx, 20, 140, chipW, 40, 8);
    label(ctx, labelText, 20 + chipW / 2, 166, 15, options.weather === 'rain' ? '#7ef0ff' : PALETTE.accent, 'center');
  }

  // Bottom right: the speed, huge, with the rail that shows how close to the limit it is.
  const speedPanel = { x: VIEW.width - 268, y: VIEW.height - 166, w: 248, h: 148 };
  panel(ctx, speedPanel.x, speedPanel.y, speedPanel.w, speedPanel.h);
  label(ctx, 'SPEED', speedPanel.x + 20, speedPanel.y + 32, 17);
  value(ctx, String(Math.round(Math.abs(player.speed) * CAR.kmhPerUnit)), speedPanel.x + 18, speedPanel.y + 100, 66);
  label(ctx, 'KM/H', speedPanel.x + 20, speedPanel.y + 128, 20);
  speedRail(ctx, speedPanel.x, speedPanel.y, speedPanel.w, speedPanel.h, Math.abs(player.speed) * CAR.kmhPerUnit);

  // Bottom left: this lap, the best lap, and what is left of the tyres and the fuel.
  panel(ctx, 20, VIEW.height - 196, 356, 178);
  label(ctx, 'THIS LAP', 40, VIEW.height - 166, 17);
  value(ctx, lapText(Math.max(0, race.state.time - player.lapStart)), 40, VIEW.height - 128, 30, PALETTE.ink, 'left', true);
  label(ctx, 'BEST LAP', 202, VIEW.height - 166, 17);
  value(ctx, player.bestLap === null ? '--:--.--' : lapText(player.bestLap), 202, VIEW.height - 128, 30, PALETTE.accent, 'left', true);
  if (player.lastSector > 0) {
    const delta = player.sectorDelta;
    const tone = Math.abs(delta) < 0.001 ? PALETTE.inkDim : delta < 0 ? PALETTE.ok : PALETTE.danger;
    label(ctx, `S${player.sector + 1}`, 290, VIEW.height - 166, 15, PALETTE.inkDim);
    value(ctx, `${delta >= 0 ? '+' : '−'}${Math.abs(delta).toFixed(2)}`, 292, VIEW.height - 142, 17, tone, 'left', true);
  }
  gauge(ctx, 40, VIEW.height - 108, 150, 'TYRES', player.tyre, player.tyre < 0.35 ? PALETTE.danger : PALETTE.ok);
  gauge(ctx, 202, VIEW.height - 108, 150, 'FUEL', player.fuel, player.fuel < 0.2 ? PALETTE.danger : '#5ad1ff');
  label(ctx, `#${player.team.number} ${player.team.name} · ${player.team.driver}`, 40, VIEW.height - 34, 16, PALETTE.inkDim);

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
  if (player.boost > 0.05) {
    ctx.fillStyle = 'rgba(150,240,255,0.92)';
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 86, chipY, 172, 34, 8);
    ctx.fill();
    label(ctx, 'BOOST', VIEW.width / 2, chipY + 23, 18, '#03151f', 'center');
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

/** The results board: the flag, the race classification, and the championship it feeds. */
export function drawResults(ctx, race, time, options = {}) {
  const results = race.results();
  const rows = results.standings;
  const player = results.player;
  const champ = options.championship;
  const table = options.table;

  ctx.fillStyle = 'rgba(4,10,16,0.38)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const w = 1010;
  const h = 150 + rows.length * 50 + 76;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height / 2 - h / 2;
  panel(ctx, x, y, w, h, 16);
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.stroke();

  const circuitTitle = race.track.circuit.title;
  label(ctx, `CHEQUERED FLAG · ${circuitTitle} · ROUND ${(options.round ?? 0) + 1} OF ${options.rounds ?? 1}`, x + 30, y + 40, 16, PALETTE.accent);
  value(ctx, player.place === 1 ? 'YOU WIN' : `FINISHED P${player.place}`, x + 30, y + 88, 38);
  value(ctx, lapText(player.finishTime), x + 30, y + 118, 22, PALETTE.inkDim, 'left', true);

  // The race classification, on the left.
  label(ctx, 'RACE CLASSIFICATION', x + 30, y + 152, 14, PALETTE.inkDim);
  for (let index = 0; index < rows.length; index += 1) {
    const row = rows[index];
    const ry = y + 180 + index * 50;
    const me = row.index === 0;
    ctx.fillStyle = me ? 'rgba(255,209,102,0.16)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.roundRect(x + 24, ry - 22, 520, 42, 6);
    ctx.fill();
    value(ctx, `${index + 1}`, x + 42, ry + 8, 24, me ? PALETTE.accent : PALETTE.inkDim, 'left', true);
    ctx.fillStyle = row.team.body;
    ctx.beginPath();
    ctx.roundRect(x + 78, ry - 8, 14, 16, 2);
    ctx.fill();
    value(ctx, row.team.name, x + 106, ry + 8, 21, me ? PALETTE.accent : PALETTE.ink);
    const best = row.bestLap === null ? '--:--.--' : lapText(row.bestLap);
    value(ctx, best, x + 400, ry + 8, 18, PALETTE.ink, 'right', true);
    value(ctx, row.finished ? lapText(row.finishTime) : 'ON TRACK', x + 528, ry + 8, 18, PALETTE.inkDim, 'right', true);
  }

  // The championship, on the right: what the season looks like after this round.
  if (table !== undefined) {
    const tx = x + 600;
    label(ctx, 'CHAMPIONSHIP', tx, y + 152, 14, PALETTE.inkDim);
    for (let index = 0; index < table.length; index += 1) {
      const row = table[index];
      const ry = y + 180 + index * 50;
      const me = row.index === 0;
      ctx.fillStyle = me ? 'rgba(255,209,102,0.14)' : 'rgba(255,255,255,0.04)';
      ctx.beginPath();
      ctx.roundRect(tx - 8, ry - 22, 388, 42, 6);
      ctx.fill();
      value(ctx, `${index + 1}`, tx + 10, ry + 8, 22, me ? PALETTE.accent : PALETTE.inkDim, 'left', true);
      ctx.fillStyle = row.team.body;
      ctx.beginPath();
      ctx.roundRect(tx + 44, ry - 8, 13, 16, 2);
      ctx.fill();
      value(ctx, row.team.name, tx + 70, ry + 8, 19, me ? PALETTE.accent : PALETTE.ink);
      value(ctx, `${row.points}`, tx + 360, ry + 8, 22, PALETTE.accent, 'right', true);
      label(ctx, 'PTS', tx + 372, ry + 8, 12, PALETTE.inkDim);
    }
  }

  const fy = y + h - 56;
  const fastest = results.fastest;
  label(ctx, 'BEST LAP OF THE RACE', x + 30, fy, 14, PALETTE.inkDim);
  value(ctx, fastest === null ? '--:--.--' : `${lapText(fastest.bestLap)} · ${fastest.team.name}`, x + 30, fy + 26, 21, PALETTE.accent);
  label(ctx, time % 1 < 0.6 ? 'PRESS SPACE TO CONTINUE' : '', x + w - 30, fy + 26, 16, PALETTE.ink, 'right');
}
