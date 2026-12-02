// MAGNETRON's hand-in (Node 22, standard library only). The game is the repository's `game/` folder:
// static files a desktop browser opens offline, no build step and no network request. This program
// copies `game/` and `screenshots/` to the run's output directory and writes `dossier.json` beside them
// with `buildDossier` from the kit's vendor library, which is what the judge is shown: the screenshots
// as one sheet and an outline of the game's own source.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// It then prints what the dossier is made of, so a local run shows the same thing the gate will read.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

// The game files must exist before anything else: a dossier describes them, and the scorer reads them
// from the output, never from the repository.
copy('game');
copy('screenshots');

/** Copies one folder of the repository into the run's output, fresh. */
function copy(folder: string): void {
  const from = join(here, folder);
  if (!existsSync(from)) throw new Error(`${folder}/ is missing beside main.ts`);
  const to = join(out, folder);
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
}

const dossier = buildDossier(out, caps);
if (dossier.length > 1_5 * 1024 * 1024) throw new Error(`dossier.json is ${dossier.length} bytes, over 1.5 MiB`);
writeFileSync(join(out, 'dossier.json'), dossier);

// A short receipt, so a run shows what was handed in without printing the dossier itself.
const bytes = (path: string): number => statSync(path).size;
const listing = (folder: string): string[] => {
  const root = join(out, folder);
  const walk = (rel: string): string[] =>
    readdirSync(join(root, rel), { withFileTypes: true }).flatMap((entry) => {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      return entry.isDirectory() ? walk(path) : [path];
    });
  return walk('');
};

const shots = listing('screenshots');
const game = listing('game');
console.log(`handed in ${game.length} game files (${game.reduce((sum, name) => sum + bytes(join(out, 'game', name)), 0)} bytes)`);
console.log(`handed in ${shots.length} screenshots: ${shots.map((name) => `${name} ${bytes(join(out, 'screenshots', name)).toLocaleString('en-US')}B`).join(', ')}`);
console.log(`dossier.json ${dossier.length.toLocaleString('en-US')} bytes`);
