// Deterministic screenshot scenes behind ?shot=start|play|special|ko.
// Each one plays the real fight forward from a fresh match with a seeded
// RNG and scripted/AI inputs, then freezes on a frame that shows the game
// at its best — so the same seed always gives the same frame.

import { STEP } from './config.js';
import { createBrain, aiInput } from './fighters.js';
import { SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_TITLE, SCREEN_VS } from './render.js';

const SAMPLE = STEP;

/**
 * Step a live match forward `seconds` with both fighters AI-driven.
 * `script` is an optional function(stepIndex, game) that can force inputs
 * or state (used to guarantee a hit spark or a KO on cue). Returns the
 * number of steps run.
 */
export function playForward(game, seconds, script) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (script) script(i, game);
    game.step(SAMPLE, {
      p1: aiInput(game.f1, game.f2, game.rng, SAMPLE, game.brain1),
      p2: aiInput(game.f2, game.f1, game.rng, SAMPLE, game.brain2),
    });
    if (game.screen === SCREEN_ROUND_END || game.screen === 'match_end') break;
  }
  return steps;
}

/**
 * Stage the named scene on a fresh match and return the screen to draw.
 * - start: title screen, fighters posed on the shrine stage.
 * - play: mid-fight exchange frozen just after a jab lands (spark visible).
 * - special: both fighters fire their specials at once; projectiles meet.
 * - ko: a round fought to its end, frozen on the K.O. banner.
 */
export function stageShot(name, game) {
  // Particles spawn with Math.random; seed it during staging so the frame
  // is identical every run, then restore the real one.
  const realRandom = Math.random;
  Math.random = () => game.rng.next();
  try {
    return stageShotSeeded(name, game);
  } finally {
    Math.random = realRandom;
  }
}

function stageShotSeeded(name, game) {
  game.resetMatch();
  game.mode = 'ai';
  if (name === 'start') {
    game.screen = SCREEN_TITLE;
    game.time = 3.2;
    return { screen: SCREEN_TITLE };
  }
  if (name === 'special') {
    game.startRound();
    game.screen = SCREEN_PLAY;
    game.f1.x = 470;
    game.f2.x = 810;
    game.f1.meter = 100;
    game.f2.meter = 100;
    // Both fire on cue; freeze while the clash sparks are still in the air.
    playForward(game, 0.32, (i, g) => {
      if (i === 2) {
        g.f1.meter = 100;
        g.f2.meter = 100;
        g.forceInput(0, { special: true });
        g.forceInput(1, { special: true });
      }
    });
    game.freezeFrame();
    return { screen: SCREEN_PLAY };
  }
  if (name === 'ko') {
    game.startRound();
    game.screen = SCREEN_PLAY;
    game.f2.hp = 14;
    game.f2.chipHp = 14;
    // P1 closes in and finishes the round; freeze on the K.O. banner.
    playForward(game, 12, (i, g) => {
      if (g.f2.hp <= 0) return;
      if (i % 30 < 15) g.forceInput(0, { right: true });
      else g.forceInput(0, { kick: true });
    });
    if (game.f2.hp > 0) {
      // Fallback: the scripted finish, so the scene is a KO either way.
      game.f2.hp = 0;
      game.f2.chipHp = 0;
      game.f2.state = 'ko';
      game.endRound(game.f1, 'K.O.!');
    }
    game.freezeFrame();
    return { screen: SCREEN_ROUND_END };
  }
  // play: fight until a hit lands, then freeze a few frames later so the
  // spark particles are still in the air.
  game.startRound();
  game.screen = SCREEN_PLAY;
  let hitSeen = -1;
  playForward(game, 20, (i, g) => {
    if (hitSeen < 0 && g.particles.length > 4 && g.f1.state === 'hit') hitSeen = i;
  });
  game.freezeFrame();
  return { screen: SCREEN_PLAY };
}

export function createShotBrains() {
  return { brain1: createBrain(), brain2: createBrain() };
}
