// The screenshot scenes behind ?shot=play|flare|title|over. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (chase the nearest ember, flare when a shade
// closes in), so the frame is what a short game really looks like and the
// same seed always gives the same frame.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 6;
const PLAY_SECONDS = 30;
const FLARE_SECONDS = 22;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/** Steer toward the nearest ember; flare when a shade is close and the flare is ready. */
function autopilot(state) {
  const p = state.lantern;
  let ember = null;
  let best = Infinity;
  for (const e of state.embers) {
    if (!e.active) continue;
    const d = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
    if (d < best) {
      best = d;
      ember = e;
    }
  }
  const target = ember === null ? { x: FIELD.width / 2, y: FIELD.height / 2 } : ember;
  let mx = target.x - p.x;
  let my = target.y - p.y;
  const len = Math.hypot(mx, my) || 1;
  mx /= len;
  my /= len;
  let flare = false;
  for (const s of state.shades) {
    if (!s.active) continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < 100 && p.flareTimer === 0) flare = true;
  }
  return { move: { x: mx, y: my }, flare };
}

/** A hurried pilot: it chases embers and never flares, so it is caught out once the shades speed up. */
function carelessPilot(state) {
  const p = state.lantern;
  let ember = null;
  let best = Infinity;
  for (const e of state.embers) {
    if (!e.active) continue;
    const d = (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y);
    if (d < best) {
      best = d;
      ember = e;
    }
  }
  const target = ember === null ? { x: FIELD.width / 2, y: FIELD.height / 2 } : ember;
  let mx = target.x - p.x;
  let my = target.y - p.y;
  const len = Math.hypot(mx, my) || 1;
  return { move: { x: mx / len, y: my / len }, flare: false };
}

/**
 * Set `world` to the named scene (title, play, flare or over; any other name
 * is title) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'flare' && name !== 'over') {
    for (let i = 0; i < TITLE_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'over') {
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const pilot = carelessPilot(world.state);
      if (world.step(STEP, pilot.move, pilot.flare, false) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  if (name === 'flare') {
    // Play until a shade is inside flare range, then fire and catch the ring mid-burst.
    for (let i = 0; i < FLARE_SECONDS / STEP; i += 1) {
      const pilot = autopilot(world.state);
      const events = world.step(STEP, pilot.move, pilot.flare, false);
      if (events & EVENT_OVER) break;
      if (world.state.flare.active && world.state.flare.age > 0.18) break;
    }
    // If no flare fired yet (a quiet seed), fire one now — but only when a
    // shade is close enough to be caught in the picture.
    if (!world.state.flare.active && world.state.lantern.flareTimer === 0) {
      let near = false;
      for (const s of world.state.shades) {
        if (s.active && Math.hypot(s.x - world.state.lantern.x, s.y - world.state.lantern.y) < 250) near = true;
      }
      if (near) {
        world.step(STEP, { x: 0, y: 0 }, true, false);
        for (let i = 0; i < 0.18 / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false, false);
      }
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    const pilot = autopilot(world.state);
    if (world.step(STEP, pilot.move, pilot.flare, false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
