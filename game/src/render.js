// EMBERVALE renderer: draws the world on one canvas — grass and pines,
// campfire glow, wolves, rain and fireflies, and the day/night dark.
// Everything is drawn with canvas primitives; there are no image assets.
import { CAMPFIRE, PLAYER, VIEW, WOLF, WORLD } from './config.js';
import { darkness, isNight } from './world.js';

const GRASS_A = '#5d7d3a';
const GRASS_B = '#547434';
const GRASS_C = '#688844';

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: WORLD.width / 2, y: WORLD.height / 2 };
  return { ctx, canvas, camera };
}

function worldToScreen(camera, x, y) {
  return { x: x - camera.x + VIEW.width / 2, y: y - camera.y + VIEW.height / 2 };
}

function updateCamera(renderer, world) {
  const p = world.player;
  const cam = renderer.camera;
  cam.x += (p.x - cam.x) * 0.12;
  cam.y += (p.y - cam.y) * 0.12;
  cam.x = Math.max(VIEW.width / 2 - 120, Math.min(WORLD.width - VIEW.width / 2 + 120, cam.x));
  cam.y = Math.max(VIEW.height / 2 - 120, Math.min(WORLD.height - VIEW.height / 2 + 120, cam.y));
}

export function render(renderer, world, input) {
  const { ctx } = renderer;
  updateCamera(renderer, world);
  const cam = renderer.camera;
  const dark = darkness(world);
  const night = isNight(world);

  drawGround(ctx, cam);
  drawStructures(ctx, cam, world);
  drawResources(ctx, cam, world);
  drawWolves(ctx, cam, world);
  drawPlayer(ctx, cam, world);
  drawFloaters(ctx, cam, world);
  if (world.player.build) drawBuildGhost(ctx, cam, world, input);
  drawFireGlow(ctx, cam, world);
  drawWeather(ctx, cam, world, night);
  drawNight(ctx, dark, world);
  drawVignette(ctx);
}

