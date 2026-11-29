// Boot and the one loop: fixed 1/60 s steps, screen state machine
// (title → VS intro → fight → round end → match end), round/timer rules,
// hitstop, KO slow-motion, dash on double-tap, and the ?shot= staging
// path used for screenshots.
//
// ?shot=start|play|special|ko (with &seed=N) stages that scene instead of
// running the loop, paints it twice and sets window.__shotReady.

import { GROUND_Y, KO_SLOWMO_TIME, ROUND_END_TIME, ROUND_INTRO_TIME, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';
import { createRandom } from './random.js';
import { createArena } from './arena.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { aiInput, createBrain, createFighter, separate, spawnDust, spawnSparks, STATE, stepFighter, stepParticles, stepProjectiles } from './fighters.js';
import { createRenderer, SCREEN_MATCH_END, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE, SCREEN_VS, draw } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const DASH_WINDOW = 0.28;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const arena = createArena(rng);
const audio = createAudio();
const renderer = createRenderer(canvas);
const input = createInput(canvas);

function blankInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false, dash: 0 };
}

function createGame() {
  const game = {
    f1: createFighter('kara', 420, 1),
    f2: createFighter('sena', 860, -1),
    projectiles: [],
    particles: [],
    screen: SCREEN_TITLE,
    mode: 'ai',
    round: 1,
    timer: ROUND_TIME,
    time: 0,
    shake: 0,
    hitstop: 0,
    slowmo: 0,
    roundTimer: 0,
    vsTimer: 0,
    roundBanner: '',
    roundWinnerName: '',
    matchWinner: null,
    rng,
    brain1: createBrain(),
    brain2: createBrain(),
    hoverButton: null,
    frozen: false,
    forced: [null, null],
    statusText: 'Ember and Tide, a two-player fighting game. Press Enter to start.',
  };

  game.resetMatch = function () {
    game.f1 = createFighter('kara', 420, 1);
    game.f2 = createFighter('sena', 860, -1);
    game.projectiles = [];
    game.particles = [];
    game.round = 1;
    game.timer = ROUND_TIME;
    game.shake = 0;
    game.hitstop = 0;
    game.slowmo = 0;
    game.roundTimer = 0;
    game.roundBanner = '';
    game.roundWinnerName = '';
    game.matchWinner = null;
    game.forced = [null, null];
  };

  game.startRound = function () {
    game.f1 = createFighter('kara', 420, 1);
    game.f2 = createFighter('sena', 860, -1);
    game.f1.roundsWon = game.f1RoundsWon || 0;
    game.f2.roundsWon = game.f2RoundsWon || 0;
    game.projectiles = [];
    game.particles = [];
    game.timer = ROUND_TIME;
    game.hitstop = 0;
    game.slowmo = 0;
    game.roundTimer = 0;
    game.roundBanner = '';
  };

  game.forceInput = function (playerIndex, partial) {
    game.forced[playerIndex] = { ...(game.forced[playerIndex] || blankInput()), ...partial };
  };

  game.clearForced = function () {
    game.forced = [null, null];
  };

  game.freezeFrame = function () {
    game.frozen = true;
    game.hitstop = 0;
    game.shake = 0;
    game.f1.flash = 0;
    game.f2.flash = 0;
  };

  game.endRound = function (winner, banner) {
    game.roundBanner = banner;
    game.roundWinnerName = winner.def.name;
    winner.roundsWon += 1;
    game.f1RoundsWon = game.f1.roundsWon;
    game.f2RoundsWon = game.f2.roundsWon;
    game.roundTimer = 0;
    game.screen = SCREEN_ROUND_END;
    game.statusText = winner.def.name + ' takes round ' + game.round + '.';
    audio.bell();
  };

  game.handleEvents = function (events) {
    for (const event of events) {
      if (event.type === 'hit') {
        game.hitstop = Math.max(game.hitstop, event.hitstop);
        game.shake = Math.max(game.shake, event.shake);
        audio.hit(event.hard);
      } else if (event.type === 'block') {
        game.shake = Math.max(game.shake, 3);
        audio.block();
      } else if (event.type === 'whoosh') {
        audio.whoosh();
      } else if (event.type === 'jump') {
        audio.jump();
      } else if (event.type === 'special') {
        audio.special();
        spawnSparks(game.particles, event.x, event.y, event.color, 10);
      } else if (event.type === 'ko') {
        event.loser.state = STATE.KO;
        event.loser.stateTime = 0;
        event.winner.state = STATE.WIN;
        event.winner.stateTime = 0;
        game.slowmo = KO_SLOWMO_TIME;
        game.shake = 14;
        audio.ko();
        spawnDust(game.particles, event.loser.x, GROUND_Y, 14);
        game.statusText = 'K.O.! ' + event.winner.def.name + ' wins the round.';
      }
    }
  };

  game.step = function (dt, inputs) {
    game.time += dt;
    if (game.hitstop > 0) {
      game.hitstop -= dt;
      return;
    }
    const scale = game.slowmo > 0 ? 0.3 : 1;
    if (game.slowmo > 0) game.slowmo -= dt;
    const sdt = dt * scale;

    // Chip damage drains toward real HP.
    for (const fighter of [game.f1, game.f2]) {
      if (fighter.chipHp > fighter.hp) fighter.chipHp = Math.max(fighter.hp, fighter.chipHp - 22 * sdt);
    }
    game.shake = Math.max(0, game.shake - 40 * sdt);

    const events = [];
    const in1 = { ...inputs.p1, ...(game.forced[0] || {}) };
    const in2 = { ...inputs.p2, ...(game.forced[1] || {}) };
    stepFighter(game.f1, game.f2, in1, sdt, game.projectiles, game.particles, events);
    stepFighter(game.f2, game.f1, in2, sdt, game.projectiles, game.particles, events);
    separate(game.f1, game.f2);
    stepProjectiles(game.projectiles, game.f1, game.f2, game.particles, events, sdt);
    stepParticles(game.particles, sdt);
    game.handleEvents(events);

    if (game.screen === SCREEN_PLAY) {
      game.timer -= sdt;
      if (game.timer <= 0) {
        game.timer = 0;
        const winner = game.f1.hp === game.f2.hp
          ? (game.f1.meter >= game.f2.meter ? game.f1 : game.f2)
          : (game.f1.hp > game.f2.hp ? game.f1 : game.f2);
        game.endRound(winner, 'TIME UP');
      }
    }
    if (game.screen === SCREEN_ROUND_END) {
      game.roundTimer += dt;
      if (game.roundTimer >= ROUND_END_TIME) {
        const winner = game.f1.roundsWon >= ROUNDS_TO_WIN ? game.f1 : game.f2.roundsWon >= ROUNDS_TO_WIN ? game.f2 : null;
        if (winner) {
          game.matchWinner = winner;
          game.screen = SCREEN_MATCH_END;
          game.statusText = winner.def.name + ' wins the match.';
        } else {
          game.round += 1;
          game.startRound();
          game.screen = SCREEN_VS;
          game.vsTimer = 0;
        }
      }
    }
    // KO slow-mo finishes the round once the loser is down.
    if (game.slowmo <= 0 && game.screen === SCREEN_PLAY && (game.f1.state === STATE.KO || game.f2.state === STATE.KO)) {
      const winner = game.f1.state === STATE.KO ? game.f2 : game.f1;
      game.endRound(winner, 'K.O.!');
    }
  };

  return game;
}

