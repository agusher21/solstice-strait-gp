// The painter for everything that is not a car: the sea, the cape, the circuit's surface and kerbs,
// the start gantry, the grandstand, the lighthouse, the tyre stacks and the palms. It draws in world
// coordinates and lets the camera place the view, so a wide overview and a chase frame are the same
// drawing at two zooms.

import { CAR, PALETTE, TRACK, WORLD } from './config.js';

/** The cape the circuit runs on: a rounded, wave-edged landmass inside the map. */
function capePath() {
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

/** The road's centre line as one closed path, built once and stroked at several widths. */
function roadPath(track) {
  const { x, y, n } = track.points;
  const path = new Path2D();
  path.moveTo(x[0], y[0]);
  for (let index = 1; index < n; index += 1) path.lineTo(x[index], y[index]);
  path.closePath();
  return path;
}

/** A point `lat` metres off the road at distance `s`, and the road's heading there. */
function offsetPoint(track, s, lat) {
  return track.pointAt(s, lat);
}

/** Small scenic furniture, placed off the road from the track's own samples, never on it. */
function scenery(track, random) {
  const items = [];
  const push = (kind, s, lat, extra = {}) => items.push({ kind, ...offsetPoint(track, s, lat), ...extra });
  const n = track.points.n;
  const len = track.length;

  // Grandstand on the outside of the start straight, the pit wall on the inside.
  push('grandstand', 40, -TRACK.width / 2 - 46, { length: 240 });
  push('pits', 30, TRACK.width / 2 + 44, { length: 210 });
  push('grandstand', len - 260, -TRACK.width / 2 - 50, { length: 150 });
  push('billboard', 150, -TRACK.width / 2 - 62, { title: 'SOLSTICE STRAIT', subtitle: 'GRAND PRIX · MERIDIAN POINT' });

  // The lighthouse above the hairpin, on the outside of the corner.
  push('lighthouse', len * 0.30, -TRACK.width / 2 - 78);

  // Tyre stacks and marker boards at the corners the renderer names.
  const corners = [0.13, 0.245, 0.33, 0.46, 0.6, 0.72, 0.84, 0.93];
  for (let index = 0; index < corners.length; index += 1) {
    const s = corners[index] * len;
    const side = index % 2 === 0 ? -1 : 1;
    push('tyres', s, side * (TRACK.width / 2 + 20));
    push('board', s + 26, side * (TRACK.width / 2 + 30), { label: String(index + 1), flip: side < 0 });
  }

  // Palms and scrub around the cape, only where there is grass and no road.
  let placed = 0;
  for (let attempt = 0; attempt < 400 && placed < 54; attempt += 1) {
    const at = push('palm', random() * len, (random() < 0.5 ? -1 : 1) * (TRACK.width / 2 + 34 + random() * 190));
    const hit = track.project(at.x, at.y);
    if (Math.abs(hit.lat) < TRACK.width / 2 + 30) {
      items.pop();
      continue;
    }
    placed += 1;
  }

  // A little marina off the south-east shore, drawn in the sea by the painter.
  for (let index = 0; index < 5; index += 1) {
    items.push({ kind: 'boat', x: 1960 + random() * 90, y: 560 + index * 96 + random() * 30, heading: random() * 0.6 - 0.3 });
  }
  // And one small lake inland, well clear of the road.
  items.push({ kind: 'lake', x: 726, y: 980, rx: 92, ry: 58 });

  // A few numbered markers along the grass, so a lap reads as a sequence of corners.
  for (let index = 0; index < 4; index += 1) {
    const s = (index / 4) * len + len * 0.06;
    const p = track.pointAt(s, -(TRACK.width / 2 + 54));
    items.push({ kind: 'sector', x: p.x, y: p.y, label: `S${index + 1}` });
  }
  return items;
}

/** The white edge line either side of the racing surface, painted just inside the kerb. */
function edgePath(track, lat) {
  const n = track.points.n;
  const path = new Path2D();
  for (let index = 0; index <= n; index += 1) {
    const p = track.pointAt((index % n) * track.step, lat);
    if (index === 0) path.moveTo(p.x, p.y);
    else path.lineTo(p.x, p.y);
  }
  path.closePath();
  return path;
}

export function createTrackPainter(track, random) {
  const road = roadPath(track);
  const cape = capePath();
  const props = scenery(track, random);
  const edgeLeft = edgePath(track, -(TRACK.width / 2 - 3));
  const edgeRight = edgePath(track, TRACK.width / 2 - 3);
  const { x, y, n } = track.points;

  /** A soft drop shadow under the road, so the surface sits on the grass rather than floating. */
  function paintSea(ctx, camera) {
    const grad = ctx.createLinearGradient(0, camera.top, 0, camera.top + camera.height);
    grad.addColorStop(0, PALETTE.seaDeep);
    grad.addColorStop(0.55, PALETTE.sea);
    grad.addColorStop(1, PALETTE.seaShallow);
    ctx.fillStyle = grad;
    ctx.fillRect(camera.left, camera.top, camera.width, camera.height);

    // Long swells: a few pale lines that read as water at any zoom.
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
  }

  function paintCape(ctx) {
    // Sand, then grass inset from the shore, then a paler rim of surf.
    ctx.save();
    ctx.fillStyle = PALETTE.sand;
    ctx.fill(cape);
    ctx.strokeStyle = PALETTE.grass;
    ctx.lineWidth = 46;
    ctx.stroke(cape);
    ctx.clip(cape);

    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    // Mown bands, so the infield is not one flat green.
    ctx.fillStyle = PALETTE.grassDark;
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
    ctx.fillStyle = PALETTE.grassLight;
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

    // Surf: two pale lines following the shore.
    ctx.save();
    ctx.strokeStyle = 'rgba(226,247,255,0.5)';
    ctx.lineWidth = 3;
    ctx.stroke(cape);
    ctx.strokeStyle = 'rgba(143,216,232,0.35)';
    ctx.lineWidth = 9;
    ctx.stroke(cape);
    ctx.restore();
  }

  function paintSurface(ctx) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // The run-off each side, then the kerb band, then the asphalt.
    ctx.strokeStyle = PALETTE.runOff;
    ctx.lineWidth = TRACK.width + TRACK.kerb * 2 + 30;
    ctx.stroke(road);

    ctx.strokeStyle = PALETTE.kerbRed;
    ctx.lineWidth = TRACK.width + TRACK.kerb * 2;
    ctx.stroke(road);
    ctx.strokeStyle = PALETTE.kerbWhite;
    ctx.setLineDash([30, 30]);
    ctx.stroke(road);
    ctx.setLineDash([]);

    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = TRACK.width + 6;
    ctx.stroke(road);
    ctx.strokeStyle = PALETTE.asphalt;
    ctx.lineWidth = TRACK.width;
    ctx.stroke(road);

    // The white edge lines each side of the surface, and the start/finish band.
    ctx.strokeStyle = 'rgba(246,247,249,0.62)';
    ctx.lineWidth = 2.6;
    ctx.stroke(edgeLeft);
    ctx.stroke(edgeRight);
    paintStartLine(ctx);
  }

  function paintStartLine(ctx) {
    const cols = 10;
    const cell = TRACK.width / cols;
    const rows = 2;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const s = 2 + row * (cell + 1);
        const lat = -TRACK.width / 2 + col * cell;
        const p = offsetPoint(track, s, lat);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.heading);
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f6f7f9' : '#101720';
        ctx.fillRect(-cell / 2, 0, cell + 0.6, cell);
        ctx.restore();
      }
    }
  }

  function paintProps(ctx, camera, time) {
    for (const item of props) {
      if (item.x < camera.left - 260 || item.x > camera.left + camera.width + 260) continue;
      if (item.y < camera.top - 260 || item.y > camera.top + camera.height + 260) continue;
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(item.heading ?? 0);
      switch (item.kind) {
        case 'grandstand':
          paintGrandstand(ctx, item);
          break;
        case 'pits':
          paintPits(ctx, item);
          break;
        case 'lighthouse':
          paintLighthouse(ctx, time);
          break;
        case 'tyres':
          paintTyres(ctx);
          break;
        case 'board':
          paintBoard(ctx, item);
          break;
        case 'palm':
          paintPalm(ctx);
          break;
        case 'billboard':
          paintBillboard(ctx, item);
          break;
        case 'boat':
          paintBoat(ctx);
          break;
        case 'lake':
          paintLake(ctx, item);
          break;
        case 'sector':
          paintSector(ctx, item);
          break;
        default:
          break;
      }
      ctx.restore();
    }
    paintGantry(ctx, time);
  }

  function paintGrandstand(ctx, item) {
    const half = (item.length ?? 180) / 2;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(-half + 6, 18, item.length ?? 180, 46);
    ctx.fillStyle = '#d8dde3';
    ctx.fillRect(-half, 0, item.length ?? 180, 44);
    ctx.fillStyle = '#b9c1ca';
    for (let seat = 0; seat < 5; seat += 1) ctx.fillRect(-half + 4, 6 + seat * 8, (item.length ?? 180) - 8, 4);
    // Heads in the crowd: two rows of dots, deterministic from the index.
    for (let head = 0; head < 26; head += 1) {
      const hx = -half + 8 + head * ((item.length ?? 180) - 16) / 25;
      const hy = 12 + (head % 2) * 16;
      ctx.fillStyle = head % 3 === 0 ? PALETTE.crowd : head % 3 === 1 ? '#e8b48a' : '#f0e0c8';
      ctx.beginPath();
      ctx.arc(hx, hy, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#8b949e';
    ctx.lineWidth = 2;
    ctx.strokeRect(-half, 0, item.length ?? 180, 44);
  }

  /** A trackside board big enough to name the circuit in a shrunk screenshot. */
  function paintBillboard(ctx, item) {
    const w = 330;
    const h = 96;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-w / 2 + 8, -h / 2 + 10, w, h);
    // Two posts into the grass, then the board's own face.
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(-w / 2 + 26, h / 2 - 6, 8, 26);
    ctx.fillRect(w / 2 - 34, h / 2 - 6, 8, 26);
    ctx.fillStyle = '#0f1a24';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '700 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.title ?? '', 0, -10);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = '700 15px "Trebuchet MS", sans-serif';
    ctx.fillText(item.subtitle ?? '', 0, 26);
  }

  function paintPits(ctx, item) {
    const half = (item.length ?? 180) / 2;
    ctx.fillStyle = '#2b3b4a';
    ctx.fillRect(-half, -14, item.length ?? 180, 28);
    ctx.fillStyle = '#f2c94c';
    ctx.fillRect(-half + 4, -11, (item.length ?? 180) - 8, 5);
    ctx.fillStyle = '#0e151d';
    for (let bay = 0; bay < 6; bay += 1) ctx.fillRect(-half + 10 + bay * 30, -3, 18, 15);
  }

  function paintLighthouse(ctx, time) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(6, 10, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4f1e8';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.kerbRed;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0.5, 1.5);
    ctx.arc(0, 0, 11, 1.5, 0.5, true);
    ctx.fill();
    ctx.fillStyle = '#ffcf5c';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    // The beam sweeps once a rotation, slow enough to catch in a still.
    const a = (time * 0.5) % (Math.PI * 2);
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 120);
    grad.addColorStop(0, 'rgba(255,214,110,0.5)');
    grad.addColorStop(1, 'rgba(255,214,110,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 120, a - 0.12, a + 0.12);
    ctx.closePath();
    ctx.fill();
  }

  function paintTyres(ctx) {
    for (let index = 0; index < 4; index += 1) {
      const tx = (index % 2) * 15;
      const ty = Math.floor(index / 2) * 15;
      ctx.fillStyle = PALETTE.tyre;
      ctx.beginPath();
      ctx.arc(tx, ty, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3d444d';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  function paintBoard(ctx, item) {
    ctx.fillStyle = '#101a24';
    ctx.fillRect(-11, -9, 22, 18);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-11, -9, 22, 18);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label ?? '', 0, 1);
  }

  function paintPalm(ctx) {
    // A slim trunk and six fronds thrown out from its top: a palm, not a bush, even at a glance.
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(6, 7, 15, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -1);
    ctx.stroke();
    for (let leaf = 0; leaf < 6; leaf += 1) {
      const a = (leaf / 6) * Math.PI * 2 + 0.3;
      const reach = 15;
      ctx.strokeStyle = leaf % 2 === 0 ? '#1f6b3a' : '#2c8a49';
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(Math.cos(a) * reach * 0.6, -1 + Math.sin(a) * reach * 0.6 - 3, Math.cos(a) * reach, -1 + Math.sin(a) * reach + 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#2c8a49';
    ctx.beginPath();
    ctx.arc(0, -1, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function paintBoat(ctx) {
    ctx.fillStyle = '#f2f5f8';
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(9, -4);
    ctx.lineTo(11, 0);
    ctx.lineTo(9, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fb6c9';
    ctx.fillRect(-4, -1.5, 6, 3);
    ctx.strokeStyle = 'rgba(226,247,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, 7);
    ctx.lineTo(14, 7);
    ctx.stroke();
  }

  function paintLake(ctx, item) {
    const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, item.rx);
    grad.addColorStop(0, PALETTE.seaShallow);
    grad.addColorStop(1, PALETTE.seaDeep);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, item.rx, item.ry, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(226,247,255,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function paintSector(ctx, item) {
    ctx.fillStyle = 'rgba(8,14,20,0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, 0, 1);
  }

  /** The start gantry: two posts, a beam with the circuit's name, and the five starting lights. */
  function paintGantry(ctx, time) {
    const left = offsetPoint(track, 6, -TRACK.width / 2 - 16);
    const right = offsetPoint(track, 6, TRACK.width / 2 + 16);
    ctx.save();
    ctx.translate(left.x, left.y);
    ctx.rotate(left.heading);
    const span = Math.hypot(right.x - left.x, right.y - left.y);
    ctx.fillStyle = '#e9eef3';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.fillRect(span - 4, -4, 8, 8);
    ctx.fillStyle = '#0f1a24';
    ctx.fillRect(-6, 0, span + 12, 20);
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(-6, 0, span + 12, 20);
    for (let bulb = 0; bulb < 5; bulb += 1) {
      ctx.beginPath();
      ctx.arc(span / 2 - 24 + bulb * 12, 10, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = bulb < 3 ? '#ff2b1d' : 'rgba(255,255,255,0.25)';
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    road,
    cape,
    props,
    draw(ctx, camera, time) {
      paintSea(ctx, camera);
      paintCape(ctx);
      paintSurface(ctx);
      paintProps(ctx, camera, time);
    },
    /** Only the flat ground, for a camera that is looking at a corner of the map. */
    drawGround(ctx, camera, time) {
      paintSea(ctx, camera);
      paintCape(ctx);
      paintSurface(ctx);
      paintProps(ctx, camera, time);
    },
    bounds: { minX: 40, minY: 280, maxX: 2160, maxY: 1340 },
  };
}

/** The width a car's shadow is painted at, so the props and the cars agree on scale. */
export const CAR_SHADOW = CAR.length * 0.9;
