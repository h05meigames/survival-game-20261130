// Screenshot scenes for EMBERVALE, rewritten in the post-open session.
// Each scene stages a genuine world state — one a player could reach
// by playing — and the page then renders it once, so every screenshot
// is a real render of the game's own code, not a mock-up.
// ?shot=day | build | night | wolves
import { DAY_SECONDS, WORLD } from './config.js';
import { isNight } from './world.js';

function addResource(world, kind, dx, dy, hitsLeft) {
  const p = world.player;
  const resource = {
    kind,
    x: p.x + dx,
    y: p.y + dy,
    hits: hitsLeft === undefined ? 3 : hitsLeft,
    maxHits: 3,
    wobble: 0,
    variant: 1,
  };
  world.resources.push(resource);
  return resource;
}

function addStructure(world, type, dx, dy) {
  const p = world.player;
  const built = { type, x: p.x + dx, y: p.y + dy, lit: type === 'campfire', born: world.time };
  world.structures.push(built);
  return built;
}

function addWolf(world, dx, dy, healthLeft) {
  const p = world.player;
  const wolf = {
    x: p.x + dx,
    y: p.y + dy,
    health: healthLeft === undefined ? 3 : healthLeft,
    cooldown: 0,
    state: 'chase',
    growl: 0.4,
    phase: 0.8,
  };
  world.wolves.push(wolf);
  return wolf;
}

function freshScene(world, day, time) {
  world.day = day;
  world.time = time;
  world.wolves = [];
  world.structures = [];
  world.floaters = [];
  world.messages = [];
  const p = world.player;
  p.x = WORLD.width / 2;
  p.y = WORLD.height / 2;
  p.dead = false;
  p.build = null;
  p.swing = 0;
  p.hurt = 0;
  world.over = false;
  world.raining = false;
  return p;
}

function setMessage(world, lines) {
  world.messages = lines.map(([text, at]) => ({ text, at, day: world.day }));
}

/** Stage the named scene. Returns the mouse position (world coords)
 *  for the build ghost when the scene shows one, else nothing. */
export function stageShot(name, world) {
  const p = freshScene(world, 1, 20);
  if (name === 'build') {
    // Late afternoon: campfire, walls and shelter up, one more wall
    // about to be placed — the ghost shows where it would land.
    world.time = 56;
    p.health = 94;
    p.hunger = 71;
    p.warmth = 100;
    p.inventory = { wood: 9, stone: 5, berry: 4, fiber: 6, meat: 0 };
    addStructure(world, 'campfire', -70, 60);
    addStructure(world, 'wall', 60, -50);
    addStructure(world, 'wall', 130, -50);
    addStructure(world, 'shelter', 150, 90);
    addResource(world, 'tree', -190, -110, 2);
    addResource(world, 'tree', -230, 40, 3);
    addResource(world, 'bush', 220, -120, 2);
    addResource(world, 'rock', -160, 170, 3);
    addResource(world, 'grass', 190, 170, 1);
    p.build = 'wall';
    setMessage(world, [
      ['Built a Palisade Wall!', 56],
      ['Built a Campfire!', 55],
    ]);
    return { mouse: { x: p.x + 96, y: p.y + 18 } };
  }
  if (name === 'night') {
    // Deep night: the fire holds three wolves at the edge of its light.
    world.time = DAY_SECONDS + 14;
    p.health = 88;
    p.hunger = 58;
    p.warmth = 92;
    p.inventory = { wood: 4, stone: 2, berry: 5, fiber: 2, meat: 1 };
    addStructure(world, 'campfire', -40, 50);
    addStructure(world, 'wall', 120, -70);
    addStructure(world, 'shelter', 170, 110);
    addWolf(world, -190, -140, 3);
    addWolf(world, 230, -90, 3);
    addWolf(world, 190, 190, 2);
    addResource(world, 'tree', -260, 60, 3);
    addResource(world, 'tree', 280, 40, 3);
    addResource(world, 'bush', -200, 190, 2);
    setMessage(world, [
      ['Howls in the dark — 3 wolves are hunting!', world.time],
      ['Night falls. Stay near the fire.', world.time],
    ]);
    return { mouse: null };
  }
  if (name === 'wolves') {
    // Darkest hour, no fire yet: a wolf lunges and the axe is mid-swing.
    world.time = DAY_SECONDS + 26;
    p.health = 62;
    p.hunger = 41;
    p.warmth = 38;
    p.inventory = { wood: 7, stone: 4, berry: 1, fiber: 3, meat: 0 };
    p.swing = 0.2;
    p.hurt = 0.3;
    addWolf(world, 62, -18, 2);
    addWolf(world, -150, 120, 3);
    addWolf(world, 210, 140, 3);
    addResource(world, 'tree', -240, -120, 3);
    addResource(world, 'tree', 260, -60, 3);
    addResource(world, 'rock', -190, -170, 3);
    addResource(world, 'bush', 180, -180, 2);
    world.floaters = [
      { x: p.x + 62, y: p.y - 44, text: 'WHACK!', color: '#ffd27a', life: 1 },
      { x: p.x, y: p.y - 30, text: '-9 HP', color: '#ff7a6b', life: 1 },
    ];
    setMessage(world, [
      ['A wolf bit you!', world.time],
      ['You are freezing — build a campfire!', world.time],
    ]);
    return { mouse: null };
  }
  // 'day' (default): a bright morning, axe mid-chop on a pine.
  world.time = 20;
  p.health = 100;
  p.hunger = 82;
  p.warmth = 100;
  p.inventory = { wood: 6, stone: 4, berry: 3, fiber: 2, meat: 0 };
  p.swing = 0.18;
  const pine = addResource(world, 'tree', 72, -30, 1);
  pine.wobble = 0.4;
  addResource(world, 'tree', -180, -120, 3);
  addResource(world, 'tree', -220, 80, 3);
  addResource(world, 'tree', 200, -140, 3);
  addResource(world, 'bush', 170, 90, 2);
  addResource(world, 'rock', -140, 150, 3);
  addResource(world, 'grass', 120, 170, 1);
  addResource(world, 'grass', -90, -170, 1);
  setMessage(world, [
    ['Gathered Pine.', 20],
    ['Day 1 — gather wood and stone before dark.', 20],
  ]);
  world.floaters = [{ x: p.x + 72, y: p.y - 60, text: '+2 Wood', color: '#ffe9a8', life: 1 }];
  return { mouse: null };
}

export { isNight };
