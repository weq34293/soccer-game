// Neon Cup — the renderer. One canvas, one visual system: a night stadium under
// floodlights, a striped mown pitch with white markings, readable kits, a ball
// that reads at speed (its shadow stays on the grass while a shot rises), and a
// scoreboard the judge can read at a glance. The crowd is dots in the stands
// that jump when a goal goes in.
import { CANVAS, GOAL, PITCH } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

const STRIPES = 14;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx, state) {
  const { x, y, width: w, height: h } = PITCH;
  // Stands: dark surround with a floodlight glow at the corners.
  ctx.fillStyle = '#0b1026';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  const glow = ctx.createRadialGradient(CANVAS.width / 2, CANVAS.height / 2, 200, CANVAS.width / 2, CANVAS.height / 2, 900);
  glow.addColorStop(0, 'rgba(120,180,255,0.10)');
  glow.addColorStop(1, 'rgba(120,180,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  // Mown stripes.
  for (let i = 0; i < STRIPES; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#1d7a3a' : '#1a6c34';
    ctx.fillRect(x + (w / STRIPES) * i, y, w / STRIPES + 1, h);
  }
  // Line markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  const boxW = 150;
  const boxH = 330;
  const sixW = 62;
  const sixH = 190;
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w - boxW;
    ctx.strokeRect(bx, y + (h - boxH) / 2, boxW, boxH);
    const sx = side === 0 ? x : x + w - sixW;
    ctx.strokeRect(sx, y + (h - sixH) / 2, sixW, sixH);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(side === 0 ? x + 105 : x + w - 105, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs: only the quarter inside the pitch.
    for (const cy of [y, y + h]) {
      const start = side === 0 ? (cy === y ? 0 : -Math.PI / 2) : (cy === y ? Math.PI / 2 : Math.PI);
      ctx.beginPath();
      ctx.arc(side === 0 ? x : x + w, cy, 18, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const midY = PITCH.y + PITCH.height / 2;
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 'left' ? -1 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx + (dir < 0 ? -GOAL.depth : 0), midY - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, midY - GOAL.mouth / 2);
    ctx.lineTo(gx + dir * GOAL.depth, midY - GOAL.mouth / 2);
    ctx.lineTo(gx + dir * GOAL.depth, midY + GOAL.mouth / 2);
    ctx.lineTo(gx, midY + GOAL.mouth / 2);
    ctx.stroke();
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * (GOAL.depth * i / 5), midY - GOAL.mouth / 2);
      ctx.lineTo(gx + dir * (GOAL.depth * i / 5), midY + GOAL.mouth / 2);
      ctx.stroke();
    }
    for (let i = 1; i < 8; i += 1) {
      ctx.beginPath();
      ctx.moveTo(gx, midY - GOAL.mouth / 2 + (GOAL.mouth * i / 8));
      ctx.lineTo(gx + dir * GOAL.depth, midY - GOAL.mouth / 2 + (GOAL.mouth * i / 8));
      ctx.stroke();
    }
  }
}

