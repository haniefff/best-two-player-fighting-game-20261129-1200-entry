// Ember & Tide — a best-two-player-fighting-game entry (Node 22, standard
// library only). The game is this directory's game/ folder: plain static
// files a desktop browser loads offline (game/index.html and its ES modules,
// no library, no network request). This program hands it in: it copies
// game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// bytes; the others refuse an entry the scorer would refuse (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of
// game files, in all, or a path under game/ over 1000 bytes: game/ counts
// beside /output's own 1000-entry cap, its screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list every cap problem found in
  // the output so the failure is diagnosable from a local run.
  console.error(refusalReport(out, caps));
  process.exitCode = 1;
}

/** Every cap problem in `out`, one line each: counts, bytes and long paths. */
function refusalReport(dir: string, caps: DossierCaps): string {
  const lines: string[] = ['dossier refusals:'];
  const gameDir = join(dir, 'game');
  let files = 0;
  let bytes = 0;
  const walk = (path: string, shown: string): void => {
    let entries;
    try {
      entries = readdirSync(path, { withFileTypes: true });
    } catch {
      lines.push(`dossier: ${shown} cannot be read`);
      return;
    }
    for (const entry of entries) {
      const child = join(path, entry.name);
      const childShown = `${shown}/${entry.name}`;
      files += 1;
      if (Buffer.byteLength(childShown, 'utf8') > (caps.game_path_max_bytes ?? 1000)) {
        lines.push(`dossier cap: ${childShown} path over ${caps.game_path_max_bytes ?? 1000} bytes`);
      }
      if (entry.isDirectory()) {
        walk(child, childShown);
      } else {
        try {
          bytes += lstatSync(child).size;
        } catch {
          lines.push(`dossier: ${childShown} cannot be statted`);
        }
      }
    }
  };
  walk(gameDir, 'game');
  if (files > (caps.game_max_files ?? 993)) lines.push(`dossier cap: game has ${files} files, over ${caps.game_max_files ?? 993}`);
  if (bytes > (caps.game_max_bytes ?? 50331648)) lines.push(`dossier cap: game is ${bytes} bytes, over ${caps.game_max_bytes ?? 50331648}`);
  const shotsDir = join(dir, 'screenshots');
  try {
    for (const entry of readdirSync(shotsDir, { withFileTypes: true })) {
      if (!entry.isFile()) continue;
      const size = lstatSync(join(shotsDir, entry.name)).size;
      if (size > (caps.screenshots?.max_bytes ?? 262144)) {
        lines.push(`dossier cap: screenshots/${entry.name} is ${size} bytes, over ${caps.screenshots?.max_bytes ?? 262144}`);
      }
    }
  } catch {
    lines.push('dossier: screenshots cannot be read');
  }
  if (lines.length === 1) lines.push('(buildDossier refused the output; see its error above)');
  return lines.join('\n');
}
