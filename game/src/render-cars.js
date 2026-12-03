// The cars, their shadows, the tyre smoke and the rubber they leave on the road. A car is drawn
// from its team's silhouette and livery, so the six are told apart by outline as much as by colour;
// the marks are painted onto a layer the size of the map that is never cleared during a lap.

import { CAR, PALETTE } from './config.js';

/** The layer the tyre marks accumulate on: one canvas the size of the circuit, cleared per race. */
export function createMarkLayer(width, height) {
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(width, height) : Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  return {
    canvas,
    clear() {
      ctx.clearRect(0, 0, width, height);
    },
    /** Two dark streaks where the rear tyres went, in the car's own frame. */
    lay(car) {
      const strength = Math.min(0.34, Math.abs(car.slip) / 320);
      if (strength <= 0.02) return;
      ctx.save();
      ctx.translate(car.x, car.y);
      ctx.rotate(car.heading);
      ctx.fillStyle = `rgba(12,14,18,${strength.toFixed(3)})`;
      for (const side of [-1, 1]) {
        ctx.fillRect(-CAR.length * 0.34, side * CAR.width * 0.36 - 1.6, CAR.length * 0.34, 3.2);
      }
      ctx.restore();
    },
    draw(ctx, camera) {
      if (camera === undefined) {
        ctx.drawImage(canvas, 0, 0);
        return;
      }
      const sx = Math.max(0, Math.floor(camera.left - 20));
      const sy = Math.max(0, Math.floor(camera.top - 20));
      const sw = Math.min(canvas.width - sx, Math.ceil(camera.width + 40));
      const sh = Math.min(canvas.height - sy, Math.ceil(camera.height + 40));
      ctx.drawImage(canvas, sx, sy, sw, sh, sx, sy, sw, sh);
    },
  };
}

function bodyPath(ctx, silhouette, length, width) {
  const half = length / 2;
  const halfW = width / 2;
  ctx.beginPath();
  if (silhouette === 'wedge') {
    // A pointed nose and a wide, flat tail: the low-drag car.
    ctx.moveTo(half, 0);
    ctx.lineTo(half * 0.42, -halfW * 0.62);
    ctx.lineTo(-half * 0.55, -halfW);
    ctx.lineTo(-half, -halfW * 0.74);
    ctx.lineTo(-half, halfW * 0.74);
    ctx.lineTo(-half * 0.55, halfW);
    ctx.lineTo(half * 0.42, halfW * 0.62);
  } else if (silhouette === 'canopy') {
    // A rounded nose with a tall glass house: the endurance car.
    ctx.moveTo(half * 0.96, 0);
    ctx.bezierCurveTo(half * 0.9, -halfW * 0.5, half * 0.5, -halfW * 0.9, 0, -halfW);
    ctx.lineTo(-half * 0.72, -halfW * 0.92);
    ctx.quadraticCurveTo(-half, -halfW * 0.7, -half, 0);
    ctx.quadraticCurveTo(-half, halfW * 0.7, -half * 0.72, halfW * 0.92);
    ctx.lineTo(0, halfW);
    ctx.bezierCurveTo(half * 0.5, halfW * 0.9, half * 0.9, halfW * 0.5, half * 0.96, 0);
  } else {
    // A long rear deck and a low fin: the fast, stable car.
    ctx.moveTo(half, -halfW * 0.2);
    ctx.lineTo(half * 0.5, -halfW * 0.86);
    ctx.lineTo(-half * 0.3, -halfW);
    ctx.lineTo(-half * 0.98, -halfW * 0.6);
    ctx.lineTo(-half, halfW * 0.6);
    ctx.lineTo(-half * 0.3, halfW);
    ctx.lineTo(half * 0.5, halfW * 0.86);
    ctx.lineTo(half, halfW * 0.2);
  }
  ctx.closePath();
}

