// The air over the circuit: rain on Cinder Row, the heat haze and dust of the Hollow Mesa, and the
// quiet evening of the cape. Drawn in screen space after the world and before the interface, so the
// weather sits over the track but never over a readout.

import { VIEW } from './config.js';

/** Rain: a sheaf of short streaks, fixed in screen space, falling on a diagonal. */
function rain(ctx, time, intensity = 1) {
  ctx.strokeStyle = 'rgba(190,215,255,0.34)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let index = 0; index < 140; index += 1) {
    const seed = index * 0.61803;
    const speed = 720 + (index % 7) * 90;
    const x = ((seed * 1297 + time * 120) % (VIEW.width + 240)) - 120;
    const y = ((seed * 733 + time * speed) % (VIEW.height + 160)) - 80;
    const len = 12 + (index % 5) * 5;
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.28 * intensity, y + len);
  }
  ctx.stroke();

  // Splashes along the bottom, so the rain meets the ground rather than the frame.
  ctx.fillStyle = 'rgba(190,215,255,0.2)';
  for (let index = 0; index < 40; index += 1) {
    const t = (time * 1.6 + index * 0.37) % 1;
    const x = (index * 97) % VIEW.width;
    const y = VIEW.height - 26 + Math.sin(index * 2.1) * 8;
    ctx.beginPath();
    ctx.ellipse(x, y, 6 + t * 10, 2 + t * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The heat haze: a warm wash that thickens toward the top of the frame, and floating grit. */
function dust(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, 'rgba(236,190,130,0.22)');
  grad.addColorStop(0.5, 'rgba(236,190,130,0.10)');
  grad.addColorStop(1, 'rgba(236,190,130,0.04)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.fillStyle = 'rgba(248,214,160,0.35)';
  for (let index = 0; index < 120; index += 1) {
    const seed = index * 0.4142;
    const x = ((seed * 911 + time * 40) % (VIEW.width + 80)) - 40;
    const y = ((seed * 577 + time * 12) % VIEW.height);
    ctx.beginPath();
    ctx.arc(x, y, 1.1 + (index % 3) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The evening of the cape: a warm vignette that keeps the eye on the middle of the frame. */
function clear(ctx) {
  const grad = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.35, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95);
  grad.addColorStop(0, 'rgba(255,180,110,0)');
  grad.addColorStop(1, 'rgba(20,10,0,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

export function createWeather(weather) {
  return {
    weather,
    /** Spray thrown up by a car on a wet surface: short pale streaks behind the rear wheels. */
    spray(ctx, cars) {
      if (weather !== 'rain') return;
      for (const car of cars) {
        if (Math.abs(car.speed) < 150) continue;
        const cos = Math.cos(car.heading);
        const sin = Math.sin(car.heading);
        ctx.strokeStyle = 'rgba(200,225,255,0.24)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let index = 0; index < 9; index += 1) {
          const spread = (index - 4) * 3.4;
          const back = -CAR_LENGTH * 0.4 - index * 3.2;
          const x = car.x + cos * back - sin * spread;
          const y = car.y + sin * back + cos * spread;
          ctx.moveTo(x, y);
          ctx.lineTo(x - cos * 12, y - sin * 12);
        }
        ctx.stroke();
      }
    },
    draw(ctx, time) {
      if (weather === 'rain') rain(ctx, time);
      else if (weather === 'dust') dust(ctx, time);
      else clear(ctx);
    },
  };
}

const CAR_LENGTH = 34;
