// Neon Cup — teams and formations. Five a side: a keeper, two defenders, two
// forwards. Each player carries a home spot (their formation place), stamina, a
// role and a number, so the AI and the renderer never need to guess who is who.
import { PITCH, STAMINA, TEAMS } from './config.js';

const FORMATION = [
  { role: 'keeper', fx: 0.06, fy: 0.5 },
  { role: 'defender', fx: 0.28, fy: 0.28 },
  { role: 'defender', fx: 0.28, fy: 0.72 },
  { role: 'forward', fx: 0.44, fy: 0.32 },
  { role: 'forward', fx: 0.44, fy: 0.68 },
];

// Shirt names in formation order (keeper first). The goal banner and the
// full-time scorer list read these, so a goal is credited to a player,
// not just to a team.
const SHIRT_NAMES = {
  home: ['ASH', 'BRUNO', 'COLE', 'VOSS', 'REYES'],
  away: ['FROST', 'HALE', 'ITO', 'MARIN', 'SOLBERG'],
};

export function createTeam(side, seedJitter) {
  const team = TEAMS[side];
  const dir = side === 'home' ? 1 : -1;
  const players = FORMATION.map((spot, i) => {
    const hx = side === 'home'
      ? PITCH.x + spot.fx * PITCH.width
      : PITCH.x + PITCH.width - spot.fx * PITCH.width;
    const hy = PITCH.y + spot.fy * PITCH.height;
    return {
      id: `${side}-${i + 1}`,
      side,
      number: i + 1,
      name: SHIRT_NAMES[side][i],
      role: spot.role,
      x: hx, y: hy,
      homeX: hx, homeY: hy,
      vx: 0, vy: 0,
      stamina: STAMINA.max,
      hasBall: false,
      facing: dir,
      kickCooldown: 0,
      dive: 0,
      holdTime: 0,
    };
  });
  return { side, name: team.name, short: team.short, kit: team.kit, trim: team.trim, dark: team.dark, pattern: team.pattern, dir, players, score: 0, shots: 0, passes: 0 };
}

export function lineUp(team, attacking) {
  // Kickoff shape: forwards near the centre spot, everyone else home.
  for (const p of team.players) {
    if (p.role === 'keeper') { p.x = p.homeX; p.y = p.homeY; continue; }
    p.x = p.homeX; p.y = p.homeY;
  }
  const mid = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  const fwd = team.players.find((p) => p.role === 'forward');
  if (attacking && fwd) { fwd.x = mid - team.dir * 40; fwd.y = cy; }
  for (const p of team.players) { p.vx = 0; p.vy = 0; p.hasBall = false; p.dive = 0; }
}

export function nearestPlayer(team, x, y, excludeBall = false) {
  let best = null;
  let bestD = Infinity;
  for (const p of team.players) {
    if (excludeBall && p.hasBall) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
