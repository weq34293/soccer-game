// Neon Cup — the brains. Every outfield player runs the same decision loop, so
// the human's teammates and the opponents feel like one team, not two systems:
// chase the ball when you are the closest, press the carrier when you are the
// second closest, hold your shape otherwise, and make a run into space when your
// team has the ball. The keeper stays on the goal line and dives at shots.
import { AI, GOAL, KEEPER, PITCH, PLAYER, STAMINA } from './config.js';
import { kickBall } from './physics.js';
import { nearestPlayer } from './teams.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const want = Math.min(speed, d * 6);
  p.vx = (dx / d) * want;
  p.vy = (dy / d) * want;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.facing = dx >= 0 ? 1 : -1;
}

function goalTarget(team) {
  const gx = team.dir > 0 ? PITCH.x + PITCH.width : PITCH.x;
  return { x: gx, y: PITCH.y + PITCH.height / 2 };
}

function ballCarrier(state) {
  for (const t of [state.home, state.away]) {
    const p = t.players.find((q) => q.hasBall);
    if (p) return { player: p, team: t };
  }
  return null;
}

export function decideKeeper(keeper, team, ball, dt) {
  const ownGoalX = team.dir > 0 ? PITCH.x : PITCH.x + PITCH.width;
  const midY = PITCH.y + PITCH.height / 2;
  // A keeper who claims a loose ball must not keep it: after a beat he
  // punts it to his furthest forward team-mate, restarting the attack.
  // (Without this a claimed ball deadlocks the match in his hands.)
  if (keeper.hasBall) {
    keeper.holdTime = (keeper.holdTime ?? 0) + dt;
    if (keeper.holdTime > 1.1) {
      const forwards = team.players.filter((q) => q.role === 'forward');
      const target = forwards.length > 0
        ? forwards.reduce((a, b) => (Math.abs(b.x - (PITCH.x + PITCH.width / 2)) < Math.abs(a.x - (PITCH.x + PITCH.width / 2)) ? b : a))
        : null;
      const tx = target ? target.x + team.dir * 60 : PITCH.x + PITCH.width / 2;
      const ty = target ? target.y : midY;
      kickBall(ball, tx, ty, 640, 260);
      keeper.hasBall = false;
      keeper.holdTime = 0;
    }
    return;
  }
  // Stand on the line between the ball and the centre of the goal.
  const t = clamp((ball.x - ownGoalX) / (PITCH.width || 1), 0, 1);
  const gx = ownGoalX + team.dir * KEEPER.line * (0.4 + 0.6 * (1 - Math.abs(ball.x - ownGoalX) / PITCH.width));
  const gy = midY + clamp(ball.y - midY, -GOAL.mouth * 0.45, GOAL.mouth * 0.45) * 0.9;
  const shotComing = Math.hypot(ball.vx, ball.vy) > 520
    && ((team.dir > 0 && ball.vx < 0) || (team.dir < 0 && ball.vx > 0));
  if (shotComing && keeper.dive <= 0 && Math.abs(ball.x - ownGoalX) < 420) {
    keeper.dive = 0.45;
    // Dive at where the shot will cross the line, not where the ball is
    // now: a keeper who chases the ball's current height is always a beat
    // behind a shot aimed at the corner.
    const timeToLine = (ownGoalX - ball.x) / (ball.vx || -team.dir);
    const crossY = clamp(ball.y + ball.vy * Math.max(0, timeToLine), midY - GOAL.mouth / 2, midY + GOAL.mouth / 2);
    keeper.vy = clamp((crossY - keeper.y) / 0.45, -430, 430);
    keeper.vx = -team.dir * 60;
  }
  if (keeper.dive > 0) {
    keeper.dive -= dt;
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
  } else if (Math.abs(ball.x - ownGoalX) < 150 && Math.hypot(ball.vx, ball.vy) < 300) {
    // A carrier bearing down on the goal: rush out and close them down
    // instead of waiting on the line to be walked around. (Shots in flight
    // are the dive's job, not the rush-out's.)
    moveToward(keeper, ball.x, ball.y, PLAYER.sprintSpeed * 0.7, dt);
  } else {
    moveToward(keeper, gx, gy, PLAYER.walkSpeed * 0.9, dt);
  }
  keeper.x = clamp(keeper.x, PITCH.x - 10, PITCH.x + PITCH.width + 10);
  keeper.y = clamp(keeper.y, PITCH.y + 30, PITCH.y + PITCH.height - 30);
}

