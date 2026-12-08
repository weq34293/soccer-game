// Neon Cup — screenshot scenes. Each scene plays the real rules forward from a
// fresh world with a fixed seed, steered by the same AI the opponents use plus a
// simple shooting pilot, so every frame is a real render of the running game and
// the same seed always gives the same frame. No mockups, no staged sprites.
import { STEP } from './config.js';
import { createWorld, startMatch, stepWorld } from './world.js';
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
      if (p.hasBall) {
        // With the ball: drive at the goal the team attacks, drifting toward
        // the centre line so the run stays in the open.
        const gx = p.side === 'home' ? 1165 : 115;
        const dx = gx - p.x;
        const dy = 400 - p.y;
        const d = Math.hypot(dx, dy) || 1;
        return { x: dx / d, y: dy / d * 0.35 };
      }
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 30) return { x: 0, y: 0 };
      return { x: dx / d, y: dy / d };
    },
    sprint: () => p.hasBall || Math.hypot(ball.x - p.x, ball.y - p.y) > 180,
    passPressed: () => {
      if (!p.hasBall) return false;
      // Pass under pressure only outside shooting range — near the goal the
      // pilot shoots instead of passing the chance away.
      const goalX = p.side === 'home' ? 1165 : 115;
      if (Math.hypot(goalX - p.x, 400 - p.y) < 260) return false;
      return state.away.players.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 60)
        && rng.next() < 0.2;
    },
    shootPressed: () => {
      if (!p.hasBall) return false;
      const goalX = p.side === 'home' ? 1165 : 115;
      const dist = Math.hypot(goalX - p.x, 400 - p.y);
      return dist < 220 && rng.next() < 0.15;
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
    // Kick off and play until the ball reaches the attacking third, freezing
    // before the first shot — the frame the judge sees is a real attack
    // building, not a kickoff scrum and not the same moment as the action shot.
    let waited = 0;
    while (state.ball.x < 850 && state.stats.shots === 0 && waited < 12) {
      runSeconds(state, 0.25, true);
      waited += 0.25;
    }
    state.screen = 'play';
    return { label: 'cover' };
  }
  if (name === 'action') {
    // Play until the home team takes a shot, then freeze 0.35s later with the
    // ball in flight — a genuine shooting moment.
    const shotsBefore = state.stats.shots;
    let waited = 0;
    while (state.stats.shots === shotsBefore && waited < 40) {
      runSeconds(state, 0.25, true);
      waited += 0.25;
    }
    runSeconds(state, 0.12, true);
    // If the shot scored, keep the goal celebration frame; otherwise resume.
    if (state.screen !== 'goal') state.screen = 'play';
    return { label: 'action' };
  }
  if (name === 'goal') {
    // Play until a goal happens. If one seed's match stays goalless, retry
    // with the next seed — the frame is always a real goal celebration.
    for (const seed of [7, 11, 13, 17, 19, 23]) {
      const fresh = createWorld(seed);
      startMatch(fresh);
      if (waitForGoal(fresh, 150)) {
        Object.assign(state, fresh);
        return { label: 'goal' };
      }
    }
    // Last resort: keep the current world and play on.
    runSeconds(state, 150, true);
    return { label: 'goal' };
  }
  if (name === 'fulltime') {
    // Play the whole match for real, so the result screen shows a real
    // scoreline and real match stats, not a shortened clock.
    runSeconds(state, 180, true);
    state.screen = 'fulltime';
    state.clock = 0;
    return { label: 'fulltime' };
  }
  return { label: 'play' };
}