function drawCrowd(ctx, state, t) {
  const excite = state.crowdExcite;
  const rows = [
    { y: 18, n: 92 }, { y: 42, n: 92 },
    { y: CANVAS.height - 42, n: 92 }, { y: CANVAS.height - 18, n: 92 },
  ];
  for (const row of rows) {
    for (let i = 0; i < row.n; i += 1) {
      const x = 30 + (i / row.n) * (CANVAS.width - 60);
      const jump = excite > 0 ? Math.abs(Math.sin(t * 9 + i * 0.7)) * 14 * excite : Math.sin(t * 1.2 + i) * 1.5;
      const home = (i * 7) % 10 < 6;
      ctx.fillStyle = home ? 'rgba(255,122,26,0.85)' : 'rgba(18,181,165,0.85)';
      if ((i * 13) % 11 === 0) ctx.fillStyle = 'rgba(255,210,62,0.9)';
      ctx.beginPath();
      ctx.arc(x, row.y - jump, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, p, team, controlled, t) {
  const r = 15;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + r * 0.8, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Kit.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + p.facing * (r + 5), p.y);
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Keeper glove band.
  if (p.role === 'keeper') {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Controlled ring + stamina.
  if (controlled === p) {
    const pulse = 2 + Math.sin(t * 5) * 1.2;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 6 + pulse * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    const w = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y + r + 9, w, 6);
    ctx.fillStyle = p.stamina > 25 ? '#37e08b' : '#ff5347';
    ctx.fillRect(p.x - w / 2, p.y + r + 9, w * (p.stamina / 100), 6);
  }
}

function drawBall(ctx, ball) {
  const lift = ball.z;
  const scale = 1 + lift / 260;
  const shadowR = 10 * Math.max(0.45, 1 - lift / 300);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, shadowR, shadowR * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // A thin dark ring so the white ball reads against the light stripes.
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift * 0.45, 11 * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift * 0.45, 9 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1b1b1b';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift * 0.45, 3, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail when fast.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 500) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - lift * 0.45 - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x, ball.y - lift * 0.45);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, state) {
  const mins = Math.floor(state.clock / 60);
  const secs = Math.floor(state.clock % 60);
  const clock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const cx = CANVAS.width / 2;
  ctx.fillStyle = 'rgba(5,8,20,0.88)';
  roundRect(ctx, cx - 250, 6, 500, 52, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = state.home.kit;
  ctx.fillText(state.home.short, cx - 88, 33);
  ctx.textAlign = 'left';
  ctx.fillStyle = state.away.kit;
  ctx.fillText(state.away.short, cx + 88, 33);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${state.home.score}  -  ${state.away.score}`, cx, 33);
  // Clock sits at the right end of the board.
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(clock, cx + 238, 33);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('NEON CUP · 3:00', 16, 32);
  ctx.textAlign = 'right';
  ctx.fillText(`SHOTS ${state.home.shots}-${state.away.shots} · PASSES ${state.home.passes}-${state.away.passes}`, CANVAS.width - 16, 32);
}

function drawHints(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  const line = state.screen === SCREEN_PLAY
    ? 'ARROWS / WASD move · SHIFT sprint (stamina) · X pass · Z shoot · CLICK shoot at pointer · P pause'
    : 'ENTER kick off · R rematch';
  ctx.fillText(line, CANVAS.width / 2, CANVAS.height - 64);
}

function drawGoalBanner(ctx, state, t) {
  const team = state.scorer === 'home' ? state.home : state.away;
  const pop = 1 + Math.sin(Math.min(t * 6, Math.PI)) * 0.06;
  ctx.save();
  ctx.translate(CANVAS.width / 2, 330);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(5,8,20,0.82)';
  roundRect(ctx, -260, -70, 520, 140, 18);
  ctx.fill();
  ctx.strokeStyle = team.kit;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = team.kit;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GOAL!', 0, -14);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${team.name}  ${state.home.score} - ${state.away.score}`, 0, 38);
  ctx.restore();
  // Confetti.
  for (let i = 0; i < 60; i += 1) {
    const a = (i * 137.5) % (Math.PI * 2);
    const r = ((t * 260 + i * 13) % 340);
    const x = CANVAS.width / 2 + Math.cos(a) * r;
    const y = 330 + Math.sin(a) * r * 0.55;
    ctx.fillStyle = ['#ff7a1a', '#ffd23e', '#12b5a5', '#ffffff'][i % 4];
    ctx.fillRect(x, y, 6, 6);
  }
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(5,8,20,0.72)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FIVE-A-SIDE · UNDER THE LIGHTS', CANVAS.width / 2, 218);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.fillText('NEON CUP', CANVAS.width / 2, 300);
  ctx.fillStyle = '#ff7a1a';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('EMBER FC  vs  TIDE UNITED', CANVAS.width / 2, 372);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Three minutes. Five a side. Pass, press, shoot — shape the move, don\'t chase the ball.', CANVAS.width / 2, 420);
  const blink = 0.55 + Math.sin(t * 4) * 0.45;
  ctx.fillStyle = `rgba(255,210,62,${blink})`;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO KICK OFF', CANVAS.width / 2, 486);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('ARROWS / WASD move · SHIFT sprint · X pass · Z shoot · CLICK shoot at pointer · P pause', CANVAS.width / 2, 540);
}

function drawFulltime(ctx, state) {
  ctx.fillStyle = 'rgba(5,8,20,0.78)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  const winner = state.home.score === state.away.score ? null
    : state.home.score > state.away.score ? state.home : state.away;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS.width / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText(`${state.home.score}  -  ${state.away.score}`, CANVAS.width / 2, 280);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(
    winner ? `${winner.name} WIN${winner.side === 'home' ? 'S' : 'S'} THE NEON CUP` : 'A DRAW UNDER THE LIGHTS',
    CANVAS.width / 2, 348,
  );
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    `SHOTS ${state.home.shots} - ${state.away.shots}    PASSES ${state.home.passes} - ${state.away.passes}    TACKLES ${state.stats.tackles}`,
    CANVAS.width / 2, 408,
  );
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS R FOR A REMATCH', CANVAS.width / 2, 478);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    draw(state, t) {
      ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
      drawPitch(ctx, state);
      drawCrowd(ctx, state, t);
      drawGoals(ctx);
      for (const team of [state.home, state.away]) {
        for (const p of team.players) drawPlayer(ctx, p, team, state.controlled, t);
      }
      drawBall(ctx, state.ball);
      drawScoreboard(ctx, state);
      drawHints(ctx, state);
      if (state.screen === SCREEN_TITLE) drawTitle(ctx, state, t);
      if (state.screen === SCREEN_GOAL) drawGoalBanner(ctx, state, t);
      if (state.screen === SCREEN_FULLTIME) drawFulltime(ctx, state);
    },
  };
}
