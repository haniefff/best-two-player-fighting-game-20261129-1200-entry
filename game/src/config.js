// Shared constants for Ember & Tide: arena size, physics, moves, timing.
// Every number the fight uses lives here so tuning is one file.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const GROUND_Y = 600;
export const ARENA = { left: 90, right: 1190 };
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

export const PHYSICS = {
  walkSpeed: 260,
  dashSpeed: 560,
  dashTime: 0.16,
  jumpVelocity: -880,
  gravity: 2400,
  fighterWidth: 64,
  fighterHeight: 132,
  pushback: 46,
};

export const MOVES = {
  jab: { damage: 5, range: 84, startup: 0.10, active: 0.07, recovery: 0.16, hitstun: 0.30, blockstun: 0.18, meter: 7, hitstop: 0.05, shake: 4 },
  kick: { damage: 9, range: 128, startup: 0.20, active: 0.08, recovery: 0.30, hitstun: 0.42, blockstun: 0.26, meter: 11, hitstop: 0.08, shake: 7 },
  special: { damage: 12, range: 9999, startup: 0.28, active: 0.10, recovery: 0.38, hitstun: 0.45, blockstun: 0.28, meterCost: 25, meter: 0, hitstop: 0.10, shake: 9 },
};

export const PROJECTILE = { speed: 520, width: 46, height: 34, life: 1.6 };

export const FIGHTERS = {
  kara: {
    id: 'kara',
    name: 'KARA',
    title: 'Ember Blade',
    body: '#c33d1e',
    dark: '#7e1f0e',
    accent: '#ff9a3c',
    glow: '#ffb347',
    specialName: 'Ember Surge',
    specialColor: '#ff7a1a',
  },
  sena: {
    id: 'sena',
    name: 'SENA',
    title: 'Tide Fan',
    body: '#0e7d8c',
    dark: '#084a56',
    accent: '#4de3d1',
    glow: '#7ff5e6',
    specialName: 'Tide Breaker',
    specialColor: '#2fb8e8',
  },
};

export const SCREENS = {
  TITLE: 'title',
  VS: 'vs',
  FIGHT: 'fight',
  ROUND_END: 'round_end',
  MATCH_END: 'match_end',
  PAUSED: 'paused',
};

export const ROUND_INTRO_TIME = 1.6;
export const KO_SLOWMO_TIME = 1.4;
export const ROUND_END_TIME = 2.2;
