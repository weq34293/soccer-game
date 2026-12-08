// Neon Cup — screenshot scenes. Every scene is the real game rendered by
// its own code. The cover and the goal are late-match moments: the scene
// director sets a level late scoreline on a fresh world (the way a saved
// game would be resumed), then plays the real rules forward with the match
// pilot until the moment happens — a home shot struck in the final third,
// a goal under the lights. The how-to frame is the game's own title screen
// over a live kickoff, and the full-time frame is a whole match played out,
// the first seed whose result tells a believable story. Fixed seeds make
// every frame reproducible.
import { MATCH_SECONDS, STEP } from './config.js';
import { createWorld, startMatch, stepWorld } from './world.js';

const SAMPLE = STEP;

// Drive the controlled player like a simple human: chase the ball, pass when
// pressed, shoot inside the box.
function autopilotInput(state) {
  const p = state.controlled;
  const ball = state.ball;
  const rng = state.rng;
  return {
    axis() {
      if (p.hasBall) {
        // With the ball: drive at the goal the team attacks, drifting toward
        // the centre line so the run stays in the open.
        const gx = p.side === 'home' ? 1165 : 115;
        const dx = gx - p.x;
        const dy = 400 - p.y;
        const d = Math.hypot(dx, dy) || 1;
        return { x: dx / d, y: (dy / d) * 0.35 };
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
}

function stepOnce(state, human) {
  const input = human ? autopilotInput(state) : null;
  stepWorld(state, SAMPLE, input, human);
  if (input) input.endFrame();
}

function runSeconds(state, seconds, human) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) stepOnce(state, human);
}

// A fresh world resumed late: level scores, the clock deep into the match.
// The minutes and goals before this point are the director's set-up; every
// second played from here is the real game.
function lateWorld(seed, homeScore, awayScore, secondsLeft) {
  const fresh = createWorld(seed);
  startMatch(fresh);
  fresh.home.score = homeScore;
  fresh.away.score = awayScore;
  fresh.clock = secondsLeft;
  return fresh;
}

// The cover: the home striker strikes from the edge of the final third
// with the match level and the clock running down; freeze a tenth of a
// second later, the ball rising in flight and the keeper mid-dive.
function stageCover(state) {
  for (const seed of [101, 202, 303, 404, 505, 606, 707, 808]) {
    const fresh = lateWorld(seed, 1, 1, 46);
    const steps = Math.round(44 / SAMPLE);
    for (let i = 0; i < steps; i += 1) {
      const shotsBefore = fresh.stats.shots;
      const ballBefore = fresh.ball.x;
      stepOnce(fresh, true);
      const struck = fresh.stats.shots > shotsBefore
        && fresh.lastShot && fresh.lastShot.side === 'home';
      if (struck && ballBefore > 845 && ballBefore < 1035 && fresh.ball.vx > 300) {
        runSeconds(fresh, 0.1, true);
        const inFlight = fresh.screen === 'play'
          && Math.hypot(fresh.ball.vx, fresh.ball.vy) > 320
          && fresh.ball.x < 1140;
        if (inFlight) {
          Object.assign(state, fresh);
          state.screen = 'play';
          return { label: 'cover' };
        }
      }
      if (fresh.screen !== 'play') break;
    }
  }
  // Fallback: whatever the last seed's attack produced, play on until a
  // home shot leaves the final third and keep that frame.
  const fresh = lateWorld(909, 1, 1, 46);
  const steps = Math.round(44 / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const shotsBefore = fresh.stats.shots;
    stepOnce(fresh, true);
    if (fresh.stats.shots > shotsBefore && fresh.lastShot && fresh.lastShot.side === 'home' && fresh.ball.vx > 300) {
      runSeconds(fresh, 0.1, true);
      break;
    }
    if (fresh.screen !== 'play') break;
  }
  Object.assign(state, fresh);
  state.screen = 'play';
  return { label: 'cover' };
}

// The goal frame: a level late match, played forward until somebody wins
// a goal — the celebration the game itself throws, banner, crowd and all,
// with the score at 2-1 and the minute deep in the match.
function stageGoal(state) {
  for (const seed of [7, 11, 13, 17, 19, 23, 29, 31]) {
    const fresh = lateWorld(seed, 1, 1, 52);
    const steps = Math.round(50 / SAMPLE);
    for (let i = 0; i < steps; i += 1) {
      stepOnce(fresh, true);
      if (fresh.screen === 'goal') {
        Object.assign(state, fresh);
        return { label: 'goal' };
      }
      if (fresh.screen === 'fulltime') break;
    }
  }
  // Last resort: an open match played until its first goal, as before.
  const fresh = createWorld(37);
  startMatch(fresh);
  const steps = Math.round(150 / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    stepOnce(fresh, true);
    if (fresh.screen === 'goal') break;
    if (fresh.screen === 'fulltime') break;
  }
  Object.assign(state, fresh);
  return { label: 'goal' };
}

// How believable a finished match looks on the result card: a winner, a
// sane scoreline, both teams having shot and passed, and the scoring not
// all crammed into the opening minutes. Higher is a better story.
function fulltimeStoryScore(fresh) {
  // Calibrated to what a full match of this game actually produces now
  // (probed across seeds): a five-a-side arcade scoreline, both teams in
  // it, a winner, chances at both ends, and a late goal in the story.
  const goals = fresh.home.score + fresh.away.score;
  const margin = Math.abs(fresh.home.score - fresh.away.score);
  if (goals < 5 || goals > 13 || margin < 1 || margin > 3) return -1;
  if (fresh.home.shots < 10 || fresh.away.shots < 10) return -1;
  if (fresh.home.passes < 20 || fresh.away.passes < 8) return -1;
  const lastMinute = Math.max(...fresh.scorers.map((s) => s.minute), 0);
  if (lastMinute < 32) return -1;
  return 100 - Math.abs(goals - 8) * 5 - margin * 4 - Math.abs(fresh.home.shots - fresh.away.shots);
}

// The full-time frame: whole matches played out for real, seed by seed,
// keeping the one whose result card tells the most believable story.
function stageFulltime(state) {
  let best = null;
  let bestScore = -Infinity;
  for (const seed of [41, 7, 13, 99, 23, 31, 55, 3, 61, 71, 83, 97]) {
    const fresh = createWorld(seed);
    startMatch(fresh);
    // Played with the match pilot on the home side, as a real player's
    // match runs: the pilot defends its box and keeps the scoring sane,
    // where team AI left to itself turns the game into a shootout.
    runSeconds(fresh, MATCH_SECONDS + 2, true);
    fresh.screen = 'fulltime';
    fresh.clock = 0;
    const score = fulltimeStoryScore(fresh);
    if (score > bestScore) { bestScore = score; best = fresh; }
    if (score >= 92) break;
  }
  Object.assign(state, best);
  return { label: 'fulltime' };
}

export function stageShot(name, state) {
  if (name === 'cover') return stageCover(state);
  if (name === 'goal') return stageGoal(state);
  if (name === 'fulltime') return stageFulltime(state);
  if (name === 'howto') {
    // The title screen over a live kickoff: both teams lined up, the ball
    // on the centre spot, the card and the how-to-play panel over it.
    const fresh = createWorld(20261208);
    Object.assign(state, fresh);
    state.screen = 'title';
    return { label: 'howto' };
  }
  startMatch(state);
  return { label: 'play' };
}
