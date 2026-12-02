// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the
// margin filled with the backdrop colour. The look: a dark arena lit by one
// warm lantern, golden embers, and violet shades with burning eyes —
// high contrast so the eye stays on the nearest threat. Canvas text for
// the HUD and the panels; text that holds a number is rebuilt only when the
// number changes, so a frame allocates nothing.

import { FIELD, FONT, LANTERN, LIVES, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 720, top: 150, line: 34, bottom: 76 };
const HEART_SIZE = 15;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');

  // A fixed starfield, seeded once, so the backdrop never shimmers.
  const stars = [];
  let seed = 1234567;
  for (let i = 0; i < 90; i += 1) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    stars.push({
      x: (seed % 1280),
      y: FIELD.hudTop + ((seed >> 7) % (FIELD.height - FIELD.hudTop)),
      r: 0.6 + ((seed >> 14) % 10) / 10,
      a: 0.15 + ((seed >> 20) % 10) / 30,
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function glowCircle(x, y, radius, inner, outer) {
    const grad = context.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, inner);
    grad.addColorStop(1, outer);
    context.fillStyle = grad;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function drawHeart(x, y, size, filled) {
    context.beginPath();
    context.moveTo(x, y + size * 0.9);
    context.bezierCurveTo(x - size * 1.2, y + size * 0.1, x - size * 0.6, y - size * 0.9, x, y - size * 0.2);
    context.bezierCurveTo(x + size * 0.6, y - size * 0.9, x + size * 1.2, y + size * 0.1, x, y + size * 0.9);
    context.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
    context.fill();
  }

  function drawArena(state) {
    context.fillStyle = PALETTE.arena;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of stars) {
      context.globalAlpha = star.a;
      context.fillStyle = PALETTE.text;
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // Arena walls: a glowing frame.
    context.strokeStyle = PALETTE.wall;
    context.lineWidth = 3;
    context.strokeRect(FIELD.wall, FIELD.hudTop, FIELD.width - 2 * FIELD.wall, FIELD.height - FIELD.hudTop - FIELD.wall);
    context.strokeStyle = PALETTE.arenaEdge;
    context.lineWidth = 8;
    context.strokeRect(FIELD.wall + 4, FIELD.hudTop + 4, FIELD.width - 2 * FIELD.wall - 8, FIELD.height - FIELD.hudTop - FIELD.wall - 8);
  }

  function drawEmbers(state) {
    for (const e of state.embers) {
      if (!e.active) continue;
      const bob = Math.sin(e.age * 3 + e.phase) * 2;
      const radius = e.hot ? 13 : 9;
      const colour = e.hot ? PALETTE.emberHot : PALETTE.ember;
      glowCircle(e.x, e.y + bob, radius * 3, colour + '55', colour + '00');
      context.fillStyle = colour;
      context.beginPath();
      context.arc(e.x, e.y + bob, radius, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff8e0';
      context.beginPath();
      context.arc(e.x - 2, e.y + bob - 2, radius * 0.35, 0, Math.PI * 2);
      context.fill();
      if (e.hot) {
        // The hot ring: this one pays triple, and it is close to a shade.
        context.strokeStyle = PALETTE.emberHot;
        context.globalAlpha = 0.6 + 0.4 * Math.sin(e.age * 6);
        context.lineWidth = 2;
        context.beginPath();
        context.arc(e.x, e.y + bob, radius + 7, 0, Math.PI * 2);
        context.stroke();
        context.globalAlpha = 1;
      }
    }
  }

  function drawShades(state) {
    for (const s of state.shades) {
      if (!s.active) continue;
      const wobble = Math.sin(s.phase) * 2;
      // A violet wisp: dark body, pale rim, two burning eyes toward the lantern.
      glowCircle(s.x, s.y + wobble, s.radius * 2.4, '#5b3a8a44', '#5b3a8a00');
      context.fillStyle = PALETTE.shade;
      context.beginPath();
      context.arc(s.x, s.y + wobble, s.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#6b4a9e';
      context.lineWidth = 2;
      context.stroke();
      const dx = state.lantern.x - s.x;
      const dy = state.lantern.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const ex = (dx / d) * s.radius * 0.35;
      const ey = (dy / d) * s.radius * 0.35;
      context.fillStyle = PALETTE.shadeEye;
      context.beginPath();
      context.arc(s.x + ex - s.radius * 0.32, s.y + wobble + ey - s.radius * 0.18, 3.4, 0, Math.PI * 2);
      context.arc(s.x + ex + s.radius * 0.32, s.y + wobble + ey - s.radius * 0.18, 3.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawLantern(state) {
    const p = state.lantern;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0) return;
    const flicker = 1 + Math.sin(state.elapsed * 9) * 0.06;
    glowCircle(p.x, p.y, LANTERN.radius * 5.2 * flicker, '#ffc95e33', '#ffc95e00');
    glowCircle(p.x, p.y, LANTERN.radius * 2.2, '#ffc95e66', '#ffc95e00');
    // The flare's cooldown ring around the lantern: full when the flare is ready.
    if (p.flareTimer > 0) {
      const frac = 1 - p.flareTimer / LANTERN.flareCooldown;
      context.strokeStyle = PALETTE.flare;
      context.globalAlpha = 0.75;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, LANTERN.radius + 10, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }
    // The lantern itself: a little brass body, a handle, a warm flame.
    context.fillStyle = PALETTE.lanternBody;
    context.beginPath();
    context.roundRect(p.x - 11, p.y - 6, 22, 18, 5);
    context.fill();
    context.strokeStyle = '#8a5a1d';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(p.x, p.y - 6, 8, Math.PI, 0);
    context.stroke();
    context.fillStyle = PALETTE.lanternCore;
    context.beginPath();
    context.ellipse(p.x, p.y + 3, 5.5, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fff';
    context.beginPath();
    context.ellipse(p.x, p.y + 4, 2.4, 3.6, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawFlare(state) {
    const f = state.flare;
    if (!f.active) return;
    const alpha = Math.max(0, 1 - f.age / 0.45);
    context.strokeStyle = PALETTE.flare;
    context.globalAlpha = alpha;
    context.lineWidth = 5;
    context.beginPath();
    context.arc(state.lantern.x, state.lantern.y, f.radius, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 2;
    context.beginPath();
    context.arc(state.lantern.x, state.lantern.y, f.radius * 0.72, 0, Math.PI * 2);
    context.stroke();
    context.globalAlpha = 1;
  }

  function drawHud(state, screen, best) {
    context.textBaseline = 'top';
    text(waveLabel(state.wave), 28, 18, 26, PALETTE.text, 'left', true);
    text(scoreLabel(state.score), FIELD.width / 2, 10, 34, PALETTE.text, 'center', true);
    text(bestLabel(best), FIELD.width / 2, 48, 14, PALETTE.muted, 'center');
    // Lives, counted in the top-right corner as hearts.
    const firstHeart = FIELD.width - 28 - LIVES * (HEART_SIZE * 2 + 8) + 8;
    text('LIVES', firstHeart - 14, 18, 22, PALETTE.text, 'right', true);
    for (let i = 0; i < LIVES; i += 1) {
      drawHeart(firstHeart + i * (HEART_SIZE * 2 + 8) + HEART_SIZE, 30, HEART_SIZE, i < state.lives);
    }
    if (screen === SCREEN_PLAY && state.combo >= 2) {
      context.textBaseline = 'alphabetic';
      text(comboLabel(state.combo), state.lantern.x, state.lantern.y - 34, 22, PALETTE.banner, 'center', true);
    }
    if (screen === SCREEN_PLAY && state.waveBanner > 0) {
      context.textBaseline = 'alphabetic';
      context.globalAlpha = Math.min(1, state.waveBanner);
      text(`WAVE ${state.wave}`, FIELD.width / 2, 300, 64, PALETTE.banner, 'center', true);
      text('the shades grow faster', FIELD.width / 2, 340, 22, PALETTE.muted, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.wall;
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 24, PALETTE.ember, 'center', true);
  }

  const TITLE_LINES = [
    'Catch the golden embers. Dodge the violet shades.',
    'Embers burning near a shade pay TRIPLE — take the risk.',
    'Space or click fires a flare that bursts the shades.',
    'Move with WASD, arrows, or the mouse. P pauses, M mutes.',
    '',
  ];
  const PAUSED_LINES = ['The shades will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the arena, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawArena(state);
    drawEmbers(state);
    drawShades(state);
    drawFlare(state);
    drawLantern(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('LANTERN KEEP', TITLE_LINES, 'Press Space or click to light the lantern');
      return;
    }
    drawHud(state, screen, best);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to carry on');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = `You reached wave ${state.wave} and burst ${state.popped} shades.`;
      drawPanel('The light goes out', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert a client-pixel point to playfield coordinates. */
    toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - view.x) / view.scale,
        y: (clientY - rect.top - view.y) / view.scale,
      };
    },
  };
}
