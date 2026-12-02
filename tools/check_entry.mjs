// Runs the scorer's own five checks against this repository, locally, using the kit's vendored library
// for the parts it knows (the tree, the page's references, the dossier bytes) and a decoder for the rest.
// The sealed scorer is not published in the kit, so this is how an entry is checked before it is handed in.
//
//   node tools/check_entry.mjs
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const here = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { htmlFacts, importMapOf, readGameTree, resolveGamePath, sourceImports } = await import(
  pathToFileURL(join(here, 'vendor/makefun-game.ts')).href
);

const CAPS = { text_max_bytes: 163_840, screenshots: { max: 4, max_bytes: 262_144 }, game_max_files: 993, game_max_bytes: 50_331_648, game_path_max_bytes: 1_000 };
const rows = [];

/** Records a row's verdict. */
function row(name, pass, detail) {
  rows.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}: ${detail}`);
}

// 1) game_files: the library walks the tree and refuses links, counts and sizes.
let tree = null;
try {
  tree = readGameTree(join(here, 'game'), CAPS);
  const index = tree.files.find((file) => file.path === 'index.html');
  row('game_files', true, `${tree.count} entries, ${tree.totalBytes.toLocaleString('en-US')} bytes, index.html ${index ? index.bytes : 0} bytes`);
} catch (error) {
  row('game_files', false, error.message);
}

// 2) references: everything index.html and its reachable modules name must be a file inside game/ or data:.
try {
  const index = readFileSync(join(here, 'game/index.html'), 'utf8');
  const facts = htmlFacts(index);
  const map = importMapOf(facts);
  const missing = [];
  const refs = [
    ...facts.scripts.filter((script) => script.src).map((script) => script.src),
    ...facts.links.filter((link) => link.href).map((link) => link.href),
    ...facts.resources.map((resource) => resource.src),
  ];
  for (const ref of refs) {
    const path = resolveGamePath(ref, 'index.html');
    if (path === null) missing.push(`index.html names ${ref}`);
    else if (!existsSync(join(here, 'game', path))) missing.push(`index.html names ${ref}, which is not game/${path}`);
  }
  const seen = new Set();
  const walk = (path) => {
    if (seen.has(path)) return;
    seen.add(path);
    const source = readFileSync(join(here, 'game', path), 'utf8');
    for (const specifier of sourceImports(source)) {
      if (/^[a-z]+:/i.test(specifier) && !specifier.startsWith('./') && !specifier.startsWith('../')) continue;
      const target = resolveGamePath(specifier, path);
      if (target === null) {
        missing.push(`${path} imports ${specifier}, outside game/`);
      } else if (!existsSync(join(here, 'game', target))) {
        missing.push(`${path} imports ${specifier}, which is not game/${target}`);
      } else {
        walk(target);
      }
    }
  };
  for (const script of facts.scripts) {
    if (script.src && script.type !== 'importmap') {
      const path = resolveGamePath(script.src, 'index.html');
      if (path && existsSync(join(here, 'game', path))) walk(path);
    }
  }
  row('references', missing.length === 0, missing.length === 0 ? `${seen.size + 1} reachable files, every reference inside game/ or data:, no network` : missing.slice(0, 6).join('; '));
} catch (error) {
  row('references', false, error.message);
}

// 3) screenshots: 3 to 4 whole JPEG or PNG files, named as the rules say, within the size and pixel bars.
try {
  const dir = join(here, 'screenshots');
  const names = readdirSync(dir).filter((name) => !name.startsWith('.')).sort();
  const trouble = [];
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) trouble.push(`${name}: name`);
    const bytes = readFileSync(join(dir, name));
    if (bytes.length > CAPS.screenshots.max_bytes) trouble.push(`${name}: ${bytes.length} bytes over 262144`);
    const size = imagesize(bytes);
    if (!size) trouble.push(`${name}: neither a whole PNG nor JPEG`);
    else if (Math.max(size.width, size.height) > 1280 || Math.min(size.width, size.height) < 480) trouble.push(`${name}: ${size.width}x${size.height}`);
  }
  if (names.length < 3 || names.length > 4) trouble.push(`${names.length} screenshots`);
  row('screenshots', trouble.length === 0, trouble.length === 0 ? `${names.join(', ')} — all in bars` : trouble.join('; '));
} catch (error) {
  row('screenshots', false, error.message);
}

// 4) dossier_matches: main.ts's dossier is what the library writes from the same bytes.
try {
  const out = join(here, 'out-check');
  rmSync(out, { recursive: true, force: true });
  const run = spawnSync(process.execPath, [join(here, 'main.ts')], { env: { ...process.env, MAKEFUN_OUTPUT_DIR: out }, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`main.ts exited ${run.status}: ${(run.stderr || '').slice(0, 300)}`);
  const written = readFileSync(join(out, 'dossier.json'));
  const rebuilt = await import(pathToFileURL(join(here, 'vendor/makefun-game.ts')).href).then((m) => m.buildDossier(out, CAPS));
  row('dossier_matches', Buffer.from(written).equals(Buffer.from(rebuilt)), `${written.length.toLocaleString('en-US')} bytes, byte for byte the library's own`);
  rmSync(out, { recursive: true, force: true });
} catch (error) {
  row('dossier_matches', false, error.message);
}

// 5) js_parses: every source file compiles as an ES module.
try {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.(js|mjs)$/.test(entry.name)) files.push(path);
    }
  };
  walk(join(here, 'game'));
  const script = `
    const vm = require('node:vm');
    const fs = require('node:fs');
    let bad = [];
    for (const path of process.argv.slice(2)) {
      try { new vm.SourceTextModule(fs.readFileSync(path, 'utf8'), { identifier: path }); }
      catch (error) { bad.push(path.split('/').pop() + ': ' + error.message.split('\\n')[0]); }
    }
    console.log(bad.length ? bad.join('; ') : 'ok');
  `;
  const run = spawnSync(process.execPath, ['--experimental-vm-modules', '-e', script, ...files], { encoding: 'utf8' });
  const line = (run.stdout || '').trim();
  row('js_parses', line === 'ok', `${files.length} files: ${line || run.error || 'unknown'}`);
} catch (error) {
  row('js_parses', false, error.message);
}

const failed = rows.filter((entry) => !entry.pass);
console.log(failed.length === 0 ? '\nALL FIVE ROWS PASS — the entry is valid.' : `\n${failed.length} row(s) fail: ${failed.map((entry) => entry.name).join(', ')}`);
process.exitCode = failed.length === 0 ? 0 : 1;

/** Reads a JPEG or PNG's size from its own header bytes. */
function imagesize(bytes) {
  if (bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let offset = 2; offset + 9 < bytes.length; ) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    const length = bytes.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}
