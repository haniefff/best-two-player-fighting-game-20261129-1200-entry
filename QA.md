# QA — Ember & Tide: Duel of the Twin Shrines

Run: 2026-11-29 ~19:50 WIB. Server: `node serve.ts --port 8080`.
Browser: headless Chromium (Playwright, viewport 1280x720).
QA script (scratch, not part of the entry): `/tmp/ember-qa/qa.js`.

## Result: 22/22 PASS

### Screenshots (?shot=, seed=1, JPEG quality 85)
| File | Bytes | Cap | Scene state observed |
|---|---|---|---|
| 1-start.jpg | 85,979 | ≤262,144 | title screen, HP 100/100 |
| 2-play.jpg | 67,097 | ≤262,144 | play, HP 27/18, 17 particles (hit spark) |
| 3-special.jpg | 70,115 | ≤262,144 | play, HP 100/100, 46 particles (special clash burst) |
| 4-ko.jpg | 72,033 | ≤262,144 | round_end, banner "K.O.!", HP 81/0, winner KARA |

All four are 1280x720 (verified by parsing JPEG headers). Determinism:
`?shot=play&seed=1` rendered twice → byte-identical (67,097 vs 67,097).

### Playthrough (keyboard simulation, VS CPU then scripted 2P checks)
| Test | Result | Evidence |
|---|---|---|
| Title screen loads | PASS | screen=title, window.__game present, HP 100/100 |
| VS intro → fight | PASS | screen=play after Enter + 2.2 s, timer 59.18 |
| Timer counts down | PASS | 59.18 → 57.12 over 2 s |
| P1 walks right (D) | PASS | x 400 → 638 |
| P1 jumps (W) | PASS | onGround=false mid-jump |
| P1 jab damages P2 | PASS | HP 100 → 95 (jab dmg 5) |
| P1 kick damages P2 | PASS | HP 95 → 86 (kick dmg 9) |
| P1 special fires + costs meter | PASS | meter 100 → 75, P2 HP 86 → 74 |
| Block cuts hit to chip damage | PASS | two blocked jabs: HP 80 → 78 (1 chip each), state=block |
| Round ends with KO winner | PASS | screen=round_end, banner "K.O.!", winner KARA, roundsWon 1 |
| Round 2 starts | PASS | screen=vs, round=2 |
| Match ends, winner screen | PASS | screen=match_end, winner KARA |
| Rematch works (Enter) | PASS | screen=vs, round=1 |

### Hygiene
- No console errors/warnings, no page errors, no failed requests, no
  external requests (all requests to localhost:8080 only).
- `grep -rE "https?://|//host" game/` → no matches (zero network references).
- `main.ts` run twice (`MAKEFUN_OUTPUT_DIR=out` / `out2`): both succeed,
  `dossier.json` byte-identical (457,686 bytes, cap 1.5 MiB).
- Sizes: `game/` 60,791 bytes total, 10 files (cap 48 MiB / 993 files);
  `game/index.html` 890 bytes (cap 1 MiB).

## Bugs found and fixed during QA
1. **Chip-damage KO missing** — HP reaching 0 through blocked chip damage
   never pushed the `ko` event, so the round could stall at 0 HP. Fixed in
   `fighters.js` (both melee-block and projectile-block paths now push `ko`
   when HP hits 0).
2. **Screenshot flash** — a fighter frozen mid hit-flash rendered white in
   `2-play.jpg`. Fixed: `freezeFrame()` clears both fighters' flash.
3. **Special shot had no visible clash** — at 0.55 s the projectiles had
   already passed. Fixed: freeze at 0.32 s, clash sparks visible mid-screen.
4. **Title fighters hidden** — the two fighters stood behind the menu cards.
   Fixed: on the title screen they pose at the flanks (x=170 / x=1110).
5. QA script fixes only (not game bugs): scripted tests now run in 2P mode
   so the AI cannot interfere, block test resets P2 to clean idle first,
   KO loops step back into range after knockback (a hit pushes the defender
   ~96 px, beyond jab range 84 — intended spacing mechanic).
