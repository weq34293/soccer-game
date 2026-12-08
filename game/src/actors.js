// Neon Cup — the actors: footballers and the ball. A player is painted as a
// little footballer seen from above — gradient kit (a sash for Ember,
// stripes for Tide), shorts, a head with hair, his number on his back —
// never as a bare disc. Keepers wear the clashing keeper kit and stretch
// sideways mid-dive. The ball wears a pentagon pattern, keeps its shadow on
// the grass while it rises, and drags a fading trail at speed so a shot
// reads in a still frame.
import { KEEPER_KIT } from './config.js';
import { hash01, mixWithWhite, shade } from './gfx.js';

const SKIN_TONES = ['#f2c79b', '#c68863', '#8a5a3b', '#6e4530'];

function kitOf(p, team) {
  return p.role === 'keeper' ? KEEPER_KIT : team;
}

function paintKitBody(ctx, p, team, r) {
  const kit = kitOf(p, team);
  const grad = ctx.createRadialGradient(
    p.x - r * 0.35, p.y - r * 0.4, r * 0.25,
    p.x, p.y, r * 1.15,
  );
  grad.addColorStop(0, mixWithWhite(kit.kit, 0.38));
  grad.addColorStop(0.55, kit.kit);
  grad.addColorStop(1, shade(kit.kit, 0.62));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  // Kit pattern, clipped to the body.
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  if (p.role !== 'keeper' && team.pattern === 'stripes') {
    ctx.fillStyle = kit.trim;
    for (const off of [-r * 0.52, r * 0.52]) {
      ctx.fillRect(p.x + off - r * 0.22, p.y - r, r * 0.44, r * 2);
    }
  } else {
    // A sash band across the chest, angled with the facing.
    ctx.translate(p.x, p.y);
    ctx.rotate(p.facing > 0 ? -0.62 : 0.62);
    ctx.fillStyle = kit.trim;
    ctx.fillRect(-r * 1.2, -r * 0.30, r * 2.4, r * 0.52);
    ctx.rotate(p.facing > 0 ? 0.62 : -0.62);
    ctx.translate(-p.x, -p.y);
  }
  // Shorts: the lower band of the body.
  ctx.fillStyle = kit.dark;
  ctx.fillRect(p.x - r, p.y + r * 0.45, r * 2, r * 0.6);
  ctx.restore();
  // A dark outline first, so the figure separates from the grass even
  // shrunk to thumbnail size, then the rim light inside it.
  ctx.strokeStyle = shade(kit.kit, 0.36);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r - 1.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r - 3.4, 0, Math.PI * 2);
  ctx.stroke();
}

