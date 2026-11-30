# EMBERVALE — Survive the Long Night

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/h05meigames/survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/h05meigames/survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A 2D top-down survival game that runs in a desktop browser from static files — no network, no build step. Gather by day, build before dark, and drive the wolves off when night comes.

Bounty: https://make.fun/bounty/best-survival-game-20261130-2200 — Referral: https://make.fun/r/0ene8b3q

## Play

```sh
node serve.ts
# open http://localhost:8080
```

## Survive

- **Gather** — click a pine (wood), boulder (stone), berry bush (berries) or dry grass (fiber). Each takes a few axe swings.
- **Build** — Campfire (5 wood + 3 stone, key 1) for light and warmth, Palisade Wall (4 wood, key 2) to block wolves, Lean-to Shelter (8 wood + 4 fiber, key 3) to heal. Click a build button, then click the ground to place it.
- **Eat** — berries with Q, wolf meat with F. Hunger drains all day; at zero, health follows.
- **Night** — the cold drains your warmth away from a fire, and the wolves hunt. They fear campfire light and cannot cross a wall. Swing your axe (click a wolf) to drive them off — a fallen wolf drops meat.

## The day-night rhythm

A full cycle is 2 minutes: 75 seconds of daylight, 45 of night. Each dawn starts a new day with a bigger wolf pack. Rain comes and goes; fireflies drift over the grass after dark.

## Keys

WASD / arrows move · Click chop / gather / attack · 1/2/3 build · Q eat berries · F eat meat · Space pause · M sound · R restart after game over.

## Engine

Hand-rolled in `game/src/`: a seeded world generator, day/night clock with hunger–warmth–health needs, wolf AI that stalks, chases and flees firelight, wall collision, and a canvas renderer with fire glow, rain and fireflies. All sound is synthesised with WebAudio. No library is used.
