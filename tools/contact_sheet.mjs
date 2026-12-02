// Sees the entry the way the judge does. The judge is not sent the screenshots whole: it is sent one
// contact sheet with the cover fitted inside 768x480 on top and the others in a row of smaller cells
// beneath, and never enlarged. This composes that sheet from screenshots/ and writes it to
// /tmp/opencode/judge-view.png, so a frame can be judged for legibility at the size it is really seen.
//
//   node tools/contact_sheet.mjs [--out /tmp/opencode/judge-view.png]
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('/usr/lib/node_modules/playwright');
const here = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const index = args.indexOf(name);
  return index === -1 ? fallback : args[index + 1];
};

const shotsDir = resolve(here, flag('--shots-dir', 'screenshots'));
const out = resolve(flag('--out', '/tmp/opencode/judge-view.png'));
const names = readdirSync(shotsDir).filter((name) => !name.startsWith('.') && statSync(resolve(shotsDir, name)).isFile()).sort();

const SHEET = { width: 768, height: 480 };
const cover = names[0];
const rest = names.slice(1);
const cell = { width: Math.floor(SHEET.width / Math.max(1, rest.length)) - 8, height: 132 };

// Images go in as data: URIs: a page set with setContent has no business reading the disk.
const data = (name) => `data:image/jpeg;base64,${readFileSync(resolve(shotsDir, name)).toString('base64')}`;
const html = `<body style="margin:0;background:#111">
<div style="width:${SHEET.width}px;background:#000">
  <img src="${data(cover)}" style="width:${SHEET.width}px;height:${SHEET.height - 40}px;object-fit:contain;display:block">
  <div style="display:flex;gap:8px;padding:4px 0 8px">
    ${rest.map((name) => `<img src="${data(name)}" style="width:${cell.width}px;height:${cell.height}px;object-fit:contain">`).join('')}
  </div>
</div>
</body>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: SHEET.width + 20, height: SHEET.height + 200 } });
await page.setContent(html, { waitUntil: 'load' });
mkdirSync(resolve(out, '..'), { recursive: true });
await page.screenshot({ path: out, fullPage: false });
await browser.close();
console.log(`judge view: cover ${cover} at ${SHEET.width}x${SHEET.height - 40}, then ${rest.join(', ')} at ${cell.width}x${cell.height} → ${out}`);
