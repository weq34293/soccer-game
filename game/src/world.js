// Neon Cup — the match. One state machine owns the whole game: title, kickoff,
// play, goal celebration, full time. The clock counts down from three minutes;
// a goal freezes play for the banner and the crowd, then restarts from the
// centre spot; at zero the whistle blows and the result screen offers a rematch.
import { BALL, GOAL, MATCH_SECONDS, PASS, PITCH, PLAYER, SHOOT, STAMINA, STEP } from './config.js';
import { createRandom } from './random.js';
import { ballInGoal, createBall, kickBall, resetBall, stepBall } from './physics.js';
import { createTeam, lineUp, nearestPlayer } from './teams.js';
import { bestPassTarget, decideKeeper, decideOutfield } from './ai.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function createWorld(seed) {
  const rng = createRandom(seed);
  const home = createTeam('home');
  const away = createTeam('away');
  const ball = createBall(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
  const state = {
    rng,
    home, away, ball,
    screen: SCREEN_TITLE,
    clock: MATCH_SECONDS,
    scorer: null,
    scorerInfo: null,
    lastShot: null,
    scorers: [],
    goalTimer: 0,
    playTimer: 0,
    crowdExcite: 0,
    controlled: null,
    events: [],
    stats: { passes: 0, shots: 0, tackles: 0 },
    message: '',
    messageTimer: 0,
  };
  lineUp(home, true);
  lineUp(away, false);
  state.controlled = home.players[3];
  return state;
}

export function startMatch(state) {
  state.home.score = 0;
  state.away.score = 0;
  state.home.shots = 0;
  state.away.shots = 0;
  state.home.passes = 0;
  state.away.passes = 0;
  state.stats = { passes: 0, shots: 0, tackles: 0 };
  state.clock = MATCH_SECONDS;
  state.screen = SCREEN_PLAY;
  state.scorer = null;
  state.scorerInfo = null;
  state.lastShot = null;
  state.scorers = [];
  kickoff(state, state.home);
}

export function kickoff(state, attackingTeam) {
  lineUp(state.home, attackingTeam === state.home);
  lineUp(state.away, attackingTeam === state.away);
  resetBall(state.ball, PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
  const taker = attackingTeam.players.find((p) => p.role === 'forward');
  if (taker) {
    taker.hasBall = true;
    // Control stays with the human's team: an away kickoff must not hand the
    // human the away taker (the auto-switch picks the nearest home player).
    if (taker.side === 'home') state.controlled = taker;
  }
  state.goalTimer = 0;
  state.playTimer = 0;
  state.lastSaveAt = -9;
}

function giveBall(state, player) {
  for (const t of [state.home, state.away]) for (const p of t.players) p.hasBall = false;
  player.hasBall = true;
}

function tackleCheck(state) {
  // A defender close to the carrier, in front of the ball, wins it — but not in
  // the first second after kickoff, and not twice in a row from the same player,
  // so the taker always gets a beat to play.
  const carrier = [...state.home.players, ...state.away.players].find((p) => p.hasBall);
  if (!carrier) return;
  if (state.playTimer < 1.0) return;
  const opp = carrier.side === 'home' ? state.away : state.home;
  for (const d of opp.players) {
    // The keeper only tackles a carrier right on the goal line; outfield
    // players tackle anywhere. The keeper reaches further than a field player.
    if (d.role === 'keeper') {
      const lineX = opp.side === 'home' ? PITCH.x : PITCH.x + PITCH.width;
      if (Math.abs(state.ball.x - lineX) > 120) continue;
    }
    if (d.tackleCooldown > 0) continue;
    const dist = Math.hypot(d.x - state.ball.x, d.y - state.ball.y);
    const reach = d.role === 'keeper' ? 40 : 28;
    const carrierReach = d.role === 'keeper' ? 52 : 44;
    if (dist < reach && Math.hypot(d.x - carrier.x, d.y - carrier.y) < carrierReach) {
      giveBall(state, d);
      state.ball.vx = d.vx * 0.4;
      state.ball.vy = d.vy * 0.4;
      d.tackleCooldown = 1.5;
      state.stats.tackles += 1;
      state.events.push({ type: 'tackle', team: opp.side });
      return;
    }
  }
}

function carryBall(state) {
  const carrier = [...state.home.players, ...state.away.players].find((p) => p.hasBall);
  if (!carrier) return;
  // The ball sticks to the carrier's feet, slightly ahead of their facing.
  state.ball.x = carrier.x + carrier.facing * 16;
  state.ball.y = carrier.y + 6;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.z = 0;
}

function stepPlayers(state, dt, input, human) {
  const { home, away, ball } = state;
  const controlled = state.controlled;
  for (const team of [home, away]) {
    for (const p of team.players) {
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);
      p.tackleCooldown = Math.max(0, (p.tackleCooldown ?? 0) - dt);
      if (p === controlled && human) continue; // human drives this one
      if (p.role === 'keeper') decideKeeper(p, team, ball, dt);
      else decideOutfield(p, team, team === home ? away : home, ball, state, dt, state.rng);
      p.stamina = clamp(p.stamina + STAMINA.regen * dt, 0, STAMINA.max);
    }
  }
  // Ball pickup: the closest player to a loose ball claims it.
  if (![...home.players, ...away.players].some((p) => p.hasBall)) {
    for (const team of [home, away]) {
      const p = nearestPlayer(team, ball.x, ball.y);
      if (p && Math.hypot(p.x - ball.x, p.y - ball.y) < 26 && Math.hypot(ball.vx, ball.vy) < 520) {
        giveBall(state, p);
        if (team === home) state.controlled = p;
        break;
      }
    }
  }
  // Auto-switch: control passes to the home player nearest the ball.
  if (human && !controlled.hasBall) {
    const near = nearestPlayer(home, ball.x, ball.y);
    if (near && near.role !== 'keeper' && Math.hypot(near.x - ball.x, near.y - ball.y) < 200) {
      state.controlled = near;
    }
  }
}

