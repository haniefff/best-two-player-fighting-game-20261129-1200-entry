// Fighters: state, moves, hit resolution, projectiles, particles and the
// AI brain that drives player 2 in VS AI mode (and both fighters in
// deterministic screenshot scenes).

import { ARENA, FIGHTERS, GROUND_Y, MOVES, PHYSICS, PROJECTILE } from './config.js';

export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  ATTACK: 'attack',
  HIT: 'hit',
  BLOCKSTUN: 'blockstun',
  KO: 'ko',
  WIN: 'win',
};

export function createFighter(defId, x, facing) {
  const def = FIGHTERS[defId];
  return {
    def,
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    hp: 100,
    chipHp: 100,
    meter: 0,
    state: STATE.IDLE,
    stateTime: 0,
    move: null,
    moveTime: 0,
    moveHasHit: false,
    onGround: true,
    dashTime: 0,
    dashDir: 0,
    roundsWon: 0,
    walkCycle: 0,
    flash: 0,
  };
}

function startMove(fighter, name) {
  const move = MOVES[name];
  fighter.move = name;
  fighter.moveTime = 0;
  fighter.moveHasHit = false;
  fighter.state = STATE.ATTACK;
  fighter.stateTime = 0;
  fighter.vx = 0;
  return move;
}

function startSpecial(fighter, projectiles) {
  if (fighter.meter < MOVES.special.meterCost) return false;
  fighter.meter -= MOVES.special.meterCost;
  startMove(fighter, 'special');
  projectiles.push({
    owner: fighter,
    x: fighter.x + fighter.facing * 60,
    y: fighter.y - 88,
    vx: fighter.facing * PROJECTILE.speed,
    life: PROJECTILE.life,
    color: fighter.def.specialColor,
  });
  return true;
}

function tryHit(attacker, defender, moveName, particles, events) {
  const move = MOVES[moveName];
  const reach = move.range;
  const gap = Math.abs(defender.x - attacker.x) - PHYSICS.fighterWidth * 0.5;
  const inRange = moveName === 'special' || gap <= reach;
  if (!inRange || attacker.moveHasHit) return;
  attacker.moveHasHit = true;
  const facingDefender = Math.sign(defender.x - attacker.x) === attacker.facing;
  if (!facingDefender) return;
  const blocking = defender.state === STATE.BLOCK || defender.state === STATE.CROUCH;
  if (blocking) {
    defender.hp = Math.max(0, defender.hp - 1);
    defender.state = STATE.BLOCKSTUN;
    defender.stateTime = 0;
    defender.lastBlockstun = move.blockstun;
    defender.vx = attacker.facing * 180;
    defender.flash = 0.08;
    events.push({ type: 'block', hard: false, x: defender.x - attacker.facing * 40, y: defender.y - 90 });
    spawnSparks(particles, defender.x - attacker.facing * 40, defender.y - 90, '#cfe8ff', 6);
    if (defender.hp <= 0) events.push({ type: 'ko', loser: defender, winner: attacker });
  } else {
    defender.hp = Math.max(0, defender.hp - move.damage);
    defender.state = STATE.HIT;
    defender.stateTime = 0;
    defender.lastHitstun = move.hitstun;
    defender.vx = attacker.facing * 320;
    defender.flash = 0.12;
    attacker.meter = Math.min(100, attacker.meter + move.meter);
    defender.meter = Math.min(100, defender.meter + move.meter * 0.5);
    events.push({
      type: 'hit',
      hard: move.damage >= 9,
      x: defender.x - attacker.facing * 40,
      y: defender.y - 90,
      hitstop: move.hitstop,
      shake: move.shake,
    });
    spawnSparks(particles, defender.x - attacker.facing * 40, defender.y - 90, attacker.def.accent, 14);
    if (defender.hp <= 0) events.push({ type: 'ko', loser: defender, winner: attacker });
  }
}

export function spawnSparks(particles, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 320;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.28 + Math.random() * 0.25,
      age: 0,
      size: 2 + Math.random() * 4,
      color,
      gravity: 500,
    });
  }
}

export function spawnDust(particles, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    particles.push({
      x: x + (Math.random() - 0.5) * 40,
      y,
      vx: (Math.random() - 0.5) * 80,
      vy: -20 - Math.random() * 50,
      life: 0.4 + Math.random() * 0.3,
      age: 0,
      size: 3 + Math.random() * 5,
      color: '#d8c9a8',
      gravity: -40,
    });
  }
}

/**
 * Advance one fighter by dt seconds. `input` is {left,right,jump,block,jab,
 * kick,special} (all false for an AI-driven fighter, which the caller fills
 * in first). `other` is the opponent. Returns nothing; hit events are pushed
 * to `events`, projectiles to `projectiles`, particles to `particles`.
 */
