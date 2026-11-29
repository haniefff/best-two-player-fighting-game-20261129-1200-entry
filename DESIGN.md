# DESIGN — Ember & Tide: Duel of the Twin Shrines

## Concept
A complete, original 2D two-player fighting game on one screen, drawn entirely
with vector shapes on a canvas. Two shrine guardians duel at sunset in a
mountain shrine: **KARA** (ember — red/orange, ember sword) vs **SENA**
(tide — teal/blue, wave fan). No copied characters, names, art or music.

## Flow
Title screen (mode select: VS AI / 2P local, mouse-clickable buttons) →
VS intro (fighters face off, "ROUND 1 — FIGHT!") → fight, best-of-3 rounds,
60-second timer → round end (K.O. / TIME UP, slow-mo on KO) → match winner
screen → rematch (Enter / click) or back to title.

## Fighters & moves
- Shared physics: walk, dash, jump, crouch, block (hold back / S / ↓).
- Jab: fast, short reach, 5 dmg, 6f startup, 10f recovery.
- Kick: slower, long reach, 9 dmg, 12f startup, 18f recovery.
- Special: fireball (Kara) / wave (Sena) projectile, 12 dmg, costs 25 meter.
- Meter (0–100) builds when attacking, landing hits, or taking hits.
- HP 100. Blocking cuts a hit to 1 chip damage and causes blockstun instead
  of hitstun. Throws: none — keep the read game on spacing and specials.

## Feel
Hitstop (freeze frames on connect), screen shake scaled by damage, hit
sparks (particles), KO slow-motion, dust on landing/dash, ember/wave
particles on specials. WebAudio-synthesised SFX only (hit, block, whoosh,
KO boom, round bell) — no audio files, no network.

## Controls
- P1: A/D move, W jump, S block, F jab, G kick, H special.
- P2: ←/→ move, ↑ jump, ↓ block, K jab, L kick, ; or . special.
- Mouse: click menu buttons. Enter confirms / starts. P pauses.
- Default mode is VS AI so the game is playable solo; 2P local selectable
  on the title screen.

## Visuals
Layered sunset arena: gradient sky, sun, far mountains, pagoda silhouette,
torii gate, stone lanterns, wooden floor, drifting dust/ember particles
(parallax). Fighters are vector-drawn (distinct silhouettes and palettes,
pose changes per state: idle, walk, jump, crouch, block, attack, hit, KO).
HUD: health bars with chip-damage (white bar drains after red), super
meters, round timer, round pips, fighter names.

## Tech
- Vanilla JS, ES modules, no libraries, no build step, no network requests.
- Files under game/src/, one clear job each:
  - config.js — constants (arena, moves, timing)
  - random.js — seeded RNG (deterministic screenshots)
  - fighters.js — fighter state, moves, hit resolution, AI brain
  - arena.js — background + particle drawing
  - input.js — keyboard/mouse, P1/P2 mappings
  - audio.js — WebAudio synth SFX
  - render.js — fighters, HUD, screens drawing
  - shots.js — deterministic ?shot= staging
  - main.js — boot, fixed-step loop, screen state machine, rounds
- index.html loads main.js only; everything else is imported relatively.
- Deterministic screenshots via ?shot=start|play|special|ko (seeded, same
  frame every run) + window.__shotReady when painted.

## Screenshots (1280x720 JPEG, each <=256 KiB)
1. 1-start.jpg — title / VS intro scene.
2. 2-play.jpg — mid-fight exchange with a hit spark.
3. 3-special.jpg — both specials clashing mid-screen.
4. 4-ko.jpg — KO moment with a big "K.O." banner.
