// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (thrust toward the nearest unscanned planet, brake to stop
// on it, scan in range, swing by a gas giant when fuel runs low, steer around
// asteroids), so the frame is what a real game looks like and the same seed
// always gives the same frame.
import { FIELD, SCAN, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const SPEED_PLAY = 165;
const SPEED_END = 280;

/** Thrust toward `target` with braking, plus a push away from close asteroids. */
function autopilot(state, speedCap) {
  const ship = state.ship;
  let tx;
  let ty;
  let target = null;
  if (ship.fuel < 28) {
    let bestD = Infinity;
    for (const p of state.planets) {
      if (p.type !== 'gas' || p.scanned) continue;
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < bestD) { bestD = d; target = p; }
    }
    if (!target) {
      for (const p of state.planets) {
        if (p.type !== 'gas') continue;
        const d = Math.hypot(p.x - ship.x, p.y - ship.y);
        if (d < bestD) { bestD = d; target = p; }
      }
    }
  }
  if (!target) {
    let bestD = Infinity;
    for (const p of state.planets) {
      if (p.scanned) continue;
      const d = Math.hypot(p.x - ship.x, p.y - ship.y);
      if (d < bestD) { bestD = d; target = p; }
    }
  }
  if (!target) { tx = FIELD.width / 2; ty = FIELD.height / 2; }
  else { tx = target.x; ty = target.y; }

  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const d = Math.hypot(dx, dy) || 1;
  // Desired velocity: fast far away, slow close in so the ship stops on target.
  const desired = Math.min(speedCap, 60 + d * 0.9);
  let ax = (dx / d) * desired - ship.vx;
  let ay = (dy / d) * desired - ship.vy;
  // Asteroid avoidance: push perpendicular away from any rock within 110 px.
  for (const a of state.asteroids) {
    const adx = ship.x - a.x;
    const ady = ship.y - a.y;
    const ad = Math.hypot(adx, ady);
    if (ad < 110 && ad > 1) {
      const push = (110 - ad) * 3.2;
      ax += (adx / ad) * push;
      ay += (ady / ad) * push;
    }
  }
  const m = Math.hypot(ax, ay) || 1;
  const thrust = { x: ax / m, y: ay / m };
  if (Math.hypot(ax, ay) < 25) thrust.x = thrust.y = 0;
  // Scan when the nearest unscanned planet is in range.
  let scan = false;
  for (const p of state.planets) {
    if (!p.scanned && Math.hypot(p.x - ship.x, p.y - ship.y) < SCAN.range) { scan = true; break; }
  }
  return { thrust, scan };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const speedCap = name === 'end' ? SPEED_END : SPEED_PLAY;
  let won = false;
  let over = false;
  for (let i = 0; i < limit / STEP; i += 1) {
    const { thrust, scan } = autopilot(world.state, speedCap);
    const events = world.step(STEP, thrust, scan, false);
    if (events & EVENT_WIN) { won = true; break; }
    if (events & EVENT_OVER) { over = true; break; }
  }
  if (won) return { screen: SCREEN_WIN, best: world.state.score };
  if (over) return { screen: SCREEN_OVER, best: world.state.score };
  return { screen: SCREEN_PLAY, best: world.state.score };
}
