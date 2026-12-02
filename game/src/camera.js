// The camera: three fixed views of the same circuit. The overview frames the whole lap for the
// broadcast and the cover shot, the chase view rides behind the car with the world turning around
// it, and the corner camera sits on the grass at the lighthouse and watches the field come through.

import { VIEW, WORLD } from './config.js';

export function createCamera() {
  return { x: WORLD.width / 2, y: WORLD.height / 2, zoom: 0.5, rot: 0, left: 0, top: 0, width: VIEW.width, height: VIEW.height };
}

/** Frame the whole cape: the shot that shows the shape of the lap in one look. */
export function frameOverview(camera, bounds, pad = 46) {
  const w = bounds.maxX - bounds.minX + pad * 2;
  const h = bounds.maxY - bounds.minY + pad * 2;
  camera.zoom = Math.min(VIEW.width / w, VIEW.height / h);
  camera.x = (bounds.minX + bounds.maxX) / 2;
  camera.y = (bounds.minY + bounds.maxY) / 2;
  camera.rot = 0;
  camera.width = VIEW.width / camera.zoom;
  camera.height = VIEW.height / camera.zoom;
  camera.left = camera.x - camera.width / 2;
  camera.top = camera.y - camera.height / 2;
  return camera;
}

/** Ride behind a car: the nose points up the screen, and the road ahead leads out of the top. */
export function frameChase(camera, car, zoom = 2.0, lead = 68) {
  const cos = Math.cos(car.heading);
  const sin = Math.sin(car.heading);
  camera.zoom = zoom;
  camera.rot = -Math.PI / 2 - car.heading;
  camera.x = car.x + cos * lead;
  camera.y = car.y + sin * lead;
  camera.width = VIEW.width / camera.zoom;
  camera.height = VIEW.height / camera.zoom;
  camera.left = camera.x - camera.width / 2;
  camera.top = camera.y - camera.height / 2;
  return camera;
}

/** Watch a fixed point of the circuit from above, rolled a little so the corner reads as a corner. */
export function frameCorner(camera, x, y, zoom = 1.25, rot = -0.22) {
  camera.zoom = zoom;
  camera.rot = rot;
  camera.x = x;
  camera.y = y;
  camera.width = VIEW.width / camera.zoom;
  camera.height = VIEW.height / camera.zoom;
  camera.left = camera.x - camera.width / 2;
  camera.top = camera.y - camera.height / 2;
  return camera;
}

/** Put the canvas into world space for this camera: everything is then drawn in map coordinates. */
export function applyCamera(ctx, camera) {
  ctx.translate(VIEW.width / 2, VIEW.height / 2);
  ctx.rotate(camera.rot);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
}

/** A world point in the frame, for the HUD to tag a car where it actually is. */
export function toScreen(camera, x, y) {
  const dx = (x - camera.x) * camera.zoom;
  const dy = (y - camera.y) * camera.zoom;
  const cos = Math.cos(camera.rot);
  const sin = Math.sin(camera.rot);
  return {
    x: VIEW.width / 2 + dx * cos - dy * sin,
    y: VIEW.height / 2 + dx * sin + dy * cos,
  };
}
