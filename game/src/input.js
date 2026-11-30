// Keyboard + mouse input for EMBERVALE. The canvas listens for clicks
// (gather / attack / place a build) and the page listens for keys.
// `screenToWorld` is set by main.js once the camera exists.
import { RECIPES } from './config.js';

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, clicked: false, worldX: 0, worldY: 0 },
    screenToWorld: (sx, sy) => ({ x: sx, y: sy }),
    onKey: null, // main.js handles one-shot keys (eat, build select, pause)
    onClick: null, // main.js handles a click in world coordinates
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const mapped = KEYMAP[event.code];
    if (mapped) {
      input.keys.add(mapped);
      event.preventDefault();
      return;
    }
    if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3') {
      const recipe = Object.keys(RECIPES)[Number(event.code.slice(-1)) - 1];
      if (input.onKey) input.onKey('build', recipe);
      return;
    }
    if (event.code === 'KeyQ' && input.onKey) input.onKey('eat', 'berry');
    if (event.code === 'KeyF' && input.onKey) input.onKey('eat', 'meat');
    if (event.code === 'Escape' && input.onKey) input.onKey('cancel');
    if (event.code === 'Space') {
      if (input.onKey) input.onKey('pause');
      event.preventDefault();
    }
    if (event.code === 'KeyR' && input.onKey) input.onKey('restart');
    if (event.code === 'KeyM' && input.onKey) input.onKey('mute');
  });

  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) input.keys.delete(mapped);
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    const w = input.screenToWorld(input.mouse.x, input.mouse.y);
    input.mouse.worldX = w.x;
    input.mouse.worldY = w.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    input.mouse.down = true;
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    const w = input.screenToWorld(input.mouse.x, input.mouse.y);
    input.mouse.worldX = w.x;
    input.mouse.worldY = w.y;
    if (input.onClick) input.onClick(w.x, w.y);
  });

  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

/** Normalised movement vector from the held keys. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}
