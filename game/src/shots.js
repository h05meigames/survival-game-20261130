// Screenshot scenes for EMBERVALE. Each one stages a real world state —
// the same state a player could reach — then the page renders it once,
// so every screenshot is a genuine render of the game's own code.
// ?shot=day | build | night | wolves
import { DAY_SECONDS, WORLD } from './config.js';
import { isNight } from './world.js';

function placeResource(world, kind, dx, dy, hits) {
  const p = world.player;
  const resource = {
    kind,
    x: p.x + dx,
    y: p.y + dy,
    hits: hits ?? 3,
    maxHits: 3,
    wobble: 0,
    variant: 1,
  };
  world.resources.push(resource);
  return resource;
}

function placeStructure(world, type, dx, dy) {
  const p = world.player;
  const s = { type, x: p.x + dx, y: p.y + dy, lit: type === 'campfire', born: world.time };
  world.structures.push(s);
  return s;
}

function placeWolf(world, dx, dy, health) {
  const p = world.player;
  const wolf = {
    x: p.x + dx,
    y: p.y + dy,
    health: health ?? 3,
    cooldown: 0,
    state: 'chase',
    growl: 0.4,
    phase: 0.8,
  };
  world.wolves.push(wolf);
  return wolf;
}

function baseScene(world, day, time) {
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

/**
 * Stage the named scene and return the screen to show plus a mouse
 * position (world coords) for the build ghost, when the scene has one.
 */
export function stageShot(name, world) {
  const p = baseScene(world, 1, 20);
  if (name === 'build') {
    world.time = 56; // late afternoon: long shadows, sun still up
    p.health = 94;
    p.hunger = 71;
    p.warmth = 100;
    p.inventory = { wood: 9, stone: 5, berry: 4, fiber: 6, meat: 0 };
    placeStructure(world, 'campfire', -70, 60);
    placeStructure(world, 'wall', 60, -50);
    placeStructure(world, 'wall', 130, -50);
    placeStructure(world, 'shelter', 150, 90);
    placeResource(world, 'tree', -190, -110, 2);
    placeResource(world, 'tree', -230, 40, 3);
    placeResource(world, 'bush', 220, -120, 2);
    placeResource(world, 'rock', -160, 170, 3);
    placeResource(world, 'grass', 190, 170, 1);
    p.build = 'wall';
    world.messages = [
      { text: 'Built a Palisade Wall!', at: 56, day: 1 },
      { text: 'Built a Campfire!', at: 55, day: 1 },
    ];
    return { mouse: { x: p.x + 96, y: p.y + 18 } };
  }
  if (name === 'night') {
    world.time = DAY_SECONDS + 14; // deep night
    p.health = 88;
    p.hunger = 58;
    p.warmth = 92;
    p.inventory = { wood: 4, stone: 2, berry: 5, fiber: 2, meat: 1 };
    placeStructure(world, 'campfire', -40, 50);
    placeStructure(world, 'wall', 120, -70);
    placeStructure(world, 'shelter', 170, 110);
    placeWolf(world, -190, -140, 3);
    placeWolf(world, 230, -90, 3);
    placeWolf(world, 190, 190, 2);
    placeResource(world, 'tree', -260, 60, 3);
    placeResource(world, 'tree', 280, 40, 3);
    placeResource(world, 'bush', -200, 190, 2);
    world.messages = [
      { text: 'Howls in the dark — 3 wolves are hunting!', at: world.time, day: 1 },
      { text: 'Night falls. Stay near the fire.', at: world.time, day: 1 },
    ];
    return { mouse: null };
  }
  if (name === 'wolves') {
    world.time = DAY_SECONDS + 26; // darkest hour, no fire lit yet
    p.health = 62;
    p.hunger = 41;
    p.warmth = 38;
    p.inventory = { wood: 7, stone: 4, berry: 1, fiber: 3, meat: 0 };
    p.swing = 0.2; // mid axe-swing at the nearest wolf
    p.hurt = 0.3;
    placeWolf(world, 62, -18, 2);
    placeWolf(world, -150, 120, 3);
    placeWolf(world, 210, 140, 3);
    placeResource(world, 'tree', -240, -120, 3);
    placeResource(world, 'tree', 260, -60, 3);
    placeResource(world, 'rock', -190, -170, 3);
    placeResource(world, 'bush', 180, -180, 2);
    world.floaters = [
      { x: p.x + 62, y: p.y - 44, text: 'WHACK!', color: '#ffd27a', life: 1 },
      { x: p.x, y: p.y - 30, text: '-9 HP', color: '#ff7a6b', life: 1 },
    ];
    world.messages = [
      { text: 'A wolf bit you!', at: world.time, day: 1 },
      { text: 'You are freezing — build a campfire!', at: world.time, day: 1 },
    ];
    return { mouse: null };
  }
  // 'day' (default): a bright morning, axe mid-chop on a pine.
  world.time = 20;
  p.health = 100;
  p.hunger = 82;
  p.warmth = 100;
  p.inventory = { wood: 6, stone: 4, berry: 3, fiber: 2, meat: 0 };
  p.swing = 0.18;
  const tree = placeResource(world, 'tree', 72, -30, 1);
  tree.wobble = 0.4;
  placeResource(world, 'tree', -180, -120, 3);
  placeResource(world, 'tree', -220, 80, 3);
  placeResource(world, 'tree', 200, -140, 3);
  placeResource(world, 'bush', 170, 90, 2);
  placeResource(world, 'rock', -140, 150, 3);
  placeResource(world, 'grass', 120, 170, 1);
  placeResource(world, 'grass', -90, -170, 1);
  world.messages = [
    { text: 'Gathered Pine.', at: 20, day: 1 },
    { text: 'Day 1 — gather wood and stone before dark.', at: 20, day: 1 },
  ];
  world.floaters = [{ x: p.x + 72, y: p.y - 60, text: '+2 Wood', color: '#ffe9a8', life: 1 }];
  return { mouse: null };
}

export { isNight };
