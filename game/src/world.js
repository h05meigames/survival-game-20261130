// EMBERVALE world, rewritten in the post-open session.
// The clearing, its gatherable resources, what the player builds, and
// the day/night clock with hunger, warmth and health. No rendering
// here — render.js draws whatever state this file holds.
import {
  CAMPFIRE, CYCLE_SECONDS, DAY_SECONDS, FOOD, GATHER, NIGHT_SECONDS, PLAYER,
  RECIPES, SHELTER, START, WOLF, WORLD,
} from './config.js';
import { int, makeRng, pick } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';

const KINDS_IN_ORDER = [KIND_TREE, KIND_ROCK, KIND_BUSH, KIND_GRASS];

/** A fresh world for `seed`: the clearing, the player, and the day. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    time: 6, // seconds into the cycle; daylight runs 0..DAY_SECONDS
    day: 1,
    night: 0,
    over: false,
    won: false,
    paused: false,
    muted: false,
    raining: false,
    rainTimer: 18 + rng() * 20,
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2,
      vx: 0,
      vy: 0,
      facing: 1,
      health: START.health,
      hunger: START.hunger,
      warmth: START.warmth,
      swing: 0,
      hurt: 0,
      inventory: { ...START.inventory },
      build: null,
      dead: false,
    },
    resources: [],
    structures: [],
    wolves: [],
    floaters: [],
    messages: [],
    stats: { gathered: 0, built: 0, wolvesDrivenOff: 0, eaten: 0 },
  };
  plantResources(world, rng);
  return world;
}

function plantResources(world, rng) {
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const counts = { [KIND_TREE]: 46, [KIND_ROCK]: 22, [KIND_BUSH]: 20, [KIND_GRASS]: 30 };
  for (const kind of KINDS_IN_ORDER) {
    for (let i = 0; i < counts[kind]; i += 1) {
      let x = 0;
      let y = 0;
      // The spawn clearing stays open so the player can see and move.
      do {
        x = 60 + rng() * (WORLD.width - 120);
        y = 60 + rng() * (WORLD.height - 120);
      } while (Math.hypot(x - cx, y - cy) < 190);
      world.resources.push({
        kind,
        x,
        y,
        hits: GATHER[kind].hits,
        maxHits: GATHER[kind].hits,
        wobble: rng() * Math.PI * 2,
        variant: int(rng, 0, 2),
      });
    }
  }
}

/** 0..1 through the cycle; below DAY_SECONDS/CYCLE_SECONDS is daylight. */
export function cycleFraction(world) {
  return world.time / CYCLE_SECONDS;
}

export function isNight(world) {
  return world.time >= DAY_SECONDS;
}

/** 0 in full daylight, 1 in deep night: how dark the world is drawn. */
export function darkness(world) {
  const t = world.time;
  if (t < DAY_SECONDS - 8) return 0;
  if (t < DAY_SECONDS) return ((t - (DAY_SECONDS - 8)) / 8) * 0.55;
  if (t < DAY_SECONDS + 8) return 0.55 + ((t - DAY_SECONDS) / 8) * 0.45;
  if (t < CYCLE_SECONDS - 8) return 1;
  return 1 - ((t - (CYCLE_SECONDS - 8)) / 8);
}

export function clockLabel(world) {
  const hour = isNight(world)
    ? 20 + Math.floor(((world.time - DAY_SECONDS) / NIGHT_SECONDS) * 10)
    : 6 + Math.floor((world.time / DAY_SECONDS) * 14);
  const shown = hour >= 24 ? hour - 24 : hour;
  return `Day ${world.day} · ${String(shown).padStart(2, '0')}:00 ${isNight(world) ? 'Night' : 'Day'}`;
}