const game = createGame();
window.__game = game;

function setStatus(text) {
  game.statusText = text;
  status.textContent = text;
}

function titleButtons() {
  return [
    { id: 'ai', x: 390, y: 490, w: 200, h: 52 },
    { id: '2p', x: 690, y: 490, w: 200, h: 52 },
    { id: 'start', x: 490, y: 560, w: 300, h: 56 },
  ];
}

function buttonAt(point, buttons) {
  if (!point) return null;
  for (const b of buttons) {
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) return b.id;
  }
  return null;
}

function startMatch() {
  game.resetMatch();
  game.f1RoundsWon = 0;
  game.f2RoundsWon = 0;
  game.screen = SCREEN_VS;
  game.vsTimer = 0;
  audio.unlock();
  audio.bell();
  setStatus('Round 1. Kara versus Sena.');
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    draw(renderer.ctx, game, arena, scene.screen, game.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  const dashTap = [
    { dir: 0, at: -1 },
    { dir: 0, at: -1 },
  ];

  function dashFor(playerIndex, now) {
    const codes = playerIndex === 0 ? { left: 'KeyA', right: 'KeyD' } : { left: 'ArrowLeft', right: 'ArrowRight' };
    let dash = 0;
    for (const [dir, code] of [[-1, codes.left], [1, codes.right]]) {
      if (input.keyJustPressed(code)) {
        const tap = dashTap[playerIndex];
        if (tap.dir === dir && now - tap.at < DASH_WINDOW) dash = dir;
        tap.dir = dir;
        tap.at = now;
      }
    }
    return dash;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const click = input.takeClick();
    const nowSeconds = now / 1000;

    if (game.screen === SCREEN_TITLE) {
      game.time += elapsed;
      if (input.modePressed()) {
        game.mode = game.mode === 'ai' ? '2p' : 'ai';
        audio.select();
      }
      const hit = buttonAt(click, titleButtons());
      if (hit === 'ai' || hit === '2p') {
        game.mode = hit;
        audio.select();
      } else if (hit === 'start' || input.confirmPressed()) {
        startMatch();
      }
      game.hoverButton = click ? buttonAt(click, titleButtons()) : game.hoverButton;
    } else if (game.screen === SCREEN_VS) {
      game.time += elapsed;
      game.vsTimer += elapsed;
      if (game.vsTimer >= ROUND_INTRO_TIME) {
        game.screen = SCREEN_PLAY;
        audio.bell();
        setStatus('Fight! Round ' + game.round + '.');
      }
    } else if (game.screen === SCREEN_PLAY) {
      const p1 = input.player(0);
      p1.dash = dashFor(0, nowSeconds);
      let p2;
      if (game.mode === 'ai') {
        p2 = aiInput(game.f2, game.f1, rng, STEP, game.brain2);
        p2.dash = 0;
      } else {
        p2 = input.player(1);
        p2.dash = dashFor(1, nowSeconds);
      }
      accumulator += elapsed;
      while (accumulator >= STEP) {
        game.step(STEP, { p1, p2 });
        accumulator -= STEP;
      }
      if (input.pausePressed()) {
        game.screen = SCREEN_PAUSED;
        setStatus('Paused. Press P to resume.');
      }
    } else if (game.screen === SCREEN_PAUSED) {
      if (input.pausePressed() || input.confirmPressed()) {
        game.screen = SCREEN_PLAY;
        setStatus('Fight! Round ' + game.round + '.');
      }
    } else if (game.screen === SCREEN_ROUND_END || game.screen === SCREEN_MATCH_END) {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        game.step(STEP, { p1: blankInput(), p2: blankInput() });
        accumulator -= STEP;
      }
      if (game.screen === SCREEN_MATCH_END) {
        const hit = buttonAt(click, [{ id: 'rematch', x: 490, y: 400, w: 300, h: 56 }]);
        if (hit === 'rematch' || input.confirmPressed()) startMatch();
        if (input.keyJustPressed('Escape')) {
          game.screen = SCREEN_TITLE;
          setStatus('Ember and Tide, a two-player fighting game. Press Enter to start.');
        }
      }
    }

    draw(renderer.ctx, game, arena, game.screen, game.time);
    input.endFrame();
  }
  requestAnimationFrame(frame);
}

setStatus(game.statusText);
if (shot) runShot(shot);
else runGame();
