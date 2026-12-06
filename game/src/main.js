// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, game over and mission complete.
//
// ?seed=N fixes the seeded pattern. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_OVER, EVENT_REFUEL, EVENT_SCAN, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { initAudio, sfx } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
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
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastRefuelNote = -10;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    initAudio();
    sfx.click();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Survey all 14 worlds of Kepler Verge.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (won) sfx.win();
    else sfx.over();
    announce(won ? `Mission complete. Score ${world.state.score}. Best ${best}.` : `Ship lost. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions(actions) {
    // Returns true when this press just moved the game into PLAY (start or
    // resume), so the same click is not also treated as a scan this frame.
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      initAudio();
      startGame();
      return true;
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return true;
    }
    return false;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { x: 0, y: 0 }, false, true);
      return;
    }
    const thrust = input.thrust();
    const scan = Boolean(actions & ACTION_SCAN);
    const events = world.step(STEP, thrust, scan, false);
    if (events & EVENT_SCAN) { sfx.scan(); announce(`Scanned. ${world.state.surveyed} of 14 worlds surveyed.`); }
    if (events & EVENT_HIT) { sfx.hit(); announce(`Hull hit. Hull ${Math.round(world.state.ship.hull)}.`); }
    if (events & EVENT_REFUEL && world.state.elapsed - lastRefuelNote > 3) {
      lastRefuelNote = world.state.elapsed;
      announce('Refuelling at Relay Lumen — fuel and hull restoring.');
    }
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Hover highlight: which planet is under the mouse.
    if (input.pointer.inside) {
      const logical = renderer.logicalFromClient(input.pointer.x, input.pointer.y);
      let hover = null;
      for (const p of world.state.planets) {
        if (Math.hypot(p.x - logical.x, p.y - logical.y) < p.size + 8) { hover = p; break; }
      }
      world.state.hoverPlanet = hover;
    } else {
      world.state.hoverPlanet = null;
    }
    const actions = input.takeActions();
    const clicked = input.takeClick();
    const enteredPlay = handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      // One-shot actions (scan, and a click while already playing) belong to
      // the first sub-step only — otherwise a slow frame re-scans every step.
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        let stepActions = actions;
        if (!first) stepActions &= ~ACTION_SCAN;
        else if (clicked && screen === SCREEN_PLAY && !enteredPlay) stepActions |= ACTION_SCAN;
        step(stepActions);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.state.elapsed);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Voidlight Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
