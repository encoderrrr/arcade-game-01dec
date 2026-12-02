// Lantern Keep: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, wall: 18, hudTop: 64 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const LANTERN = {
  radius: 16,
  accel: 2600,
  maxSpeed: 430,
  drag: 0.86,
  invulnerable: 2.0,
  flareCooldown: 1.4,
  flareRadius: 175,
  flarePush: 340,
  flareKillPoints: 20,
};

export const LIVES = 3;

export const EMBER = {
  radius: 9,
  hotRadius: 13,
  points: 10,
  hotMultiplier: 3,
  spawnInterval: 0.9,
  maxActive: 10,
  drift: 26,
  comboWindow: 4,
  comboCap: 5,
};

export const SHADE = {
  radius: 17,
  speed: 62,
  speedPerWave: 13,
  speedJitter: 26,
  spawnInterval: 1.7,
  spawnIntervalScale: 0.9,
  minSpawnInterval: 0.45,
  maxActiveBase: 5,
  maxActivePerWave: 2,
  touchKnockback: 260,
};

/** Embers to collect before the next wave, and how that grows. */
export const WAVE = { baseEmbers: 8, embersPerWave: 2, max: 12, bannerSeconds: 2.2 };

/** How many embers and shades can exist at once; the pools are allocated once, at boot. */
export const POOL = { embers: 28, shades: 48 };

export const PALETTE = {
  backdrop: '#070a14',
  arena: '#0d1122',
  arenaEdge: '#1d2745',
  wall: '#2b3a66',
  lanternGlow: '#ffc95e',
  lanternCore: '#fff3c4',
  lanternBody: '#e8a33d',
  ember: '#ffb43a',
  emberHot: '#ff5f3d',
  shade: '#3b2d5e',
  shadeEye: '#ff5f7a',
  flare: '#ffe9a8',
  text: '#f2f4fa',
  muted: '#9aa3c0',
  heart: '#ff5f7a',
  heartEmpty: '#2b3350',
  panel: '#141a30',
  banner: '#ffd76a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-keep.best';
