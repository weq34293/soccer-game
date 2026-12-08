// Neon Cup — tiny drawing helpers shared by the render modules: rounded
// panels, a deterministic hash (so crowd colours and confetti are the same
// on every paint of the same frame), and hex colour shading for kit
// gradients. Nothing here knows about the game; it only knows about canvas.

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Deterministic 0..1 hash of an integer index. Crowd seats and confetti
// pieces pick their colour and phase from this, never from Math.random,
// so a staged screenshot frame paints identically every time.
export function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function hexRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

// Scale a hex colour toward black (f < 1) or white (f > 1 is not used;
// use mixWithWhite for that).
export function shade(hex, f) {
  const { r, g, b } = hexRgb(hex);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

export function mixWithWhite(hex, f) {
  const { r, g, b } = hexRgb(hex);
  const c = (v) => Math.round(v + (255 - v) * f);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

export function withAlpha(hex, a) {
  const { r, g, b } = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