export function stepFighter(fighter, other, input, dt, projectiles, particles, events) {
  fighter.stateTime += dt;
  fighter.flash = Math.max(0, fighter.flash - dt);
  const move = fighter.move ? MOVES[fighter.move] : null;

  if (fighter.state === STATE.KO || fighter.state === STATE.WIN) {
    fighter.vx = 0;
    applyPhysics(fighter, dt);
    return;
  }

  if (fighter.state === STATE.HIT) {
    if (fighter.stateTime >= (fighter.lastHitstun || 0.3)) {
      fighter.state = STATE.IDLE;
      fighter.stateTime = 0;
    }
    applyPhysics(fighter, dt);
    return;
  }
  if (fighter.state === STATE.BLOCKSTUN) {
    if (fighter.stateTime >= (fighter.lastBlockstun || 0.18)) {
      fighter.state = STATE.IDLE;
      fighter.stateTime = 0;
    }
    applyPhysics(fighter, dt);
    return;
  }

  if (fighter.state === STATE.ATTACK && move) {
    fighter.moveTime += dt;
    const activeStart = move.startup;
    const activeEnd = move.startup + move.active;
    if (!fighter.moveHasHit && fighter.moveTime >= activeStart && fighter.moveTime <= activeEnd) {
      if (fighter.move !== 'special') tryHit(fighter, other, fighter.move, particles, events);
    }
    if (fighter.moveTime >= move.startup + move.active + move.recovery) {
      fighter.move = null;
      fighter.state = STATE.IDLE;
      fighter.stateTime = 0;
    }
    applyPhysics(fighter, dt);
    return;
  }

  // Neutral: movement and new actions.
  fighter.facing = other.x >= fighter.x ? 1 : -1;
  const wantLeft = input.left;
  const wantRight = input.right;
  const dir = wantLeft && !wantRight ? -1 : wantRight && !wantLeft ? 1 : 0;

  if (input.dash && fighter.dashTime <= 0 && fighter.onGround) {
    fighter.dashTime = PHYSICS.dashTime;
    fighter.dashDir = input.dash;
    spawnDust(particles, fighter.x, GROUND_Y, 6);
    events.push({ type: 'whoosh' });
  }
  if (fighter.dashTime > 0) {
    fighter.dashTime -= dt;
    fighter.vx = fighter.dashDir * PHYSICS.dashSpeed;
    fighter.state = STATE.WALK;
  } else if (input.jump && fighter.onGround) {
    fighter.vy = PHYSICS.jumpVelocity;
    fighter.onGround = false;
    fighter.state = STATE.JUMP;
    fighter.stateTime = 0;
    events.push({ type: 'jump' });
  } else if (input.block && fighter.onGround) {
    fighter.state = STATE.BLOCK;
    fighter.vx = 0;
  } else if (dir !== 0) {
    fighter.vx = dir * PHYSICS.walkSpeed;
    fighter.state = fighter.onGround ? STATE.WALK : STATE.JUMP;
    fighter.walkCycle += dt * 10;
    if (fighter.onGround && Math.floor(fighter.walkCycle) % 12 === 0) {
      spawnDust(particles, fighter.x, GROUND_Y, 1);
    }
  } else {
    fighter.vx = 0;
    fighter.state = fighter.onGround ? STATE.IDLE : STATE.JUMP;
  }

  // Double-tap dash is handled by the caller through input.dash; attacks:
  if (fighter.onGround) {
    if (input.special) {
      if (startSpecial(fighter, projectiles)) events.push({ type: 'special', x: fighter.x, y: fighter.y - 90, color: fighter.def.specialColor });
      else events.push({ type: 'deny' });
    } else if (input.jab) {
      startMove(fighter, 'jab');
      events.push({ type: 'whoosh' });
    } else if (input.kick) {
      startMove(fighter, 'kick');
      events.push({ type: 'whoosh' });
    }
  }
  applyPhysics(fighter, dt);
}

function applyPhysics(fighter, dt) {
  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;
  if (!fighter.onGround) {
    fighter.vy += PHYSICS.gravity * dt;
    if (fighter.y >= GROUND_Y) {
      fighter.y = GROUND_Y;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.state === STATE.JUMP) {
        fighter.state = STATE.IDLE;
        fighter.stateTime = 0;
      }
    }
  }
  fighter.x = Math.max(ARENA.left, Math.min(ARENA.right, fighter.x));
}

