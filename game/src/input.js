// Neon Cup — input. Keyboard drives the controlled player; the mouse shoots
// toward where it points. Keys are tracked as a set, so diagonal movement and
// sprint-plus-pass chords all work, and the game never needs focus tricks.
export const ACTION = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  pass: ['KeyX', 'KeyJ'],
  shoot: ['KeyZ', 'KeyK'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  restart: ['KeyR'],
  start: ['Enter', 'Space'],
  pause: ['KeyP', 'Escape'],
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouse = { x: 0, y: 0, clicked: false, down: false };

  function codeOf(e) { return e.code; }
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) { mouse.clicked = true; mouse.down = true; }
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  function has(action) {
    return ACTION[action].some((c) => keys.has(c));
  }
  function wasPressed(action) {
    return ACTION[action].some((c) => pressed.has(c));
  }
  return {
    axis() {
      const x = (has('right') ? 1 : 0) - (has('left') ? 1 : 0);
      const y = (has('down') ? 1 : 0) - (has('up') ? 1 : 0);
      return { x, y };
    },
    sprint: () => has('sprint'),
    passPressed: () => wasPressed('pass'),
    shootPressed: () => wasPressed('shoot'),
    restartPressed: () => wasPressed('restart'),
    startPressed: () => wasPressed('start'),
    pausePressed: () => wasPressed('pause'),
    mouseClick() {
      const c = mouse.clicked;
      mouse.clicked = false;
      return c ? { x: mouse.x, y: mouse.y } : null;
    },
    mousePos: () => mouse,
    endFrame() { pressed.clear(); },
  };
}
