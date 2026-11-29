// Canvas drawing: vector fighters (pose per state), projectiles, particles,
// the HUD (health with chip damage, meter, timer, round pips, names) and
// every screen (title, VS intro, round end, match end, paused).

import { GROUND_Y, VIEW } from './config.js';
import { drawArena } from './arena.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_VS = 'vs';
export const SCREEN_PLAY = 'play';
export const SCREEN_ROUND_END = 'round_end';
export const SCREEN_MATCH_END = 'match_end';
export const SCREEN_PAUSED = 'paused';

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  return { ctx, canvas };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLimb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** Draw one fighter as vector shapes; pose changes with state and move. */
export function drawFighter(ctx, fighter, time) {
  const def = fighter.def;
  const f = fighter.facing;
  const x = fighter.x;
  const y = fighter.y;
  const flash = fighter.flash > 0;
  const body = flash ? '#ffffff' : def.body;
  const dark = flash ? '#ffffff' : def.dark;
  const accent = flash ? '#ffffff' : def.accent;

  ctx.save();
  ctx.translate(x, y);
  // Shadow.
  ctx.fillStyle = 'rgba(20, 8, 8, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 52, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const crouch = fighter.state === 'crouch' || fighter.state === 'block';
  const ko = fighter.state === 'ko';
  const hit = fighter.state === 'hit';
  const bob = fighter.state === 'idle' ? Math.sin(time * 2.4 + x) * 2 : 0;
  const hipY = ko ? -34 : crouch ? -58 : -78 + bob;
  const shoulderY = ko ? -58 : crouch ? -84 : -108 + bob;
  const headY = ko ? -66 : crouch ? -100 : -128 + bob;
  const lean = hit ? -f * 10 : fighter.state === 'walk' ? f * 4 : 0;
  const fallAngle = ko ? (f * Math.PI) / 2.2 : 0;
  ctx.translate(lean, 0);
  ctx.rotate(fallAngle * 0.35);

  // Legs.
  const step = fighter.state === 'walk' ? Math.sin(fighter.walkCycle) * 14 : 0;
  const legSpread = ko ? 26 : 16;
  drawLimb(ctx, 0, hipY, -legSpread + step, 0, 11, dark);
  drawLimb(ctx, 0, hipY, legSpread - step, 0, 11, dark);
  // Feet.
  ctx.fillStyle = dark;
  ctx.fillRect(-legSpread + step - 8, -8, 20, 8);
  ctx.fillRect(legSpread - step - 12, -8, 20, 8);

  // Torso (robe) — Kara's is a sleeveless wrap, Sena's a flowing sash.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-20, hipY);
  ctx.lineTo(20, hipY);
  ctx.lineTo(14, shoulderY + 6);
  ctx.lineTo(-14, shoulderY + 6);
  ctx.closePath();
  ctx.fill();
  // Belt / sash.
  ctx.fillStyle = accent;
  ctx.fillRect(-20, hipY - 8, 40, 7);
  if (fighter.def.id === 'sena') {
    ctx.fillStyle = def.glow;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-18, hipY - 4);
    ctx.quadraticCurveTo(-44, hipY + 6 + Math.sin(time * 3) * 4, -34, hipY + 22);
    ctx.quadraticCurveTo(-20, hipY + 10, -16, hipY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Head with hair / headband.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(f * 4, headY, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.id === 'kara' ? '#3a130c' : '#0c2e38';
  ctx.beginPath();
  ctx.arc(f * 2, headY - 4, 15, Math.PI, Math.PI * 2);
  ctx.fill();
  if (fighter.def.id === 'kara') {
    // Topknot + ember headband.
    ctx.fillStyle = '#3a130c';
    ctx.beginPath();
    ctx.arc(f * 2, headY - 18, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-15, headY - 8, 30, 4);
  } else {
    // Flowing hair + teal band.
    ctx.fillStyle = '#0c2e38';
    ctx.beginPath();
    ctx.moveTo(-12, headY - 6);
    ctx.quadraticCurveTo(-30 - f * 8, headY + 26, -18, headY + 40);
    ctx.quadraticCurveTo(-8, headY + 18, -6, headY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-15, headY - 8, 30, 4);
  }
  // Eye.
  ctx.fillStyle = '#1c0f0a';
  ctx.fillRect(f * 8, headY - 2, 4, 3);

  // Arms: pose depends on state.
  const shoulderX = f * 10;
  const reach = fighter.move === 'jab' ? 62 : fighter.move === 'kick' ? 40 : 26;
  const armOut = fighter.state === 'attack' && fighter.move === 'jab';
  const armOutKick = fighter.state === 'attack' && fighter.move === 'kick';
  const blocking = fighter.state === 'block' || fighter.state === 'blockstun';
  if (ko) {
    drawLimb(ctx, shoulderX, shoulderY, shoulderX + f * 26, shoulderY - 22, 9, body);
    drawLimb(ctx, -shoulderX, shoulderY, -shoulderX - f * 20, shoulderY - 18, 9, body);
  } else if (blocking) {
    drawLimb(ctx, shoulderX, shoulderY, shoulderX + f * 30, shoulderY - 6, 10, body);
    drawLimb(ctx, -shoulderX, shoulderY, -shoulderX + f * 26, shoulderY - 26, 10, body);
    // Guard shimmer.
    ctx.strokeStyle = 'rgba(180, 220, 255, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(f * 34, shoulderY - 12, 26, -Math.PI / 2, Math.PI / 2);
    ctx.stroke();
  } else if (armOut) {
    // Jab: front arm straight out, sword/fan extended.
    drawLimb(ctx, shoulderX, shoulderY, shoulderX + f * reach, shoulderY + 2, 10, body);
    drawLimb(ctx, -shoulderX, shoulderY, -shoulderX - f * 8, shoulderY + 16, 9, body);
    drawWeapon(ctx, fighter, shoulderX + f * reach, shoulderY + 2);
  } else if (fighter.state === 'attack' && fighter.move === 'special') {
    // Both arms forward, channelling.
    drawLimb(ctx, shoulderX, shoulderY, shoulderX + f * 44, shoulderY - 4, 10, body);
    drawLimb(ctx, -shoulderX, shoulderY, -shoulderX + f * 40, shoulderY + 12, 9, body);
    ctx.fillStyle = def.glow;
    ctx.globalAlpha = 0.8 + 0.2 * Math.sin(time * 14);
    ctx.beginPath();
    ctx.arc(shoulderX + f * 52, shoulderY - 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    // Guard stance: front arm bent forward, rear arm back.
    const swing = fighter.state === 'walk' ? Math.sin(fighter.walkCycle) * 6 : Math.sin(time * 2.4) * 3;
    drawLimb(ctx, shoulderX, shoulderY, shoulderX + f * 26, shoulderY + 14 + swing, 10, body);
    drawLimb(ctx, -shoulderX, shoulderY, -shoulderX - f * 14, shoulderY + 18 - swing, 9, body);
    drawWeapon(ctx, fighter, shoulderX + f * 26, shoulderY + 14 + swing, true);
  }
  // Kick leg extended.
  if (armOutKick) {
    drawLimb(ctx, 0, hipY, f * 62, hipY + 34, 12, dark);
  }
  ctx.restore();
}

function drawWeapon(ctx, fighter, x, y, sheathed = false) {
  const f = fighter.facing;
  if (fighter.def.id === 'kara') {
    if (sheathed) {
      ctx.strokeStyle = '#8c5a2e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - f * 6, y + 8);
      ctx.lineTo(x + f * 22, y + 2);
      ctx.stroke();
      return;
    }
    // Ember sword: glowing blade.
    ctx.strokeStyle = fighter.def.glow;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + f * 46, y - 6);
    ctx.stroke();
    ctx.strokeStyle = '#ff5a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + f * 46, y - 6);
    ctx.stroke();
  } else {
    // Wave fan: open fan of teal blades.
    ctx.fillStyle = fighter.def.accent;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = -2; i <= 2; i += 1) {
      const ang = (i * Math.PI) / 9;
      const fx = x + f * Math.cos(ang) * 30;
      const fy = y + Math.sin(ang) * 16 - 4;
      ctx.lineTo(fx, fy);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function drawProjectile(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const dir = Math.sign(p.vx);
  ctx.fillStyle = p.color;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.ellipse(dir * 8, -2, 14, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Flame / wave tongues.
  ctx.globalAlpha = 0.7;
  for (let i = 0; i < 3; i += 1) {
    const wobble = Math.sin(time * 18 + i * 2.1) * 6;
    ctx.beginPath();
    ctx.arc(-dir * (14 + i * 10), wobble, 7 - i * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const alpha = Math.max(0, 1 - p.age / p.life);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (1 - p.age / p.life * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, h, hp, chipHp, flip, color) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 5);
  ctx.fill();
  // Chip (white) drains slowly behind the red.
  const chipW = (w * Math.max(0, chipHp)) / 100;
  const hpW = (w * Math.max(0, hp)) / 100;
  ctx.fillStyle = '#e8e4d8';
  if (flip) ctx.fillRect(x + w - chipW, y, chipW, h);
  else ctx.fillRect(x, y, chipW, h);
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#ffd23e');
  grad.addColorStop(0.5, color);
  grad.addColorStop(1, '#a31212');
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - hpW, y, hpW, h);
  else ctx.fillRect(x, y, hpW, h);
  ctx.strokeStyle = '#1c0f0a';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 4);
  ctx.stroke();
}

function meterBar(ctx, x, y, w, h, meter, flip, color) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 4);
  ctx.fill();
  const fillW = (w * Math.min(100, meter)) / 100;
  ctx.fillStyle = meter >= 25 ? color : '#7a6a55';
  if (flip) ctx.fillRect(x + w - fillW, y, fillW, h);
  else ctx.fillRect(x, y, fillW, h);
}

function drawPips(ctx, cx, y, wins, color) {
  for (let i = 0; i < 2; i += 1) {
    ctx.beginPath();
    ctx.arc(cx + i * 22, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? color : 'rgba(0,0,0,0.5)';
    ctx.fill();
    ctx.strokeStyle = '#f5e6c8';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function drawHUD(ctx, game, time) {
  const { f1, f2 } = game;
  ctx.textBaseline = 'alphabetic';
  // Names.
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.textAlign = 'left';
  ctx.fillText('KARA · Ember Blade', 60, 52);
  ctx.textAlign = 'right';
  ctx.fillText('SENA · Tide Fan', VIEW.width - 60, 52);
  // Health bars.
  healthBar(ctx, 60, 62, 460, 22, f1.hp, f1.chipHp, false, '#ff5a2a');
  healthBar(ctx, VIEW.width - 520, 62, 460, 22, f2.hp, f2.chipHp, true, '#2fb8e8');
  // Round pips.
  drawPips(ctx, 78, 108, f1.roundsWon, '#ff9a3c');
  drawPips(ctx, VIEW.width - 120, 108, f2.roundsWon, '#4de3d1');
  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, VIEW.width / 2 - 46, 56, 92, 52, 8);
  ctx.fill();
  ctx.fillStyle = Math.ceil(game.timer) <= 10 ? '#ff6a4a' : '#ffe9c4';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), VIEW.width / 2, 96);
  // Super meters.
  ctx.font = 'bold 14px Georgia, serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER', 60, 128);
  ctx.textAlign = 'right';
  ctx.fillText('TIDE', VIEW.width - 60, 128);
  meterBar(ctx, 60, 134, 300, 12, f1.meter, false, '#ff9a3c');
  meterBar(ctx, VIEW.width - 360, 134, 300, 12, f2.meter, true, '#4de3d1');
  ctx.font = '13px Georgia, serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.textAlign = 'left';
  ctx.fillText('ROUND ' + game.round, 60, 172);
  ctx.textAlign = 'right';
  ctx.fillText(game.mode === 'ai' ? 'P2 · CPU' : 'P2 · PLAYER 2', VIEW.width - 60, 172);
}

function banner(ctx, text, sub, color, big = 96) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = color;
  ctx.font = `bold ${big}px Georgia, serif`;
  ctx.fillText(text, VIEW.width / 2, 330);
  ctx.restore();
  if (sub) {
    ctx.fillStyle = '#ffe9c4';
    ctx.font = 'bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(sub, VIEW.width / 2, 380);
  }
}