function stepHuman(state, dt, input) {
  const p = state.controlled;
  if (!p) return;
  const axis = input.axis();
  const len = Math.hypot(axis.x, axis.y) || 1;
  const sprinting = input.sprint() && p.stamina > 0 && (axis.x !== 0 || axis.y !== 0);
  // Dribbling at full sprint is too fast to defend: the carrier sprints at
  // 85% so the press and the lane-cutter have a real chance to catch up.
  const speed = sprinting ? PLAYER.sprintSpeed * (p.hasBall ? 0.85 : 1) : PLAYER.walkSpeed;
  if (sprinting) p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
  else p.stamina = clamp(p.stamina + STAMINA.regen * dt, 0, STAMINA.max);
  p.vx = (axis.x / len) * speed * (axis.x || axis.y ? 1 : 0);
  p.vy = (axis.y / len) * speed * (axis.x || axis.y ? 1 : 0);
  p.x = clamp(p.x + p.vx * dt, PITCH.x + 12, PITCH.x + PITCH.width - 12);
  p.y = clamp(p.y + p.vy * dt, PITCH.y + 12, PITCH.y + PITCH.height - 12);
  if (axis.x !== 0) p.facing = axis.x > 0 ? 1 : -1;

  if (p.hasBall && p.kickCooldown <= 0) {
    const oppGoalX = p.side === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    const oppGoalY = PITCH.y + PITCH.height / 2;
    const team = p.side === 'home' ? state.home : state.away;
    if (input.passPressed()) {
      const mate = bestPassTarget(team, p, state.ball);
      if (mate) {
        kickBall(state.ball, mate.x + mate.vx * 0.3, mate.y + mate.vy * 0.3, PASS.power, 30);
        p.hasBall = false;
        p.kickCooldown = PASS.cooldown;
        team.passes += 1;
        state.stats.passes += 1;
        state.events.push({ type: 'pass', team: p.side });
      }
    } else if (input.shootPressed()) {
      const aimY = oppGoalY + (state.rng.next() - 0.5) * GOAL.mouth * 0.5;
      kickBall(state.ball, oppGoalX, aimY, SHOOT.power, 200);
      p.hasBall = false;
      p.kickCooldown = SHOOT.cooldown;
      team.shots += 1;
      state.stats.shots += 1;
      state.lastShot = { side: p.side, number: p.number, name: p.name };
      state.events.push({ type: 'shot', team: p.side });
    } else {
      const click = input.mouseClick();
      if (click) {
        const inPitch = click.x >= PITCH.x && click.x <= PITCH.x + PITCH.width
          && click.y >= PITCH.y && click.y <= PITCH.y + PITCH.height;
        if (inPitch) {
          kickBall(state.ball, click.x, click.y, SHOOT.power, 200);
          p.hasBall = false;
          p.kickCooldown = SHOOT.cooldown;
          team.shots += 1;
          state.stats.shots += 1;
          state.lastShot = { side: p.side, number: p.number, name: p.name };
          state.events.push({ type: 'shot', team: p.side });
        }
      }
    }
  }
}

