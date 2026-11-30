// EMBERVALE — the grey wolves, rewritten in the post-open session.
// They only hunt after dark: they circle the clearing at a wary
// distance, close in once they smell the wanderer, and break off the
// moment they come too close to a lit campfire. An axe swing, or a
// palisade wall in the way, sends them packing — a driven-off wolf
// drops meat.
import { CAMPFIRE, PLAYER, WOLF, WORLD } from './config.js';
import { addFloater, addMessage, isNight, nearFire, wallBlocks } from './world.js';
import { makeRng } from './random.js';

// One private stream for spawn positions, so a night's pack always
// arrives from the same directions for the same seed.
const spawnDice = makeRng(20261130);

function distanceToFire(world, x, y) {
  let closest = Infinity;
  for (const built of world.structures) {
    if (built.type !== 'campfire') continue;
    const d = Math.hypot(built.x - x, built.y - y);
    if (d < closest) closest = d;
  }
  return closest;
}

function closestFire(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const built of world.structures) {
    if (built.type !== 'campfire') continue;
    const d = Math.hypot(built.x - x, built.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = built;
    }
  }
  return best;
}

/** Bring the night's pack in from the dark beyond the clearing. */
export function spawnPack(world) {
  const count = WOLF.packForNight(world.night + 1);
  const p = world.player;
  for (let i = 0; i < count; i += 1) {
    const bearing = spawnDice() * Math.PI * 2;
    const range = 620 + spawnDice() * 260;
    const x = Math.max(40, Math.min(WORLD.width - 40, p.x + Math.cos(bearing) * range));
    const y = Math.max(40, Math.min(WORLD.height - 40, p.y + Math.sin(bearing) * range));
    world.wolves.push({
      x,
      y,
      health: WOLF.maxHealth,
      cooldown: 0,
      state: 'stalk',
      growl: 0,
      phase: spawnDice() * Math.PI * 2,
    });
  }
  addMessage(world, `Howls in the dark — ${count} wolves are hunting!`);
}

/** Decide what one wolf does this step, then move and maybe bite. */
export function stepWolf(world, wolf, dt) {
  const p = world.player;
  wolf.cooldown = Math.max(0, wolf.cooldown - dt);
  wolf.growl = Math.max(0, wolf.growl - dt);
  if (wolf.health <= 0) return;

  const dx = p.x - wolf.x;
  const dy = p.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  const fireDist = distanceToFire(world, wolf.x, wolf.y);

  // Stalk, chase, flee — in that order of fear and hunger.
  if (p.dead) wolf.state = 'wander';
  else if (fireDist < WOLF.fireFearRadius) wolf.state = 'flee';
  else if (dist < 260 || wolf.state === 'chase') wolf.state = 'chase';
  else wolf.state = 'stalk';

  let speed = 0;
  let targetX = wolf.x;
  let targetY = wolf.y;
  if (wolf.state === 'chase') {
    speed = WOLF.speed;
    targetX = p.x;
    targetY = p.y;
  } else if (wolf.state === 'stalk') {
    speed = WOLF.stalkSpeed;
    const orbit = 300;
    targetX = p.x + Math.cos(wolf.phase) * orbit;
    targetY = p.y + Math.sin(wolf.phase) * orbit;
    wolf.phase += dt * 0.5;
  } else if (wolf.state === 'flee') {
    speed = WOLF.speed * 1.1;
    const fire = closestFire(world, wolf.x, wolf.y);
    const fx = fire ? fire.x : p.x;
    const fy = fire ? fire.y : p.y;
    targetX = wolf.x + (wolf.x - fx);
    targetY = wolf.y + (wolf.y - fy);
  } else {
    speed = WOLF.stalkSpeed * 0.5;
    targetX = wolf.x + Math.cos(wolf.phase) * 40;
    targetY = wolf.y + Math.sin(wolf.phase) * 40;
    wolf.phase += dt * 0.3;
  }

  const mx = targetX - wolf.x;
  const my = targetY - wolf.y;
  const m = Math.hypot(mx, my) || 1;
  const nextX = wolf.x + (mx / m) * speed * dt;
  const nextY = wolf.y + (my / m) * speed * dt;
  if (!wallBlocks(world, wolf.x, wolf.y, nextX, nextY)) {
    wolf.x = Math.max(20, Math.min(WORLD.width - 20, nextX));
    wolf.y = Math.max(20, Math.min(WORLD.height - 20, nextY));
  }

  // A bite lands when the wolf closes to axe range of the wanderer.
  const biteRange = PLAYER.radius + WOLF.radius + 6;
  if (!p.dead && dist < biteRange && wolf.cooldown <= 0) {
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

/** Step the whole pack; a new pack arrives at dusk, the dead drop
 *  meat, and dawn sends the survivors back into the pines. */
export function stepWolves(world, dt, dusk) {
  if (dusk) spawnPack(world);
  for (const wolf of world.wolves) stepWolf(world, wolf, dt);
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
    world.wolves = [];
    addMessage(world, 'Dawn breaks. The wolves are gone.');
  }
}

/** The wanderer's axe: every wolf near the click takes a hit and is
 *  knocked back a step. Returns how many wolves were struck. */
export function axeAttack(world, wx, wy) {
  const p = world.player;
  if (p.dead || world.over) return 0;
  p.swing = 0.28;
  let struck = 0;
  const reach = PLAYER.attackRange + WOLF.radius;
  for (const wolf of world.wolves) {
    if (Math.hypot(wolf.x - wx, wolf.y - wy) >= reach) continue;
    wolf.health -= PLAYER.axeDamage;
    wolf.growl = 0.5;
    struck += 1;
    addFloater(world, wolf.x, wolf.y - 24, 'WHACK!', '#ffd27a');
    // A hurt wolf gives ground: shove it away from the wanderer.
    const dx = wolf.x - p.x;
    const dy = wolf.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    wolf.x += (dx / d) * 26;
    wolf.y += (dy / d) * 26;
  }
  return struck;
}
