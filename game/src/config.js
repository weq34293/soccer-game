// Neon Cup — street soccer under lights. Configuration: one place for every number
// the game tunes by, so a balance change never means hunting through the logic.
// The pitch is 1050 x 640 logical units; the canvas is 1280 x 800 and the renderer
// centres the pitch with the crowd stands around it.
export const CANVAS = { width: 1280, height: 800 };
export const PITCH = { x: 115, y: 80, width: 1050, height: 640 };
export const GOAL = { width: 34, mouth: 152, depth: 26 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 180;
export const BALL = { radius: 9, friction: 0.985, maxSpeed: 980, wallBounce: 0.62 };
export const PLAYER = { radius: 15, walkSpeed: 235, sprintSpeed: 330, accel: 2400 };
export const STAMINA = { max: 100, sprintDrain: 26, regen: 11, lowLine: 25 };
export const SHOOT = { power: 880, placePower: 560, cooldown: 0.45 };
export const PASS = { power: 460, lead: 0.55, cooldown: 0.3 };
export const KEEPER = { line: 30, diveSpeed: 520, react: 0.12 };
export const AI = { pressRadius: 320, supportSpread: 170, shootRange: 220, shootAngle: 0.62 };
export const TEAMS = {
  home: { name: 'EMBER FC', short: 'EMB', kit: '#ff7a1a', trim: '#ffd23e', dark: '#7a2d00', pattern: 'sash' },
  away: { name: 'TIDE UNITED', short: 'TID', kit: '#12b5a5', trim: '#e8fffc', dark: '#043d38', pattern: 'stripes' },
};
// Keepers wear a kit that clashes with both teams, as real keepers do, so
// the last line of defence reads at a glance in every frame.
export const KEEPER_KIT = { kit: '#e8cf2a', trim: '#141414', dark: '#7a6410' };
export const CROWD = { rows: 2, perRow: 92, excite: 1 };