function menuButton(ctx, x, y, w, h, label, active, hover) {
  ctx.fillStyle = active ? '#ff9a3c' : hover ? '#7a4a2e' : 'rgba(20, 10, 14, 0.75)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = active ? '#ffe9c4' : '#c9a06a';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = active ? '#1c0f0a' : '#ffe9c4';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 8);
}

export function drawTitle(ctx, game, time, hoverButton) {
  // Title block.
  ctx.fillStyle = 'rgba(20, 8, 16, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('T W I N   S H R I N E S', VIEW.width / 2, 132);
  ctx.save();
  ctx.shadowColor = '#ff7a1a';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBER & TIDE', VIEW.width / 2, 216);
  ctx.restore();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('A duel of fire and water — first to two rounds takes the shrine.', VIEW.width / 2, 256);

  // Fighter cards.
  const cardY = 300;
  const cardW = 300;
  const cardH = 150;
  for (const [i, fighter] of [game.f1, game.f2].entries()) {
    const x = 290 + i * 400;
    ctx.fillStyle = 'rgba(20, 10, 14, 0.7)';
    roundRect(ctx, x, cardY, cardW, cardH, 12);
    ctx.fill();
    ctx.strokeStyle = fighter.def.accent;
    ctx.lineWidth = 2;
    roundRect(ctx, x, cardY, cardW, cardH, 12);
    ctx.stroke();
    ctx.fillStyle = fighter.def.accent;
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(fighter.def.name, x + cardW / 2, cardY + 48);
    ctx.fillStyle = '#ffe9c4';
    ctx.font = '20px Georgia, serif';
    ctx.fillText(fighter.def.title, x + cardW / 2, cardY + 82);
    ctx.font = '16px Georgia, serif';
    ctx.fillText(fighter.def.specialName + ' · H / ;', x + cardW / 2, cardY + 114);
  }

  // Mode buttons + start.
  menuButton(ctx, 390, 490, 200, 52, 'VS CPU  (1P)', game.mode === 'ai', hoverButton === 'ai');
  menuButton(ctx, 690, 490, 200, 52, '2 PLAYERS', game.mode === '2p', hoverButton === '2p');
  menuButton(ctx, 490, 560, 300, 56, 'START THE DUEL', true, hoverButton === 'start');
  ctx.fillStyle = '#e8d9b8';
  ctx.font = '17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H special', VIEW.width / 2, 648);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · K jab · L kick · ; special   ·   M toggles mode', VIEW.width / 2, 674);
}