function paintHead(ctx, p, r, bob) {
  const hx = p.x + p.facing * 3.5;
  const hy = p.y - r * 0.28 + bob;
  const tone = SKIN_TONES[Math.floor(hash01(p.number * 31 + (p.side === 'home' ? 7 : 13)) * SKIN_TONES.length)];
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.arc(hx, hy, 5.4, 0, Math.PI * 2);
  ctx.fill();
  // Hair: the back half of the head, away from the facing.
  ctx.fillStyle = hash01(p.number * 17) < 0.3 ? '#d8d8d8' : '#241a12';
  ctx.beginPath();
  ctx.arc(hx - p.facing * 1.6, hy - 1.2, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = tone;
  ctx.beginPath();
  ctx.arc(hx + p.facing * 1.8, hy + 0.6, 3.6, 0, Math.PI * 2);
  ctx.fill();
}

function paintPlayer(ctx, p, team, isControlled, t) {
  const r = 15;
  const speed = Math.hypot(p.vx, p.vy);
  const bob = speed > 30 ? Math.sin(t * 15 + p.number * 1.93) * 1.4 : 0;
  // Sprint streaks behind a fast runner.
  if (speed > 295) {
    const nx = p.vx / speed;
    const ny = p.vy / speed;
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2.5;
    for (const sideOff of [-7, 7]) {
      ctx.beginPath();
      ctx.moveTo(p.x - nx * 16 - ny * sideOff, p.y - ny * 16 + nx * sideOff);
      ctx.lineTo(p.x - nx * 34 - ny * sideOff, p.y - ny * 34 + nx * sideOff);
      ctx.stroke();
    }
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + r * 0.78, r * 0.92, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  if (p.role === 'keeper' && p.dive > 0) {
    // Mid-dive the keeper stretches toward the ball: rotate and lengthen.
    const diveDir = p.vy >= 0 ? 1 : -1;
    ctx.translate(p.x, p.y);
    ctx.rotate(diveDir * 1.15);
    ctx.scale(1.3, 0.82);
    ctx.translate(-p.x, -p.y);
  }
  paintKitBody(ctx, p, team, r);
  ctx.restore();
  paintHead(ctx, p, r, bob);
  // Boots at the front of the body, swung to the way he is moving, so a
  // still frame still shows which way every man is facing.
  if (speed > 60) {
    const dx = p.vx / speed;
    const dy = p.vy / speed;
    ctx.fillStyle = '#10131c';
    for (const s of [-0.55, 0.55]) {
      const bx = p.x + (dx * Math.cos(s) - dy * Math.sin(s)) * (r + 1.5);
      const by = p.y + (dx * Math.sin(s) + dy * Math.cos(s)) * (r + 1.5);
      ctx.beginPath();
      ctx.arc(bx, by, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Keeper's gloves: two pale mitts at the front corners of his body, so
  // the last man reads as a keeper and not as another outfield disc.
  if (p.role === 'keeper' && !(p.dive > 0)) {
    ctx.fillStyle = '#f4f6fb';
    ctx.strokeStyle = 'rgba(10,12,20,0.6)';
    ctx.lineWidth = 1.2;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(p.x + p.facing * r * 0.60, p.y + s * r * 0.88, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  // Number on the back, below the head, outlined so it survives the
  // thumbnail test on either kit.
  ctx.font = 'bold 12.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = 'rgba(10,12,20,0.55)';
  ctx.strokeText(String(p.number), p.x, p.y + r * 0.52);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(p.number), p.x, p.y + r * 0.52);
  // Whoever carries the ball wears a slim gold ring, controlled or not,
  // so the eye finds the ball carrier in any frame.
  if (p.hasBall && !isControlled) {
    ctx.strokeStyle = 'rgba(255,210,62,0.9)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 4.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (isControlled) {
    const pulse = 1.5 + Math.sin(t * 5) * 0.9;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 6 + pulse, 0, Math.PI * 2);
    ctx.stroke();
    // Selector arrow above the controlled player's head.
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(p.x - 6, p.y - r - 16 + pulse);
    ctx.lineTo(p.x + 6, p.y - r - 16 + pulse);
    ctx.lineTo(p.x, p.y - r - 8 + pulse);
    ctx.closePath();
    ctx.fill();
    // Stamina bar under his feet.
    const w = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y + r + 9, w, 6);
    ctx.fillStyle = p.stamina > 25 ? '#37e08b' : '#ff5347';
    ctx.fillRect(p.x - w / 2, p.y + r + 9, (w * p.stamina) / 100, 6);
  }
}

export function drawPlayers(ctx, state, t) {
  for (const team of [state.home, state.away]) {
    for (const p of team.players) {
      paintPlayer(ctx, p, team, state.controlled === p, t);
    }
  }
}

// The ball trail lives in this closure: the last few positions, painted as
// ghosts that fade with age whenever the ball is travelling fast.
export function createBallPainter() {
  const trail = [];
  return function drawBall(ctx, ball, t) {
    trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
    if (trail.length > 12) trail.pop();
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 300) {
      for (let i = trail.length - 1; i >= 3; i -= 2) {
        const g = trail[i];
        ctx.fillStyle = `rgba(255,255,255,${0.21 * (1 - i / trail.length)})`;
        ctx.beginPath();
        ctx.arc(g.x, g.y - g.z * 0.45, 8 * (1 - i / (trail.length * 2.4)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const lift = ball.z;
    const drawY = ball.y - lift * 0.45;
    const radius = 9.5 * (1 + lift / 260);
    // Ground shadow: stays on the grass, shrinks as the ball climbs.
    const shadowR = 10 * Math.max(0.45, 1 - lift / 300);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 8, shadowR, shadowR * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, drawY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#16181d';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Pentagon pattern, turning with the ball's spin and travel.
    const rot = ball.spin * t * 1.6 + ball.x * 0.02;
    ctx.fillStyle = '#16181d';
    ctx.beginPath();
    for (let i = 0; i < 5; i += 1) {
      const a = rot + (i * Math.PI * 2) / 5;
      const px = ball.x + Math.cos(a) * radius * 0.34;
      const py = drawY + Math.sin(a) * radius * 0.34;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = rot + (i * Math.PI * 2) / 5 + 0.31;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * radius * 0.78, drawY + Math.sin(a) * radius * 0.78, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  };
}
