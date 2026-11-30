// EMBERVALE — every number the survival rules use, in one place.
// Balance lives here and nowhere else: change a value below and the
// whole game retunes, from how fast hunger bites to how many wolves
// come out on the third night.
export const WORLD = { width: 2400, height: 1600 };
export const VIEW = { width: 1280, height: 720 };

// One cycle is DAY_SECONDS of daylight and then NIGHT_SECONDS of dark.
// The dark is when the cold bites and the wolves come out to hunt.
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
  // First-night tuning: the chill is gentle (3.2, not 4.0) so a player
  // who has not built a fire yet can still reach one before freezing.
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

// A lit campfire warms a wide ring (235, not 210): the fire is the one
// safe place on the first night, and it should feel like it.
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

// Berries are a little more filling (18, not 16) so a day spent
// foraging sustains the first night without forcing a wolf kill.
export const FOOD = {
  berry: { hunger: 18, health: 2, label: 'Berries' },
  meat: { hunger: 34, health: 4, label: 'Wolf Meat' },
};

export const START = {
  health: 100,
  hunger: 82,
  warmth: 100,
  inventory: { wood: 0, stone: 0, berry: 2, fiber: 0, meat: 0 },
};
