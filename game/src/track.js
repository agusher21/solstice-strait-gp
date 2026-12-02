// The circuit: a closed racing line through a set of hand-placed corners, resampled to an even
// spacing, with the curvature, the racing line and the speed the geometry allows at each sample.
// Everything else in the game asks this file "where is the road" instead of knowing a shape.

import { CAR, TRACK, WORLD } from './config.js';

// The circuit's corners in order, as points on the map: the long start straight along the south
// shore, the fast right at Turn 1, the climb to the lighthouse, the tight Lighthouse hairpin, the
// esses back through the middle of the cape, the sweeping left at Windward, and the north shore
// home. The lap starts and ends at the pit straight's line.
const CONTROL = [
  [1150, 1202], // start/finish line, on the pit straight
  [1410, 1160], // Turn 1: a fast right onto the climb
  [1660, 1040],
  [1800, 856],
  [1812, 664],
  [1742, 500], // Turn 3: the approach to the lighthouse
  [1608, 404],
  [1452, 418], // Lighthouse hairpin
  [1360, 528],
  [1330, 668], // the esses
  [1218, 748],
  [1080, 716],
  [944, 772],
  [806, 742], // the chicane through the cape's middle
  [668, 648],
  [524, 520], // Windward: the long left sweeper
  [344, 468],
  [196, 548],
  [158, 716],
  [186, 900], // south-west hairpin
  [212, 1064],
  [300, 1196],
  [700, 1214],
  [1090, 1206],
];