export function drawVS(ctx, game, time) {
  ctx.fillStyle = 'rgba(20, 8, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 90px Georgia, serif';
  ctx.fillText('KARA', 330, 300);
  ctx.fillStyle = '#4de3d1';
  ctx.fillText('SENA', 950, 300);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('VS', VIEW.width / 2, 300);
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('ROUND ' + game.round + ' — FIRST TO ' + 2, VIEW.width / 2, 360);
  ctx.font = '22px Georgia, serif';
  ctx.fillText('Ember Blade meets Tide Fan under the setting sun.', VIEW.width / 2, 400);
}

export function drawRoundEnd(ctx, game) {
  if (game.roundBanner === 'K.O.!') {
    banner(ctx, 'K.O.!', game.roundWinnerName + ' takes the round', '#ff5a2a', 130);
  } else {
    banner(ctx, 'TIME UP', game.roundWinnerName + ' takes the round', '#ffd23e', 96);
  }
}

export function drawMatchEnd(ctx, game, hoverButton) {
  ctx.fillStyle = 'rgba(20, 8, 16, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const winner = game.matchWinner;
  ctx.textAlign = 'center';
  ctx.fillStyle = winner.def.accent;
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText(winner.def.name + ' WINS', VIEW.width / 2, 260);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '26px Georgia, serif';
  ctx.fillText(winner.def.title + ' claims the Twin Shrines — ' + winner.roundsWon + ' rounds to ' + (winner === game.f1 ? game.f2.roundsWon : game.f1.roundsWon) + '.', VIEW.width / 2, 310);
  ctx.font = '20px Georgia, serif';
  ctx.fillText('Enter or click REMATCH to fight again · Esc for the title screen', VIEW.width / 2, 344);
  menuButton(ctx, 490, 400, 300, 56, 'REMATCH', true, hoverButton === 'rematch');
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20, 8, 16, 0.65)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  banner(ctx, 'PAUSED', 'Press P to resume', '#ffe9c4', 84);
}

