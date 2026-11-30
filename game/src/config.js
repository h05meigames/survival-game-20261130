// EMBERVALE — tuning constants. One place for every number the
// survival rules use, so balancing is a single-file change.
export const WORLD = { width: 2400, height: 1600 };
export const VIEW = { width: 1280, height: 720 };

// A full day is DAY_SECONDS of daylight then NIGHT_SECONDS of dark.
// Night is when the cold bites and the wolves come out.
export const DAY_SECONDS = 75;
export const NIGHT_SECONDS = 45;
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;

export const PLAYER = {
  radius: 16,
  speed: 210,
  chopRange: 96,
  attackRange: 88,
  axeDamage: 1,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  // Hunger drains slowly in the day, faster while running from wolves.
  hungerPerSecond: 0.55,
  starvePerSecond: 2.5,
  // Warmth drains at night away from a campfire; a lit fire refills it.
  // Night 1 tuning (post-open revision): the first night used to freeze a
  // player who had not yet built a fire before they could reach one, so
  // the chill is gentler and a lit fire warms a wider ring.
  chillPerSecond: 3.2,
  freezePerSecond: 2.0,
  warmPerSecond: 18,
  healNearFirePerSecond: 1.2,
};

export const WOLF = {
  radius: 15,
  speed: 165,
  stalkSpeed: 90,
  damage: 9,
  attackCooldown: 1.1,
  maxHealth: 3,
  // Wolves will not step inside a campfire's light.
  fireFearRadius: 170,
  // How many wolves may hunt on a given night (night 1, 2, 3+).
  packForNight: (night) => Math.min(2 + night, 6),
};

export const CAMPFIRE = { lightRadius: 190, warmRadius: 235, burnSeconds: Infinity };
export const SHELTER = { healPerSecond: 2.5, warmRadius: 120 };

// What each build costs, in inventory items.
export const RECIPES = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1', hint: 'light + warmth' },
  wall: { wood: 4, label: 'Palisade Wall', key: '2', hint: 'blocks wolves' },
  shelter: { wood: 8, fiber: 4, label: 'Lean-to Shelter', key: '3', hint: 'heals + warms' },
};

export const GATHER = {
  tree: { hits: 3, yield: { wood: 2 }, label: 'Pine' },
  rock: { hits: 3, yield: { stone: 2 }, label: 'Boulder' },
  bush: { hits: 2, yield: { berry: 3 }, label: 'Berry Bush' },
  grass: { hits: 1, yield: { fiber: 2 }, label: 'Dry Grass' },
};

export const FOOD = {
  // Post-open revision 2 (same session, later message): berries are a
  // little more filling (16 -> 18) so a day of foraging sustains the
  // first night without forcing a wolf kill for food.
  berry: { hunger: 18, health: 2, label: 'Berries' },
  meat: { hunger: 34, health: 4, label: 'Wolf Meat' },
};

export const START = {
  health: 100,
  hunger: 82,
  warmth: 100,
  inventory: { wood: 0, stone: 0, berry: 2, fiber: 0, meat: 0 },
};
