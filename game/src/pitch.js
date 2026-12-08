// Neon Cup — the pitch itself: mown grass with a speckle texture and a pool
// of floodlight, full line markings (boxes, penalty spots and arcs, corner
// quadrants), and the two goals with cross-hatched nets. Everything is
// painted from the PITCH rectangle in config, so the picture can never
// drift away from the physics.
import { GOAL, PITCH } from './config.js';

const STRIPES = 14;

// A small offscreen tile of grass speckle, built once. Real pitches are not
// flat colour: the tile scatters light and dark flecks so the stripes read
// as turf instead of as a diagram.
let speckleTile = null;
function grassSpeckle(ctx) {
  if (speckleTile) return speckleTile;
  const tile = document.createElement('canvas');
  tile.width = 180;
  tile.height = 180;
  const t = tile.getContext('2d');
  for (let i = 0; i < 1100; i += 1) {
    const x = (i * 73.7) % 180;
    const y = (i * 149.3) % 180;
    const light = i % 3 === 0;
    t.fillStyle = light ? 'rgba(255,255,230,0.05)' : 'rgba(0,40,10,0.06)';
    t.fillRect(x, y, 2.2, 1.2);
  }
  speckleTile = ctx.createPattern(tile, 'repeat');
  return speckleTile;
}

function paintGrass(ctx) {
  const { x, y, width: w, height: h } = PITCH;
  for (let i = 0; i < STRIPES; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#1e7d3b' : '#17652f';
    ctx.fillRect(x + (w / STRIPES) * i, y, w / STRIPES + 1, h);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  // Turf speckle over the stripes.
  ctx.fillStyle = grassSpeckle(ctx);
  ctx.fillRect(x, y, w, h);
  // Floodlight pool: the middle of the pitch is the brightest grass on the
  // ground, the corners fall away into the night.
  const pool = ctx.createRadialGradient(
    x + w / 2, y + h / 2, 120,
    x + w / 2, y + h / 2, 760,
  );
  pool.addColorStop(0, 'rgba(255,255,220,0.10)');
  pool.addColorStop(0.65, 'rgba(255,255,220,0.02)');
  pool.addColorStop(1, 'rgba(0,10,30,0.16)');
  ctx.fillStyle = pool;
  ctx.fillRect(x, y, w, h);
  // A worn sheen down the middle where every match is played.
  const sheen = ctx.createLinearGradient(x, y, x, y + h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.045)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.05)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

function paintMarkings(ctx) {
  const { x, y, width: w, height: h } = PITCH;
  const midX = x + w / 2;
  const midY = y + h / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 3.5;
  ctx.shadowColor = 'rgba(0,0,0,0.30)';
  ctx.shadowBlur = 2;
  // Boundary and halfway line.
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(midX, y);
  ctx.lineTo(midX, y + h);
  ctx.stroke();
  // Centre circle, spot and a small star the cup is played for.
  ctx.beginPath();
  ctx.arc(midX, midY, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 5, 0, Math.PI * 2);
  ctx.fill();
  paintStar(ctx, midX, midY - 118, 9, 'rgba(255,255,255,0.5)');
  const boxW = 150;
  const boxH = 330;
  const sixW = 62;
  const sixH = 190;
  for (const side of [0, 1]) {
    const dir = side === 0 ? 1 : -1;
    const lineX = side === 0 ? x : x + w;
    // Penalty box and six-yard box.
    ctx.strokeRect(side === 0 ? x : x + w - boxW, y + (h - boxH) / 2, boxW, boxH);
    ctx.strokeRect(side === 0 ? x : x + w - sixW, y + (h - sixH) / 2, sixW, sixH);
    // Penalty spot, eleven paces out, and the arc where the box cuts the
    // penalty circle — the D every real pitch wears.
    const spotX = lineX + dir * 105;
    ctx.beginPath();
    ctx.arc(spotX, midY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    if (side === 0) ctx.arc(spotX, midY, 78, -0.93, 0.93);
    else ctx.arc(spotX, midY, 78, Math.PI - 0.93, Math.PI + 0.93);
    ctx.stroke();
    // Corner quadrants.
    for (const cy of [y, y + h]) {
      const start = side === 0
        ? (cy === y ? 0 : -Math.PI / 2)
        : (cy === y ? Math.PI / 2 : Math.PI);
      ctx.beginPath();
      ctx.arc(lineX, cy, 16, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function paintStar(ctx, cx, cy, r, colour) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawPitch(ctx) {
  paintGrass(ctx);
  paintMarkings(ctx);
}

// Goals stand just outside the line: white posts, a shaded net box and a
// cross-hatched mesh. The mouth matches GOAL.mouth exactly, so what the
// picture shows is what the physics lets through.
export function drawGoals(ctx) {
  const midY = PITCH.y + PITCH.height / 2;
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 'left' ? -1 : 1;
    const back = gx + dir * GOAL.depth;
    const top = midY - GOAL.mouth / 2;
    // Net box: darker at the back, so the goal has depth.
    const shadeGrad = ctx.createLinearGradient(gx, 0, back, 0);
    shadeGrad.addColorStop(0, 'rgba(210,225,255,0.20)');
    shadeGrad.addColorStop(1, 'rgba(120,150,200,0.30)');
    ctx.fillStyle = shadeGrad;
    ctx.fillRect(Math.min(gx, back), top, GOAL.depth, GOAL.mouth);
    // Cross-hatched mesh, clipped to the net box.
    const rx = Math.min(gx, back);
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, top, GOAL.depth, GOAL.mouth);
    ctx.clip();
    ctx.strokeStyle = 'rgba(235,245,255,0.38)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let d = -GOAL.mouth; d <= GOAL.depth + GOAL.mouth; d += 10) {
      ctx.moveTo(rx + d, top);
      ctx.lineTo(rx + d + GOAL.mouth, top + GOAL.mouth);
      ctx.moveTo(rx + d, top + GOAL.mouth);
      ctx.lineTo(rx + d + GOAL.mouth, top);
    }
    ctx.stroke();
    ctx.restore();
    // Frame: posts and the back stanchions.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(back, top);
    ctx.lineTo(back, top + GOAL.mouth);
    ctx.lineTo(gx, top + GOAL.mouth);
    ctx.stroke();
    ctx.fillStyle = '#ff5347';
    ctx.beginPath();
    ctx.arc(gx, top, 4, 0, Math.PI * 2);
    ctx.arc(gx, top + GOAL.mouth, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
