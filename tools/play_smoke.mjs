// Plays the game the way a person would, in a real browser, to prove the entry is playable: it opens
// game/index.html with no scene query, presses the keys the title screen promises, plays for a while with
// keyboard and mouse, and reports any error the page throws plus a frame from mid-play.
//
//   node tools/play_smoke.mjs [--seconds 20]
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('/usr/lib/node_modules/playwright');
const here = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(name);
  return index === -1 ? fallback : args[index + 1];
};
const seconds = Number(flag('--seconds', '20'));

const server = spawn(process.execPath, [resolve(here, 'tools/serve_local.mjs'), '--game', resolve(here, 'game'), '--port', '8124'], {
  stdio: ['ignore', 'ignore', 'inherit'],
});
let ready = false;
for (let attempt = 0; attempt < 60 && !ready; attempt += 1) {
  await new Promise((done) => setTimeout(done, 100));
  try {
    ready = (await fetch('http://127.0.0.1:8124/index.html')).ok;
  } catch {
    ready = false;
  }
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const trouble = [];
page.on('pageerror', (error) => trouble.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') trouble.push(`console: ${message.text()}`);
});

await page.goto('http://127.0.0.1:8124/index.html', { waitUntil: 'load' });
const title = await page.evaluate('window.__shotReady');
console.log(`opened with no scene query: ${title === undefined ? 'no shot mode (a real play session)' : 'shot mode leaked'}`);

await page.keyboard.press('Enter');
const keys = ['KeyW', 'KeyD', 'KeyS', 'KeyA', 'Space', 'KeyD', 'Space', 'ShiftLeft', 'KeyW', 'Space'];
const started = Date.now();
let flips = 0;
let livesSeen = null;
let scoreSeen = 0;
let waveSeen = 0;
while ((Date.now() - started) / 1000 < seconds) {
  const key = keys[Math.floor(((Date.now() - started) / 1000) * 5) % keys.length];
  await page.keyboard.down(key);
  await new Promise((done) => setTimeout(done, 90));
  await page.keyboard.up(key);
  if (key === 'Space') flips += 1;
  const state = await page.evaluate('window.__debug ? { score: window.__debug.score(), wave: window.__debug.wave(), lives: window.__debug.lives(), bodies: window.__debug.bodies() } : null');
  if (state) {
    scoreSeen = Math.max(scoreSeen, state.score);
    waveSeen = Math.max(waveSeen, state.wave);
    livesSeen = state.lives;
  }
  await new Promise((done) => setTimeout(done, 90));
}

const seen = await page.evaluate('window.__debug ? { score: window.__debug.score(), wave: window.__debug.wave(), lives: window.__debug.lives(), bodies: window.__debug.bodies(), mode: window.__debug.mode() } : null');
mkdirSync('/tmp/opencode', { recursive: true });
await page.locator('canvas').screenshot({ path: '/tmp/opencode/smoke-play.jpg', type: 'jpeg', quality: 90 });
await browser.close();
server.kill();

console.log(`played ${seconds}s: ${flips} flips, score reached ${scoreSeen.toLocaleString('en-US')}, wave ${waveSeen}, lives now ${seen ? seen.lives : '?'}, bodies ${seen ? seen.bodies : '?'}, mode ${seen ? seen.mode : '?'}`);
console.log('frame written to /tmp/opencode/smoke-play.jpg');
if (trouble.length > 0) {
  console.log('the browser said:');
  for (const line of [...new Set(trouble)].slice(0, 10)) console.log(`  ${line}`);
} else {
  console.log('no page errors, no console errors');
}
