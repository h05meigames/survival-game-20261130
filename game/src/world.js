// EMBERVALE world — second in-session rewrite.
// The clearing, its gatherable resources, what the player builds, and
// the day/night clock with hunger, warmth and health. The numbers live
// in config.js; this file only turns them into a living world. Nothing
// is rendered here — render.js draws whatever state this file holds.
import {
  CAMPFIRE, CYCLE_SECONDS, DAY_SECONDS, FOOD, GATHER, NIGHT_SECONDS, PLAYER,
  RECIPES, SHELTER, START, WOLF, WORLD,
} from './config.js';
import { int, makeRng, pick } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';

const ALL_KINDS = [KIND_TREE, KIND_ROCK, KIND_BUSH, KIND_GRASS];
const CLEARING_RADIUS = 190;

const floorAtZero = (value) => Math.max(0, value);
const capAt = (value, max) => Math.min(max, value);

/** A fresh world for `seed`: the clearing, the player, and day one. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const w = {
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
  scatter(w, rng);
  return w;
}

function scatter(w, rng) {
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  const counts = { [KIND_TREE]: 46, [KIND_ROCK]: 22, [KIND_BUSH]: 20, [KIND_GRASS]: 30 };
  for (const kind of ALL_KINDS) {
    for (let i = 0; i < counts[kind]; i += 1) {
      let x = 0;
      let y = 0;
      // The spawn clearing stays open so the player can see and move.
      do {
        x = 60 + rng() * (WORLD.width - 120);
        y = 60 + rng() * (WORLD.height - 120);
      } while (Math.hypot(x - cx, y - cy) < CLEARING_RADIUS);
      w.resources.push({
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
export function cycleFraction(w) {
  return w.time / CYCLE_SECONDS;
}

export function isNight(w) {
  return w.time >= DAY_SECONDS;
}

/** 0 in full daylight, 1 in deep night: how dark the world is drawn. */
export function darkness(w) {
  const t = w.time;
  const duskStart = DAY_SECONDS - 8;
  const duskEnd = DAY_SECONDS + 8;
  const dawnStart = CYCLE_SECONDS - 8;
  if (t < duskStart) return 0;
  if (t < DAY_SECONDS) return ((t - duskStart) / 8) * 0.55;
  if (t < duskEnd) return 0.55 + ((t - DAY_SECONDS) / 8) * 0.45;
  if (t < dawnStart) return 1;
  return 1 - ((t - dawnStart) / 8);
}

export function clockLabel(w) {
  let hour;
  let part;
  if (isNight(w)) {
    hour = 20 + Math.floor(((w.time - DAY_SECONDS) / NIGHT_SECONDS) * 10);
    part = 'Night';
  } else {
    hour = 6 + Math.floor((w.time / DAY_SECONDS) * 14);
    part = 'Day';
  }
  if (hour >= 24) hour -= 24;
  return `Day ${w.day} · ${String(hour).padStart(2, '0')}:00 ${part}`;
}