/** The nearest structure of `type` to (x, y) inside `radius`, or null. */
export function nearestStructure(world, type, x, y, radius) {
  let best = null;
  let bestDist = radius;
  for (const s of world.structures) {
    if (s.type !== type) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

export function nearFire(world, x, y) {
  return nearestStructure(world, 'campfire', x, y, CAMPFIRE.warmRadius) !== null;
}

export function nearShelter(world, x, y) {
  return nearestStructure(world, 'shelter', x, y, SHELTER.warmRadius) !== null;
}

export function addMessage(world, text) {
  world.messages.unshift({ text, at: world.time, day: world.day });
  if (world.messages.length > 4) world.messages.pop();
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#ffe9a8', life: 1.2 });
}

function grantYield(world, kind) {
  const p = world.player;
  for (const [item, amount] of Object.entries(GATHER[kind].yield)) {
    p.inventory[item] = (p.inventory[item] || 0) + amount;
    addFloater(world, p.x, p.y - 30, `+${amount} ${item}`, '#ffe9a8');
  }
  world.stats.gathered += 1;
}

/** Chop or gather the resource under the axe. Returns 'gathered',
 *  'hit', or false when nothing is in reach. */
export function gatherAt(world, wx, wy) {
  const p = world.player;
  if (p.dead || world.over) return false;
  let best = null;
  let bestDist = PLAYER.chopRange;
  for (const r of world.resources) {
    const d = Math.hypot(r.x - wx, r.y - wy);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  if (!best) return false;
  p.swing = 0.28;
  best.hits -= 1;
  best.wobble += 0.5;
  if (best.hits > 0) return 'hit';
  grantYield(world, best.kind);
  world.resources.splice(world.resources.indexOf(best), 1);
  addMessage(world, `Gathered ${GATHER[best.kind].label}.`);
  return 'gathered';
}

/** Does the player hold every item a recipe asks for? */
export function canAfford(world, recipeKey) {
  const recipe = RECIPES[recipeKey];
  const inv = world.player.inventory;
  return Object.entries(recipe).every(([item, cost]) =>
    item === 'label' || item === 'key' || item === 'hint' || (inv[item] || 0) >= cost);
}

function spendRecipe(world, recipeKey) {
  const recipe = RECIPES[recipeKey];
  const inv = world.player.inventory;
  for (const [item, cost] of Object.entries(recipe)) {
    if (item === 'label' || item === 'key' || item === 'hint') continue;
    inv[item] -= cost;
  }
}

/** Pay the recipe and place the structure at (x, y), or null when the
 *  spot is out of bounds, too close to something, or unaffordable. */
export function buildAt(world, recipeKey, x, y) {
  const recipe = RECIPES[recipeKey];
  if (!recipe || !canAfford(world, recipeKey)) return null;
  if (x < 50 || y < 50 || x > WORLD.width - 50 || y > WORLD.height - 50) return null;
  for (const s of world.structures) {
    if (Math.hypot(s.x - x, s.y - y) < 64) return null;
  }
  for (const r of world.resources) {
    if (Math.hypot(r.x - x, r.y - y) < 44) return null;
  }
  spendRecipe(world, recipeKey);
  const structure = { type: recipeKey, x, y, lit: recipeKey === 'campfire', born: world.time };
  world.structures.push(structure);
  world.stats.built += 1;
  addMessage(world, `Built a ${recipe.label}!`);
  addFloater(world, x, y - 34, recipe.label, '#9fe8a8');
  return structure;
}

/** Eat one `item` (berry or meat). Returns true when something was eaten. */
export function eat(world, item) {
  const p = world.player;
  const food = FOOD[item];
  if (!food || (p.inventory[item] || 0) <= 0 || p.dead) return false;
  p.inventory[item] -= 1;
  p.hunger = Math.min(PLAYER.maxHunger, p.hunger + food.hunger);
  p.health = Math.min(PLAYER.maxHealth, p.health + food.health);
  world.stats.eaten += 1;
  addMessage(world, `Ate ${food.label} (+${food.hunger} hunger).`);
  addFloater(world, p.x, p.y - 30, `+${food.hunger} hunger`, '#a8e6a1');
  return true;
}

function linesCross(x1, y1, x2, y2, x3, y3, x4, y4) {
  const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
  if (d === 0) return false;
  const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d;
  const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/** True when the step (x, y) -> (nx, ny) would cross a palisade wall.
 *  Walls are short horizontal fences: a 64-wide, 10-tall bar. */
export function wallBlocks(world, x, y, nx, ny) {
  for (const s of world.structures) {
    if (s.type !== 'wall') continue;
    const left = s.x - 32;
    const right = s.x + 32;
    const top = s.y - 5;
    const bottom = s.y + 5;
    if (linesCross(x, y, nx, ny, left, top, right, top) ||
        linesCross(x, y, nx, ny, left, bottom, right, bottom)) return true;
  }
  return false;
}

/** Hunger, warmth and health, one step at a time. */
export function stepNeeds(world, dt) {
  const p = world.player;
  if (p.dead || world.over) return;
  const night = isNight(world);
  p.hunger = Math.max(0, p.hunger - PLAYER.hungerPerSecond * dt);
  if (p.hunger <= 0) p.health -= PLAYER.starvePerSecond * dt;
  const fire = nearFire(world, p.x, p.y);
  const shelter = nearShelter(world, p.x, p.y);
  if (night && !fire && !shelter) {
    p.warmth = Math.max(0, p.warmth - PLAYER.chillPerSecond * dt);
  } else if (fire || shelter) {
    p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + PLAYER.warmPerSecond * dt);
  }
  if (p.warmth <= 0) p.health -= PLAYER.freezePerSecond * dt;
  if (fire) p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.healNearFirePerSecond * dt);
  if (shelter) p.health = Math.min(PLAYER.maxHealth, p.health + SHELTER.healPerSecond * dt);
  if (p.health <= 0) {
    p.health = 0;
    p.dead = true;
    world.over = true;
    addMessage(world, `You did not survive Day ${world.day}.`);
  }
  // The weather drifts on its own schedule, rain or clear.
  world.rainTimer -= dt;
  if (world.rainTimer <= 0) {
    world.raining = !world.raining;
    world.rainTimer = world.raining ? 12 + Math.random() * 14 : 20 + Math.random() * 30;
  }
}

/** Advance the day/night clock; 'dawn' | 'dusk' | null on a transition. */
export function stepClock(world, dt) {
  const wasNight = isNight(world);
  world.time += dt;
  if (world.time >= CYCLE_SECONDS) {
    world.time -= CYCLE_SECONDS;
    world.day += 1;
    if (wasNight) world.night += 1;
    return 'dawn';
  }
  if (!wasNight && isNight(world)) return 'dusk';
  return null;
}

/** Floaters rise and fade; swing, hurt and wobble timers decay. */
export function stepFx(world, dt) {
  const p = world.player;
  p.swing = Math.max(0, p.swing - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  for (const f of world.floaters) {
    f.life -= dt;
    f.y -= 26 * dt;
  }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  for (const r of world.resources) r.wobble *= Math.pow(0.02, dt);
}
