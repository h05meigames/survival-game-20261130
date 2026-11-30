// EMBERVALE — keyboard and mouse.
// The canvas reports clicks in world coordinates; the page reports keys.
// main.js owns what each press means (eat, build, pause); this file
// only turns raw browser events into those intents.
import { RECIPES } from './config.js';

const DIRECTIONS = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

const BUILD_KEYS = ['Digit1', 'Digit2', 'Digit3'];

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false, worldX: 0, worldY: 0 },
    // main.js replaces this once the camera exists.
    screenToWorld: (sx, sy) => ({ x: sx, y: sy }),
    onKey: null,
    onClick: null,
  };

  function trackMouse(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    const world = input.screenToWorld(input.mouse.x, input.mouse.y);
    input.mouse.worldX = world.x;
    input.mouse.worldY = world.y;
  }

  function emit(action, arg) {
    if (input.onKey) input.onKey(action, arg);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const direction = DIRECTIONS[event.code];
    if (direction) {
      input.keys.add(direction);
      event.preventDefault();
      return;
    }
    const buildIndex = BUILD_KEYS.indexOf(event.code);
    if (buildIndex !== -1) {
      emit('build', Object.keys(RECIPES)[buildIndex]);
      return;
    }
    switch (event.code) {
      case 'KeyQ':
        emit('eat', 'berry');
        break;
      case 'KeyF':
        emit('eat', 'meat');
        break;
      case 'Escape':
        emit('cancel');
        break;
      case 'Space':
        emit('pause');
        event.preventDefault();
        break;
      case 'KeyR':
        emit('restart');
        break;
      case 'KeyM':
        emit('mute');
        break;
      default:
        break;
    }
  });

  window.addEventListener('keyup', (event) => {
    const direction = DIRECTIONS[event.code];
    if (direction) input.keys.delete(direction);
  });

  canvas.addEventListener('mousemove', trackMouse);

  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    input.mouse.down = true;
    trackMouse(event);
    if (input.onClick) input.onClick(input.mouse.worldX, input.mouse.worldY);
  });

  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

/** A unit-length movement vector from the keys currently held down. */
export function moveVector(input) {
  const vector = { x: 0, y: 0 };
  if (input.keys.has('left')) vector.x -= 1;
  if (input.keys.has('right')) vector.x += 1;
  if (input.keys.has('up')) vector.y -= 1;
  if (input.keys.has('down')) vector.y += 1;
  if (vector.x !== 0 && vector.y !== 0) {
    vector.x *= Math.SQRT1_2;
    vector.y *= Math.SQRT1_2;
  }
  return vector;
}
