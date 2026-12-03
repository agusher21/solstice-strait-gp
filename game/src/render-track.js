// The painter for everything that is not a car: the world under the road, the road itself with its
// kerbs and its white edge lines, the start gantry and the start/finish band, and the scenery the
// circuit hangs its corners on. It draws in world coordinates and lets the camera place the view, so
// a wide overview and a chase frame are the same drawing at two zooms.

import { CAR, TRACK, WORLD } from './config.js';
import { themeFor } from './theme.js';
import {
  cityBlocks,
  clearOfRoad,
  mesaShapes,
  paintCanyonGround,
  paintCityGround,
  paintCoastGround,
  propsFor,
} from './render-worlds.js';

/** The road's centre line as one closed path, built once and stroked at several widths. */
function roadPath(track) {
  const { x, y, n } = track.points;
  const path = new Path2D();
  path.moveTo(x[0], y[0]);
  for (let index = 1; index < n; index += 1) path.lineTo(x[index], y[index]);
  path.closePath();
  return path;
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
  const theme = themeFor(track.theme);
  const world = track.theme;
  const road = roadPath(track);
  const edgeLeft = edgePath(track, -(TRACK.width / 2 - 3));
  const edgeRight = edgePath(track, TRACK.width / 2 - 3);
  const props = propsFor(track, random, world);
  const blocks = world === 'city' ? cityBlocks(track, random) : [];
  const mesas = world === 'canyon' ? mesaShapes(track, random) : [];
  const { x, y, n } = track.points;

  /** The ground each world stands on: sea and grass, city blocks, or rock and scrub. */
  function paintGround(ctx, camera) {
    if (world === 'city') paintCityGround(ctx, camera, theme, blocks);
    else if (world === 'canyon') paintCanyonGround(ctx, camera, theme, mesas, random, track);
    else paintCoastGround(ctx, camera, theme);
  }

  /** The road: run-off, kerb band, asphalt, edge lines, and the chequered start band. */
  function paintSurface(ctx, time) {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.strokeStyle = theme.runOff;
    ctx.lineWidth = TRACK.width + TRACK.kerb * 2 + 30;
    ctx.stroke(road);

    ctx.strokeStyle = theme.kerbA;
    ctx.lineWidth = TRACK.width + TRACK.kerb * 2;
    ctx.stroke(road);
    ctx.strokeStyle = theme.kerbB;
    ctx.setLineDash(theme.kerbDash ?? [30, 30]);
    ctx.stroke(road);
    ctx.setLineDash([]);

    ctx.strokeStyle = theme.asphaltEdge;
    ctx.lineWidth = TRACK.width + 6;
    ctx.stroke(road);
    ctx.strokeStyle = theme.asphalt;
    ctx.lineWidth = TRACK.width;
    ctx.stroke(road);

    // A wet surface holds the light: a pale sheen down the middle of the racing surface.
    if (theme.wet) {
      ctx.strokeStyle = 'rgba(170,205,255,0.10)';
      ctx.lineWidth = TRACK.width * 0.62;
      ctx.stroke(road);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = TRACK.width * 0.24;
      ctx.stroke(road);
    }

    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 2.6;
    ctx.stroke(edgeLeft);
    ctx.stroke(edgeRight);
    paintStartLine(ctx);
  }

  /** The boost pads: a strip of chevrons on the road, running with the direction of travel. */
  function paintPads(ctx, time) {
    for (const [fraction, lat] of track.circuit.pads ?? []) {
      const p = track.pointAt(fraction * track.length, lat);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.heading);
      const glow = 0.45 + 0.35 * Math.sin(time * 3.4);
      ctx.fillStyle = `rgba(150,240,255,${(0.26 + 0.22 * glow).toFixed(3)})`;
      ctx.fillRect(-16, -CAR.width * 0.9, 32, CAR.width * 1.8);
      ctx.strokeStyle = `rgba(225,250,255,${(0.6 + 0.35 * glow).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.lineCap = 'butt';
      for (let arrow = 0; arrow < 2; arrow += 1) {
        const ox = -10 + arrow * 14 + ((time * 26) % 14);
        ctx.beginPath();
        ctx.moveTo(ox - 5, -11);
        ctx.lineTo(ox + 5, 0);
        ctx.lineTo(ox - 5, 11);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  /** The start/finish band: a chequer square across the road at s = 0. */
  function paintStartLine(ctx) {
    const cols = 10;
    const cell = TRACK.width / cols;
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const p = track.pointAt(2 + row * (cell + 1), -TRACK.width / 2 + col * cell);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.heading);
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f6f7f9' : '#101720';
        ctx.fillRect(-cell / 2, 0, cell + 0.6, cell);
        ctx.restore();
      }
    }
  }

  /** Props that move or pulse are painted every frame; the rest are baked into the world layer. */
  const LIVE_KINDS = new Set(['lighthouse', 'neon']);

  function paintOne(ctx, item, time) {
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
        case 'boat':
          paintBoat(ctx);
          break;
        case 'lake':
          paintLake(ctx, item);
          break;
        case 'sector':
          paintSector(ctx, item);
          break;
        case 'billboard':
          paintBillboard(ctx, item);
          break;
        case 'streetlight':
          paintStreetlight(ctx, time);
          break;
        case 'neon':
          paintNeon(ctx, item, time);
          break;
        case 'cactus':
          paintCactus(ctx);
          break;
        case 'floodlight':
          paintFloodlight(ctx, item);
          break;
        default:
          break;
      }
      ctx.restore();
  }

  function paintProps(ctx, camera, time) {
    for (const item of props) {
      if (!LIVE_KINDS.has(item.kind)) continue;
      if (item.x < camera.left - 300 || item.x > camera.left + camera.width + 300) continue;
      if (item.y < camera.top - 300 || item.y > camera.top + camera.height + 300) continue;
      paintOne(ctx, item, time);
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
    for (let head = 0; head < 26; head += 1) {
      const hx = -half + 8 + head * ((item.length ?? 180) - 16) / 25;
      const hy = 12 + (head % 2) * 16;
      ctx.fillStyle = head % 3 === 0 ? '#f6d8a0' : head % 3 === 1 ? '#e8b48a' : '#f0e0c8';
      ctx.beginPath();
      ctx.arc(hx, hy, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = theme.night ? 'rgba(180,200,240,0.5)' : '#8b949e';
    ctx.lineWidth = 2;
    ctx.strokeRect(-half, 0, item.length ?? 180, 44);
  }

  function paintPits(ctx, item) {
    const half = (item.length ?? 180) / 2;
    ctx.fillStyle = theme.night ? '#1b2436' : '#2b3b4a';
    ctx.fillRect(-half, -14, item.length ?? 180, 28);
    ctx.fillStyle = theme.night ? '#7ef0ff' : '#f2c94c';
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
    ctx.fillStyle = '#d63a2f';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0.5, 1.5);
    ctx.arc(0, 0, 11, 1.5, 0.5, true);
    ctx.fill();
    ctx.fillStyle = '#ffcf5c';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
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
      ctx.fillStyle = '#15181d';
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
    ctx.strokeStyle = theme.wet ? '#7ef0ff' : '#ffd166';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-11, -9, 22, 18);
    ctx.fillStyle = theme.wet ? '#7ef0ff' : '#ffd166';
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label ?? '', 0, 1);
  }

  function paintBillboard(ctx, item) {
    const w = 330;
    const h = 96;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-w / 2 + 8, -h / 2 + 10, w, h);
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(-w / 2 + 26, h / 2 - 6, 8, 26);
    ctx.fillRect(w / 2 - 34, h / 2 - 6, 8, 26);
    ctx.fillStyle = '#0f1a24';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = theme.night ? '#7ef0ff' : '#ffd166';
    ctx.lineWidth = 3;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#f7fafc';
    ctx.font = '700 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.title ?? '', 0, -10);
    ctx.fillStyle = theme.night ? '#7ef0ff' : '#ffd166';
    ctx.font = '700 15px "Trebuchet MS", sans-serif';
    ctx.fillText(item.subtitle ?? '', 0, 26);
  }

  function paintPalm(ctx) {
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
    grad.addColorStop(0, theme.seaShallow);
    grad.addColorStop(1, theme.seaDeep);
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
    ctx.fillStyle = theme.night ? '#9fb6d0' : '#9fb0bd';
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, 0, 1);
  }

  /** A floodlight over the grid: one broad, warm wash that lifts the start out of the night. */
  function paintFloodlight(ctx, item) {
    const r = item.r ?? 500;
    const grad = ctx.createRadialGradient(0, 0, 40, 0, 0, r);
    grad.addColorStop(0, 'rgba(226,238,255,0.17)');
    grad.addColorStop(0.55, 'rgba(200,220,255,0.09)');
    grad.addColorStop(1, 'rgba(200,220,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /** A streetlight: a pool of cold light on the pavement, and a head that glows at night. */
  function paintStreetlight(ctx, time) {
    const flicker = 0.92 + Math.sin(time * 3 + (x[0] % 7)) * 0.03;
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 132);
    grad.addColorStop(0, `rgba(180,215,255,${0.42 * flicker})`);
    grad.addColorStop(1, 'rgba(120,170,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 132, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b3346';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfe4ff';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  /** A neon sign on the blocks beside the circuit: a glowing bar with its word on it. */
  function paintNeon(ctx, item, time) {
    const pulse = 0.75 + Math.sin(time * 2.2) * 0.25;
    const w = 160;
    const h = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(-w / 2 + 6, -h / 2 + 8, w, h);
    ctx.fillStyle = '#0a0f18';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = item.tint ?? '#ff2f7d';
    ctx.globalAlpha = 0.55 + 0.45 * pulse;
    ctx.lineWidth = 3;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = item.tint ?? '#ff2f7d';
    ctx.font = '700 24px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.text ?? '', 0, 1);
    ctx.globalAlpha = 1;
  }

  function paintCactus(ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(5, 6, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3f6b3a';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, -14);
    ctx.moveTo(0, -6);
    ctx.lineTo(-8, -10);
    ctx.moveTo(0, -10);
    ctx.lineTo(7, -14);
    ctx.stroke();
    ctx.strokeStyle = '#54893f';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, -14);
    ctx.stroke();
  }

  /** The start gantry: two posts and a beam with the five starting lights on it. */
  function paintGantry(ctx, time) {
    const left = track.pointAt(6, -TRACK.width / 2 - 16);
    const right = track.pointAt(6, TRACK.width / 2 + 16);
    ctx.save();
    ctx.translate(left.x, left.y);
    ctx.rotate(left.heading);
    const span = Math.hypot(right.x - left.x, right.y - left.y);
    ctx.fillStyle = '#e9eef3';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.fillRect(span - 4, -4, 8, 8);
    ctx.fillStyle = '#0f1a24';
    ctx.fillRect(-6, 0, span + 12, 20);
    ctx.strokeStyle = theme.night ? '#7ef0ff' : '#ffd166';
    ctx.lineWidth = 2;
    ctx.strokeRect(-6, 0, span + 12, 20);
    for (let bulb = 0; bulb < 5; bulb += 1) {
      ctx.beginPath();
      ctx.arc(span / 2 - 24 + bulb * 12, 10, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = bulb < 5 ? '#ff2b1d' : 'rgba(255,255,255,0.25)';
      ctx.fill();
    }
    ctx.restore();
    void time;
  }

  // The world does not change between frames, so it is painted once into a layer the size of the
  // map and blitted each frame; only the lights, the pads and the cars are painted live.
  const layer = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(WORLD.width, WORLD.height)
    : Object.assign(document.createElement('canvas'), { width: WORLD.width, height: WORLD.height });
  const lctx = layer.getContext('2d');
  paintGround(lctx, { left: 0, top: 0, width: WORLD.width, height: WORLD.height });
  paintSurface(lctx, 0);
  for (const item of props) if (!LIVE_KINDS.has(item.kind)) paintOne(lctx, item, 0);

  return {
    theme,
    world,
    road,
    props,
    layer,
    draw(ctx, camera, time) {
      // Only the part of the baked map the camera can see is sampled, which keeps a wide overview
      // from filtering the whole 2200x1400 layer every frame.
      const sx = Math.max(0, Math.floor(camera.left - 40));
      const sy = Math.max(0, Math.floor(camera.top - 40));
      const sw = Math.min(WORLD.width - sx, Math.ceil(camera.width + 80));
      const sh = Math.min(WORLD.height - sy, Math.ceil(camera.height + 80));
      ctx.drawImage(layer, sx, sy, sw, sh, sx, sy, sw, sh);
      paintPads(ctx, time);
      paintProps(ctx, camera, time);
    },
    bounds: track.bounds,
    hasClearOfRoad: clearOfRoad,
  };
}

/** The width a car's shadow is painted at, so the props and the cars agree on scale. */
export const CAR_SHADOW = CAR.length * 0.9;