/** One car, in the car's own frame, centred on its origin and pointing along +x. */
export function drawCar(ctx, car, time, options = {}) {
  const team = car.team;
  const length = CAR.length;
  const width = CAR.width;

  ctx.save();
  ctx.translate(car.x, car.y);

  // The shadow stays with the road, not with the car's heading: it reads as height.
  ctx.save();
  ctx.rotate(car.heading + 0.12);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(2, 3, length * 0.55, width * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.rotate(car.heading);

  // A boost pad taken a moment ago: a green flare under the car.
  if (car.padFlash > 0) {
    const a = Math.min(1, car.padFlash / 0.45);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
    glow.addColorStop(0, `rgba(170,245,255,${(0.45 * a).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(170,245,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wheels first, so the body sits over them.
  ctx.fillStyle = '#14161b';
  const wheel = { length: length * 0.2, width: width * 0.22 };
  for (const side of [-1, 1]) {
    for (const axle of [-0.3, 0.32]) {
      ctx.fillRect(axle * length - wheel.length / 2, side * (width / 2) - (side > 0 ? wheel.width : 0), wheel.length, wheel.width);
    }
  }

  // The body, with a dark edge so it holds its shape on green grass and dark asphalt alike.
  bodyPath(ctx, team.silhouette, length, width);
  ctx.fillStyle = team.body;
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = 'rgba(6,10,14,0.85)';
  ctx.stroke();

  // Livery: a stripe along the spine and the trim colour on the nose.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = team.trim;
  ctx.fillRect(-length * 0.42, -width * 0.1, length * 0.66, width * 0.2);
  ctx.fillRect(length * 0.16, -width * 0.34, length * 0.2, width * 0.68);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-length * 0.5, width * 0.22, length * 0.34, width * 0.2);
  ctx.restore();

  // The glass house, then the numbers on the flank.
  ctx.fillStyle = 'rgba(14,26,38,0.92)';
  ctx.beginPath();
  ctx.ellipse(-length * 0.04, 0, length * 0.16, width * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rear wing and its endplates: the fastest thing to read from above.
  ctx.fillStyle = team.trim;
  ctx.fillRect(-length * 0.5, -width * 0.52, 3.2, width * 1.04);
  ctx.fillStyle = 'rgba(8,12,16,0.9)';
  ctx.fillRect(-length * 0.5 - 1.5, -width * 0.52, 1.5, width * 1.04);

  // Tail lights: bright, so a car ahead is visible at a glance in the pack.
  ctx.fillStyle = '#ff3b30';
  ctx.fillRect(-length * 0.5 + 1.2, -width * 0.3, 1.6, 2.4);
  ctx.fillRect(-length * 0.5 + 1.2, width * 0.3 - 2.4, 1.6, 2.4);

  // A pale halo: the cheap trick that keeps a 16-pixel car legible in a wide frame.
  if (options.halo !== false) {
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = options.haloColor ?? 'rgba(255,255,255,0.55)';
    bodyPath(ctx, team.silhouette, length + 2.4, width + 2.4);
    ctx.stroke();
  }
  ctx.restore();
}

/** A drifting car's smoke, its run-off dust and a bump's sparks, all from a fixed pool. */
export function createEffects(random) {
  const pool = [];
  for (let index = 0; index < 260; index += 1) {
    pool.push({ life: 0, max: 1, x: 0, y: 0, vx: 0, vy: 0, size: 0, tone: 0 });
  }
  let cursor = 0;

  function take() {
    const particle = pool[cursor];
    cursor = (cursor + 1) % pool.length;
    return particle;
  }

  return {
    update(dt, cars, marks) {
      for (let index = 0; index < cars.length; index += 1) {
        const car = cars[index];
        const slipping = Math.abs(car.slip) > CAR.driftSlip;
        const dusty = car.offTrack && Math.abs(car.speed) > 60;
        if (slipping || dusty || car.bumpTimer > 0.1) {
          const rate = slipping ? 5 : dusty ? 3 : 2;
          for (let k = 0; k < rate; k += 1) {
            if (random() > 0.55) continue;
            const p = take();
            const back = -CAR.length * 0.42;
            const side = (k % 2 === 0 ? -1 : 1) * CAR.width * 0.4;
            const cos = Math.cos(car.heading);
            const sin = Math.sin(car.heading);
            p.x = car.x + cos * back - sin * side;
            p.y = car.y + sin * back + cos * side;
            p.vx = car.vx * 0.22 + random.spread(26);
            p.vy = car.vy * 0.22 + random.spread(26);
            p.max = dusty ? 0.85 + random() * 0.5 : 0.5 + random() * 0.45;
            p.life = p.max;
            p.size = dusty ? 6 + random() * 7 : 4 + random() * 5;
            p.tone = dusty ? 1 : slipping ? 0 : 2;
          }
          if (slipping) marks.lay(car);
        }
      }
      for (const p of pool) {
        if (p.life <= 0) continue;
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.size += dt * 26;
      }
    },
    draw(ctx) {
      for (const p of pool) {
        if (p.life <= 0) continue;
        const share = p.life / p.max;
        const alpha = (p.tone === 1 ? 0.34 : 0.4) * share;
        ctx.fillStyle = p.tone === 1 ? `rgba(196,178,138,${alpha.toFixed(3)})` : p.tone === 2 ? `rgba(255,196,90,${alpha.toFixed(3)})` : `rgba(226,232,238,${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - share * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    },
  };
}

/** The whole field, nearest last so a car in front is never hidden by the one behind it. */
export function drawField(ctx, race, time, options) {
  const sorted = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) {
    drawCar(ctx, car, time, { halo: true, haloColor: car.index === 0 ? PALETTE.accent : 'rgba(255,255,255,0.5)', ...options });
  }
}
