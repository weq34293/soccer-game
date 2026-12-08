// Neon Cup — boot and the one loop. Input is read every frame, the world advances
// in fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, goal and full time.
//
// ?seed=N fixes the match. ?shot=cover|action|goal|fulltime (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { CANVAS, STEP } from './config.js';
import { createRandom } from './random.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, createWorld, startMatch, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
let lastEventCount = 0;
let elapsed = 0;

function playEventSounds() {
  const events = world.events.slice(lastEventCount);
  lastEventCount = world.events.length;
  for (const e of events) {
    if (e.type === 'goal') audio.goalCheer();
    else if (e.type === 'shot') audio.kick(1);
    else if (e.type === 'pass') audio.pass();
    else if (e.type === 'whistle') audio.whistle(true);
  }
}

function runShot(name) {
  stageShot(name, world);
  let painted = 0;
  function paint() {
    // Paint at a lived-in time, not at t=0: the crowd is mid-sway, the
    // confetti is mid-fall and the banners have settled into place.
    renderer.draw(world, 2.35 + painted * 0.05);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) {
  runShot(shot);
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    elapsed += dt;
    if (input.pausePressed() && world.screen === SCREEN_PLAY) {
      world.screen = SCREEN_TITLE;
    } else if (world.screen === SCREEN_TITLE && input.startPressed()) {
      audio.unlock();
      startMatch(world);
      audio.whistle(false);
    } else if (world.screen === SCREEN_FULLTIME && input.restartPressed()) {
      startMatch(world);
      audio.whistle(false);
    }
    if (world.screen === SCREEN_PLAY || world.screen === SCREEN_GOAL) {
      let remaining = dt;
      while (remaining > 0) {
        const step = Math.min(STEP, remaining);
        stepWorld(world, step, input, true);
        remaining -= step;
      }
      playEventSounds();
    }
    renderer.draw(world, elapsed);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Headless play-test hook: the tests read the live state through this handle.
window.__neonCup = {
  world,
  startMatch: () => startMatch(world),
  step: (dt, human) => stepWorld(world, dt, input, human),
  input,
};
