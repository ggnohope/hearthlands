#!/usr/bin/env node
// Redraws the pictures the 3D look uses for cards, buttons and icons (client/src/theme/diorama/img/*.webp)
// from the board's own models, and the still pictures of the title screen (names dusk and dusk-tall,
// client/src/features/home/img). Run it after changing a model in client/src/board3d/models.
//
//   1. cd client && npm run dev
//   2. cd client && npm i --no-save playwright && npx playwright install chromium   (once)
//   3. node scripts/render-sprites.mjs [client=http://localhost:5173] [name ...]

import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const base = (process.argv[2] || 'http://localhost:5173').replace(/\/+$/, '');
const only = process.argv.slice(3);
const out = path.join(here, '../client/src/theme/diorama/img');
mkdirSync(out, { recursive: true });

function loadPlaywright() {
  for (const from of [path.join(here, 'x.js'), path.join(process.cwd(), 'x.js'), path.join(here, '../client/x.js')]) {
    try {
      return createRequire(from)('playwright');
    } catch { /* try the next place */ }
  }
  console.error('Playwright not found. Install it: cd client && npm i --no-save playwright && npx playwright install chromium');
  process.exit(2);
}

const browser = await loadPlaywright().chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
await page.goto(`${base}/?studio`);
await page.waitForFunction(() => window.studio, null, { timeout: 30000 });
const names = (await page.evaluate(() => window.studio.names)).filter((n) => !only.length || only.includes(n));
for (const name of names) {
  const url = await page.evaluate((n) => window.studio.render(n), name);
  const data = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(path.join(out, `${name}.webp`), data);
  console.log(name, `${(data.length / 1024).toFixed(1)} KB`);
}

// The title screen without its form, as the still that shows before (or instead of) the live scene.
const stills = { dusk: { width: 1600, height: 1000 }, 'dusk-tall': { width: 780, height: 1688 } };
for (const [name, viewport] of Object.entries(stills)) {
  if (only.length && !only.includes(name)) continue;
  const home = await browser.newPage({ viewport });
  await home.addInitScript(() => {
    localStorage.setItem('hl.3d.force', '1');
    localStorage.setItem('hl.3d.quality', 'high');
  });
  await home.goto(base);
  await home.addStyleTag({ content: '.home > :not(.home-scene) { visibility: hidden } .home-scene canvas { transition: none !important }' });
  await home.waitForSelector('.home-scene.live', { timeout: 120000 });
  const png = (await home.screenshot()).toString('base64');
  const url = await home.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.76);
  }, png);
  const data = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(path.join(here, `../client/src/features/home/img/${name}.webp`), data);
  console.log(name, `${(data.length / 1024).toFixed(1)} KB`);
  await home.close();
}
await browser.close();