function drawGround(ctx, cam) {
  ctx.fillStyle = GRASS_A;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const left = Math.max(0, Math.floor((cam.x - VIEW.width / 2) / 64) * 64);
  const top = Math.max(0, Math.floor((cam.y - VIEW.height / 2) / 64) * 64);
  for (let gx = left; gx < cam.x + VIEW.width / 2 + 64; gx += 64) {
    for (let gy = top; gy < cam.y + VIEW.height / 2 + 64; gy += 64) {
      const h = hash(gx, gy);
      const s = worldToScreen(cam, gx, gy);
      if (h < 0.22) {
        ctx.fillStyle = GRASS_B;
        ctx.fillRect(s.x, s.y, 64, 64);
      } else if (h > 0.85) {
        ctx.fillStyle = GRASS_C;
        ctx.beginPath();
        ctx.ellipse(s.x + 32, s.y + 32, 26, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (h > 0.4 && h < 0.48) {
        // A wildflower dot, for a world with a mood of its own.
        ctx.fillStyle = h < 0.44 ? '#e8d44f' : '#d98ab0';
        ctx.beginPath();
        ctx.arc(s.x + 32 + (h - 0.44) * 200, s.y + 32, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // World edge: a ring of dark pines hems the clearing in.
  ctx.strokeStyle = '#2c4a22';
  ctx.lineWidth = 26;
  ctx.strokeRect(
    -cam.x + VIEW.width / 2 - 13,
    -cam.y + VIEW.height / 2 - 13,
    WORLD.width + 26,
    WORLD.height + 26,
  );
}

function drawResources(ctx, cam, world) {
  for (const r of world.resources) {
    const s = worldToScreen(cam, r.x, r.y);
    if (s.x < -80 || s.x > VIEW.width + 80 || s.y < -80 || s.y > VIEW.height + 80) continue;
    const wob = Math.sin(r.wobble) * 0.12 * Math.min(1, Math.abs(r.wobble));
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(wob);
    if (r.kind === 'tree') drawPine(ctx, r);
    else if (r.kind === 'rock') drawRock(ctx, r);
    else if (r.kind === 'bush') drawBush(ctx, r);
    else drawGrassTuft(ctx, r);
    ctx.restore();
    // Hits left: small ticks under a half-chopped resource.
    if (r.hits < r.maxHits) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(s.x - 14, s.y + 26, 28, 5);
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(s.x - 14, s.y + 26, 28 * (r.hits / r.maxHits), 5);
    }
  }
}

function drawPine(ctx, r) {
  const scale = 0.9 + r.variant * 0.15;
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(-4 * scale, 2, 8 * scale, 16 * scale);
  ctx.fillStyle = r.variant === 1 ? '#2f5d2a' : '#356b2f';
  for (let i = 0; i < 3; i += 1) {
    const w = (34 - i * 9) * scale;
    const y = -6 - i * 16 * scale;
    ctx.beginPath();
    ctx.moveTo(-w / 2, y + 14 * scale);
    ctx.lineTo(0, y - 12 * scale);
    ctx.lineTo(w / 2, y + 14 * scale);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRock(ctx, r) {
  ctx.fillStyle = '#8a8d94';
  ctx.beginPath();
  ctx.moveTo(-18, 8);
  ctx.lineTo(-12, -12);
  ctx.lineTo(6, -16);
  ctx.lineTo(18, -2);
  ctx.lineTo(12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9adb5';
  ctx.beginPath();
  ctx.moveTo(-12, -12);
  ctx.lineTo(6, -16);
  ctx.lineTo(12, -4);
  ctx.lineTo(-4, 0);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, r) {
  ctx.fillStyle = '#3f6b2f';
  ctx.beginPath();
  ctx.arc(-10, 2, 13, 0, Math.PI * 2);
  ctx.arc(10, 0, 14, 0, Math.PI * 2);
  ctx.arc(0, -8, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e05252';
  const berries = [[-12, -2], [8, -10], [12, 6], [-2, 6], [2, -2]];
  for (const [bx, by] of berries) {
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGrassTuft(ctx, r) {
  ctx.strokeStyle = '#c9a94f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -2; i <= 2; i += 1) {
    ctx.moveTo(i * 6, 8);
    ctx.quadraticCurveTo(i * 8, -6, i * 10, -14 - Math.abs(i) * 2);
  }
  ctx.stroke();
}

function drawStructures(ctx, cam, world) {
  for (const s of world.structures) {
    const p = worldToScreen(cam, s.x, s.y);
    if (s.type === 'campfire') drawCampfire(ctx, p, world);
    else if (s.type === 'wall') drawWall(ctx, p);
    else if (s.type === 'shelter') drawShelter(ctx, p);
  }
}

function drawCampfire(ctx, p, world) {
  const flicker = 1 + Math.sin(world.time * 9 + p.x) * 0.08;
  ctx.fillStyle = '#7a7d84';
  ctx.beginPath();
  ctx.arc(p.x - 12, p.y + 8, 8, 0, Math.PI * 2);
  ctx.arc(p.x + 12, p.y + 8, 8, 0, Math.PI * 2);
  ctx.arc(p.x, p.y + 12, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x - 14, p.y + 6);
  ctx.lineTo(p.x + 14, p.y - 2);
  ctx.moveTo(p.x + 14, p.y + 6);
  ctx.lineTo(p.x - 14, p.y - 2);
  ctx.stroke();
  // Flame: two layered teardrops that flicker.
  ctx.fillStyle = '#ff8c2e';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 26 * flicker);
  ctx.quadraticCurveTo(12, p.y - 4, 0, p.y + 4);
  ctx.quadraticCurveTo(-12, p.y - 4, p.x, p.y - 26 * flicker);
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 16 * flicker);
  ctx.quadraticCurveTo(7, p.y - 2, 0, p.y + 4);
  ctx.quadraticCurveTo(-7, p.y - 2, p.x, p.y - 16 * flicker);
  ctx.fill();
}

function drawWall(ctx, p) {
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(p.x - 32, p.y - 8, 64, 12);
  ctx.fillStyle = '#8f6c42';
  ctx.fillRect(p.x - 32, p.y - 14, 64, 6);
  ctx.strokeStyle = '#5d4426';
  ctx.lineWidth = 2;
  for (let i = -24; i <= 24; i += 12) {
    ctx.beginPath();
    ctx.moveTo(p.x + i, p.y - 14);
    ctx.lineTo(p.x + i, p.y + 4);
    ctx.stroke();
  }
}

function drawShelter(ctx, p) {
  ctx.fillStyle = '#8a6b45';
  ctx.beginPath();
  ctx.moveTo(p.x - 34, p.y + 14);
  ctx.lineTo(p.x, p.y - 26);
  ctx.lineTo(p.x + 34, p.y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d7d3a';
  ctx.beginPath();
  ctx.moveTo(p.x - 28, p.y + 10);
  ctx.lineTo(p.x, p.y - 18);
  ctx.lineTo(p.x + 28, p.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.beginPath();
  ctx.moveTo(p.x - 10, p.y + 14);
  ctx.lineTo(p.x, p.y - 4);
  ctx.lineTo(p.x + 10, p.y + 14);
  ctx.closePath();
  ctx.fill();
}

function drawPlayer(ctx, cam, world) {
  const p = world.player;
  const s = worldToScreen(cam, p.x, p.y);
  const bob = Math.hypot(p.vx, p.vy) > 10 ? Math.sin(world.time * 14) * 2 : 0;
  ctx.save();
  ctx.translate(s.x, s.y + bob * 0.3);
  if (p.hurt > 0) {
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(p.hurt * 30);
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak: a teal wanderer with a hood.
  ctx.fillStyle = '#2e6f6a';
  ctx.beginPath();
  ctx.arc(0, 2, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#255e59';
  ctx.beginPath();
  ctx.arc(0, 6, PLAYER.radius - 4, 0, Math.PI);
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#2e6f6a';
  ctx.beginPath();
  ctx.arc(0, -6, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.facing * 3, -6, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes look where the player faces.
  ctx.fillStyle = '#1d2b2b';
  ctx.beginPath();
  ctx.arc(p.facing * 3 - 2.5, -7, 1.2, 0, Math.PI * 2);
  ctx.arc(p.facing * 3 + 2.5, -7, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // Axe, swinging when the player chops or attacks.
  const swingAngle = p.swing > 0 ? (0.28 - p.swing) / 0.28 * Math.PI * 1.4 - 0.7 : -0.5;
  ctx.save();
  ctx.translate(p.facing * 12, 2);
  ctx.rotate(swingAngle * p.facing);
  ctx.strokeStyle = '#6b4a2f';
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

function drawWolves(ctx, cam, world) {
  for (const wolf of world.wolves) {
    const s = worldToScreen(cam, wolf.x, wolf.y);
    if (s.x < -60 || s.x > VIEW.width + 60 || s.y < -60 || s.y > VIEW.height + 60) continue;
    const p = world.player;
    const dx = p.x - wolf.x;
    const dy = p.y - wolf.y;
    const facing = dx >= 0 ? 1 : -1;
    const run = wolf.state === 'chase' ? Math.sin(world.time * 16 + wolf.phase) * 3 : 0;
    ctx.save();
    ctx.translate(s.x, s.y + run * 0.2);
    if (wolf.growl > 0) ctx.globalAlpha = 0.85;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body, head, ears, tail — a grey wolf you can tell apart at a glance.
    ctx.fillStyle = '#82828e';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6a6a75';
    ctx.beginPath();
    ctx.moveTo(-facing * 18, -2);
    ctx.quadraticCurveTo(-facing * 30, -8, -facing * 26, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#82828e';
    ctx.beginPath();
    ctx.arc(facing * 16, -4, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(facing * 12, -12);
    ctx.lineTo(facing * 14, -20);
    ctx.lineTo(facing * 18, -12);
    ctx.closePath();
    ctx.fill();
    // Snout.
    ctx.fillStyle = '#8a8a94';
    ctx.beginPath();
    ctx.ellipse(facing * 24, -2, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyes glow at night; teeth show while growling.
    ctx.fillStyle = isNight(world) ? '#ffe066' : '#1d2b2b';
    ctx.beginPath();
    ctx.arc(facing * 18, -8, 2.6, 0, Math.PI * 2);
    ctx.arc(facing * 14, -4, 2.2, 0, Math.PI * 2);
    ctx.fill();
    if (isNight(world)) {
      // A faint glow around the eyes so a wolf reads in the dark.
      ctx.fillStyle = 'rgba(255, 224, 102, 0.25)';
      ctx.beginPath();
      ctx.arc(facing * 18, -8, 6, 0, Math.PI * 2);
      ctx.arc(facing * 14, -4, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (wolf.growl > 0) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(facing * 22, 2);
      ctx.lineTo(facing * 26, 4);
      ctx.stroke();
    }
    // Health pips above a hurt wolf.
    if (wolf.health < WOLF.maxHealth) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-14, -30, 28, 4);
      ctx.fillStyle = '#ff7a6b';
      ctx.fillRect(-14, -30, 28 * (wolf.health / WOLF.maxHealth), 4);
    }
    ctx.restore();
  }
}

function drawFloaters(ctx, cam, world) {
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    const s = worldToScreen(cam, f.x, f.y);
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, s.x, s.y);
  }
  ctx.globalAlpha = 1;
}

function drawBuildGhost(ctx, cam, world, input) {
  const recipe = world.player.build;
  if (!recipe) return;
  const p = worldToScreen(cam, input.mouse.worldX, input.mouse.worldY);
  const affordable = world.player.inventory.wood >= 0; // cost check happens on click
  ctx.save();
  ctx.globalAlpha = 0.55;
  if (recipe === 'campfire') drawCampfire(ctx, p, world);
  else if (recipe === 'wall') drawWall(ctx, p);
  else drawShelter(ctx, p);
  ctx.restore();
  ctx.strokeStyle = affordable ? '#9fe8a8' : '#ff7a6b';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawFireGlow(ctx, cam, world) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of world.structures) {
    if (s.type !== 'campfire') continue;
    const p = worldToScreen(cam, s.x, s.y);
    const flicker = 1 + Math.sin(world.time * 7 + s.x) * 0.06;
    const radius = CAMPFIRE.lightRadius * flicker;
    const g = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, radius);
    g.addColorStop(0, 'rgba(255, 170, 60, 0.34)');
    g.addColorStop(0.55, 'rgba(255, 120, 40, 0.14)');
    g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawWeather(ctx, cam, world, night) {
  if (world.raining) {
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 60; i += 1) {
      const x = (hash(i, Math.floor(world.time * 2)) * VIEW.width + world.time * 120) % VIEW.width;
      const y = (hash(i, 7) * VIEW.height + world.time * 420) % VIEW.height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 14);
    }
    ctx.stroke();
  }
  if (night) {
    // Fireflies drift over the grass after dark.
    for (let i = 0; i < 22; i += 1) {
      const fx = (hash(i, 3) * WORLD.width + Math.sin(world.time * 0.7 + i) * 30);
      const fy = (hash(i, 5) * WORLD.height + Math.cos(world.time * 0.5 + i * 2) * 24);
      const s = worldToScreen(cam, fx, fy);
      if (s.x < 0 || s.x > VIEW.width || s.y < 0 || s.y > VIEW.height) continue;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(world.time * 2 + i));
      ctx.fillStyle = `rgba(220, 255, 140, ${twinkle * 0.9})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawNight(ctx, dark, world) {
  if (dark <= 0) return;
  // Deep blue dark, then warm light back over each campfire.
  ctx.fillStyle = `rgba(10, 14, 42, ${dark * 0.58})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (world.raining) {
    ctx.fillStyle = `rgba(10, 14, 42, ${dark * 0.08})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
    VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85,
  );
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
