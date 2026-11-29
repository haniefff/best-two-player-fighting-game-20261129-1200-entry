// The twin-shrine arena at sunset: gradient sky, sun, layered mountains,
// pagoda and torii silhouettes, stone lanterns, wooden floor, drifting dust
// and embers. All vector shapes, drawn fresh every frame.

import { GROUND_Y, VIEW } from './config.js';

export function createArena(random) {
  const motes = [];
  for (let i = 0; i < 46; i += 1) {
    motes.push({
      x: random.range(0, VIEW.width),
      y: random.range(60, GROUND_Y - 40),
      size: random.range(1, 3.4),
      speed: random.range(6, 26),
      drift: random.range(-8, 8),
      warm: random.next() < 0.5,
      phase: random.range(0, Math.PI * 2),
    });
  }
  const lanternFlames = [0.5, 1.5, 2.5, 3.5];
  return { motes, lanternFlames, time: 0 };
}

function mountain(ctx, baseY, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-20, baseY);
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.lineTo(VIEW.width + 20, baseY);
  ctx.closePath();
  ctx.fill();
}

function torii(ctx, cx, baseY, scale, color) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.fillRect(-14, -150, 28, 150);
  ctx.fillRect(88, -150, 28, 150);
  ctx.fillRect(-120, -168, 336, 22);
  ctx.fillRect(-100, -132, 296, 14);
  ctx.fillRect(-52, -196, 200, 18);
  ctx.beginPath();
  ctx.moveTo(-52, -196);
  ctx.quadraticCurveTo(48, -214, 148, -196);
  ctx.lineTo(148, -178);
  ctx.quadraticCurveTo(48, -196, -52, -178);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function lantern(ctx, x, baseY, scale, flamePhase, time) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#3a3230';
  ctx.fillRect(-16, -14, 32, 14);
  ctx.fillRect(-10, -96, 20, 82);
  ctx.fillStyle = '#57463c';
  ctx.fillRect(-26, -118, 52, 22);
  ctx.fillRect(-20, -134, 40, 16);
  ctx.fillStyle = '#ffe9a8';
  const flicker = 0.75 + 0.25 * Math.sin(time * 6 + flamePhase);
  ctx.globalAlpha = flicker;
  ctx.fillRect(-18, -112, 36, 14);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#2c2624';
  ctx.beginPath();
  ctx.moveTo(-20, -134);
  ctx.lineTo(0, -158);
  ctx.lineTo(20, -134);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function pagoda(ctx, x, baseY, scale, color) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  for (let tier = 0; tier < 3; tier += 1) {
    const y = -tier * 62;
    const w = 150 - tier * 34;
    ctx.fillRect(-w / 2, y - 46, w, 46);
    ctx.beginPath();
    ctx.moveTo(-w / 2 - 26, y - 46);
    ctx.quadraticCurveTo(0, y - 74, w / 2 + 26, y - 46);
    ctx.lineTo(w / 2 + 26, y - 34);
    ctx.quadraticCurveTo(0, y - 58, -w / 2 - 26, y - 34);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(0, -186);
  ctx.lineTo(10, -160);
  ctx.lineTo(-10, -160);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawArena(ctx, arena, time) {
  arena.time = time;
  // Sunset sky.
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#2b1a4e');
  sky.addColorStop(0.45, '#8c2f56');
  sky.addColorStop(0.75, '#e2603c');
  sky.addColorStop(1, '#f7a54a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, GROUND_Y + 4);

  // Sun with halo.
  const sunX = 640;
  const sunY = 330;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 214, 130, 0.9)');
  halo.addColorStop(0.4, 'rgba(255, 170, 90, 0.35)');
  halo.addColorStop(1, 'rgba(255, 170, 90, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#ffe6a3';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 62, 0, Math.PI * 2);
  ctx.fill();

  // Far and near mountains.
  mountain(ctx, 520, [[120, 430], [300, 330], [470, 470], [700, 380], [900, 470], [1080, 360]], '#5d2a52');
  mountain(ctx, 560, [[60, 500], [260, 420], [520, 540], [820, 440], [1060, 520], [1220, 460]], '#472040');

  // Pagoda on the left ridge, torii on the right.
  pagoda(ctx, 168, 520, 0.62, '#3a1c38');
  torii(ctx, 1090, 560, 0.62, '#4a1e2e');

  // Shrine floor: wooden planks with a stone strip.
  ctx.fillStyle = '#4a2c1e';
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = '#5d3a26';
  for (let i = 0; i < 8; i += 1) {
    ctx.fillRect(0, GROUND_Y + 4 + i * 15, VIEW.width, 6);
  }
  ctx.fillStyle = '#6e4a30';
  ctx.fillRect(0, GROUND_Y, VIEW.width, 4);
  ctx.fillStyle = 'rgba(255, 180, 90, 0.12)';
  ctx.fillRect(0, GROUND_Y, VIEW.width, 26);

  // Stone lanterns flanking the fight.
  lantern(ctx, 96, GROUND_Y + 2, 0.9, arena.lanternFlames[0], time);
  lantern(ctx, 1184, GROUND_Y + 2, 0.9, arena.lanternFlames[1], time);

  // Drifting dust and embers.
  for (const mote of arena.motes) {
    const x = ((mote.x + mote.drift * time + time * mote.speed * 0.2) % (VIEW.width + 40) + VIEW.width + 40) % (VIEW.width + 40) - 20;
    const y = mote.y + Math.sin(time * 0.7 + mote.phase) * 8;
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(time * 1.3 + mote.phase);
    ctx.fillStyle = mote.warm ? '#ffcf8a' : '#ffe9c4';
    ctx.beginPath();
    ctx.arc(x, y, mote.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
