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
  // Stand on the line between the ball and the centre of the goal.
  const t = clamp((ball.x - ownGoalX) / (PITCH.width || 1), 0, 1);
  const gx = ownGoalX + team.dir * KEEPER.line * (0.4 + 0.6 * (1 - Math.abs(ball.x - ownGoalX) / PITCH.width));
  const gy = midY + clamp(ball.y - midY, -GOAL.mouth * 0.45, GOAL.mouth * 0.45) * 0.7;
  const shotComing = Math.hypot(ball.vx, ball.vy) > 520
    && ((team.dir > 0 && ball.vx < 0) || (team.dir < 0 && ball.vx > 0));
  if (shotComing && keeper.dive <= 0 && Math.abs(ball.x - ownGoalX) < 420) {
    keeper.dive = 0.45;
    const dy = clamp(ball.y - keeper.y, -1, 1);
    keeper.vy = dy * KEEPER.diveSpeed;
    keeper.vx = -team.dir * 120;
  }
  if (keeper.dive > 0) {
    keeper.dive -= dt;
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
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
    const pressed = opp.players.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 46);
    if (dist < AI.shootRange && Math.abs(Math.atan2(gt.y - p.y, gt.x - p.x)) < AI.shootAngle + 0.5 && p.kickCooldown <= 0) {
      const aimY = gt.y + (rng.next() - 0.5) * GOAL.mouth * 0.6;
      kickBall(ball, gt.x, aimY, 820, 260);
      team.shots += 1;
      p.hasBall = false;
      p.kickCooldown = 0.5;
      state.events.push({ type: 'shot', team: team.side });
      return;
    }
    if (pressed && p.kickCooldown <= 0) {
      const mate = bestPassTarget(team, p, ball);
      if (mate) {
        kickBall(ball, mate.x + mate.vx * AI.supportSpread / 300, mate.y, 520, 40);
        team.passes += 1;
        p.hasBall = false;
        p.kickCooldown = 0.35;
        state.events.push({ type: 'pass', team: team.side });
        return;
      }
    }
    moveToward(p, p.x + team.dir * 90, p.y + (PITCH.y + PITCH.height / 2 - p.y) * 0.12, speed, dt);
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
      moveToward(p, ball.x, ball.y, PLAYER.sprintSpeed * 0.96, dt);
      return;
    }
    if (second) {
      // Cut the passing lane between the carrier and the goal.
      const gt = goalTarget(opp);
      moveToward(p, (ball.x + gt.x) / 2, (ball.y + gt.y) / 2, speed, dt);
      return;
    }
    moveToward(p, p.homeX + team.dir * 60, p.homeY, speed * 0.85, dt);
    return;
  }

  // Loose ball: closest player chases, everyone else holds shape.
  if (closest) {
    moveToward(p, ball.x, ball.y, PLAYER.sprintSpeed * 0.96, dt);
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
