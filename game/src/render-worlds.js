// The three worlds the circuit is cut into, painted under the road: the cape's sea and grass, the
// Cinder Row blocks with their lit windows, and the Hollow Mesa's rock and scrub. Each one is a
// ground painter plus the scenery that belongs to it, so the road painter in render-track.js stays
// the same whatever world it runs through.

import { TRACK, WORLD } from './config.js';

const rand = (random, lo, hi) => lo + random() * (hi - lo);

/** Is this point close enough to the road that scenery must not be placed there? */
function clearOfRoad(track, x, y, margin) {
  const at = track.project(x, y);
  return Math.abs(at.lat) > TRACK.width / 2 + margin;
}

// ---------------------------------------------------------------- the cape

/** The cape the circuit runs on: a rounded, wave-edged landmass inside the map. */
export function capePath() {
  const cx = WORLD.width / 2;
  const cy = (WORLD.height + 260) / 2;
  const rx = 930;
  const ry = 520;
  const path = new Path2D();
  for (let index = 0; index <= 96; index += 1) {
    const a = (index / 96) * Math.PI * 2;
    const wobble = 1 + Math.sin(a * 5.1) * 0.022 + Math.sin(a * 9.7 + 1.3) * 0.014;
    const x = cx + Math.cos(a) * rx * wobble;
    const y = cy + Math.sin(a) * ry * wobble;
    if (index === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  path.closePath();
  return path;
}

function paintCoastGround(ctx, camera, theme) {
  const grad = ctx.createLinearGradient(0, camera.top, 0, camera.top + camera.height);
  grad.addColorStop(0, theme.seaDeep);
  grad.addColorStop(0.55, theme.sea);
  grad.addColorStop(1, theme.seaShallow);
  ctx.fillStyle = grad;
  ctx.fillRect(camera.left, camera.top, camera.width, camera.height);

  ctx.strokeStyle = 'rgba(143,216,232,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let index = 0; index < 26; index += 1) {
    const wy = 300 + index * 46;
    const wobble = Math.sin(index * 1.7) * 18;
    ctx.moveTo(40 + wobble, wy);
    ctx.bezierCurveTo(500, wy - 8, 1400, wy + 10, 2180, wy - 6);
  }
  ctx.stroke();

  const cape = capePath();
  ctx.save();
  ctx.fillStyle = theme.sand;
  ctx.fill(cape);
  ctx.clip(cape);
  ctx.fillStyle = theme.ground;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  ctx.fillStyle = theme.groundDark;
  ctx.globalAlpha = 0.55;
  for (let band = -2; band < 16; band += 1) {
    const bx = -200 + band * 170;
    ctx.beginPath();
    ctx.moveTo(bx, 200);
    ctx.lineTo(bx + 84, 200);
    ctx.lineTo(bx - 160, 1400);
    ctx.lineTo(bx - 244, 1400);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = theme.groundLight;
  for (let band = -1; band < 12; band += 1) {
    const bx = 120 + band * 232;
    ctx.beginPath();
    ctx.moveTo(bx, 200);
    ctx.lineTo(bx + 40, 200);
    ctx.lineTo(bx - 220, 1400);
    ctx.lineTo(bx - 260, 1400);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(226,247,255,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke(cape);
  ctx.strokeStyle = 'rgba(143,216,232,0.35)';
  ctx.lineWidth = 9;
  ctx.stroke(cape);
  ctx.restore();
}

// ---------------------------------------------------------------- Cinder Row

/** The city blocks: rectangles of pavement with lit windows, laid out around the street circuit. */
function cityBlocks(track, random) {
  const blocks = [];
  const stepX = 268;
  const stepY = 232;
  for (let gx = 120; gx < WORLD.width - 60; gx += stepX) {
    for (let gy = 300; gy < WORLD.height - 40; gy += stepY) {
      const w = stepX - rand(random, 46, 74);
      const h = stepY - rand(random, 40, 66);
      const x = gx + rand(random, 4, 18);
      const y = gy + rand(random, 4, 18);
      const cx = x + w / 2;
      const cy = y + h / 2;
      if (!clearOfRoad(track, cx, cy, 96)) continue;
      if (!clearOfRoad(track, x, cy, 84) || !clearOfRoad(track, x + w, cy, 84)) continue;
      if (!clearOfRoad(track, cx, y, 84) || !clearOfRoad(track, cx, y + h, 84)) continue;
      blocks.push({ x, y, w, h, seed: random(), tone: random(), windows: Math.floor(rand(random, 6, 18)) });
    }
  }
  return blocks;
}

function paintCityGround(ctx, camera, theme, blocks) {
  ctx.fillStyle = theme.groundDark;
  ctx.fillRect(camera.left, camera.top, camera.width, camera.height);

  // Kerbed pavement between the blocks: a pair of long, faint lane lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let gy = 300; gy < WORLD.height; gy += 232) {
    ctx.beginPath();
    ctx.moveTo(0, gy - 18);
    ctx.lineTo(WORLD.width, gy - 18);
    ctx.stroke();
  }

  for (const block of blocks) {
    // The block's own footprint, then its roof edge, then its windows.
    ctx.fillStyle = block.tone > 0.6 ? theme.ground : theme.groundLight;
    ctx.fillRect(block.x, block.y, block.w, block.h);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(block.x, block.y + block.h - 6, block.w, 6);
    ctx.strokeStyle = 'rgba(140,170,220,0.18)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(block.x + 4, block.y + 4, block.w - 8, block.h - 8);

    const cols = Math.max(2, Math.round(block.w / 34));
    const rows = Math.max(2, Math.round(block.h / 30));
    for (let cx = 0; cx < cols; cx += 1) {
      for (let cy = 0; cy < rows; cy += 1) {
        const lit = ((cx * 7 + cy * 13 + Math.round(block.seed * 100)) % 4) < 2;
        if (!lit) continue;
        const wx = block.x + 10 + cx * ((block.w - 20) / cols);
        const wy = block.y + 10 + cy * ((block.h - 20) / rows);
        ctx.fillStyle = block.windows % 2 === 0 ? 'rgba(255,214,140,0.92)' : 'rgba(150,205,255,0.8)';
        ctx.fillRect(wx, wy, 10, 7);
      }
    }
  }

  // A wash of neon over the wet pavement, so the city reads as lit rather than grey.
  const glow = ctx.createRadialGradient(1000, 700, 200, 1000, 700, 1200);
  glow.addColorStop(0, 'rgba(140,90,220,0.18)');
  glow.addColorStop(1, 'rgba(120,80,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(camera.left, camera.top, camera.width, camera.height);
}

// ---------------------------------------------------------------- Hollow Mesa

function mesaShapes(track, random) {
  const mesas = [];
  for (let attempt = 0; attempt < 90 && mesas.length < 14; attempt += 1) {
    const x = rand(random, 120, WORLD.width - 120);
    const y = rand(random, 330, WORLD.height - 60);
    if (!clearOfRoad(track, x, y, 150)) continue;
    mesas.push({ x, y, r: rand(random, 60, 130), squash: rand(random, 0.5, 0.9), spin: random() * Math.PI });
  }
  return mesas;
}

function paintCanyonGround(ctx, camera, theme, mesas, random, track) {
  ctx.fillStyle = theme.ground;
  ctx.fillRect(camera.left, camera.top, camera.width, camera.height);

  // Strata: long, slightly wavy bands of a darker rock.
  ctx.fillStyle = theme.groundDark;
  for (let band = 0; band < 16; band += 1) {
    const by = 300 + band * 74;
    ctx.globalAlpha = band % 2 === 0 ? 0.4 : 0.22;
    ctx.beginPath();
    ctx.moveTo(0, by);
    for (let x = 0; x <= WORLD.width; x += 160) {
      ctx.lineTo(x, by + Math.sin((x + band * 90) * 0.006) * 14);
    }
    ctx.lineTo(WORLD.width, by + 40);
    for (let x = WORLD.width; x >= 0; x -= 160) {
      ctx.lineTo(x, by + 40 + Math.sin((x + band * 90) * 0.006) * 14);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The dry riverbed: sand instead of rock, wandering across the map.
  ctx.fillStyle = theme.sand;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  for (let x = 0; x <= WORLD.width; x += 40) ctx.lineTo(x, 980 + Math.sin(x * 0.004) * 90);
  for (let x = WORLD.width; x >= 0; x -= 40) ctx.lineTo(x, 1080 + Math.sin(x * 0.004) * 82);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  for (const mesa of mesas) {
    ctx.save();
    ctx.translate(mesa.x, mesa.y);
    ctx.rotate(mesa.spin);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(10, 12, mesa.r, mesa.r * mesa.squash, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.groundDark;
    ctx.beginPath();
    ctx.ellipse(0, 0, mesa.r, mesa.r * mesa.squash, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.groundLight;
    ctx.beginPath();
    ctx.ellipse(0, -4, mesa.r * 0.72, mesa.r * mesa.squash * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,36,24,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, mesa.r * 0.86, mesa.r * mesa.squash * 0.86, 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Scrub: little tufts, deterministic from the seed.
  ctx.strokeStyle = 'rgba(90,86,48,0.5)';
  ctx.lineWidth = 2;
  for (let index = 0; index < 420; index += 1) {
    const x = rand(random, 60, WORLD.width - 60);
    const y = rand(random, 320, WORLD.height - 40);
    if (!clearOfRoad(track, x, y, 40)) continue;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y - 8);
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4, y - 9);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- the props each world hangs on its circuit

export function propsFor(track, random, world) {
  const items = [];
  const push = (kind, s, lat, extra = {}) => {
    const p = track.pointAt(s, lat);
    items.push({ kind, x: p.x, y: p.y, heading: p.heading + (extra.turn ?? 0), ...extra });
  };
  const len = track.length;

  push('grandstand', 60, -TRACK.width / 2 - 52, { length: 250 });
  push('pits', 40, TRACK.width / 2 + 48, { length: 220 });
  push('billboard', 170, -TRACK.width / 2 - 66, {
    title: world === 'city' ? 'CINDER ROW' : world === 'canyon' ? 'HOLLOW MESA' : 'SOLSTICE STRAIT',
    subtitle: world === 'city' ? 'NEON STREET CIRCUIT' : world === 'canyon' ? 'CANYON SPRINT' : 'GRAND PRIX · MERIDIAN POINT',
  });

  const corners = [0.13, 0.245, 0.33, 0.46, 0.6, 0.72, 0.84, 0.93];
  for (let index = 0; index < corners.length; index += 1) {
    const s = corners[index] * len;
    const side = index % 2 === 0 ? -1 : 1;
    push('tyres', s, side * (TRACK.width / 2 + 22));
    push('board', s + 26, side * (TRACK.width / 2 + 32), { label: String(index + 1) });
  }

  if (world === 'coast') {
    push('lighthouse', len * 0.30, -TRACK.width / 2 - 80);
    push('lake', 726, 980, { rx: 92, ry: 58, heading: 0.2 });
    let placed = 0;
    for (let attempt = 0; attempt < 400 && placed < 54; attempt += 1) {
      const p = track.pointAt(random() * len, (random() < 0.5 ? -1 : 1) * (TRACK.width / 2 + 40 + random() * 190));
      if (!clearOfRoad(track, p.x, p.y, 34)) continue;
      items.push({ kind: 'palm', x: p.x, y: p.y, heading: 0 });
      placed += 1;
    }
    for (let index = 0; index < 5; index += 1) {
      items.push({ kind: 'boat', x: 1960 + random() * 90, y: 560 + index * 96 + random() * 30, heading: random() * 0.6 - 0.3 });
    }
  } else if (world === 'city') {
    // Streetlights along both sides, and neon signs over the pit straight.
    for (let s = 0; s < len; s += len / 14) {
      push('streetlight', s, -(TRACK.width / 2 + 30));
      push('streetlight', s + len / 28, TRACK.width / 2 + 30);
    }
    // A floodlight wash over the grid and the pit straight, so the start reads at night.
    push('floodlight', 30, 0, { r: 620 });
    push('floodlight', len - 120, 0, { r: 420 });
    push('neon', 120, -(TRACK.width / 2 + 96), { text: 'CINDER', tint: '#ff2f7d' });
    push('neon', len * 0.28, TRACK.width / 2 + 98, { text: 'ROW 9', tint: '#3ad1ff' });
    push('neon', len * 0.63, -(TRACK.width / 2 + 96), { text: 'NIGHT RUN', tint: '#ff2f7d' });
    push('neon', len * 0.86, -(TRACK.width / 2 + 96), { text: 'CINDER ROW', tint: '#3ad1ff' });
  } else {
    for (let index = 0; index < 26; index += 1) {
      const p = track.pointAt(random() * len, (random() < 0.5 ? -1 : 1) * (TRACK.width / 2 + 42 + random() * 150));
      if (!clearOfRoad(track, p.x, p.y, 36)) continue;
      items.push({ kind: 'cactus', x: p.x, y: p.y, heading: random() * 6 });
    }
  }

  for (let index = 0; index < 4; index += 1) {
    const p = track.pointAt((index / 4) * len + len * 0.06, -(TRACK.width / 2 + 56));
    items.push({ kind: 'sector', x: p.x, y: p.y, heading: 0, label: `S${index + 1}` });
  }
  return items;
}

export { paintCoastGround, paintCityGround, paintCanyonGround, cityBlocks, mesaShapes, clearOfRoad };
