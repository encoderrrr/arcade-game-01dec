// The game's rules and state, with no drawing and no browser in it: the
// lantern, the pool of embers and shades, the flare, spawning, collisions,
// score, combo, lives and waves. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react (and play sounds)
// without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns.
//
// The rule in one line: catch the embers, dodge the shades, flare when they
// close in — an ember burning close to a shade is worth three times as much.

import { EMBER, FIELD, LANTERN, LIVES, POOL, SHADE, WAVE } from './config.js';

export const EVENT_EMBER = 1;
export const EVENT_HOT_EMBER = 2;
export const EVENT_FLARE = 4;
export const EVENT_SHADE_POP = 8;
export const EVENT_HIT = 16;
export const EVENT_OVER = 32;
export const EVENT_WAVE = 64;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

export function createWorld(random) {
  const lantern = {
    x: FIELD.width / 2, y: FIELD.height / 2 + 80, vx: 0, vy: 0,
    invulnerable: 0, flareTimer: 0,
  };
  const embers = [];
  for (let i = 0; i < POOL.embers; i += 1) {
    embers.push({ active: false, hot: false, x: 0, y: 0, vx: 0, vy: 0, phase: 0, age: 0 });
  }
  const shades = [];
  for (let i = 0; i < POOL.shades; i += 1) {
    shades.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, speed: 0, radius: SHADE.radius, phase: 0, orbit: 0 });
  }
  const flare = { active: false, age: 0, radius: 0 };
  const state = {
    lantern, embers, shades, flare,
    score: 0, lives: LIVES, wave: 1, elapsed: 0,
    combo: 0, comboTimer: 0, embersInWave: 0,
    emberTimer: 0, shadeTimer: 0, waveBanner: 0, popped: 0,
  };

  function reset() {
    lantern.x = FIELD.width / 2;
    lantern.y = FIELD.height / 2 + 80;
    lantern.vx = 0;
    lantern.vy = 0;
    lantern.invulnerable = 0;
    lantern.flareTimer = 0;
    for (const e of embers) e.active = false;
    for (const s of shades) s.active = false;
    flare.active = false;
    flare.age = 0;
    flare.radius = 0;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.elapsed = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.embersInWave = 0;
    state.emberTimer = 0.4;
    state.shadeTimer = 1.2;
    state.waveBanner = 0;
    state.popped = 0;
  }

  function freeEmber() {
    for (let i = 0; i < embers.length; i += 1) if (!embers[i].active) return embers[i];
    return null;
  }

  function freeShade() {
    for (let i = 0; i < shades.length; i += 1) if (!shades[i].active) return shades[i];
    return null;
  }

  function activeEmbers() {
    let n = 0;
    for (const e of embers) if (e.active) n += 1;
    return n;
  }

  function activeShades() {
    let n = 0;
    for (const s of shades) if (s.active) n += 1;
    return n;
  }

  function spawnEmber() {
    const e = freeEmber();
    if (e === null || activeEmbers() >= EMBER.maxActive) return;
    e.active = true;
    e.x = FIELD.wall + 30 + random() * (FIELD.width - 2 * FIELD.wall - 60);
    e.y = FIELD.hudTop + 30 + random() * (FIELD.height - FIELD.hudTop - FIELD.wall - 60);
    const angle = random() * Math.PI * 2;
    e.vx = Math.cos(angle) * EMBER.drift;
    e.vy = Math.sin(angle) * EMBER.drift;
    e.phase = random() * Math.PI * 2;
    e.age = 0;
    // Hot when it lands close to a shade: the risky ones pay triple.
    e.hot = false;
    for (const s of shades) {
      if (s.active && dist2(e.x, e.y, s.x, s.y) < 150 * 150) {
        e.hot = true;
        break;
      }
    }
  }

  function spawnShade() {
    const s = freeShade();
    if (s === null) return;
    const cap = Math.min(SHADE.maxActiveBase + SHADE.maxActivePerWave * (state.wave - 1), POOL.shades);
    if (activeShades() >= cap) return;
    s.active = true;
    s.phase = random() * Math.PI * 2;
    s.orbit = random() * Math.PI * 2;
    s.radius = SHADE.radius - 3 + random() * 7;
    s.speed = SHADE.speed + SHADE.speedPerWave * (state.wave - 1) + random() * SHADE.speedJitter;
    // Enter from a random edge, away from the lantern.
    const edge = Math.floor(random() * 4);
    if (edge === 0) { s.x = FIELD.wall + 10; s.y = FIELD.hudTop + random() * (FIELD.height - FIELD.hudTop - 40); }
    else if (edge === 1) { s.x = FIELD.width - FIELD.wall - 10; s.y = FIELD.hudTop + random() * (FIELD.height - FIELD.hudTop - 40); }
    else if (edge === 2) { s.y = FIELD.hudTop + 10; s.x = FIELD.wall + random() * (FIELD.width - 2 * FIELD.wall); }
    else { s.y = FIELD.height - FIELD.wall - 10; s.x = FIELD.wall + random() * (FIELD.width - 2 * FIELD.wall); }
    s.vx = 0;
    s.vy = 0;
  }

  function shadeInterval() {
    return Math.max(SHADE.minSpawnInterval, SHADE.spawnInterval * SHADE.spawnIntervalScale ** (state.wave - 1));
  }

  function embersForWave(wave) {
    return WAVE.baseEmbers + WAVE.embersPerWave * (wave - 1);
  }

  function fireFlare() {
    if (lantern.flareTimer > 0) return 0;
    lantern.flareTimer = LANTERN.flareCooldown;
    flare.active = true;
    flare.age = 0;
    flare.radius = 0;
    return EVENT_FLARE;
  }

  /**
   * One fixed step. `move` is a steering vector (length up to 1). `flare`
   * fires the shockwave. With `harmless` set (the title screen's backdrop)
   * things drift but nothing touches the lantern and nothing scores.
   */
  function step(dt, move, wantFlare, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.waveBanner > 0) state.waveBanner -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }
    if (lantern.invulnerable > 0) lantern.invulnerable = Math.max(0, lantern.invulnerable - dt);
    if (lantern.flareTimer > 0) lantern.flareTimer = Math.max(0, lantern.flareTimer - dt);

    // The lantern: accelerate toward the steering, drag, stay inside the walls.
    lantern.vx += move.x * LANTERN.accel * dt;
    lantern.vy += move.y * LANTERN.accel * dt;
    const speed = Math.hypot(lantern.vx, lantern.vy);
    if (speed > LANTERN.maxSpeed) {
      lantern.vx = (lantern.vx / speed) * LANTERN.maxSpeed;
      lantern.vy = (lantern.vy / speed) * LANTERN.maxSpeed;
    }
    lantern.vx *= Math.pow(LANTERN.drag, dt * 60);
    lantern.vy *= Math.pow(LANTERN.drag, dt * 60);
    lantern.x = Math.min(FIELD.width - FIELD.wall - LANTERN.radius, Math.max(FIELD.wall + LANTERN.radius, lantern.x + lantern.vx * dt));
    lantern.y = Math.min(FIELD.height - FIELD.wall - LANTERN.radius, Math.max(FIELD.hudTop + LANTERN.radius, lantern.y + lantern.vy * dt));

    if (wantFlare && !harmless) events |= fireFlare();

    // The flare ring grows, then dies; shades caught inside burst.
    if (flare.active) {
      flare.age += dt;
      flare.radius = LANTERN.flareRadius * Math.min(1, flare.age / 0.3);
      if (flare.age >= 0.45) flare.active = false;
      for (const s of shades) {
        if (!s.active) continue;
        const d = Math.hypot(s.x - lantern.x, s.y - lantern.y);
        if (d < flare.radius + s.radius) {
          s.active = false;
          state.popped += 1;
          if (!harmless) {
            state.score += LANTERN.flareKillPoints;
            events |= EVENT_SHADE_POP;
          }
        } else if (d < LANTERN.flareRadius * 1.9) {
          // Caught in the blast, shoved away from the lantern.
          const push = LANTERN.flarePush * (1 - d / (LANTERN.flareRadius * 1.9));
          const nx = (s.x - lantern.x) / (d || 1);
          const ny = (s.y - lantern.y) / (d || 1);
          s.vx += nx * push;
          s.vy += ny * push;
        }
      }
    }

    // Spawning.
    state.emberTimer -= dt;
    if (state.emberTimer <= 0) {
      spawnEmber();
      state.emberTimer += EMBER.spawnInterval;
    }
    state.shadeTimer -= dt;
    if (state.shadeTimer <= 0) {
      spawnShade();
      state.shadeTimer += shadeInterval();
    }

    // Embers drift and bob; a touch collects them.
    for (const e of embers) {
      if (!e.active) continue;
      e.age += dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      if (e.x < FIELD.wall + 12 || e.x > FIELD.width - FIELD.wall - 12) e.vx *= -1;
      if (e.y < FIELD.hudTop + 12 || e.y > FIELD.height - FIELD.wall - 12) e.vy *= -1;
      e.x = Math.min(FIELD.width - FIELD.wall - 12, Math.max(FIELD.wall + 12, e.x));
      e.y = Math.min(FIELD.height - FIELD.wall - 12, Math.max(FIELD.hudTop + 12, e.y));
      if (harmless) continue;
      const reach = LANTERN.radius + (e.hot ? EMBER.hotRadius : EMBER.radius);
      if (dist2(e.x, e.y, lantern.x, lantern.y) < reach * reach) {
        e.active = false;
        state.combo = Math.min(state.combo + 1, EMBER.comboCap);
        state.comboTimer = EMBER.comboWindow;
        const mult = state.combo;
        const points = EMBER.points * mult * (e.hot ? EMBER.hotMultiplier : 1);
        state.score += points;
        state.embersInWave += 1;
        events |= e.hot ? EVENT_HOT_EMBER : EVENT_EMBER;
        if (state.embersInWave >= embersForWave(state.wave) && state.wave < WAVE.max) {
          state.wave += 1;
          state.embersInWave = 0;
          state.waveBanner = WAVE.bannerSeconds;
          events |= EVENT_WAVE;
        }
      }
    }

    // Shades hunt the lantern, wobbling as they close in. On the title
    // screen they drift in a slow orbit instead, so they stay visible.
    for (const s of shades) {
      if (!s.active) continue;
      s.phase += dt * 3;
      const tx = harmless ? lantern.x + Math.cos(state.elapsed * 0.25 + s.orbit) * 320 : lantern.x;
      const ty = harmless ? lantern.y + Math.sin(state.elapsed * 0.25 + s.orbit) * 220 : lantern.y;
      const dx = tx - s.x;
      const dy = ty - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const wobble = Math.sin(s.phase) * 0.35;
      const nx = dx / d - (dy / d) * wobble;
      const ny = dy / d + (dx / d) * wobble;
      s.vx += nx * s.speed * dt * 3;
      s.vy += ny * s.speed * dt * 3;
      const sp = Math.hypot(s.vx, s.vy);
      const cap = s.speed * 1.6;
      if (sp > cap) {
        s.vx = (s.vx / sp) * cap;
        s.vy = (s.vy / sp) * cap;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (harmless) continue;
      const reach = LANTERN.radius + s.radius - 4;
      if (dist2(s.x, s.y, lantern.x, lantern.y) < reach * reach) {
        if (lantern.invulnerable > 0) continue;
        s.active = false;
        state.lives -= 1;
        lantern.invulnerable = LANTERN.invulnerable;
        events |= EVENT_HIT;
        // The hit knocks every nearby shade back, so the death is readable.
        for (const other of shades) {
          if (!other.active) continue;
          const od = Math.hypot(other.x - lantern.x, other.y - lantern.y) || 1;
          if (od < 260) {
            other.vx += ((other.x - lantern.x) / od) * SHADE.touchKnockback;
            other.vy += ((other.y - lantern.y) / od) * SHADE.touchKnockback;
          }
        }
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, embersForWave };
}
