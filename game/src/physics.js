// Ship motion: thrust and drift you can see. The ship turns, thrusts along
// its nose, and keeps sliding when the engine cuts — steering is a matter
// of aiming the drift, not of pointing where you want to go.
import { BRAKE_BURN, SHIP_DRAG, SHIP_MAX_SPEED, SHIP_THRUST, SHIP_TURN, THRUST_BURN } from './config.js';

/** A fresh ship at the home station, nose pointing out into the Reach. */
export function createShip(x, y) {
  return { x, y, vx: 0, vy: 0, angle: -0.6, thrusting: false };
}

/**
 * Step the ship one tick. `drive` is { turn: -1 | 0 | 1, thrust, brake }.
 * Returns the fuel burned this tick.
 */
export function stepShip(ship, drive, dt) {
  ship.angle += drive.turn * SHIP_TURN * dt;
  let burn = 0;
  if (drive.thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP_THRUST * dt;
    ship.vy += Math.sin(ship.angle) * SHIP_THRUST * dt;
    burn = THRUST_BURN * dt;
    ship.thrusting = true;
  } else {
    ship.thrusting = false;
  }
  if (drive.brake) {
    ship.vx *= Math.max(0, 1 - 2.4 * dt);
    ship.vy *= Math.max(0, 1 - 2.4 * dt);
    burn += BRAKE_BURN * dt;
  }
  const drag = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return burn;
}

/** Keep the ship inside the world; bounce softly off the edge. */
export function clampToWorld(ship, w, h) {
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > w - 20) { ship.x = w - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > h - 20) { ship.y = h - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

/** Angle from the ship to a point, in (-PI, PI]. */
export function angleTo(ship, x, y) {
  return Math.atan2(y - ship.y, x - ship.x);
}

/** Smallest signed turn from `from` to `to`, in (-PI, PI]. */
export function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
