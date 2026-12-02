// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and game over. Keyboard or mouse: arrows/WASD steer,
// the pointer steers too, Space or click fires a flare.
//
// ?seed=N fixes the falling pattern. ?shot=title|play|flare|over (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_EMBER, EVENT_FLARE, EVENT_HIT, EVENT_HOT_EMBER, EVENT_OVER, EVENT_SHADE_POP, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_FLARE, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

// Exposed for the screenshot driver and for play-testing: the live state.
window.__lanternKeep = { world, get screen() { return currentScreen; } };
let currentScreen = SCREEN_TITLE;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  currentScreen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  currentScreen = screen;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let flareQueued = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function setScreen(next) {
    screen = next;
    currentScreen = next;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    setScreen(SCREEN_PLAY);
    audio.unlock();
    audio.start();
    announce(`Playing. Wave 1. ${world.state.lives} lives.`);
  }

  function endGame() {
    setScreen(SCREEN_OVER);
    audio.gameOver();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_FLARE) flareQueued = true;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      setScreen(SCREEN_PLAY);
      announce('Playing.');
    }
  }

  function steer() {
    const keys = input.keyDirection();
    if (keys !== null) return keys;
    const pointer = input.pointer();
    if (pointer.age > 1.5) return { x: 0, y: 0 };
    const field = renderer.toField(pointer.x, pointer.y);
    const dx = field.x - world.state.lantern.x;
    const dy = field.y - world.state.lantern.y;
    const d = Math.hypot(dx, dy);
    if (d < 12) return { x: 0, y: 0 };
    return { x: dx / d, y: dy / d };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, false, true);
      return;
    }
    const wantFlare = flareQueued;
    flareQueued = false;
    const events = world.step(STEP, steer(), wantFlare, false);
    if (events & EVENT_EMBER) audio.pickup(world.state.combo);
    if (events & EVENT_HOT_EMBER) audio.hotPickup(world.state.combo);
    if (events & EVENT_FLARE) audio.flare();
    if (events & EVENT_SHADE_POP) audio.shadePop();
    if (events & EVENT_WAVE) audio.waveUp();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    audio.tickPluck(1 / 60, screen === SCREEN_PLAY);
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting shades hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Paused.');
    }
  });

  announce('Lantern Keep. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