// A fast ball crossing the line is a save if the keeper is on it: the ball
// parries away instead of scoring, so shots on target are not automatic goals.
function keeperSave(state) {
  const ball = state.ball;
  // One parry is one save: without a beat between them, a ball rattling
  // around the keeper's gloves would count the same save five times and
  // the full-time stats would claim saves that never happened.
  if (state.playTimer - (state.lastSaveAt ?? -9) < 0.45) return;
  if (Math.hypot(ball.vx, ball.vy) < 480 || ball.z > 40) return;
  const midY = PITCH.y + PITCH.height / 2;
  const halfMouth = GOAL.mouth / 2;
  if (Math.abs(ball.y - midY) >= halfMouth) return;
  for (const team of [state.home, state.away]) {
    const keeper = team.players.find((p) => p.role === 'keeper');
    if (!keeper) continue;
    // The keeper defends the goal on their own side: home left, away right.
    const ownX = team.side === 'home' ? PITCH.x : PITCH.x + PITCH.width;
    const nearLine = Math.abs(ball.x - ownX) < 60;
    if (!nearLine) continue;
    // Only a ball actually heading into the mouth is a save: a shot flying
    // wide passes the keeper by, and counting it would pad the stats with
    // saves that never happened. The keeper's own distribution kick starts
    // at his feet moving away from goal and must not count either.
    if (ball.vx === 0) continue;
    const timeToLine = (ownX - ball.x) / ball.vx;
    if (timeToLine <= 0) continue;
    const crossY = ball.y + ball.vy * timeToLine;
    if (Math.abs(crossY - midY) >= halfMouth) continue;
    if (Math.hypot(keeper.x - ball.x, keeper.y - ball.y) < 42) {
      ball.vx = -ball.vx * 0.45;
      ball.vy += (state.rng.next() - 0.5) * 300;
      ball.vz = 120;
      ball.x += Math.sign(ball.vx || 1) * 4;
      state.lastSaveAt = state.playTimer;
      state.events.push({ type: 'save', team: team.side });
      state.stats.saves = (state.stats.saves ?? 0) + 1;
    }
  }
}

// The match clock is three real minutes; the banner minute is the football
// minute it stands for (1-90), so a late goal reads as 84', not 02:24.
export function matchMinute(state) {
  const played = MATCH_SECONDS - state.clock;
  return Math.min(90, Math.floor((played / MATCH_SECONDS) * 90) + 1);
}

// A goal freezes play for the banner. Credit it to the player who took the
// shot when the shot was the scoring team's; the scorer list feeds the
// full-time screen, so a result shows who scored and when.
function recordGoal(state, side) {
  const team = side === 'home' ? state.home : state.away;
  team.score += 1;
  state.scorer = side;
  state.screen = SCREEN_GOAL;
  state.goalTimer = 2.6;
  state.crowdExcite = 1;
  const minute = matchMinute(state);
  let credit = state.lastShot && state.lastShot.side === side ? state.lastShot : null;
  if (!credit) {
    // No shot to credit — the ball was dribbled or deflected over the
    // line. Credit the scoring player nearest the ball: in practice the
    // carrier who walked it in.
    const nearest = nearestPlayer(team, state.ball.x, state.ball.y);
    if (nearest) credit = { side, number: nearest.number, name: nearest.name };
  }
  state.scorerInfo = credit ? { ...credit, minute } : { side, number: 0, name: team.name, minute };
  state.scorers.push(state.scorerInfo);
  state.events.push({ type: 'goal', team: side });
}

export function stepWorld(state, dt, input, human) {
  if (state.screen === SCREEN_GOAL) {
    state.goalTimer -= dt;
    state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.4);
    if (state.goalTimer <= 0) {
      state.screen = SCREEN_PLAY;
      const conceded = state.scorer === 'home' ? state.away : state.home;
      kickoff(state, conceded);
    }
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;

  state.clock -= dt;
  state.playTimer += dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.screen = SCREEN_FULLTIME;
    state.events.push({ type: 'whistle', team: null });
    return;
  }
  if (input) stepHuman(state, dt, input);
  stepPlayers(state, dt, input, human);
  carryBall(state);
  tackleCheck(state);
  const carrier = [...state.home.players, ...state.away.players].find((p) => p.hasBall);
  if (!carrier) stepBall(state.ball, dt);
  keeperSave(state);

  if (ballInGoal(state.ball, 'left')) {
    recordGoal(state, 'away');
  } else if (ballInGoal(state.ball, 'right')) {
    recordGoal(state, 'home');
  }
  if (state.messageTimer > 0) state.messageTimer -= dt;
}
