// EMBERVALE entry point — second in-session rewrite.
// The loop, the HUD, and what a click means: gather by day, build
// before dark, keep the fire lit, and drive the wolves off at night.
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

const query = new URLSearchParams(window.location.search);
const shotName = query.get('shot');
const seedParam = Number(query.get('seed') || 7);

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const world = createWorld(seedParam);
const input = createInput(canvas);

input.screenToWorld = (sx, sy) => {
  const cam = renderer.camera;
  return { x: sx + cam.x - VIEW.width / 2, y: sy + cam.y - VIEW.height / 2 };
};

// ---- HUD ----
// One table names every HUD element, so the wiring is a loop, not a
// dozen near-identical getElementById lines.
const HUD_IDS = {
  health: 'bar-health',
  hunger: 'bar-hunger',
  warmth: 'bar-warmth',
  healthText: 'health-text',
  hungerText: 'hunger-text',
  warmthText: 'warmth-text',
  clock: 'clock',
  dayNight: 'day-night',
  messages: 'messages',
  objective: 'objective',
};

const hud = { inv: {}, buildButtons: {} };
for (const [name, id] of Object.entries(HUD_IDS)) {
  hud[name] = document.getElementById(id);
}
for (const item of ['wood', 'stone', 'berry', 'fiber', 'meat']) {
  hud.inv[item] = document.getElementById(`inv-${item}`);
}
for (const key of Object.keys(RECIPES)) {
  hud.buildButtons[key] = document.getElementById(`build-${key}`);
}

/** "5 wood + 3 stone" for a recipe, skipping the label/key/hint fields. */
function recipeCost(recipe) {
  const parts = [];
  for (const [item, cost] of Object.entries(recipe)) {
    if (item === 'label' || item === 'key' || item === 'hint') continue;
    parts.push(`${cost} ${item}`);
  }
  return parts.join(' + ');
}

function say(text) {
  world.messages.unshift({ text, at: world.time, day: world.day });
  if (world.messages.length > 4) world.messages.pop();
}

function selectBuild(key) {
  const hero = world.player;
  if (world.over || hero.dead) return;
  if (hero.build === key) {
    hero.build = null;
  } else if (canAfford(world, key)) {
    hero.build = key;
    sfx.click();
  } else {
    say(`Need ${recipeCost(RECIPES[key])} for a ${RECIPES[key].label}.`);
  }
  refreshBuildButtons();
}

function refreshBuildButtons() {
  const hero = world.player;
  for (const [key, btn] of Object.entries(hud.buildButtons)) {
    btn.classList.toggle('selected', hero.build === key);
    btn.classList.toggle('unaffordable', !canAfford(world, key));
    btn.querySelector('.cost').textContent = recipeCost(RECIPES[key]);
  }
}

const OBJECTIVES = {
  dead: 'You did not survive.',
  nightFire: 'Night: stay in the firelight — wolves fear the flame.',
  nightCold: 'Night! You are freezing — build a campfire (1) now!',
  noFire: 'Gather wood + stone, then build a campfire (1) before dark.',
  hungry: 'You are hungry — eat berries (Q) or gather more.',
  settled: 'Campfire lit. Gather, build walls (2), survive the night.',
};

function objectiveText() {
  if (world.over) return world.player.dead ? OBJECTIVES.dead : '';
  const hasFire = world.structures.some((s) => s.type === 'campfire');
  if (isNight(world)) return hasFire ? OBJECTIVES.nightFire : OBJECTIVES.nightCold;
  if (!hasFire) return OBJECTIVES.noFire;
  if (world.player.hunger < 40) return OBJECTIVES.hungry;
  return OBJECTIVES.settled;
}