/** The nearest structure of `type` to (x, y) inside `radius`, or null. */
export function nearestStructure(w, type, x, y, radius) {
  let best = null;
  let bestDist = radius;
  for (const s of w.structures) {
    if (s.type !== type) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

export function nearFire(w, x, y) {
  return nearestStructure(w, 'campfire', x, y, CAMPFIRE.warmRadius) !== null;
}

export function nearShelter(w, x, y) {
  return nearestStructure(w, 'shelter', x, y, SHELTER.warmRadius) !== null;
}

export function addMessage(w, text) {
  w.messages.unshift({ text, at: w.time, day: w.day });
  if (w.messages.length > 4) w.messages.pop();
}

export function addFloater(w, x, y, text, color) {
  w.floaters.push({ x, y, text, color: color || '#ffe9a8', life: 1.2 });
}

function grantYield(w, kind) {
  const hero = w.player;
  for (const [item, amount] of Object.entries(GATHER[kind].yield)) {
    hero.inventory[item] = (hero.inventory[item] || 0) + amount;
    addFloater(w, hero.x, hero.y - 30, `+${amount} ${item}`, '#ffe9a8');
  }
  w.stats.gathered += 1;
}

/** Chop or gather the resource under the axe. Returns 'gathered',
 *  'hit', or false when nothing is in reach. */
export function gatherAt(w, wx, wy) {
  const hero = w.player;
  if (hero.dead || w.over) return false;
  let best = null;
  let bestDist = PLAYER.chopRange;
  for (const r of w.resources) {
    const d = Math.hypot(r.x - wx, r.y - wy);
    if (d < bestDist) {
      bestDist = d;
      best = r;
    }
  }
  if (!best) return false;
  hero.swing = 0.28;
  best.hits -= 1;
  best.wobble += 0.5;
  if (best.hits > 0) return 'hit';
  grantYield(w, best.kind);
  w.resources.splice(w.resources.indexOf(best), 1);
  addMessage(w, `Gathered ${GATHER[best.kind].label}.`);
  return 'gathered';
}

/** Does the player hold every item a recipe asks for? */
export function canAfford(w, recipeKey) {
  const recipe = RECIPES[recipeKey];
  const inv = w.player.inventory;
  for (const [item, cost] of Object.entries(recipe)) {
    if (item === 'label' || item === 'key' || item === 'hint') continue;
    if ((inv[item] || 0) < cost) return false;
  }
  return true;
}

function payFor(w, recipeKey) {
  const recipe = RECIPES[recipeKey];
  const inv = w.player.inventory;
  for (const [item, cost] of Object.entries(recipe)) {
    if (item === 'label' || item === 'key' || item === 'hint') continue;
    inv[item] -= cost;
  }
}

/** Pay the recipe and place the structure at (x, y), or null when the
 *  spot is out of bounds, too close to something, or unaffordable. */
export function buildAt(w, recipeKey, x, y) {
  const recipe = RECIPES[recipeKey];
  if (!recipe || !canAfford(w, recipeKey)) return null;
  const inside = x >= 50 && y >= 50 && x <= WORLD.width - 50 && y <= WORLD.height - 50;
  if (!inside) return null;
  for (const s of w.structures) {
    if (Math.hypot(s.x - x, s.y - y) < 64) return null;
  }
  for (const r of w.resources) {
    if (Math.hypot(r.x - x, r.y - y) < 44) return null;
  }
  payFor(w, recipeKey);
  const built = { type: recipeKey, x, y, lit: recipeKey === 'campfire', born: w.time };
  w.structures.push(built);
  w.stats.built += 1;
  addMessage(w, `Built a ${recipe.label}!`);
  addFloater(w, x, y - 34, recipe.label, '#9fe8a8');
  return built;
}

/** Eat one `item` (berry or meat). Returns true when something was eaten. */
export function eat(w, item) {
  const hero = w.player;
  const food = FOOD[item];
  if (!food || (hero.inventory[item] || 0) <= 0 || hero.dead) return false;
  hero.inventory[item] -= 1;
  hero.hunger = capAt(hero.hunger + food.hunger, PLAYER.maxHunger);
  hero.health = capAt(hero.health + food.health, PLAYER.maxHealth);
  w.stats.eaten += 1;
  addMessage(w, `Ate ${food.label} (+${food.hunger} hunger).`);
  addFloater(w, hero.x, hero.y - 30, `+${food.hunger} hunger`, '#a8e6a1');
  return true;
}

function segmentsCross(x1, y1, x2, y2, x3, y3, x4, y4) {
  const denom = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
  if (denom === 0) return false;
  const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / denom;
  const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / denom;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/** True when the step (x, y) -> (nx, ny) would cross a palisade wall.
 *  Walls are short horizontal fences: a 64-wide, 10-tall bar. */
export function wallBlocks(w, x, y, nx, ny) {
  for (const s of w.structures) {
    if (s.type !== 'wall') continue;
    const left = s.x - 32;
    const right = s.x + 32;
    const top = s.y - 5;
    const bottom = s.y + 5;
    const crossesTop = segmentsCross(x, y, nx, ny, left, top, right, top);
    const crossesBottom = segmentsCross(x, y, nx, ny, left, bottom, right, bottom);
    if (crossesTop || crossesBottom) return true;
  }
  return false;
}

/** Hunger, warmth and health, one step at a time. */
export function stepNeeds(w, dt) {
  const hero = w.player;
  if (hero.dead || w.over) return;
  const night = isNight(w);
  hero.hunger = floorAtZero(hero.hunger - dt * PLAYER.hungerPerSecond);
  if (hero.hunger <= 0) hero.health -= dt * PLAYER.starvePerSecond;
  const fire = nearFire(w, hero.x, hero.y);
  const shelter = nearShelter(w, hero.x, hero.y);
  if (night && !fire && !shelter) {
    hero.warmth = floorAtZero(hero.warmth - dt * PLAYER.chillPerSecond);
  } else if (fire || shelter) {
    hero.warmth = capAt(hero.warmth + dt * PLAYER.warmPerSecond, PLAYER.maxWarmth);
  }
  if (hero.warmth <= 0) hero.health -= dt * PLAYER.freezePerSecond;
  if (fire) hero.health = capAt(hero.health + dt * PLAYER.healNearFirePerSecond, PLAYER.maxHealth);
  if (shelter) hero.health = capAt(hero.health + dt * SHELTER.healPerSecond, PLAYER.maxHealth);
  if (hero.health <= 0) {
    hero.health = 0;
    hero.dead = true;
    w.over = true;
    addMessage(w, `You did not survive Day ${w.day}.`);
  }
  // The weather drifts on its own schedule, rain or clear.
  w.rainTimer -= dt;
  if (w.rainTimer <= 0) {
    w.raining = !w.raining;
    w.rainTimer = w.raining ? 12 + Math.random() * 14 : 20 + Math.random() * 30;
  }
}

/** Advance the day/night clock; 'dawn' | 'dusk' | null on a transition. */
export function stepClock(w, dt) {
  const wasNight = isNight(w);
  w.time += dt;
  if (w.time >= CYCLE_SECONDS) {
    w.time -= CYCLE_SECONDS;
    w.day += 1;
    if (wasNight) w.night += 1;
    return 'dawn';
  }
  if (!wasNight && isNight(w)) return 'dusk';
  return null;
}

/** Floaters rise and fade; swing, hurt and wobble timers decay. */
export function stepFx(w, dt) {
  const hero = w.player;
  hero.swing = Math.max(0, hero.swing - dt);
  hero.hurt = Math.max(0, hero.hurt - dt);
  for (const f of w.floaters) {
    f.life -= dt;
    f.y -= 26 * dt;
  }
  w.floaters = w.floaters.filter((f) => f.life > 0);
  for (const r of w.resources) r.wobble *= Math.pow(0.02, dt);
}
