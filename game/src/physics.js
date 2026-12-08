// Neon Cup — ball physics. The ball is a point with a velocity and a height: a
// shot rises (z > 0) and its shadow stays on the grass, so a rising shot reads at
// speed. Walls bounce the ball except through a goal mouth; the posts are round
// and kick the ball away at an angle.
import { BALL, GOAL, PITCH } from './config.js';

export function createBall(x, y) {
  return { x, y, vx: 0, vy: 0, z: 0, vz: 0, spin: 0 };
}

export function resetBall(ball, x, y) {
  ball.x = x; ball.y = y; ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
}

export function kickBall(ball, tx, ty, power, rise = 0) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * power;
  ball.vy = (dy / d) * power;
  ball.vz = rise;
  ball.spin = (Math.random() - 0.5) * 4;
}

function postBounce(ball, px, py) {
  const dx = ball.x - px;
  const dy = ball.y - py;
  const d = Math.hypot(dx, dy);
  const r = BALL.radius + 7;
  if (d > 0 && d < r) {
    const nx = dx / d;
    const ny = dy / d;
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx -= 2 * dot * nx;
      ball.vy -= 2 * dot * ny;
      ball.vx *= 0.86;
      ball.vy *= 0.86;
    }
    ball.x = px + nx * r;
    ball.y = py + ny * r;
    return true;
  }
  return false;
}

export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= Math.pow(BALL.friction, dt * 60);
  ball.vy *= Math.pow(BALL.friction, dt * 60);
  if (Math.hypot(ball.vx, ball.vy) < 6) { ball.vx = 0; ball.vy = 0; }
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 1500 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const midY = PITCH.y + PITCH.height / 2;
  const halfMouth = GOAL.mouth / 2;
  // Top and bottom walls always bounce.
  if (ball.y - BALL.radius < top) { ball.y = top + BALL.radius; ball.vy = Math.abs(ball.vy) * BALL.wallBounce; }
  if (ball.y + BALL.radius > bottom) { ball.y = bottom - BALL.radius; ball.vy = -Math.abs(ball.vy) * BALL.wallBounce; }
  // Goal mouths: the ball passes through only below the crossbar height; a ball
  // flying high (z) over the line bounces off the bar instead.
  const inMouth = Math.abs(ball.y - midY) < halfMouth - BALL.radius;
  if (ball.x - BALL.radius < left) {
    if (inMouth && ball.z < 26) { /* through: the world reads the goal */ }
    else { ball.x = left + BALL.radius; ball.vx = Math.abs(ball.vx) * BALL.wallBounce; }
  }
  if (ball.x + BALL.radius > right) {
    if (inMouth && ball.z < 26) { /* through */ }
    else { ball.x = right - BALL.radius; ball.vx = -Math.abs(ball.vx) * BALL.wallBounce; }
  }
  // Posts at both mouths.
  postBounce(ball, left, midY - halfMouth);
  postBounce(ball, left, midY + halfMouth);
  postBounce(ball, right, midY - halfMouth);
  postBounce(ball, right, midY + halfMouth);
}

export function ballInGoal(ball, side) {
  const midY = PITCH.y + PITCH.height / 2;
  const halfMouth = GOAL.mouth / 2;
  if (Math.abs(ball.y - midY) >= halfMouth - 2 || ball.z >= 26) return false;
  if (side === 'left') return ball.x < PITCH.x - 4;
  return ball.x > PITCH.x + PITCH.width + 4;
}
