// EMBERVALE — canvas renderer, rewritten in the post-open session.
// One canvas, no image assets: the clearing, its pines and boulders,
// the campfire light, the wolves and the wanderer are all drawn from
// canvas primitives. The HUD (bars, inventory, messages) is DOM and
// lives in index.html; this file only paints the world itself.
import { CAMPFIRE, PLAYER, VIEW, WOLF, WORLD } from './config.js';
import { darkness, isNight } from './world.js';

// The clearing's palette: mossy greens for the ground, warm ambers for
// firelight, cold blues for the night that falls over them.
const GROUND = '#5a7a38';
const GROUND_DARK = '#4e6d31';
const GROUND_LIGHT = '#668843';
const EDGE = '#243d1d';
const BARK = '#6b4a2f';
const PINE = '#2e5b29';
const PINE_DEEP = '#265023';
const STONE = '#8a8d94';
const STONE_LIGHT = '#aab0b8';
const EMBER_ORANGE = '#ff8c2e';
const EMBER_YELLOW = '#ffd94d';
const WOLF_GREY = '#7d7d89';
const WOLF_DARK = '#62626d';
const CLOAK = '#33665f';
const CLOAK_DARK = '#28524c';
const SKIN = '#f2c89b';

/** A stable 0..1 hash of two integers: decoration that never flickers. */
function hash01(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: WORLD.width / 2, y: WORLD.height / 2 };
  return { ctx, canvas, camera };
}

function toScreen(camera, x, y) {
  return { x: x - camera.x + VIEW.width / 2, y: y - camera.y + VIEW.height / 2 };
}

function onScreen(camera, x, y, margin) {
  const left = camera.x - VIEW.width / 2 - margin;
  const right = camera.x + VIEW.width / 2 + margin;
  const top = camera.y - VIEW.height / 2 - margin;
  const bottom = camera.y + VIEW.height / 2 + margin;
  return x >= left && x <= right && y >= top && y <= bottom;
}

function followPlayer(renderer, world) {
  const p = world.player;
  const cam = renderer.camera;
  cam.x += (p.x - cam.x) * 0.15;
  cam.y += (p.y - cam.y) * 0.15;
  cam.x = Math.max(VIEW.width / 2, Math.min(WORLD.width - VIEW.width / 2, cam.x));
  cam.y = Math.max(VIEW.height / 2, Math.min(WORLD.height - VIEW.height / 2, cam.y));
}

/** Paint one frame: ground, then everything standing on it in depth
 *  order, then the night and the weather over the top. */
export function render(renderer, world, input) {
  const { ctx } = renderer;
  followPlayer(renderer, world);
  const cam = renderer.camera;
  const night = isNight(world);

  paintGround(ctx, cam, world);
  paintDepthSorted(ctx, cam, world);
  paintFloaters(ctx, cam, world);
  if (world.player.build) paintGhost(ctx, cam, world, input);
  paintNight(ctx, cam, world, night);
  paintWeather(ctx, cam, world, night);
  paintVignette(ctx, world);
}

