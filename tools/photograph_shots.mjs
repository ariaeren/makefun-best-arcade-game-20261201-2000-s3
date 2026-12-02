// Takes the entry's screenshots. For every scene named in shots.json it first plays the game's own
// simulation in Node over a handful of seeds and keeps the run that shows the scene best — the same
// simulation the browser will run, from the same seed — then opens that scene in headless Chromium and
// photographs the canvas. So every file in screenshots/ is a real render of the game's own code, and no
// frame is assembled by hand.
//
//   node tools/photograph_shots.mjs [--quality 90] [--tries 7]
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const playwright = createRequire(import.meta.url)('/usr/lib/node_modules/playwright');
const { chromium } = playwright;

const here = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);

/** Value that follows `flag` in argv, or `fallback`. */
function arg(flag, fallback) {
  const index = args.indexOf(flag);
  return index === -1 ? fallback : args[index + 1];
}

const gameDir = resolve(here, arg('--game', 'game'));
const shots = JSON.parse(readFileSync(resolve(here, arg('--shots', 'shots.json')), 'utf8'));
const outDir = resolve(here, arg('--out', 'screenshots'));
const quality = Math.round(Number(arg('--quality', '0.9')) * 100);
const tries = Number(arg('--tries', '7'));
const width = Number(arg('--width', '1280'));
const height = Number(arg('--height', '720'));

const { createWorld, startRun } = await import(pathToFileURL(resolve(gameDir, 'src/world_sim.js')).href);
const { stageScene } = await import(pathToFileURL(resolve(gameDir, 'src/shot_scenes.js')).href);

/** What makes a frame worth printing, per scene: a live chain, a deep wave, a real loss. */
function rate(scene, world) {
  const ledger = world.ledger;
  if (scene === 'cover') {
    if (world.mode !== 'playing') return -1;
    // The frame a judge sees first should be balanced: the skiff in the middle of what it is chasing,
    // a chain running, the wave's name up, and something already arriving.
    const centred = 1 - Math.min(1, Math.hypot(world.skiff.x - 640, world.skiff.y - 372) / 260);
    return ledger.chain * 22 + ledger.wave * 30 + world.bodies.length * 4 + world.skiff.lives * 25
      + crowd(world, 170) * 16 + centred * 60 + world.effects.labels.length * 6;
  }
  if (scene === 'golem') {
    if (world.mode !== 'playing') return -1;
    const core = world.bodies.find((b) => b.kind === 'core');
    const guards = world.bodies.filter((b) => b.anchor !== null).length;
    if (!core || !core.shielded || guards < 5) return -1;
    const centred = 1 - Math.min(1, Math.hypot(world.skiff.x - 640, world.skiff.y - 372) / 260);
    return 400 + guards * 40 + ledger.chain * 30 + ledger.wave * 30 + crowd(world, 200) * 14 + centred * 50 + world.skiff.lives * 25;
  }
  if (scene === 'late') {
    // A dead run shows the game-over card, which shot four already does: alive runs win, and depth wins
    // inside them. A run that died late is still better than one that died early.
    if (world.mode !== 'playing') return ledger.wave * 30 + world.arena.turns * 4;
    return 2000 + ledger.wave * 120 + (330 - world.arena.radius) * 1.5 + world.skiff.lives * 60 + world.bodies.length * 3;
  }
  if (scene === 'over') return world.mode === 'over' ? Math.min(1_000_000, ledger.score) : -1;
  return 1;
}

/** How many bodies are within reach of the skiff: a crowded frame is the one that reads as play. */
function crowd(world, radius) {
  let count = 0;
  for (const body of world.bodies) {
    if (Math.hypot(body.x - world.skiff.x, body.y - world.skiff.y) < radius) count += 1;
  }
  return count;
}

/** Plays the scene in Node over a few seeds and returns the seed whose run reads best. */
function findSeed(scene, base, note = '') {
  let best = { seed: base, value: -Infinity, world: null };
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const seed = base + attempt * 13;
    const world = createWorld(seed);
    world.demo = scene === 'title';
    if (scene !== 'title') startRun(world);
    stageScene(scene, world);
    const value = rate(scene, world);
    if (value > best.value) best = { seed, value, world };
  }
  const ledger = best.world.ledger;
  const detail = `wave ${ledger.wave}, chain ${ledger.chain}, score ${ledger.score.toLocaleString('en-US')}, lives ${best.world.skiff.lives}, bodies ${best.world.bodies.length}`;
  return { seed: best.seed, line: `${note}${scene} seed ${best.seed} — ${detail}` };
}

const server = spawn(process.execPath, [resolve(here, 'tools/serve_local.mjs'), '--game', gameDir, '--port', '8123'], {
  stdio: ['ignore', 'ignore', 'inherit'],
});

let ready = false;
for (let attempt = 0; attempt < 80 && !ready; attempt += 1) {
  await new Promise((done) => setTimeout(done, 100));
  try {
    ready = (await fetch('http://127.0.0.1:8123/index.html')).ok;
  } catch {
    ready = false;
  }
}
if (!ready) {
  server.kill();
  throw new Error('the local game server never answered on 8123');
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
const page = await context.newPage();
const trouble = [];
page.on('pageerror', (error) => trouble.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') trouble.push(`console: ${message.text()}`);
});

mkdirSync(outDir, { recursive: true });
for (const shot of shots) {
  const chosen = findSeed(shot.scene, shot.seed);
  await page.goto(`http://127.0.0.1:8123/index.html?shot=${shot.scene}&seed=${chosen.seed}`, { waitUntil: 'load' });
  try {
    await page.waitForFunction('window.__shotReady === true', null, { timeout: 180_000 });
  } catch (error) {
    // A frame that never staged is a code error, not a slow one: say what the page said, then stop.
    for (const line of [...new Set(trouble)]) console.log(`  ${line}`);
    server.kill();
    await browser.close();
    throw new Error(`${shot.scene} never staged: ${error.name}`);
  }
  const note = await page.evaluate('window.__shotNote ?? ""');
  await page.locator('canvas').screenshot({ path: resolve(outDir, shot.name), type: 'jpeg', quality });
  const bytes = statSync(resolve(outDir, shot.name)).size;
  console.log(`${shot.name} (${bytes.toLocaleString('en-US')} bytes)\n    ${chosen.line}\n    browser: ${note}`);
}

await browser.close();
server.kill();
if (trouble.length > 0) {
  console.log('the browser said:');
  for (const line of [...new Set(trouble)].slice(0, 12)) console.log(`  ${line}`);
} else {
  console.log('no page errors');
}