export function draw(ctx, game, arena, screen, time) {
  const shake = game.shake || 0;
  const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
  const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
  ctx.save();
  ctx.translate(sx, sy);
  drawArena(ctx, arena, time);
  for (const p of game.projectiles) drawProjectile(ctx, p, time);
  // On the title screen the fighters pose at the flanks, clear of the cards.
  let savedPose = null;
  if (screen === SCREEN_TITLE) {
    savedPose = [game.f1.x, game.f1.facing, game.f2.x, game.f2.facing];
    game.f1.x = 170;
    game.f1.facing = 1;
    game.f2.x = 1110;
    game.f2.facing = -1;
  }
  drawFighter(ctx, game.f1, time);
  drawFighter(ctx, game.f2, time);
  if (savedPose) {
    game.f1.x = savedPose[0];
    game.f1.facing = savedPose[1];
    game.f2.x = savedPose[2];
    game.f2.facing = savedPose[3];
  }
  drawParticles(ctx, game.particles);
  ctx.restore();
  if (screen === SCREEN_PLAY || screen === SCREEN_ROUND_END || screen === SCREEN_PAUSED) {
    drawHUD(ctx, game, time);
  }
  if (screen === SCREEN_TITLE) drawTitle(ctx, game, time, game.hoverButton);
  if (screen === SCREEN_VS) drawVS(ctx, game, time);
  if (screen === SCREEN_ROUND_END) drawRoundEnd(ctx, game);
  if (screen === SCREEN_MATCH_END) drawMatchEnd(ctx, game, game.hoverButton);
  if (screen === SCREEN_PAUSED) drawPaused(ctx);
}