function paintGround(ctx, cam, world) {
  // Outside the world is dark forest floor, so the edge reads clearly.
  ctx.fillStyle = EDGE;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const origin = toScreen(cam, 0, 0);
  ctx.fillStyle = GROUND;
  ctx.fillRect(origin.x, origin.y, WORLD.width, WORLD.height);

  const tile = 96;
  const firstX = Math.max(0, Math.floor((cam.x - VIEW.width / 2) / tile) * tile);
  const firstY = Math.max(0, Math.floor((cam.y - VIEW.height / 2) / tile) * tile);
  const lastX = Math.min(WORLD.width, cam.x + VIEW.width / 2 + tile);
  const lastY = Math.min(WORLD.height, cam.y + VIEW.height / 2 + tile);
  for (let gx = firstX; gx < lastX; gx += tile) {
    for (let gy = firstY; gy < lastY; gy += tile) {
      const h = hash01(gx / tile, gy / tile);
      const s = toScreen(cam, gx, gy);
      if (h < 0.2) {
        ctx.fillStyle = GROUND_DARK;
        ctx.fillRect(s.x, s.y, tile, tile);
      } else if (h > 0.86) {
        ctx.fillStyle = GROUND_LIGHT;
        ctx.beginPath();
        ctx.ellipse(s.x + tile / 2, s.y + tile / 2, 34, 20, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (h > 0.52 && h < 0.6) {
        // Wildflowers: a few bright dots that give the clearing a mood.
        const petal = h < 0.56 ? '#ecd24e' : '#d98ab0';
        ctx.fillStyle = petal;
        for (let k = 0; k < 3; k += 1) {
          const ox = 18 + hash01(gx + k, gy) * 60;
          const oy = 18 + hash01(gx, gy + k) * 60;
          ctx.beginPath();
          ctx.arc(s.x + ox, s.y + oy, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (h > 0.7 && h < 0.74) {
        // A pebble or two, nothing more.
        ctx.fillStyle = '#7d7a68';
        ctx.beginPath();
        ctx.arc(s.x + 30 + h * 40, s.y + 44, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // A dark hem of pines around the clearing's edge.
  ctx.strokeStyle = '#1d3318';
  ctx.lineWidth = 30;
  const edge = toScreen(cam, 0, 0);
  ctx.strokeRect(edge.x - 15, edge.y - 15, WORLD.width + 30, WORLD.height + 30);
}

/** Everything that stands on the ground, painted back-to-front so a
 *  pine behind the wanderer never covers them. */
function paintDepthSorted(ctx, cam, world) {
  const items = [];
  for (const r of world.resources) items.push({ y: r.y, draw: () => paintResource(ctx, cam, r) });
  for (const s of world.structures) items.push({ y: s.y, draw: () => paintStructure(ctx, cam, s, world) });
  for (const w of world.wolves) items.push({ y: w.y, draw: () => paintWolf(ctx, cam, w, world) });
  items.push({ y: world.player.y, draw: () => paintPlayer(ctx, cam, world) });
  items.sort((a, b) => a.y - b.y);
  for (const item of items) item.draw();
}

function paintResource(ctx, cam, r) {
  if (!onScreen(cam, r.x, r.y, 90)) return;
  const s = toScreen(cam, r.x, r.y);
  const lean = Math.sin(r.wobble) * 0.1 * Math.min(1, Math.abs(r.wobble));
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(lean);
  if (r.kind === 'tree') paintPine(ctx, r);
  else if (r.kind === 'rock') paintRock(ctx, r);
  else if (r.kind === 'bush') paintBush(ctx, r);
  else paintDryGrass(ctx, r);
  ctx.restore();
  if (r.hits < r.maxHits) {
    // Chopping progress: a small amber bar under a half-felled pine.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(s.x - 15, s.y + 28, 30, 5);
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(s.x - 15, s.y + 28, 30 * (r.hits / r.maxHits), 5);
  }
}

function paintPine(ctx, r) {
  const scale = 0.9 + r.variant * 0.14;
  const green = r.variant === 1 ? PINE_DEEP : PINE;
  ctx.fillStyle = BARK;
  ctx.fillRect(-4 * scale, 0, 8 * scale, 18 * scale);
  ctx.fillStyle = green;
  for (let i = 0; i < 3; i += 1) {
    const width = (36 - i * 10) * scale;
    const top = -8 - i * 15 * scale;
    ctx.beginPath();
    ctx.moveTo(-width / 2, top + 16 * scale);
    ctx.lineTo(0, top - 12 * scale);
    ctx.lineTo(width / 2, top + 16 * scale);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.moveTo(-8 * scale, -30 * scale);
  ctx.lineTo(0, -52 * scale);
  ctx.lineTo(8 * scale, -30 * scale);
  ctx.closePath();
  ctx.fill();
}

function paintRock(ctx, r) {
  ctx.fillStyle = STONE;
  ctx.beginPath();
  ctx.moveTo(-19, 9);
  ctx.lineTo(-13, -13);
  ctx.lineTo(5, -17);
  ctx.lineTo(19, -3);
  ctx.lineTo(13, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = STONE_LIGHT;
  ctx.beginPath();
  ctx.moveTo(-13, -13);
  ctx.lineTo(5, -17);
  ctx.lineTo(11, -5);
  ctx.lineTo(-5, -1);
  ctx.closePath();
  ctx.fill();
}

function paintBush(ctx, r) {
  ctx.fillStyle = '#3d6a2e';
  ctx.beginPath();
  ctx.arc(-11, 3, 13, 0, Math.PI * 2);
  ctx.arc(11, 1, 14, 0, Math.PI * 2);
  ctx.arc(0, -9, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d94f4f';
  const berries = [[-13, -3], [9, -11], [13, 7], [-3, 7], [1, -3]];
  for (const [bx, by] of berries) {
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintDryGrass(ctx, r) {
  ctx.strokeStyle = '#c9a94f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -2; i <= 2; i += 1) {
    ctx.moveTo(i * 6, 9);
    ctx.quadraticCurveTo(i * 8, -5, i * 10, -15 - Math.abs(i) * 2);
  }
  ctx.stroke();
}

function paintStructure(ctx, cam, s, world) {
  if (!onScreen(cam, s.x, s.y, 90)) return;
  const p = toScreen(cam, s.x, s.y);
  if (s.type === 'campfire') paintCampfire(ctx, p, world);
  else if (s.type === 'wall') paintWall(ctx, p);
  else paintShelter(ctx, p);
}

function paintCampfire(ctx, p, world) {
  const flicker = 1 + Math.sin(world.time * 9 + p.x * 0.05) * 0.09;
  ctx.fillStyle = '#76797f';
  ctx.beginPath();
  ctx.arc(p.x - 13, p.y + 9, 8, 0, Math.PI * 2);
  ctx.arc(p.x + 13, p.y + 9, 8, 0, Math.PI * 2);
  ctx.arc(p.x, p.y + 13, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = BARK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x - 15, p.y + 7);
  ctx.lineTo(p.x + 15, p.y - 3);
  ctx.moveTo(p.x + 15, p.y + 7);
  ctx.lineTo(p.x - 15, p.y - 3);
  ctx.stroke();
  // The flame: an outer teardrop and a hotter inner one, both flickering.
  // (Control points are relative to the fire: absolute ones would smear
  // the flame in a thin band across the screen.)
  ctx.fillStyle = EMBER_ORANGE;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 27 * flicker);
  ctx.quadraticCurveTo(p.x + 13, p.y - 4, p.x, p.y + 5);
  ctx.quadraticCurveTo(p.x - 13, p.y - 4, p.x, p.y - 27 * flicker);
  ctx.fill();
  ctx.fillStyle = EMBER_YELLOW;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 17 * flicker);
  ctx.quadraticCurveTo(p.x + 8, p.y - 2, p.x, p.y + 5);
  ctx.quadraticCurveTo(p.x - 8, p.y - 2, p.x, p.y - 17 * flicker);
  ctx.fill();
}

function paintWall(ctx, p) {
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(p.x - 33, p.y - 8, 66, 13);
  ctx.fillStyle = '#93703f';
  ctx.fillRect(p.x - 33, p.y - 15, 66, 6);
  ctx.strokeStyle = '#5d4426';
  ctx.lineWidth = 2;
  for (let i = -25; i <= 25; i += 13) {
    ctx.beginPath();
    ctx.moveTo(p.x + i, p.y - 15);
    ctx.lineTo(p.x + i, p.y + 5);
    ctx.stroke();
  }
}

function paintShelter(ctx, p) {
  ctx.fillStyle = '#8a6b45';
  ctx.beginPath();
  ctx.moveTo(p.x - 35, p.y + 15);
  ctx.lineTo(p.x, p.y - 27);
  ctx.lineTo(p.x + 35, p.y + 15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d7d3a';
  ctx.beginPath();
  ctx.moveTo(p.x - 29, p.y + 11);
  ctx.lineTo(p.x, p.y - 19);
  ctx.lineTo(p.x + 29, p.y + 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.moveTo(p.x - 11, p.y + 15);
  ctx.lineTo(p.x, p.y - 5);
  ctx.lineTo(p.x + 11, p.y + 15);
  ctx.closePath();
  ctx.fill();
}

function paintPlayer(ctx, cam, world) {
  const p = world.player;
  const s = toScreen(cam, p.x, p.y);
  const moving = Math.hypot(p.vx, p.vy) > 10;
  const bob = moving ? Math.sin(world.time * 14) * 2 : 0;
  ctx.save();
  ctx.translate(s.x, s.y + bob * 0.3);
  if (p.dead) {
    // Fallen: lying flat, cloak gone grey.
    ctx.rotate(Math.PI / 2);
    ctx.globalAlpha = 0.75;
  } else if (p.hurt > 0) {
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(p.hurt * 28);
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak and shoulders.
  ctx.fillStyle = p.dead ? '#5a5a5a' : CLOAK;
  ctx.beginPath();
  ctx.arc(0, 3, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.dead ? '#4a4a4a' : CLOAK_DARK;
  ctx.beginPath();
  ctx.arc(0, 7, PLAYER.radius - 4, 0, Math.PI);
  ctx.fill();
  // Hood, face, and eyes that look where the player faces.
  ctx.fillStyle = p.dead ? '#5a5a5a' : CLOAK;
  ctx.beginPath();
  ctx.arc(0, -6, 10, 0, Math.PI * 2);
  ctx.fill();
  if (!p.dead) {
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.arc(p.facing * 3, -6, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d2b2b';
    ctx.beginPath();
    ctx.arc(p.facing * 3 - 2.5, -7, 1.2, 0, Math.PI * 2);
    ctx.arc(p.facing * 3 + 2.5, -7, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // The axe, mid-swing while chopping or fighting.
  const progress = p.swing > 0 ? (0.28 - p.swing) / 0.28 : 0;
  const angle = -0.6 + progress * Math.PI * 1.5;
  ctx.save();
  ctx.translate(p.facing * 12, 2);
  ctx.rotate(angle * p.facing);
  ctx.strokeStyle = BARK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(p.facing * 14, -6);
  ctx.stroke();
  ctx.fillStyle = '#b9bec7';
  ctx.beginPath();
  ctx.moveTo(p.facing * 14, -12);
  ctx.lineTo(p.facing * 24, -6);
  ctx.lineTo(p.facing * 14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function paintWolf(ctx, cam, wolf, world) {
  if (!onScreen(cam, wolf.x, wolf.y, 70)) return;
  const s = toScreen(cam, wolf.x, wolf.y);
  const facing = world.player.x - wolf.x >= 0 ? 1 : -1;
  const stride = wolf.state === 'chase' ? Math.sin(world.time * 16 + wolf.phase) * 3 : 0;
  ctx.save();
  ctx.translate(s.x, s.y + stride * 0.2);
  if (wolf.growl > 0) ctx.globalAlpha = 0.85;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 11, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail, body, head, ears: a grey wolf, readable even at a glance.
  ctx.fillStyle = WOLF_DARK;
  ctx.beginPath();
  ctx.moveTo(-facing * 18, -2);
  ctx.quadraticCurveTo(-facing * 31, -9, -facing * 27, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = WOLF_GREY;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(facing * 16, -4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(facing * 12, -12);
  ctx.lineTo(facing * 14, -20);
  ctx.lineTo(facing * 18, -12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8f8f9a';
  ctx.beginPath();
  ctx.ellipse(facing * 24, -2, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: pale gold after dark, dark by day — the thing you spot first.
  const night = isNight(world);
  ctx.fillStyle = night ? '#ffe066' : '#1d2b2b';
  ctx.beginPath();
  ctx.arc(facing * 18, -8, 2.6, 0, Math.PI * 2);
  ctx.arc(facing * 14, -4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (night) {
    ctx.fillStyle = 'rgba(255, 224, 102, 0.22)';
    ctx.beginPath();
    ctx.arc(facing * 18, -8, 6, 0, Math.PI * 2);
    ctx.arc(facing * 14, -4, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (wolf.growl > 0) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(facing * 22, 2);
    ctx.lineTo(facing * 26, 4);
    ctx.stroke();
  }
  if (wolf.health < WOLF.maxHealth) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(-14, -31, 28, 4);
    ctx.fillStyle = '#ff7a6b';
    ctx.fillRect(-14, -31, 28 * (wolf.health / WOLF.maxHealth), 4);
  }
  ctx.restore();
}

function paintFloaters(ctx, cam, world) {
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    const s = toScreen(cam, f.x, f.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, s.x, s.y);
  }
  ctx.globalAlpha = 1;
}

function paintGhost(ctx, cam, world, input) {
  const recipe = world.player.build;
  if (!recipe || !input || !input.mouse) return;
  const p = toScreen(cam, input.mouse.worldX, input.mouse.worldY);
  ctx.save();
  ctx.globalAlpha = 0.55;
  if (recipe === 'campfire') paintCampfire(ctx, p, world);
  else if (recipe === 'wall') paintWall(ctx, p);
  else paintShelter(ctx, p);
  ctx.restore();
  // A dashed ring marks where the build would land.
  ctx.strokeStyle = '#9fe8a8';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, 36, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** The night itself: a cold blue dark over the world, then each
 *  campfire's glow added back on top, so firelight reads as safety. */
function paintNight(ctx, cam, world, night) {
  const dark = darkness(world);
  if (dark <= 0) return;
  ctx.fillStyle = `rgba(9, 13, 40, ${dark * 0.58})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Warm pools of light: additive, so they shine through the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of world.structures) {
    if (s.type !== 'campfire') continue;
    const p = toScreen(cam, s.x, s.y);
    const flicker = 1 + Math.sin(world.time * 7 + s.x * 0.05) * 0.06;
    const radius = CAMPFIRE.lightRadius * 1.5 * flicker;
    const glow = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, radius);
    glow.addColorStop(0, 'rgba(255, 172, 64, 0.36)');
    glow.addColorStop(0.55, 'rgba(255, 120, 40, 0.13)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The fire itself burns on top of the dark, so it reads as a beacon
  // instead of drowning with everything else at night.
  for (const s of world.structures) {
    if (s.type !== 'campfire') continue;
    paintCampfire(ctx, toScreen(cam, s.x, s.y), world);
  }
  if (world.raining) {
    ctx.fillStyle = `rgba(9, 13, 40, ${dark * 0.08})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function paintWeather(ctx, cam, world, night) {
  if (world.raining) {
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 60; i += 1) {
      const x = (hash01(i, Math.floor(world.time * 2)) * VIEW.width + world.time * 120) % VIEW.width;
      const y = (hash01(i, 7) * VIEW.height + world.time * 420) % VIEW.height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 14);
    }
    ctx.stroke();
  }
  if (night) {
    // Fireflies drift over the grass after dark, pulsing as they go.
    for (let i = 0; i < 22; i += 1) {
      const fx = hash01(i, 3) * WORLD.width + Math.sin(world.time * 0.7 + i) * 30;
      const fy = hash01(i, 5) * WORLD.height + Math.cos(world.time * 0.5 + i * 2) * 24;
      const s = toScreen(cam, fx, fy);
      if (s.x < 0 || s.x > VIEW.width || s.y < 0 || s.y > VIEW.height) continue;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(world.time * 2 + i));
      ctx.fillStyle = `rgba(220, 255, 140, ${twinkle * 0.9})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function paintVignette(ctx, world) {
  const g = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85,
  );
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // A fresh bite flashes red at the edges of the screen.
  const hurt = world.player.hurt;
  if (hurt > 0) {
    ctx.fillStyle = `rgba(180, 30, 20, ${Math.min(0.3, hurt * 0.45)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