export function decideOutfield(p, team, opp, ball, state, dt, rng) {
  const carrier = ballCarrier(state);
  const myBall = carrier && carrier.team === team;
  const theirBall = carrier && carrier.team !== team;
  const closest = nearestPlayer(team, ball.x, ball.y, false) === p;
  const second = team.players.filter((q) => q.role !== 'keeper')
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[1] === p;
  const speed = p.stamina > STAMINA.lowLine ? PLAYER.walkSpeed : PLAYER.walkSpeed * 0.82;

  if (p.hasBall) {
    // With the ball: dribble upfield, shoot in range, pass when pressed.
    const gt = goalTarget(team);
    const dist = Math.hypot(gt.x - ball.x, gt.y - ball.y);
    const pressed = opp.players.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 40);
    // The shooting cone is measured against the way the team attacks: a
    // heading angle alone points the wrong way for the side attacking
    // left, and a carrier who can never shoot just walks the ball in.
    const dxGoal = (gt.x - p.x) * team.dir;
    const inCone = dxGoal > 0 && Math.abs(gt.y - p.y) < dxGoal * 1.1 + 40;
    if (dist < AI.shootRange && inCone && p.kickCooldown <= 0) {
      // Aim is spread wider than the mouth: a shot that always finds the
      // frame converts half the time and the match turns into basketball,
      // so a fair share of AI shots miss the goal entirely.
      const aimY = gt.y + (rng.next() - 0.5) * GOAL.mouth * 1.1;
      kickBall(ball, gt.x, aimY, 820, 200);
      team.shots += 1;
      p.hasBall = false;
      p.kickCooldown = 0.8;
      state.lastShot = { side: team.side, number: p.number, name: p.name };
      state.events.push({ type: 'shot', team: team.side });
      return;
    }
    // One pass per team per 1.2s: without it the ball ping-pongs between two
    // pressed players and never travels upfield.
    if (pressed && p.kickCooldown <= 0 && state.playTimer - (team.lastPass ?? -99) > 1.2) {
      const mate = bestPassTarget(team, p, ball);
      if (mate) {
        kickBall(ball, mate.x + mate.vx * AI.supportSpread / 300, mate.y, 520, 40);
        team.passes += 1;
        team.lastPass = state.playTimer;
        p.hasBall = false;
        p.kickCooldown = 0.35;
        state.events.push({ type: 'pass', team: team.side });
        return;
      }
    }
    // Sprint into space when nobody is close; jog when marked, so attacks
    // actually reach the box instead of recycling at midfield.
    const nearestOpp = Math.min(...opp.players.map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
    const dribbleSpeed = nearestOpp > 80 ? PLAYER.sprintSpeed * 0.7 : speed;
    moveToward(p, p.x + team.dir * 90, p.y + (PITCH.y + PITCH.height / 2 - p.y) * 0.12, dribbleSpeed, dt);
    return;
  }

  if (myBall) {
    // Support run: push upfield into the space ahead of the carrier.
    const anchorX = clamp(ball.x + team.dir * 150, PITCH.x + 40, PITCH.x + PITCH.width - 40);
    const anchorY = clamp(p.homeY + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.35, PITCH.y + 40, PITCH.y + PITCH.height - 40);
    moveToward(p, anchorX, anchorY, speed * 0.9, dt);
    return;
  }

  if (theirBall) {
    if (closest) {
      // The presser runs slightly slower than a sprinting carrier, so a good
      // run beats the press and tackles come from interceptions, not magnets.
      moveToward(p, ball.x, ball.y, PLAYER.sprintSpeed * 0.97, dt);
      return;
    }
    if (second) {
      // Close on the carrier from the goal side: standing off at a lead
      // never gets within tackle range.
      moveToward(p, ball.x, ball.y, PLAYER.sprintSpeed * 0.97, dt);
      return;
    }
    moveToward(p, p.homeX + team.dir * 60, p.homeY, speed * 0.85, dt);
    return;
  }

  // Loose ball: closest player chases, everyone else holds shape.
  if (closest) {
    moveToward(p, ball.x, ball.y, PLAYER.sprintSpeed * 0.85, dt);
  } else {
    moveToward(p, p.homeX, p.homeY, speed * 0.8, dt);
  }
}

export function bestPassTarget(team, from, ball) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of team.players) {
    if (m === from || m.role === 'keeper') continue;
    const dx = m.x - from.x;
    const dy = m.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d < 40) continue;
    // Prefer forward passes into space ahead of the receiver.
    const forward = dx * team.dir;
    const score = forward * 1.4 - d * 0.4 + (m.role === 'forward' ? 30 : 0);
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}
