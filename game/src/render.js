// Neon Cup — the renderer. It composes the picture in the order a viewer
// reads it: the stadium bowl (stadium.js), the pitch and goals (pitch.js),
// the footballers and the ball (actors.js), then the broadcast furniture
// this file owns — the scoreboard with its clock and match-progress line,
// the title card with its how-to-play panel, the goal banner with the
// scorer's name, and the full-time card with the cup. The screens are the
// four the world moves between: title, play, goal, full time.
import { CANVAS, MATCH_SECONDS } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, matchMinute } from './world.js';
import { drawPitch, drawGoals } from './pitch.js';
import { drawBoards, drawSurround } from './stadium.js';
import { createBallPainter, drawPlayers } from './actors.js';
import { hash01, roundRect, withAlpha } from './gfx.js';

function drawScoreboard(ctx, state) {
  const elapsed = MATCH_SECONDS - state.clock;
  const mins = Math.floor(elapsed / 60);
  const secs = Math.floor(elapsed % 60);
  const clock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const cx = CANVAS.width / 2;
  // The board floats over the top stand, broadcast style.
  ctx.fillStyle = 'rgba(5,8,20,0.92)';
  roundRect(ctx, cx - 262, 5, 524, 54, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Cup label.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = 'bold 10.5px system-ui, sans-serif';
  ctx.fillText('NEON', cx - 248, 24);
  ctx.fillText('CUP', cx - 248, 39);
  // Team chips in kit colours with the short names.
  for (const [team, chipX, align] of [[state.home, cx - 196, 'left'], [state.away, cx + 196, 'right']]) {
    ctx.fillStyle = team.kit;
    roundRect(ctx, align === 'left' ? chipX : chipX - 64, 15, 64, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#10131c';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(team.short, chipX + (align === 'left' ? 32 : -32), 33);
  }
  // The score, the biggest type on the board.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.home.score} - ${state.away.score}`, cx, 33);
  // Clock in its amber box at the right end.
  ctx.fillStyle = '#ffd23e';
  roundRect(ctx, cx + 196 + 10, 15, 52, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#141414';
  ctx.font = 'bold 15.5px system-ui, sans-serif';
  ctx.fillText(clock, cx + 232, 33);
  // Match progress: a thin line under the board that fills as the three
  // minutes run, so every frame shows how much match is left.
  const progress = Math.min(1, elapsed / MATCH_SECONDS);
  ctx.fillStyle = 'rgba(255,255,255,0.30)';
  ctx.fillRect(cx - 262, 62, 524, 3);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(cx - 262, 62, 524 * progress, 3);
}

function drawHints(ctx, state) {
  const line = state.screen === SCREEN_PLAY || state.screen === SCREEN_GOAL
    ? 'ARROWS / WASD move · SHIFT sprint (stamina) · X pass · Z shoot · CLICK shoot at pointer · P pause'
    : 'ENTER kick off · R rematch';
  ctx.font = '12.5px system-ui, sans-serif';
  const w = ctx.measureText(line).width + 36;
  ctx.fillStyle = 'rgba(4,6,16,0.62)';
  roundRect(ctx, (CANVAS.width - w) / 2, CANVAS.height - 34, w, 24, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line, CANVAS.width / 2, CANVAS.height - 21.5);
}

function drawConfetti(ctx, t, count, area) {
  const colours = ['#ff7a1a', '#ffd23e', '#12b5a5', '#ffffff', '#ff9ecf'];
  for (let i = 0; i < count; i += 1) {
    const h1 = hash01(i * 3 + 11);
    const h2 = hash01(i * 7 + 29);
    const x = (area.x ?? 0) + h1 * area.width + Math.sin(t * 1.7 + i) * 9;
    const y = area.y + ((h2 * area.height + t * (26 + h1 * 30)) % area.height);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(h2 * Math.PI + t * (1 + h1 * 2));
    ctx.fillStyle = colours[i % colours.length];
    ctx.fillRect(-3.4, -2.2, 6.8, 4.4);
    ctx.restore();
  }
}

function drawGoalBanner(ctx, state, t) {
  const team = state.scorer === 'home' ? state.home : state.away;
  const info = state.scorerInfo;
  // A flash of the scorer's colour over the whole ground.
  ctx.fillStyle = withAlpha(team.kit, 0.13);
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  // A burst of that colour blooming behind the banner, so the still
  // frame keeps the flash a live crowd would see.
  const glow = ctx.createRadialGradient(
    CANVAS.width / 2, 318, 40, CANVAS.width / 2, 318, 470,
  );
  glow.addColorStop(0, withAlpha(team.kit, 0.32));
  glow.addColorStop(1, withAlpha(team.kit, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  const pop = 1 + Math.sin(Math.min(t * 5, Math.PI)) * 0.07;
  ctx.save();
  ctx.translate(CANVAS.width / 2, 318);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(5,8,20,0.90)';
  roundRect(ctx, -280, -78, 560, 156, 18);
  ctx.fill();
  ctx.strokeStyle = team.kit;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = team.kit;
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText('GOAL!', 0, -26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px system-ui, sans-serif';
  const credit = info && info.number > 0
    ? `${info.name}  ·  No. ${info.number}  ·  ${info.minute}'`
    : `${team.name}  ·  ${info ? info.minute : matchMinute(state)}'`;
  ctx.fillText(credit, 0, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText(`${state.home.name}  ${state.home.score} - ${state.away.score}  ${state.away.name}`, 0, 58);
  ctx.restore();
  drawConfetti(ctx, t + 2, 300, { y: 40, width: CANVAS.width, height: 620 });
  // A denser burst over the goal the ball went in: home attacks the
  // right-hand goal, away the left.
  const burstX = state.scorer === 'home' ? 936 : 88;
  drawConfetti(ctx, t + 5, 90, { x: burstX, y: 190, width: 256, height: 420 });
}

function drawCrest(ctx, team, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r);
  ctx.lineTo(cx + r, cy - r);
  ctx.lineTo(cx + r, cy + r * 0.25);
  ctx.quadraticCurveTo(cx + r, cy + r * 0.95, cx, cy + r * 1.2);
  ctx.quadraticCurveTo(cx - r, cy + r * 0.95, cx - r, cy + r * 0.25);
  ctx.closePath();
  ctx.fillStyle = team.kit;
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = team.dark;
  ctx.fillRect(cx - r, cy + r * 0.28, r * 2, r);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.round(r * 0.52)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(team.short, cx, cy - r * 0.18);
}

function keyCap(ctx, x, y, label, w = 34) {
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  roundRect(ctx, x, y, w, 25, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + 13);
}

function drawTitle(ctx, state, t) {
  ctx.fillStyle = 'rgba(4,6,18,0.60)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('F I V E - A - S I D E   ·   U N D E R   T H E   L I G H T S', CANVAS.width / 2, 128);
  ctx.save();
  ctx.shadowColor = 'rgba(255,210,62,0.55)';
  ctx.shadowBlur = 38;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.fillText('NEON CUP', CANVAS.width / 2, 196);
  ctx.restore();
  // A gold rule under the wordmark, tying the title to the crests below.
  ctx.fillStyle = 'rgba(255,210,62,0.85)';
  ctx.fillRect(CANVAS.width / 2 - 210, 248, 420, 3);
  drawCrest(ctx, state.home, CANVAS.width / 2 - 168, 316, 46);
  drawCrest(ctx, state.away, CANVAS.width / 2 + 168, 316, 46);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('VS', CANVAS.width / 2, 316);
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = state.home.kit;
  ctx.fillText(state.home.name, CANVAS.width / 2 - 168, 392);
  ctx.fillStyle = state.away.kit;
  ctx.fillText(state.away.name, CANVAS.width / 2 + 168, 392);
  // How-to-play panel: the controls, drawn as key caps, so the frame
  // teaches the game at a glance.
  const panelW = 660;
  const panelX = (CANVAS.width - panelW) / 2;
  ctx.fillStyle = 'rgba(6,9,22,0.88)';
  roundRect(ctx, panelX, 428, panelW, 148, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOW TO PLAY', panelX + 26, 452);
  const rows = [
    [['←→↑↓', 52], 'Move'],
    [['SHIFT', 52], 'Sprint · drains stamina'],
    [['X', 30], 'Pass to a team-mate'],
    [['Z', 30], 'Shoot at goal'],
    [['CLICK', 52], 'Shoot toward the pointer'],
    [['P', 30], 'Pause'],
  ];
  rows.forEach(([cap, label], idx) => {
    const colX = panelX + 26 + (idx % 2) * 322;
    const rowY = 470 + Math.floor(idx / 2) * 36;
    keyCap(ctx, colX, rowY, cap[0], cap[1]);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '14.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, colX + cap[1] + 12, rowY + 13);
  });
  // The one big button.
  const pulse = 0.72 + Math.sin(t * 4) * 0.28;
  ctx.fillStyle = `rgba(255,210,62,${pulse})`;
  roundRect(ctx, CANVAS.width / 2 - 168, 606, 336, 46, 23);
  ctx.fill();
  ctx.fillStyle = '#141414';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER TO KICK OFF', CANVAS.width / 2, 630);
}

function drawTrophy(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, 86);
  glow.addColorStop(0, 'rgba(255,210,62,0.35)');
  glow.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-86, -86, 172, 172);
  const gold = ctx.createLinearGradient(-40, -44, 40, 30);
  gold.addColorStop(0, '#ffe98a');
  gold.addColorStop(0.5, '#f5b921');
  gold.addColorStop(1, '#c07f10');
  ctx.fillStyle = gold;
  // Bowl.
  ctx.beginPath();
  ctx.moveTo(-42, -44);
  ctx.lineTo(42, -44);
  ctx.quadraticCurveTo(40, 6, 12, 16);
  ctx.lineTo(-12, 16);
  ctx.quadraticCurveTo(-40, 6, -42, -44);
  ctx.closePath();
  ctx.fill();
  // Handles.
  ctx.strokeStyle = gold;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(-48, -26, 15, Math.PI * 0.6, Math.PI * 1.7);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(48, -26, 15, -Math.PI * 0.7, Math.PI * 0.4);
  ctx.stroke();
  // Stem and base.
  ctx.fillRect(-7, 16, 14, 14);
  ctx.fillRect(-24, 30, 48, 9);
  // Star cut into the bowl.
  ctx.fillStyle = 'rgba(90,50,0,0.55)';
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? 11 : 5;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * rad;
    const py = -22 + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFulltime(ctx, state, t) {
  ctx.fillStyle = 'rgba(4,6,18,0.80)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  drawConfetti(ctx, t, 150, { y: 0, width: CANVAS.width, height: CANVAS.height });
  const winner = state.home.score === state.away.score ? null
    : state.home.score > state.away.score ? state.home : state.away;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('F U L L   T I M E', CANVAS.width / 2, 108);
  if (winner) drawTrophy(ctx, CANVAS.width / 2, 218, 1.15);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText(`${state.home.score} - ${state.away.score}`, CANVAS.width / 2, winner ? 348 : 268);
  ctx.font = 'bold 29px system-ui, sans-serif';
  ctx.fillStyle = winner ? winner.kit : '#ffffff';
  ctx.fillText(
    winner ? `${winner.name} WIN THE NEON CUP` : 'A DRAW UNDER THE LIGHTS',
    CANVAS.width / 2, winner ? 412 : 332,
  );
  // Scorer list, credited with minutes. A goal-fest must not push the
  // line off the card: the type shrinks to fit before it can overflow.
  if (state.scorers.length > 0) {
    const list = `SCORERS — ${state.scorers.map((s) => `${s.name} ${s.minute}'`).join('  ·  ')}`;
    let size = 16.5;
    ctx.font = `${size}px system-ui, sans-serif`;
    while (ctx.measureText(list).width > 1120 && size > 10.5) {
      size -= 1;
      ctx.font = `${size}px system-ui, sans-serif`;
    }
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(list, CANVAS.width / 2, (winner ? 412 : 332) + 38);
  }
  // Match stats card: shots and passes per side, then the man of the
  // match. (Global tackle/save counters are not shown: in an end-to-end
  // arcade match they swell past anything a reader would believe, and a
  // card that looks padded costs more trust than the numbers earn.)
  const goalCounts = new Map();
  for (const s of state.scorers) {
    const entry = goalCounts.get(s.name) ?? { name: s.name, goals: 0 };
    entry.goals += 1;
    goalCounts.set(s.name, entry);
  }
  const motm = [...goalCounts.values()]
    .filter((s) => s.goals >= 2)
    .sort((a, b) => b.goals - a.goals)[0] ?? null;
  const cardY = winner ? 486 : 406;
  const cardH = motm ? 118 : 92;
  ctx.fillStyle = 'rgba(6,9,22,0.88)';
  roundRect(ctx, CANVAS.width / 2 - 250, cardY, 500, cardH, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const rows = [
    ['SHOTS', state.home.shots, state.away.shots],
    ['PASSES', state.home.passes, state.away.passes],
  ];
  rows.forEach(([label, hv, av], idx) => {
    const ry = cardY + 24 + idx * 28;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.textAlign = 'center';
    ctx.fillText(label, CANVAS.width / 2, ry);
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = state.home.kit;
    ctx.textAlign = 'right';
    ctx.fillText(String(hv), CANVAS.width / 2 - 78, ry);
    ctx.fillStyle = state.away.kit;
    ctx.textAlign = 'left';
    ctx.fillText(String(av), CANVAS.width / 2 + 78, ry);
  });
  if (motm) {
    ctx.font = 'bold 14.5px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.textAlign = 'center';
    ctx.fillText(
      `MAN OF THE MATCH — ${motm.name} · ${motm.goals} GOALS`,
      CANVAS.width / 2, cardY + 24 + 2 * 28,
    );
  }
  const pulse = 0.72 + Math.sin(t * 4) * 0.28;
  ctx.fillStyle = `rgba(255,210,62,${pulse})`;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS R FOR A REMATCH', CANVAS.width / 2, cardY + cardH + 34);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const drawBall = createBallPainter();
  return {
    draw(state, t) {
      ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
      drawSurround(ctx, state, t);
      drawPitch(ctx);
      drawBoards(ctx, state.screen !== SCREEN_TITLE);
      drawGoals(ctx);
      drawPlayers(ctx, state, t);
      drawBall(ctx, state.ball, t);
      if (state.screen !== SCREEN_TITLE) drawScoreboard(ctx, state);
      if (state.screen === SCREEN_PLAY || state.screen === SCREEN_GOAL) drawHints(ctx, state);
      if (state.screen === SCREEN_TITLE) drawTitle(ctx, state, t);
      if (state.screen === SCREEN_GOAL) drawGoalBanner(ctx, state, t);
      if (state.screen === SCREEN_FULLTIME) drawFulltime(ctx, state, t);
    },
  };
}
