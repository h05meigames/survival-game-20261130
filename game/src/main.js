// EMBERVALE entry point: the loop, the HUD, and what a click means.
// Survive: gather by day, build before dark, keep the fire lit, and
// drive the wolves off when night comes.
import { PLAYER, RECIPES, VIEW, WORLD } from './config.js';
import { createInput, moveVector } from './input.js';
import { createRenderer, render } from './render.js';
import { sfx, setMuted, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';
import {
  buildAt, canAfford, clockLabel, createWorld, eat, gatherAt,
  isNight, stepClock, stepFx, stepNeeds, wallBlocks,
} from './world.js';
import { axeAttack, stepWolves } from './wolves.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed') || 7);

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const world = createWorld(seedParam);
const input = createInput(canvas);

input.screenToWorld = (sx, sy) => {
  const cam = renderer.camera;
  return { x: sx + cam.x - VIEW.width / 2, y: sy + cam.y - VIEW.height / 2 };
};

// ---- HUD ----
const hud = {
  health: document.getElementById('bar-health'),
  hunger: document.getElementById('bar-hunger'),
  warmth: document.getElementById('bar-warmth'),
  healthText: document.getElementById('health-text'),
  hungerText: document.getElementById('hunger-text'),
  warmthText: document.getElementById('warmth-text'),
  clock: document.getElementById('clock'),
  dayNight: document.getElementById('day-night'),
  messages: document.getElementById('messages'),
  objective: document.getElementById('objective'),
  inv: {},
  buildButtons: {},
};
for (const item of ['wood', 'stone', 'berry', 'fiber', 'meat']) {
  hud.inv[item] = document.getElementById(`inv-${item}`);
}
for (const key of Object.keys(RECIPES)) {
  const btn = document.getElementById(`build-${key}`);
  hud.buildButtons[key] = btn;
  btn.addEventListener('click', () => selectBuild(key));
}

function selectBuild(key) {
  const p = world.player;
  if (world.over || p.dead) return;
  if (p.build === key) {
    p.build = null;
  } else if (canAfford(world, key)) {
    p.build = key;
    sfx.click();
  } else {
    const recipe = RECIPES[key];
    const need = Object.entries(recipe)
      .filter(([item]) => item !== 'label' && item !== 'key' && item !== 'hint')
      .map(([item, cost]) => `${cost} ${item}`)
      .join(' + ');
    world.messages.unshift({ text: `Need ${need} for a ${recipe.label}.`, at: world.time, day: world.day });
    if (world.messages.length > 4) world.messages.pop();
  }
  refreshBuildButtons();
}

function refreshBuildButtons() {
  const p = world.player;
  for (const [key, btn] of Object.entries(hud.buildButtons)) {
    btn.classList.toggle('selected', p.build === key);
    btn.classList.toggle('unaffordable', !canAfford(world, key));
    const recipe = RECIPES[key];
    const cost = Object.entries(recipe)
      .filter(([item]) => item !== 'label' && item !== 'key' && item !== 'hint')
      .map(([item, c]) => `${c} ${item}`)
      .join(' + ');
    btn.querySelector('.cost').textContent = cost;
  }
}

function refreshHud() {
  const p = world.player;
  hud.health.style.width = `${p.health}%`;
  hud.hunger.style.width = `${p.hunger}%`;
  hud.warmth.style.width = `${p.warmth}%`;
  hud.healthText.textContent = `${Math.ceil(p.health)}`;
  hud.hungerText.textContent = `${Math.ceil(p.hunger)}`;
  hud.warmthText.textContent = `${Math.ceil(p.warmth)}`;
  hud.health.classList.toggle('low', p.health < 30);
  hud.hunger.classList.toggle('low', p.hunger < 30);
  hud.warmth.classList.toggle('low', p.warmth < 30);
  hud.clock.textContent = clockLabel(world);
  hud.dayNight.textContent = isNight(world) ? '🌙 Night' : '☀️ Day';
  hud.dayNight.classList.toggle('night', isNight(world));
  for (const [item, el] of Object.entries(hud.inv)) {
    el.textContent = String(p.inventory[item] || 0);
  }
  hud.messages.innerHTML = world.messages
    .map((m) => `<div>${escapeHtml(m.text)}</div>`)
    .join('');
  hud.objective.textContent = objectiveText();
  refreshBuildButtons();
}

function objectiveText() {
  if (world.over) return world.player.dead ? 'You did not survive.' : '';
  if (isNight(world)) {
    return world.structures.some((s) => s.type === 'campfire')
      ? 'Night: stay in the firelight — wolves fear the flame.'
      : 'Night! You are freezing — build a campfire (1) now!';
  }
  const hasFire = world.structures.some((s) => s.type === 'campfire');
  if (!hasFire) return 'Gather wood + stone, then build a campfire (1) before dark.';
  if (world.player.hunger < 40) return 'You are hungry — eat berries (Q) or gather more.';
  return 'Campfire lit. Gather, build walls (2), survive the night.';
}

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// ---- Overlays ----
const titleOverlay = document.getElementById('title-screen');
const overOverlay = document.getElementById('game-over');
const overStats = document.getElementById('over-stats');
const btnBegin = document.getElementById('btn-begin');
const btnAgain = document.getElementById('btn-again');
const btnMute = document.getElementById('btn-mute');

let started = false;
let shotMode = false;

function beginGame() {
  if (started) return;
  started = true;
  unlockAudio();
  titleOverlay.classList.add('hidden');
  sfx.click();
}

btnBegin.addEventListener('click', beginGame);
btnAgain.addEventListener('click', () => window.location.reload());
btnMute.addEventListener('click', () => toggleMute());

