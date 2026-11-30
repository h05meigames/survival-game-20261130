// Grey wolves of Embervale: they hunt at night, circle the campfire's
// light, and are driven off by an axe or a wall. They never spawn in
// daylight, and they never step inside a lit fire's glow.
import { CAMPFIRE, PLAYER, WOLF, WORLD } from './config.js';
import { addFloater, addMessage, isNight, nearFire, wallBlocks } from './world.js';
import { makeRng } from './random.js';

let rng = makeRng(20261130);

/** Spawn the night's pack at the world edge, out of sight of the player. */
export function spawnPack(world) {
  const count = WOLF.packForNight(world.night + 1);
  const p = world.player;
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const dist = 620 + rng() * 260;
    let x = p.x + Math.cos(angle) * dist;
    let y = p.y + Math.sin(angle) * dist;
    x = Math.max(40, Math.min(WORLD.width - 40, x));
    y = Math.max(40, Math.min(WORLD.height - 40, y));
    world.wolves.push({
      x, y,
      health: WOLF.maxHealth,
      cooldown: 0,
      state: 'stalk', // stalk -> chase -> attack -> flee
      growl: 0,
      phase: rng() * Math.PI * 2,
    });
  }
  addMessage(world, `Howls in the dark — ${count} wolves are hunting!`);
}

/** One wolf's step: stalk, chase, bite, or flee from firelight. */
export function stepWolf(world, wolf, dt) {
  const p = world.player;
  wolf.cooldown = Math.max(0, wolf.cooldown - dt);
  wolf.growl = Math.max(0, wolf.growl - dt);
  const dx = p.x - wolf.x;
  const dy = p.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  const fire = nearFire(world, wolf.x, wolf.y);
  const fireDist = nearestFireDist(world, wolf.x, wolf.y);

  if (wolf.health <= 0) return;
  if (p.dead) {
    wolf.state = 'wander';
  } else if (fireDist < WOLF.fireFearRadius) {
    wolf.state = 'flee';
  } else if (dist < 260 || wolf.state === 'chase') {
    wolf.state = 'chase';
  } else {
    wolf.state = 'stalk';
  }

  let speed = 0;
  let tx = wolf.x;
  let ty = wolf.y;
  if (wolf.state === 'chase') {
    speed = WOLF.speed;
    tx = p.x;
    ty = p.y;
  } else if (wolf.state === 'stalk') {
    speed = WOLF.stalkSpeed;
    // Circle the player at a wary distance.
    const orbit = 300;
    tx = p.x + Math.cos(wolf.phase) * orbit;
    ty = p.y + Math.sin(wolf.phase) * orbit;
    wolf.phase += dt * 0.5;
  } else if (wolf.state === 'flee') {
    speed = WOLF.speed * 1.1;
    // Run away from the nearest fire.
    const f = nearestFire(world, wolf.x, wolf.y);
    const fx = f ? f.x : p.x;
    const fy = f ? f.y : p.y;
    tx = wolf.x + (wolf.x - fx);
    ty = wolf.y + (wolf.y - fy);
  } else {
    speed = WOLF.stalkSpeed * 0.5;
    tx = wolf.x + Math.cos(wolf.phase) * 40;
    ty = wolf.y + Math.sin(wolf.phase) * 40;
    wolf.phase += dt * 0.3;
  }

  const mx = tx - wolf.x;
  const my = ty - wolf.y;
  const m = Math.hypot(mx, my) || 1;
  const nx = wolf.x + (mx / m) * speed * dt;
  const ny = wolf.y + (my / m) * speed * dt;
  if (!wallBlocks(world, wolf.x, wolf.y, nx, ny)) {
    wolf.x = Math.max(20, Math.min(WORLD.width - 20, nx));
    wolf.y = Math.max(20, Math.min(WORLD.height - 20, ny));
  }

  // Bite when close enough.
  if (!p.dead && dist < PLAYER.radius + WOLF.radius + 6 && wolf.cooldown <= 0) {
    wolf.cooldown = WOLF.attackCooldown;
    wolf.growl = 0.6;
    p.health = Math.max(0, p.health - WOLF.damage);
    p.hurt = 0.5;
    addFloater(world, p.x, p.y - 30, `-${WOLF.damage} HP`, '#ff7a6b');
    addMessage(world, 'A wolf bit you!');
    if (p.health <= 0) {
      p.dead = true;
      world.over = true;
      addMessage(world, `The wolves got you on Day ${world.day}.`);
    }
  }
}

/** Step every wolf; spawn the pack at dusk. Returns 'spawned' on a new pack. */
export function stepWolves(world, dt, dusk) {
  if (dusk) spawnPack(world);
  for (const wolf of world.wolves) stepWolf(world, wolf, dt);
  // Remove the dead (they drop meat) and any that fled far away.
  const before = world.wolves.length;
  world.wolves = world.wolves.filter((wolf) => {
    if (wolf.health > 0) return true;
    world.player.inventory.meat = (world.player.inventory.meat || 0) + 1;
    addFloater(world, wolf.x, wolf.y - 20, '+1 meat', '#e8b48a');
    addMessage(world, 'Wolf driven off — it dropped meat.');
    world.stats.wolvesDrivenOff += 1;
    return false;
  });
  if (!isNight(world) && world.wolves.length > 0 && before > 0) {
    // Dawn: survivors melt back into the pines.
    world.wolves = [];
    addMessage(world, 'Dawn breaks. The wolves are gone.');
  }
}

/** The player's axe swing: hurt wolves in range. Returns hits landed. */
export function axeAttack(world, wx, wy) {
  const p = world.player;
  if (p.dead || world.over) return 0;
  p.swing = 0.28;
  let hits = 0;
  for (const wolf of world.wolves) {
    if (Math.hypot(wolf.x - wx, wolf.y - wy) < PLAYER.attackRange + WOLF.radius) {
      wolf.health -= PLAYER.axeDamage;
      wolf.growl = 0.5;
      hits += 1;
      addFloater(world, wolf.x, wolf.y - 24, 'WHACK!', '#ffd27a');
      // A hurt wolf backs off a little.
      const dx = wolf.x - p.x;
      const dy = wolf.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      wolf.x += (dx / d) * 26;
      wolf.y += (dy / d) * 26;
    }
  }
  return hits;
}

function nearestFire(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const s of world.structures) {
    if (s.type !== 'campfire') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

function nearestFireDist(world, x, y) {
  const f = nearestFire(world, x, y);
  return f ? Math.hypot(f.x - x, f.y - y) : Infinity;
}
