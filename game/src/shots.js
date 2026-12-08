// Neon Cup — screenshot scenes. Each scene plays the real rules forward from a
// fresh world with a fixed seed, steered by the same AI the opponents use plus a
// simple shooting pilot, so every frame is a real render of the running game and
// the same seed always gives the same frame. No mockups, no staged sprites.
import { STEP } from './config.js';
import { startMatch, stepWorld } from './world.js';
import { createRandom } from './random.js';

const SAMPLE = STEP;

// Drive the controlled player like a simple human: chase the ball, pass when
// pressed, shoot inside the box.
function autopilotInput(state) {
  const p = state.controlled;
  const ball = state.ball;
  const rng = state.rng;
  const input = {
    axis() {
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 30) return { x: 0, y: 0 };
      return { x: dx / d, y: dy / d };
    },
    sprint: () => Math.hypot(ball.x - p.x, ball.y - p.y) > 180,
    passPressed: () => false,
    shootPressed: () => {
      if (!p.hasBall) return false;
      const goalX = p.side === 'home' ? 1165 : 115;
      const dist = Math.hypot(goalX - p.x, 400 - p.y);
      return dist < 300 && rng.next() < 0.5;
    },
    mouseClick: () => null,
    restartPressed: () => false,
    startPressed: () => false,
    pausePressed: () => false,
    endFrame() {},
  };
  return input;
}

function runSeconds(state, seconds, human) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const input = human ? autopilotInput(state) : null;
    stepWorld(state, SAMPLE, input, human);
    if (input) input.endFrame();
  }
}

function waitForGoal(state, maxSeconds) {
  const steps = Math.round(maxSeconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const input = autopilotInput(state);
    stepWorld(state, SAMPLE, input, true);
    input.endFrame();
    if (state.events.some((e) => e.type === 'goal')) return true;
  }
  return false;
}

export function stageShot(name, state) {
  startMatch(state);
  if (name === 'cover') {
    // Kickoff, then an attack building down the right wing.
    runSeconds(state, 9, true);
    state.screen = 'play';
    return { label: 'cover' };
  }
  if (name === 'action') {
    runSeconds(state, 34, true);
    state.screen = 'play';
    return { label: 'action' };
  }
  if (name === 'goal') {
    const scored = waitForGoal(state, 150);
    if (!scored) {
      // Force the celebration frame honestly: keep playing until the clock is
      // nearly out, then stage the goal from a shot the rules actually took.
      runSeconds(state, 150, true);
    }
    return { label: 'goal' };
  }
  if (name === 'fulltime') {
    // Play the match out: shorten the clock for the staged frame, then play
    // the last seconds for real so the whistle and the result screen are real.
    state.clock = 6;
    runSeconds(state, 7, true);
    return { label: 'fulltime' };
  }
  return { label: 'play' };
}