/** One Catmull-Rom span between p1 and p2, given their neighbours. */
function span(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

/** The smoothed loop, densely sampled: far finer than the physics needs, then resampled evenly. */
function denseLoop(control, perSpan) {
  const n = control.length;
  const out = [];
  for (let index = 0; index < n; index += 1) {
    const p0 = control[(index - 1 + n) % n];
    const p1 = control[index];
    const p2 = control[(index + 1) % n];
    const p3 = control[(index + 2) % n];
    for (let step = 0; step < perSpan; step += 1) out.push(span(p0, p1, p2, p3, step / perSpan));
  }
  return out;
}

/** The same loop at an even arc-length spacing, so every sample's s is a fixed step. */
function resample(dense, spacing) {
  const lengths = [0];
  let total = 0;
  for (let index = 1; index <= dense.length; index += 1) {
    const a = dense[index - 1];
    const b = dense[index % dense.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
    lengths.push(total);
  }
  const count = Math.max(64, Math.round(total / spacing));
  const step = total / count;
  const out = [];
  let cursor = 0;
  for (let index = 0; index < count; index += 1) {
    const target = index * step;
    while (cursor < lengths.length - 2 && lengths[cursor + 1] < target) cursor += 1;
    const a = dense[cursor % dense.length];
    const b = dense[(cursor + 1) % dense.length];
    const span0 = lengths[cursor + 1] - lengths[cursor] || 1;
    const t = (target - lengths[cursor]) / span0;
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return { points: out, step, total: step * count };
}

/** A moving average over a circular array, in place: how the racing line and the speed get smooth. */
function smooth(values, window) {
  const n = values.length;
  const out = new Float64Array(n);
  let sum = 0;
  for (let k = -window; k <= window; k += 1) sum += values[((k % n) + n) % n];
  for (let index = 0; index < n; index += 1) {
    out[index] = sum / (window * 2 + 1);
    sum -= values[((index - window) % n + n) % n];
    sum += values[((index + window + 1) % n) % n];
  }
  return out;
}

export function createTrack() {
  const { points, step, total } = resample(denseLoop(CONTROL, 24), TRACK.spacing);
  const n = points.length;

  const x = new Float64Array(n);
  const y = new Float64Array(n);
  for (let index = 0; index < n; index += 1) {
    x[index] = points[index].x;
    y[index] = points[index].y;
  }

  // Heading and the unit tangent and right-hand normal at every sample.
  const heading = new Float64Array(n);
  for (let index = 0; index < n; index += 1) {
    const a = (index - 1 + n) % n;
    const b = (index + 1) % n;
    heading[index] = Math.atan2(y[b] - y[a], x[b] - x[a]);
  }
  const tx = new Float64Array(n);
  const ty = new Float64Array(n);
  const nx = new Float64Array(n);
  const ny = new Float64Array(n);
  for (let index = 0; index < n; index += 1) {
    tx[index] = Math.cos(heading[index]);
    ty[index] = Math.sin(heading[index]);
    nx[index] = -ty[index];
    ny[index] = tx[index];
  }

  // Signed curvature: the turn's angle over the distance walked, positive to the car's right.
  const curvature = new Float64Array(n);
  for (let index = 0; index < n; index += 1) {
    const a = (index - 1 + n) % n;
    const b = (index + 1) % n;
    let delta = heading[b] - heading[a];
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    curvature[index] = delta / (2 * step);
  }
  const smoothK = smooth(smooth(curvature, 3), 3);

  // The racing line: toward the inside of each corner, never all the way to the kerb.
  const room = TRACK.width / 2 - CAR.width * 0.9;
  const lineTarget = new Float64Array(n);
  for (let index = 0; index < n; index += 1) {
    const pull = Math.min(1, Math.abs(smoothK[index]) / 0.0075);
    lineTarget[index] = Math.sign(smoothK[index]) * room * pull;
  }
  const lineOffset = smooth(smooth(lineTarget, 6), 6);

  // The fastest a car can take each sample without leaving the surface, then the braking pass that
  // makes the approach to every corner decelerate before the corner rather than in it.
  const LIMIT = 1.02;
  const speedCap = new Float64Array(n);
  const fade = CAR.turnRate * CAR.turnFade / CAR.topSpeed;
  for (let index = 0; index < n; index += 1) {
    const k = Math.abs(smoothK[index]);
    const byTurn = k > 1e-5 ? CAR.turnRate / (k + fade) : CAR.topSpeed;
    speedCap[index] = Math.min(CAR.topSpeed, byTurn * LIMIT);
  }
  let profile = smooth(speedCap, 4);
  for (let pass = 0; pass < 2; pass += 1) {
    for (let index = n - 1; index >= 0; index -= 1) {
      const next = (index + 1) % n;
      const limit = Math.sqrt(profile[next] * profile[next] + 2 * CAR.brake * step);
      if (profile[index] > limit) profile = setAt(profile, index, limit);
    }
  }
  profile = smooth(profile, 2);

  // A coarse bucket grid, so "which sample is nearest this car" is a handful of comparisons.
  const CELL = 90;
  const cellOf = (v) => Math.floor(v / CELL);
  const buckets = new Map();
  for (let index = 0; index < n; index += 1) {
    const key = `${cellOf(x[index])},${cellOf(y[index])}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(index);
  }

  function nearestIndex(px, py) {
    const cx = cellOf(px);
    const cy = cellOf(py);
    let best = -1;
    let bestD = Infinity;
    for (let ox = -2; ox <= 2; ox += 1) {
      for (let oy = -2; oy <= 2; oy += 1) {
        const list = buckets.get(`${cx + ox},${cy + oy}`);
        if (list === undefined) continue;
        for (let k = 0; k < list.length; k += 1) {
          const index = list[k];
          const dx = x[index] - px;
          const dy = y[index] - py;
          const d = dx * dx + dy * dy;
          if (d < bestD) {
            bestD = d;
            best = index;
          }
        }
      }
    }
    if (best === -1) {
      for (let index = 0; index < n; index += 4) {
        const dx = x[index] - px;
        const dy = y[index] - py;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = index;
        }
      }
    }
    return best;
  }

  /** Where a point sits on the circuit: its sample, distance along the lap, offset from the centre. */
  function project(px, py, hint) {
    let best = hint ?? nearestIndex(px, py);
    let bestD = (x[best] - px) ** 2 + (y[best] - py) ** 2;
    for (let sweep = 0; sweep < 2; sweep += 1) {
      for (let side = -1; side <= 1; side += 2) {
        let index = best;
        for (let k = 0; k < 3; k += 1) {
          index = (index + side + n) % n;
          const d = (x[index] - px) ** 2 + (y[index] - py) ** 2;
          if (d < bestD) {
            bestD = d;
            best = index;
          }
        }
      }
    }
    const dx = px - x[best];
    const dy = py - y[best];
    return {
      index: best,
      s: best * step,
      lat: dx * nx[best] + dy * ny[best],
      along: dx * tx[best] + dy * ty[best],
      k: smoothK[best],
      heading: heading[best],
    };
  }

  /** The sample at a given distance along the lap, wrapping. */
  function indexAt(s) {
    const wrapped = ((s % total) + total) % total;
    return Math.min(n - 1, Math.max(0, Math.round(wrapped / step)));
  }

  /** A point on the road at distance s, offset lat either side of the centre line. */
  function pointAt(s, lat = 0) {
    const index = indexAt(s);
    return {
      x: x[index] + nx[index] * lat,
      y: y[index] + ny[index] * lat,
      heading: heading[index],
      index,
    };
  }

  /** True where a car sits on the painted surface rather than the run-off. */
  function onSurface(lat) {
    return Math.abs(lat) <= TRACK.offTrack;
  }

  return {
    points: { x, y, n },
    step,
    length: total,
    curvature: smoothK,
    lineOffset,
    profile,
    project,
    indexAt,
    pointAt,
    onSurface,
    heading,
    normal: { x: nx, y: ny },
    tangent: { x: tx, y: ty },
    control: CONTROL,
    bounds: { minX: 100, minY: 340, maxX: 1880, maxY: 1260 },
    world: WORLD,
  };
}

/** A copy of `values` with one entry replaced: the braking pass narrows the profile as it goes. */
function setAt(values, index, value) {
  const out = Float64Array.from(values);
  out[index] = value;
  return out;
}