function toggleMute() {
  world.muted = !world.muted;
  setMuted(world.muted);
  btnMute.textContent = world.muted ? '🔇 Muted (M)' : '🔊 Sound (M)';
}

function showGameOver() {
  overStats.textContent =
    `Survived ${world.day - 1} night${world.day - 1 === 1 ? '' : 's'} · ` +
    `${world.stats.gathered} gathered · ${world.stats.built} built · ` +
    `${world.stats.wolvesDrivenOff} wolves driven off`;
  overOverlay.classList.remove('hidden');
  sfx.gameOver();
}

// ---- Input actions ----
input.onKey = (action, arg) => {
  if (action === 'mute') {
    toggleMute();
    return;
  }
  if (action === 'restart' && world.over) {
    window.location.reload();
    return;
  }
  if (!started && !shotMode) {
    beginGame();
    return;
  }
  if (action === 'pause') {
    world.paused = !world.paused;
    return;
  }
  if (action === 'build') {
    selectBuild(arg);
    return;
  }
  if (action === 'cancel') {
    world.player.build = null;
    refreshBuildButtons();
    return;
  }
  if (action === 'eat') {
    if (eat(world, arg)) sfx.eat();
  }
};

input.onClick = (wx, wy) => {
  unlockAudio();
  if (!started && !shotMode) {
    beginGame();
    return;
  }
  const p = world.player;
  if (p.dead || world.over || world.paused) return;
  p.facing = wx >= p.x ? 1 : -1;
  if (p.build) {
    const built = buildAt(world, p.build, wx, wy);
    if (built) {
      sfx.build();
      if (!canAfford(world, p.build)) p.build = null;
    } else {
      sfx.click();
      world.messages.unshift({ text: 'Cannot build there — too close to something.', at: world.time, day: world.day });
      if (world.messages.length > 4) world.messages.pop();
    }
    refreshBuildButtons();
    return;
  }
  // Axe first: a wolf near the click takes the hit.
  const hits = axeAttack(world, wx, wy);
  if (hits > 0) {
    sfx.chop();
    return;
  }
  const result = gatherAt(world, wx, wy);
  if (result === 'gathered') sfx.gather();
  else if (result === 'hit') sfx.chop();
};

// ---- Movement + collision ----
function stepPlayer(dt) {
  const p = world.player;
  if (p.dead || world.over || world.paused) return;
  const mv = moveVector(input);
  p.vx = mv.x * PLAYER.speed;
  p.vy = mv.y * PLAYER.speed;
  if (mv.x !== 0) p.facing = mv.x > 0 ? 1 : -1;
  let nx = p.x + p.vx * dt;
  let ny = p.y + p.vy * dt;
  nx = Math.max(24, Math.min(WORLD.width - 24, nx));
  ny = Math.max(24, Math.min(WORLD.height - 24, ny));
  // Resources and structures are solid.
  for (const r of world.resources) {
    const d = Math.hypot(r.x - nx, r.y - ny);
    const min = 22 + PLAYER.radius * 0.6;
    if (d < min && d > 0) {
      nx = r.x + ((nx - r.x) / d) * min;
      ny = r.y + ((ny - r.y) / d) * min;
    }
  }
  for (const s of world.structures) {
    if (s.type === 'wall') {
      if (nx > s.x - 34 && nx < s.x + 34 && Math.abs(ny - s.y) < 16) {
        ny = p.y; // slide along the fence line
      }
      continue;
    }
    const d = Math.hypot(s.x - nx, s.y - ny);
    const min = 26 + PLAYER.radius * 0.6;
    if (d < min && d > 0) {
      nx = s.x + ((nx - s.x) / d) * min;
      ny = s.y + ((ny - s.y) / d) * min;
    }
  }
  // A wall still blocks a step that would cross it.
  if (wallBlocks(world, p.x, p.y, nx, ny)) {
    nx = p.x;
    ny = p.y;
  }
  p.x = nx;
  p.y = ny;
}

// ---- Main loop ----
let last = performance.now();
let overShown = false;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!world.paused && started) {
    const transition = stepClock(world, dt);
    stepPlayer(dt);
    stepNeeds(world, dt);
    stepWolves(world, dt, transition === 'dusk');
    if (transition === 'dusk') {
      sfx.dusk();
      world.messages.unshift({ text: 'Night falls. Stay near the fire.', at: world.time, day: world.day });
    }
    if (transition === 'dawn') {
      sfx.dawn();
      world.messages.unshift({ text: `Dawn of Day ${world.day}. You survived the night!`, at: world.time, day: world.day });
    }
    stepFx(world, dt);
    if (world.over && !overShown) {
      overShown = true;
      showGameOver();
    }
  }
  render(renderer, world, input);
  refreshHud();
  requestAnimationFrame(frame);
}

// ---- Screenshot mode: stage one fixed scene and render it once. ----
if (shotName) {
  shotMode = true;
  started = true;
  titleOverlay.classList.add('hidden');
  const staged = stageShot(shotName, world);
  if (staged && staged.mouse) {
    input.mouse.worldX = staged.mouse.x;
    input.mouse.worldY = staged.mouse.y;
  }
  // Settle the camera on the player, then paint one frame.
  renderer.camera.x = world.player.x;
  renderer.camera.y = world.player.y;
  render(renderer, world, input);
  refreshHud();
  window.__shotReady = true;
} else {
  world.messages.unshift({ text: 'Day 1 — gather wood and stone before dark.', at: 0, day: 1 });
  refreshHud();
  requestAnimationFrame(frame);
}

// Exposed for play-testing from the console / automation.
window.__embervale = { world, input, renderer };