function escapeHtml(text) {
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
  return text.replace(/[&<>"]/g, (c) => entities[c]);
}

function refreshHud() {
  const hero = world.player;
  const bars = [
    ['health', hero.health],
    ['hunger', hero.hunger],
    ['warmth', hero.warmth],
  ];
  for (const [name, value] of bars) {
    hud[name].style.width = `${value}%`;
    hud[`${name}Text`].textContent = `${Math.ceil(value)}`;
    hud[name].classList.toggle('low', value < 30);
  }
  hud.clock.textContent = clockLabel(world);
  const night = isNight(world);
  hud.dayNight.textContent = night ? '🌙 Night' : '☀️ Day';
  hud.dayNight.classList.toggle('night', night);
  for (const [item, el] of Object.entries(hud.inv)) {
    el.textContent = String(hero.inventory[item] || 0);
  }
  hud.messages.innerHTML = world.messages
    .map((m) => `<div>${escapeHtml(m.text)}</div>`)
    .join('');
  hud.objective.textContent = objectiveText();
  refreshBuildButtons();
}

for (const [key, btn] of Object.entries(hud.buildButtons)) {
  btn.addEventListener('click', () => selectBuild(key));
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

function toggleMute() {
  world.muted = !world.muted;
  setMuted(world.muted);
  btnMute.textContent = world.muted ? '🔇 Muted (M)' : '🔊 Sound (M)';
}

function showGameOver() {
  const nights = world.day - 1;
  const bits = [
    `Survived ${nights} night${nights === 1 ? '' : 's'}`,
    `${world.stats.gathered} gathered`,
    `${world.stats.built} built`,
    `${world.stats.wolvesDrivenOff} wolves driven off`,
  ];
  overStats.textContent = bits.join(' · ');
  overOverlay.classList.remove('hidden');
  sfx.gameOver();
}

btnBegin.addEventListener('click', beginGame);
btnAgain.addEventListener('click', () => window.location.reload());
btnMute.addEventListener('click', () => toggleMute());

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
  if (action === 'eat' && eat(world, arg)) sfx.eat();
};

input.onClick = (wx, wy) => {
  unlockAudio();
  if (!started && !shotMode) {
    beginGame();
    return;
  }
  const hero = world.player;
  if (hero.dead || world.over || world.paused) return;
  hero.facing = wx >= hero.x ? 1 : -1;
  if (hero.build) {
    const placed = buildAt(world, hero.build, wx, wy);
    if (placed) {
      sfx.build();
      if (!canAfford(world, hero.build)) hero.build = null;
    } else {
      sfx.click();
      say('Cannot build there — too close to something.');
    }
    refreshBuildButtons();
    return;
  }
  // The axe goes first: a wolf near the click takes the hit.
  if (axeAttack(world, wx, wy) > 0) {
    sfx.chop();
    return;
  }
  const result = gatherAt(world, wx, wy);
  if (result === 'gathered') sfx.gather();
  else if (result === 'hit') sfx.chop();
};

// ---- Movement + collision ----
/** Push (nx, ny) out of a circle of `min` around (cx, cy), if inside. */
function pushOutOfCircle(nx, ny, cx, cy, min) {
  const d = Math.hypot(cx - nx, cy - ny);
  if (d >= min || d === 0) return [nx, ny];
  return [cx + ((nx - cx) / d) * min, cy + ((ny - cy) / d) * min];
}

function stepPlayer(dt) {
  const hero = world.player;
  if (hero.dead || world.over || world.paused) return;
  const mv = moveVector(input);
  hero.vx = mv.x * PLAYER.speed;
  hero.vy = mv.y * PLAYER.speed;
  if (mv.x !== 0) hero.facing = mv.x > 0 ? 1 : -1;
  const clampX = (v) => Math.max(24, Math.min(WORLD.width - 24, v));
  const clampY = (v) => Math.max(24, Math.min(WORLD.height - 24, v));
  let nx = clampX(hero.x + hero.vx * dt);
  let ny = clampY(hero.y + hero.vy * dt);
  // Resources and structures are solid: slide around them.
  const body = 22 + PLAYER.radius * 0.6;
  for (const r of world.resources) {
    [nx, ny] = pushOutOfCircle(nx, ny, r.x, r.y, body);
  }
  for (const s of world.structures) {
    if (s.type === 'wall') {
      // A wall is a fence line: slide along it, never through it.
      if (nx > s.x - 34 && nx < s.x + 34 && Math.abs(ny - s.y) < 16) ny = hero.y;
      continue;
    }
    [nx, ny] = pushOutOfCircle(nx, ny, s.x, s.y, 26 + PLAYER.radius * 0.6);
  }
  if (wallBlocks(world, hero.x, hero.y, nx, ny)) {
    nx = hero.x;
    ny = hero.y;
  }
  hero.x = nx;
  hero.y = ny;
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
      say('Night falls. Stay near the fire.');
    }
    if (transition === 'dawn') {
      sfx.dawn();
      say(`Dawn of Day ${world.day}. You survived the night!`);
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
  say('Day 1 — gather wood and stone before dark.');
  refreshHud();
  requestAnimationFrame(frame);
}

// Exposed for play-testing from the console / automation.
window.__embervale = { world, input, renderer };