/** Push the fighters apart when their bodies overlap. */
export function separate(f1, f2) {
  const minGap = PHYSICS.fighterWidth * 0.8;
  const gap = f2.x - f1.x;
  if (Math.abs(gap) >= minGap) return;
  const push = (minGap - Math.abs(gap)) / 2;
  const dir = gap >= 0 ? 1 : -1;
  f1.x = Math.max(ARENA.left, f1.x - dir * push);
  f2.x = Math.min(ARENA.right, f2.x + dir * push);
}

export function stepProjectiles(projectiles, f1, f2, particles, events, dt) {
  // Opposing projectiles that meet burst into a clash of sparks.
  for (let i = 0; i < projectiles.length; i += 1) {
    for (let j = i + 1; j < projectiles.length; j += 1) {
      const a = projectiles[i];
      const b = projectiles[j];
      if (a.owner === b.owner) continue;
      if (Math.abs(a.x - b.x) < 40 && Math.abs(a.y - b.y) < 30) {
        const midX = (a.x + b.x) / 2;
        const midY = (a.y + b.y) / 2;
        spawnSparks(particles, midX, midY, a.color, 12);
        spawnSparks(particles, midX, midY, b.color, 12);
        events.push({ type: 'hit', hard: false, x: midX, y: midY, hitstop: 0.06, shake: 5 });
        projectiles.splice(j, 1);
        projectiles.splice(i, 1);
        i -= 1;
        break;
      }
    }
  }
  for (let i = projectiles.length - 1; i >= 0; i -= 1) {
    const p = projectiles[i];
    p.x += p.vx * dt;
    p.life -= dt;
    const target = p.owner === f1 ? f2 : f1;
    const hitX = Math.abs(p.x - target.x) < PHYSICS.fighterWidth * 0.6;
    const hitY = p.y > target.y - 150 && p.y < target.y;
    if (hitX && hitY && target.state !== STATE.KO) {
      const blocking = target.state === STATE.BLOCK || target.state === STATE.CROUCH;
      if (blocking) {
        target.hp = Math.max(0, target.hp - 1);
        target.state = STATE.BLOCKSTUN;
        target.stateTime = 0;
        target.lastBlockstun = MOVES.special.blockstun;
        events.push({ type: 'block', hard: false, x: p.x, y: p.y });
        spawnSparks(particles, p.x, p.y, '#cfe8ff', 6);
        if (target.hp <= 0) events.push({ type: 'ko', loser: target, winner: p.owner });
      } else {
        target.hp = Math.max(0, target.hp - MOVES.special.damage);
        target.state = STATE.HIT;
        target.stateTime = 0;
        target.lastHitstun = MOVES.special.hitstun;
        target.vx = Math.sign(p.vx) * 340;
        target.flash = 0.12;
        events.push({ type: 'hit', hard: true, x: p.x, y: p.y, hitstop: MOVES.special.hitstop, shake: MOVES.special.shake });
        spawnSparks(particles, p.x, p.y, p.color, 16);
        if (target.hp <= 0) events.push({ type: 'ko', loser: target, winner: p.owner });
      }
      projectiles.splice(i, 1);
      continue;
    }
    if (p.life <= 0 || p.x < ARENA.left - 80 || p.x > ARENA.right + 80) {
      projectiles.splice(i, 1);
    }
  }
}

export function stepParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt;
    if (p.age >= p.life) particles.splice(i, 1);
  }
}

// ---- AI brain ---------------------------------------------------------------

/**
 * A simple, readable AI: walk into range, poke, block sometimes, jump in
 * occasionally, fire a special when the meter is full. `rng` is seeded in
 * screenshot scenes so the staged fight is deterministic.
 */
export function aiInput(self, other, rng, dt, brain) {
  brain.think -= dt;
  if (brain.think > 0) return brain.last;
  brain.think = 0.12 + rng.next() * 0.18;
  const dist = Math.abs(other.x - self.x);
  const facing = other.x >= self.x ? 1 : -1;
  const out = { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
  const roll = rng.next();
  if (self.meter >= MOVES.special.meterCost && dist > 200 && roll < 0.55) {
    out.special = true;
  } else if (dist > 150) {
    if (facing > 0) out.right = true; else out.left = true;
    if (roll < 0.12) out.jump = true;
  } else if (dist > 95) {
    if (facing > 0) out.right = true; else out.left = true;
    if (roll < 0.25) out.kick = true;
    else if (roll < 0.4) out.jab = true;
  } else if (roll < 0.45) {
    out.jab = true;
  } else if (roll < 0.65) {
    out.kick = true;
  } else if (roll < 0.8) {
    out.block = true;
  } else {
    if (facing > 0) out.left = true; else out.right = true;
  }
  brain.last = out;
  return out;
}

export function createBrain() {
  return { think: 0, last: { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false } };
}
