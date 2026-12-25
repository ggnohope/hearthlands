#!/usr/bin/env node
// Browser check of the whole interface: home, rules book, gallery, lobby and real games at desktop
// (1440x900), phone portrait (390x844) and phone landscape (844x390), in both looks and both languages.
// One browser tab plays a seat; the other seats are bots over WebSocket. Along the way it exercises
// the rules reference, layout customization (drag and drop on desktop, board resize, tray, pins and
// the folded hand on phones), the robber/pirate choice (through the pirate lesson), a built bridge
// (through the rivers lesson), dropped and dead sockets, a second tab, removing players and a table
// that is gone, the private card effects (a stolen card, a bought card shown before it joins the
// hand), the volume sliders and the trade offer timer, the 3D table (on software graphics), and checks that nothing scrolls sideways and that the page logs no errors.
// Screenshots go to the output folder.
//
//   1. Start the server:      cd server && ./mvnw spring-boot:run
//   2. Start the dev client:  cd client && npm run dev
//   3. Install Playwright once, without touching package.json:
//        cd client && npm i --no-save playwright && npx playwright install chromium
//   4. node scripts/ui-check.mjs [client=http://localhost:5173] [out=<tmp>/hearthlands-ui-check]
//      ONLY=home,base,ck-sea,six,pirate,bridge,connection,fx,offer,3d runs a subset; a failed step leaves a FAILED-*.png screenshot.
//
// Needs Node 22+ (global WebSocket). Exits 1 if any check failed; every failure is listed at the end.

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const base = (process.argv[2] || 'http://localhost:5173').replace(/\/+$/, '');
const out = process.argv[3] || path.join(tmpdir(), 'hearthlands-ui-check');
const wsUrl = base.replace(/^http/, 'ws') + '/ws';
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
const { chromium } = loadPlaywright();

const VIEWS = {
  desk: { width: 1440, height: 900 },
  tall: { width: 390, height: 844 },
  wide: { width: 844, height: 390 },
};
const failures = [];
let shots = 0;

function check(ok, what) {
  if (ok) console.log(`  ok   ${what}`);
  else {
    console.log(`  FAIL ${what}`);
    failures.push(what);
  }
  return ok;
}
/** Runs one interaction; on an exception records a failure (with a screenshot of the moment). */
async function attempt(what, fn, page) {
  try {
    await fn();
  } catch (e) {
    check(false, `${what}: ${String(e.message).split('\n')[0]}`);
    if (page) await shot(page, `FAILED-${what.replace(/\W+/g, '-')}`).catch(() => {});
  }
}
async function shot(page, name) {
  const file = path.join(out, `${String(++shots).padStart(2, '0')}-${name}.png`);
  await page.screenshot({ path: file });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------------- bots

class Bot {
  constructor(name) {
    this.name = name;
    this.state = null;
  }
  open() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = () => reject(new Error(`cannot connect to ${wsUrl}; is the server running?`));
      this.ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.t === 'state') this.state = msg;
        if (msg.t === 'kicked') this.kicked = true;
      };
    });
  }
  send(msg) {
    this.ws.send(JSON.stringify(msg));
  }
}

// ---------------------------------------------------------------------------------- the player's tab

/** Lets the test read the tab's latest server state and send on its socket. */
function captureSocket() {
  const Orig = window.WebSocket;
  window.__hl = { state: null, ws: null };
  window.WebSocket = class extends Orig {
    constructor(...args) {
      super(...args);
      window.__hl.ws = this;
      this.gotState = false; // this very socket has been sent the table (not just an older one)
      this.addEventListener('message', (e) => {
        try {
          const m = JSON.parse(e.data);
          if (m.t === 'state') {
            window.__hl.state = m;
            this.gotState = true;
          }
        } catch { /* not JSON */ }
      });
    }
  };
}

async function newTab(browser, view, lang) {
  const context = await browser.newContext({ viewport: VIEWS[view], deviceScaleFactor: view === 'desk' ? 1 : 2, hasTouch: view !== 'desk' });
  await context.addInitScript(captureSocket);
  await context.addInitScript((l) => {
    if (!sessionStorage.getItem('ui-check')) {
      localStorage.setItem('hl.lang', l);
      localStorage.removeItem('hl.layout');
      sessionStorage.setItem('ui-check', '1');
    }
  }, lang);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log(`  page error: ${e.message.split('\n')[0]}`); });
  page.on('console', (m) => m.type() === 'error' && !/WebSocket|ERR_CONNECTION/.test(m.text()) && errors.push(m.text()));
  page.errors = errors;
  return page;
}

const tabState = (page) => page.evaluate(() => window.__hl.state);
const tabSend = (page, msg) => page.evaluate((m) => window.__hl.ws.send(JSON.stringify(m)), msg);
async function until(fn, what, ms = 20000) {
  const t0 = Date.now();
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}`);
    await sleep(150);
  }
}

async function noSideScroll(page, where) {
  const { sw, w } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth }));
  check(sw <= w + 1, `${where}: no sideways scroll (${sw} <= ${w})`);
}
async function fitsScreen(page, where) {
  const { sh, h } = await page.evaluate(() => ({ sh: document.documentElement.scrollHeight, h: window.innerHeight }));
  check(sh <= h + 1, `${where}: game fits the screen (${sh} <= ${h})`);
}
const layoutPrefs = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('hl.layout') || 'null'));

/** Pointer drag with intermediate moves, so pointermove handlers see a real gesture. */
async function drag(page, from, to, steps = 12) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
  await page.mouse.up();
}
async function center(locator) {
  const b = await locator.boundingBox();
  if (!b) throw new Error('element not visible');
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, box: b };
}

// ---------------------------------------------------------------------------------- pages outside a game

async function checkHome(browser, view, lang) {
  console.log(`\nHome and rules book (${view}, ${lang})`);
  const page = await newTab(browser, view, lang);
  await page.goto(base + '/');
  await page.locator('.home-card').waitFor();
  await shot(page, `home-${view}-${lang}`);
  await noSideScroll(page, `home ${view}`);
  await page.locator('.learn-btns button').nth(1).click();
  await page.locator('.book-page').waitFor();
  check(await page.locator('.book-page h2').isVisible(), 'rules book opens');
  await shot(page, `book-base-${view}-${lang}`);
  // Narrow screens pick the mode from a select, wider ones from the side list.
  const useSelect = VIEWS[view].width <= 760;
  check(await page.locator(useSelect ? '.book-select select' : '.book-nav').isVisible(), `rules book uses ${useSelect ? 'a select' : 'the side list'}`);
  if (useSelect) await page.locator('.book-select select').selectOption('citiesKnights');
  else await page.locator('.book-nav button', { hasText: lang === 'vi' ? 'Hiệp sĩ & man rợ' : 'Knights & barbarians' }).click();
  check((await page.locator('.book-page .gcard').count()) === 25, 'Knights & barbarians lists all 25 progress cards');
  check(await page.evaluate(() => location.hash === '#citiesKnights'), 'mode is in the address (#citiesKnights)');
  await page.locator('.rule-edges details').first().locator('summary').click();
  check(await page.locator('.rule-edges details[open]').count() === 1, 'edge case opens');
  await shot(page, `book-ck-${view}-${lang}`);
  await page.locator('.rule-cards').first().scrollIntoViewIfNeeded();
  await shot(page, `book-ck-cards-${view}-${lang}`);
  await noSideScroll(page, `rules book ${view}`);
  // Every mode renders.
  const ids = await page.locator('.book-select option').evaluateAll((os) => os.map((o) => o.value));
  let rendered = 0;
  for (let i = 0; i < ids.length; i++) {
    if (!useSelect) await page.locator('.book-nav button').nth(i).click();
    else await page.locator('.book-select select').selectOption(ids[i]);
    if (await page.locator('.book-page .rule-quick li').count() > 0) rendered++;
  }
  check(rendered === ids.length && ids.length === 11, `all ${ids.length} modes render (${rendered})`);
  await page.locator('.learn-head button').first().click();
  check(await page.locator('.home-card').isVisible(), 'back from rules book to home');
  if (view === 'desk') {
    await page.goto(base + '/?gallery');
    await page.waitForTimeout(400);
    await shot(page, `gallery-${lang}`);
    await page.evaluate(() => document.querySelector('.gallery-cards')?.scrollIntoView());
    await shot(page, `gallery-cards-${lang}`);
  }
  check(page.errors.length === 0, `no page errors (${page.errors.slice(0, 2).join(' | ')})`);
  await page.context().close();
}

// ---------------------------------------------------------------------------------- a real game

async function startGame(browser, { label, lang, players, settings }) {
  console.log(`\nGame: ${label} (${lang})`);
  const page = await newTab(browser, 'desk', lang);
  await page.goto(base + '/');
  await page.locator('input[name=nickname]').fill('Tester');
  await page.locator('.home-card button.primary').first().click();
  const room = await until(async () => (await tabState(page))?.room?.code, 'room');
  const bots = Array.from({ length: players - 1 }, (_, i) => new Bot(`Bot${i + 1}`));
  for (const b of bots) {
    await b.open();
    b.send({ t: 'join', code: room, name: b.name });
  }
  await until(async () => (await tabState(page)).room.seats.length === players, 'seats');
  await tabSend(page, { t: 'settings', settings: { taskTimeout: 2, ...settings } });
  await until(async () => (await tabState(page)).room.settings.taskTimeout === 2, 'settings');
  await page.waitForTimeout(300);
  await shot(page, `lobby-${label}`);
  await noSideScroll(page, 'lobby');
  await tabSend(page, { t: 'start' });
  await until(async () => (await tabState(page)).game, 'game start');
  await until(() => bots.every((b) => b.state?.game), 'bots see the game');

  // Setup: everyone takes the first legal spot.
  const you = (await tabState(page)).you;
  const actors = [{ seat: you, send: (m) => tabSend(page, m), state: () => tabState(page) }];
  for (const b of bots) actors.push({ seat: b.state.you, send: async (m) => b.send(m), state: async () => b.state });
  const bySeat = (s) => actors.find((a) => a.seat === s);
  for (let i = 0; i < players * 8; i++) {
    const g = (await tabState(page)).game;
    if (g.turn.phase !== 'setup') break;
    const a = bySeat(g.turn.current);
    // A bot hears of the turn a little after the tab (real latency): act on its own up-to-date view.
    await until(async () => JSON.stringify((await a.state()).game.turn) === JSON.stringify(g.turn), 'the placing player sees the turn');
    const st = (await a.state()).game;
    const before = JSON.stringify(g.turn);
    const L = st.legal;
    if (st.turn.setupStep === 'settlement') await a.send({ t: 'act', a: { type: 'build', what: st.turn.setupKind, vertex: L.setupVertices[0] } });
    else if (L.roads?.length) await a.send({ t: 'act', a: { type: 'build', what: 'road', edge: L.roads[0] } });
    else await a.send({ t: 'act', a: { type: 'build', what: 'ship', edge: L.ships[0] } });
    await until(async () => JSON.stringify((await tabState(page)).game.turn) !== before || (await tabState(page)).game.pending.length > 0, 'setup move');
    // Gold picks and the like resolve on the short task timer.
    await until(async () => (await tabState(page)).game.pending.length === 0, 'setup tasks', 15000);
  }
  // Roll until it is the tab's turn, so its hand and actions are live.
  for (let i = 0; i < players + 1; i++) {
    const g = (await tabState(page)).game;
    if (g.turn.phase === 'roll') {
      await bySeat(g.turn.current).send({ t: 'act', a: { type: 'roll' } });
      await until(async () => (await tabState(page)).game.turn.phase !== 'roll', 'roll');
    }
    await until(async () => (await tabState(page)).game.pending.length === 0, 'roll tasks', 20000);
    const g2 = (await tabState(page)).game;
    if (g2.turn.current === you && g2.turn.phase === 'main') break;
    if (g2.turn.phase === 'main') {
      await bySeat(g2.turn.current).send({ t: 'act', a: { type: 'endTurn' } });
      await until(async () => (await tabState(page)).game.turn.current !== g2.turn.current || (await tabState(page)).game.turn.phase !== 'main', 'end turn');
      await until(async () => !['specialBuild', 'caravan'].includes((await tabState(page)).game.turn.phase), 'between turns', 20000).catch(() => {});
    }
  }
  await page.waitForTimeout(2600); // roll and card-flight animations
  return { page, bots };
}

async function checkDesk(page, label, ck, tabsWanted) {
  console.log(`  desk (${label})`);
  await page.setViewportSize(VIEWS.desk);
  await page.waitForTimeout(300);
  await shot(page, `game-${label}-desk`);
  await fitsScreen(page, `${label} desk`);
  await noSideScroll(page, `${label} desk`);
  check(await page.locator('.player .stat').count() > 0, 'player cards show stat chips');
  if (ck) {
    check(await page.locator('.player .tbadge').count() >= 3, 'player cards show track badges');
    check(await page.locator('.impr-track').count() === 3, 'improvements panel has three tracks');
    check(await page.locator('.impr-steps li').count() === 15, 'improvements panel shows 15 buildings');
  }
  const handCards = await page.locator('.play-cards .gcard').count();
  console.log(`       (${handCards} cards in hand)`);

  await attempt('rules reference', async () => {
    await page.locator('.topbar .icon-btn').first().click();
    await page.locator('.rules-quick').waitFor();
    const tabs = await page.locator('.rq-tabs button').count();
    check(tabs === tabsWanted, `rules reference shows only this table's modes (${tabs} tabs, want ${tabsWanted})`);
    if (tabs) await page.locator('.rq-tabs button').last().click();
    await shot(page, `rules-quick-${label}-desk`);
    await page.keyboard.press('Escape');
    check(await page.locator('.rules-quick').count() === 0, 'Esc closes the rules reference');
  }, page);

  await attempt('customize layout (drag and drop)', async () => {
    await page.locator('.topbar .icon-btn').nth(1).click();
    await page.locator('.layout-bar').waitFor();
    check(await page.locator('.slot.editing').count() >= 3, 'every panel gets a drag bar');
    await shot(page, `customize-${label}-desk`);
    const from = await center(page.locator('.slot[data-slot=dice] .slot-grip'));
    const target = await center(page.locator('.side .slot[data-slot=log] .slot-grip'));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= 14; i++) await page.mouse.move(from.x + ((target.x - from.x) * i) / 14, from.y + ((target.y - 6 - from.y) * i) / 14);
    check(await page.locator('.drop-line').count() === 1, 'drop line shows where the panel will land');
    await shot(page, `customize-dragging-${label}-desk`);
    await page.mouse.up();
    const prefs = await layoutPrefs(page);
    check(prefs?.desk.right.indexOf('dice') === prefs?.desk.right.indexOf('log') - 1, `dice dropped above the log (${prefs?.desk.right.join(',')})`);
    // Arrow buttons move a panel too.
    await page.locator('.slot[data-slot=dice] .slot-bar button').nth(2).click();
    check((await layoutPrefs(page)).desk.left.includes('dice'), 'the arrow button moves dice back to the left column');
    await page.locator('.slot[data-slot=players] .slot-bar button').nth(2).click();
    check((await layoutPrefs(page)).desk.left.includes('players'), 'players moved to the left column');
    await page.locator('.layout-bar button.primary').click();
    await page.waitForTimeout(200);
    await shot(page, `customized-${label}-desk`);
    await fitsScreen(page, `${label} desk, customized`);
    await page.reload();
    await page.locator('.game').waitFor();
    await page.waitForTimeout(800);
    check(await page.locator('.left [data-slot=players]').count() === 1, 'custom layout survives a reload');
    await page.locator('.topbar .icon-btn').nth(1).click();
    await page.locator('.layout-bar button').first().click();
    await page.locator('.layout-bar button.primary').click();
    const reset = await layoutPrefs(page);
    check(reset.desk.right.join() === 'players,log', 'reset puts the panels back');
  }, page);
}

async function checkTall(page, label) {
  console.log(`  phone portrait (${label})`);
  await page.setViewportSize(VIEWS.tall);
  await page.waitForTimeout(400);
  await shot(page, `game-${label}-tall`);
  await fitsScreen(page, `${label} tall`);
  await noSideScroll(page, `${label} tall`);

  await attempt('board resize grip', async () => {
    const g = await center(page.locator('.board-grip'));
    const boardBefore = (await page.locator('.table').boundingBox()).height;
    await drag(page, g, { x: g.x, y: g.y - 260 });
    await page.waitForTimeout(150);
    check(await page.locator('.tray').isVisible(), 'dragging the board smaller opens the panel tray');
    const boardAfter = (await page.locator('.table').boundingBox()).height;
    check(boardAfter < boardBefore - 150, `board got smaller (${Math.round(boardBefore)} -> ${Math.round(boardAfter)})`);
    check((await layoutPrefs(page)).tall.trayH > 150, 'tray height is remembered');
    await fitsScreen(page, `${label} tall with tray`);
    await shot(page, `tray-${label}-tall`);
    await page.locator('.tray-tabs button').last().click();
    await shot(page, `tray-tab-${label}-tall`);
    const g2 = await center(page.locator('.board-grip'));
    await page.mouse.click(g2.x, g2.y);
    await page.mouse.click(g2.x, g2.y);
    await page.waitForTimeout(150);
    check(await page.locator('.tray').count() === 0, 'double tap on the grip gives the board its full size back');
  }, page);

  await attempt('fold the hand', async () => {
    await page.locator('.fold-btn').click();
    await page.locator('.dock.mini').waitFor();
    await fitsScreen(page, `${label} tall, hand folded`);
    await shot(page, `hand-folded-${label}-tall`);
    await page.locator('.fold-btn').click();
    check(await page.locator('.dock.mini').count() === 0, 'hand unfolds');
  }, page);

  await attempt('pins and drawer order', async () => {
    await page.locator('.drawer-btn').click();
    await page.locator('.drawer').waitFor();
    await page.locator('.drawer-tools .icon-btn').nth(1).click();
    await page.locator('.phone-editor').waitFor();
    await page.locator('.pin-toggle', { hasText: /Nhật ký|Log/ }).click();
    const leader = page.locator('.pin-toggle', { hasText: /dẫn đầu|Leader/ });
    check(await leader.isDisabled(), 'a third pin is refused (two at most)');
    await page.locator('.order-list li').first().locator('button').nth(1).click();
    await shot(page, `phone-editor-${label}-tall`);
    await page.locator('.phone-editor .modal-actions button.primary').click();
    await page.locator('.drawer-tools button.mini').click();
    check(await page.locator('.float-left .pin-chip').count() >= 1, 'pinned chips sit on the board');
    await shot(page, `pins-${label}-tall`);
    await page.locator('.float-left .pin-chip').first().click();
    check(await page.locator('.drawer').isVisible(), 'tapping a chip opens the drawer');
    await page.locator('.drawer-tools .icon-btn').first().click();
    await page.locator('.rules-quick').waitFor();
    await shot(page, `rules-quick-${label}-tall`);
    await page.keyboard.press('Escape');
    await page.locator('.drawer-tools button.mini').click();
  }, page);
}

async function checkWide(page, label) {
  console.log(`  phone landscape (${label})`);
  await page.setViewportSize(VIEWS.wide);
  await page.waitForTimeout(400);
  await shot(page, `game-${label}-wide`);
  await fitsScreen(page, `${label} wide`);
  await noSideScroll(page, `${label} wide`);
  await attempt('side resize grip', async () => {
    const dockBefore = (await page.locator('.dock').boundingBox()).width;
    const g = await center(page.locator('.side-grip'));
    await drag(page, g, { x: g.x - 140, y: g.y });
    await page.waitForTimeout(150);
    const dockAfter = (await page.locator('.dock').boundingBox()).width;
    check(dockAfter > dockBefore + 80, `dragging left widens the hand side (${Math.round(dockBefore)} -> ${Math.round(dockAfter)})`);
    await fitsScreen(page, `${label} wide, side widened`);
    await shot(page, `side-wide-${label}-wide`);
    const g2 = await center(page.locator('.side-grip'));
    await page.mouse.click(g2.x, g2.y);
    await page.mouse.click(g2.x, g2.y);
    await page.waitForTimeout(150);
    check(Math.abs((await page.locator('.dock').boundingBox()).width - dockBefore) < 4, 'double tap restores the default split');
  }, page);
  await attempt('fold the hand (landscape)', async () => {
    await page.locator('.fold-btn').click();
    await page.locator('.dock.mini').waitFor();
    await shot(page, `hand-folded-${label}-wide`);
    await page.locator('.fold-btn').click();
  }, page);
}

async function checkGame(browser, opts) {
  const { page, bots } = await startGame(browser, opts);
  await checkDesk(page, opts.label, !!opts.settings.citiesKnights, opts.tabs);
  await checkTall(page, opts.label);
  await checkWide(page, opts.label);
  await page.setViewportSize(VIEWS.desk);
  check(page.errors.length === 0, `${opts.label}: no page errors (${page.errors.slice(0, 2).join(' | ')})`);
  bots.forEach((b) => b.ws.close());
  await page.context().close();
}

// ---------------------------------------------------------------------------------- robber or pirate

async function checkPirate(browser, view, lang) {
  console.log(`\nRobber or pirate, pirate lesson (${view}, ${lang})`);
  const page = await newTab(browser, view, lang);
  await page.goto(base + '/');
  await page.locator('.home-card').waitFor();
  await until(() => page.evaluate(() => window.__hl.ws?.readyState === 1), 'socket');
  await tabSend(page, { t: 'tutorial', lesson: 'sea-move', name: 'Tester' });
  let quiz = 0;
  const reached = await until(async () => {
    const s = await tabState(page);
    const tut = s?.tutorial;
    if (!tut || tut.done) return false;
    if (tut.focus?.ui?.includes('pick-pirate')) return true;
    if (tut.kind === 'info') await tabSend(page, { t: 'tut', op: 'next' });
    else if (tut.kind === 'quiz') {
      if (tut.answered != null) await tabSend(page, { t: 'tut', op: 'next' });
      else await tabSend(page, { t: 'tut', op: 'answer', index: quiz++ % (tut.options?.length || 1) });
    } else await tabSend(page, { t: 'tut', op: 'demo' });
    await sleep(250);
    return false;
  }, 'the pirate step', 60000).catch((e) => check(false, e.message));
  if (!reached) return page.context().close();
  await page.locator('.robber-pick').waitFor();
  check(await page.locator('.rp-option').count() === 2, 'choice shows Move the robber and Move the pirate');
  await shot(page, `pirate-choice-${view}-${lang}`);
  await noSideScroll(page, `pirate choice ${view}`);
  await page.locator('[data-tut=pick-pirate]').click();
  check(await page.locator('.robber-pick').count() === 0, 'choice closes after picking');
  check(await page.locator('.status-btn').isVisible(), 'status bar offers Change');
  const hexes = await page.locator('.target-hex').count();
  check(hexes > 0, `pirate targets light up (${hexes} tiles)`);
  await shot(page, `pirate-targets-${view}-${lang}`);
  await page.locator('.status-btn').click();
  check(await page.locator('.robber-pick').isVisible(), 'Change brings the choice back');
  check(page.errors.length === 0, `no page errors (${page.errors.slice(0, 2).join(' | ')})`);
  await page.context().close();
}

// ---------------------------------------------------------------------------------- bridge

// A built bridge must stay a bridge on the board (it used to come back from the server as a road).
async function checkBridge(browser, view, lang) {
  console.log(`\nBridge, rivers lesson (${view}, ${lang})`);
  const page = await newTab(browser, view, lang);
  await page.goto(base + '/');
  await page.locator('.home-card').waitFor();
  await until(() => page.evaluate(() => window.__hl.ws?.readyState === 1), 'socket');
  await tabSend(page, { t: 'tutorial', lesson: 'tb-rivers', name: 'Tester' });
  let quiz = 0;
  const reached = await until(async () => {
    const s = await tabState(page);
    const tut = s?.tutorial;
    if (!tut || tut.done) return false;
    if (tut.focus?.ui?.includes('build-bridge')) return true;
    if (tut.kind === 'info') await tabSend(page, { t: 'tut', op: 'next' });
    else if (tut.kind === 'quiz') {
      if (tut.answered != null) await tabSend(page, { t: 'tut', op: 'next' });
      else await tabSend(page, { t: 'tut', op: 'answer', index: quiz++ % (tut.options?.length || 1) });
    } else await tabSend(page, { t: 'tut', op: 'demo' });
    await sleep(250);
    return false;
  }, 'the bridge step', 60000).catch((e) => check(false, e.message));
  if (!reached) return page.context().close();
  const before = await page.locator('.bridge-piece').count();
  await tabSend(page, { t: 'tut', op: 'demo' }); // the lesson builds the bridge
  const sent = await until(async () => (await tabState(page))?.game?.pieces?.edges?.some((e) => e.t === 'bridge'), 'a bridge in the state', 10000)
    .catch(() => false);
  check(!!sent, 'server sends the built bridge as a bridge');
  await page.waitForTimeout(400);
  const after = await page.locator('.bridge-piece').count();
  check(after === before + 1, `board draws the bridge (${before} -> ${after})`);
  if (after > 0) await page.locator('.bridge-piece').first().scrollIntoViewIfNeeded();
  await shot(page, `bridge-${view}-${lang}`);
  check(page.errors.length === 0, `no page errors (${page.errors.slice(0, 2).join(' | ')})`);
  await page.context().close();
}

// ---------------------------------------------------------------------------------- private card effects

/** Plays a lesson to its end as a learner would (the guide's demo does each action), watching the page as it goes. */
async function playLesson(page, lesson, watch) {
  await tabSend(page, { t: 'tutorial', lesson, name: 'Tester' });
  await until(async () => (await tabState(page))?.tutorial?.lesson === lesson, `lesson ${lesson}`);
  let quiz = 0;
  return until(async () => {
    const tut = (await tabState(page))?.tutorial;
    if (!tut) return false;
    if (tut.done) return true;
    if (tut.kind === 'info') await tabSend(page, { t: 'tut', op: 'next' });
    else if (tut.kind === 'quiz') {
      if (tut.answered != null) await tabSend(page, { t: 'tut', op: 'next' });
      else await tabSend(page, { t: 'tut', op: 'answer', index: quiz++ % (tut.options?.length || 1) });
    } else await tabSend(page, { t: 'tut', op: 'demo' });
    for (let i = 0; i < 6; i++) { // the effects run for a moment after each step
      await sleep(120);
      await watch();
    }
    return false;
  }, `the end of ${lesson}`, 90000).catch((e) => check(false, e.message));
}

async function checkFx(browser, view, lang) {
  console.log(`\nPrivate card effects: robber and development card lessons (${view}, ${lang})`);
  const page = await newTab(browser, view, lang);
  await page.goto(base + '/');
  await page.locator('.home-card').waitFor();
  await until(() => page.evaluate(() => window.__hl.ws?.readyState === 1), 'socket');

  // Bramble robs you, then you rob a rival: each side is told what moved, and the card flies.
  const seen = { gain: '', loss: '', fly: false };
  await playLesson(page, 'base-robber', async () => {
    for (const tone of ['gain', 'loss']) {
      if (seen[tone]) continue;
      const el = page.locator(`.fx-notice.${tone}`);
      if (await el.count()) {
        seen[tone] = await el.first().innerText();
        await shot(page, `fx-${tone}-${view}-${lang}`);
      }
    }
    if (!seen.fly && await page.locator('.fly').count()) seen.fly = true;
  });
  check(/Bramble/.test(seen.loss), `the robbed player is told who took what ("${seen.loss}")`);
  check(!!seen.gain, `the thief is told what they took ("${seen.gain}")`);
  check(seen.fly, 'the stolen card flies between the two players');

  // A bought card is shown large first and joins the hand when it lands.
  const card = { title: '', name: '', slot: false, before: 0 };
  await playLesson(page, 'base-dev', async () => {
    if (card.title || !(await page.locator('.card-reveal').count())) return;
    card.title = await page.locator('.card-reveal-title').innerText();
    card.name = await page.locator('.card-reveal .gcard-text b').innerText();
    card.slot = await page.locator('.dock [data-fx="card-slot"]').count() === 1;
    card.before = await page.locator('.play-cards .gcard').count();
    await shot(page, `fx-card-${view}-${lang}`);
    await until(async () => !(await page.locator('.card-reveal').count()), 'the card to land', 6000).catch((e) => check(false, e.message));
    card.after = await page.locator('.play-cards .gcard').count();
    card.inHand = (await page.locator('.play-cards .gcard-text b').allInnerTexts()).includes(card.name);
    card.slotGone = await page.locator('.dock [data-fx="card-slot"]').count() === 0;
  });
  check(!!card.title, `a bought card is shown before it joins the hand ("${card.title}": ${card.name})`);
  check(card.slot, 'the hand keeps a place for it while it is shown');
  check(card.after === card.before + 1 && card.inHand, `it lands in the hand (${card.before} -> ${card.after} cards)`);
  check(!!card.slotGone, 'the place is gone once it has landed');
  await noSideScroll(page, `card effects ${view}`);
  check(page.errors.length === 0, `no page errors (${page.errors.slice(0, 2).join(' | ')})`);
  await page.context().close();
}

async function checkVolume(browser, view, lang) {
  console.log(`\nVolume sliders (${view}, ${lang})`);
  const page = await newTab(browser, view, lang);
  await page.goto(base + '/');
  await page.locator('.home-card').waitFor();
  await page.locator('.vol-btn').first().click();
  const pop = page.locator('.vol-pop');
  await pop.waitFor();
  check(await pop.locator('input[type=range]').count() === 2, 'two sliders: effects and music');
  await pop.locator('input').nth(1).fill('30');
  await pop.locator('input').nth(0).fill('0');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('hl.sound') || '{}'));
  check(saved.musicVol === 0.3 && saved.music === true, `music volume is remembered (${JSON.stringify(saved)})`);
  check(saved.sfx === false, 'effects at zero count as off');
  check(await page.locator('.sound-toggles button').first().getAttribute('aria-pressed') === 'false', 'the effects button shows them off');
  const box = await pop.boundingBox();
  check(box && box.x >= 0 && box.x + box.width <= VIEWS[view].width, 'the sliders fit on screen');
  await shot(page, `volume-${view}-${lang}`);
  await noSideScroll(page, `volume ${view}`);
  await page.locator('.sound-toggles button').first().click();
  const back = await page.evaluate(() => JSON.parse(localStorage.getItem('hl.sound') || '{}'));
  check(back.sfx === true && back.sfxVol > 0, `switching effects on again restores a volume (${back.sfxVol})`);
  await page.keyboard.press('Escape');
  check(await pop.count() === 0, 'Escape closes the sliders');
  check(page.errors.length === 0, `no page errors (${page.errors.slice(0, 2).join(' | ')})`);
  await page.context().close();
}

// ---------------------------------------------------------------------------------- connection

const sockState = (page) => page.evaluate(() => window.__hl.ws?.readyState);

/** Plays a bot's turn plainly: roll, let the short task timer settle any choices, end the turn. */
// ---------------------------------------------------------------------------------- offer timer

const heldBy = (state) => Object.entries(state.game.me.hand).find(([r, n]) => n > 0 && ['brick', 'lumber', 'wool', 'grain', 'ore'].includes(r))?.[0];

async function checkOffer(browser) {
  const SECS = 15;
  const { page, bots } = await startGame(browser, { label: 'offer', lang: 'vi', players: 3, settings: { theme: 'flat', offerTimeout: SECS } });
  console.log('\nTrade offer timer (desk, vi)');
  check((await tabState(page)).room.settings.offerTimeout === SECS, `the host's choice is kept (${SECS}s)`);
  const [yes, quiet] = bots;
  // Play rounds until the tab, on its own turn, and the first bot both hold a resource.
  const ready = async () => { const g = (await tabState(page)).game; return g.turn.current === (await tabState(page)).you && g.turn.phase === 'main' && !g.pending.length; };
  for (let round = 0; round < 10 && !(heldBy(await tabState(page)) && heldBy(yes.state)); round++) {
    await tabSend(page, { t: 'act', a: { type: 'endTurn' } });
    for (const b of bots) await botTurn(page, b);
    await tabSend(page, { t: 'act', a: { type: 'roll' } });
    await until(ready, 'the tab rolled', 20000);
  }
  const give = heldBy(await tabState(page)), want = heldBy(yes.state);
  if (!give || !want) {
    check(false, `cards to trade (tab ${give}, ${yes.name} ${want})`);
    return page.context().close();
  }

  // An offer to everyone: one player says yes, the other stays silent.
  await tabSend(page, { t: 'act', a: { type: 'offer', give: { [give]: 1 }, get: { [want]: 1 } } });
  const timer = page.locator('.offer .offer-timer');
  await timer.waitFor().catch((e) => check(false, e.message));
  const width = () => page.locator('.offer-timer-bar > i').first().evaluate((el) => el.getBoundingClientRect().width);
  const w0 = await width();
  await page.waitForTimeout(1200);
  const w1 = await width();
  check(w1 < w0, `the bar drains (${w0.toFixed(0)} -> ${w1.toFixed(0)} px)`);
  const secs = Number((await timer.locator('b').innerText()).replace(/\D/g, ''));
  check(secs > 0 && secs <= SECS, `the seconds count down (${secs}s)`);
  const id = (await tabState(page)).game.offers[0].id;
  await until(() => yes.state.game.offers.some((o) => o.id === id), `${yes.name} sees the offer`);
  yes.send({ t: 'act', a: { type: 'respond', id, accept: true } });
  check(!!(quiet.state.room.offerTimers ?? {})[id], 'every player is sent the time left');
  await shot(page, 'offer-timer-desk');

  await until(async () => (await page.locator('.offer.urgent').count()) > 0, 'the last seconds', (SECS + 2) * 1000).catch((e) => check(false, e.message));
  check(await page.locator('.offer-timer.urgent').count() > 0, 'the last seconds turn red and the card pulses');
  await shot(page, 'offer-urgent-desk');

  await until(async () => (await tabState(page)).game.offers.some((o) => o.id === id && o.expired), 'the time to run out', 10000).catch((e) => check(false, e.message));
  await page.waitForTimeout(300);
  const after = (await tabState(page)).game.offers.find((o) => o.id === id);
  check(after?.responses[String(quiet.state.you)] === false, 'silence counts as a no');
  check(await page.locator('.offer .tag', { hasText: 'hết giờ' }).count() === 1, 'the card says it timed out');
  check(await page.locator('.offer .offer-timer').count() === 0, 'its clock is gone');
  const take = page.locator('.offer-resp button.primary', { hasText: yes.name });
  check(await take.count() === 1, `the offerer can still trade with ${yes.name}`);
  await shot(page, 'offer-expired-desk');
  await take.click();
  await until(async () => (await tabState(page)).game.log.some((e) => e.k === 'traded'), 'the trade').catch((e) => check(false, e.message));

  // An offer nobody answers closes by itself.
  const give2 = heldBy(await tabState(page));
  await tabSend(page, { t: 'act', a: { type: 'offer', give: { [give2]: 1 }, get: { ore: 3 } } });
  await page.locator('.offer .offer-timer').waitFor();
  await page.setViewportSize(VIEWS.tall);
  await page.waitForTimeout(500);
  check(await page.locator('.offer .offer-timer').isVisible(), 'phone: the clock shows on the offer');
  await shot(page, 'offer-timer-tall');
  await noSideScroll(page, 'offer timer tall');
  await until(async () => (await tabState(page)).game.offers.length === 0, 'the unanswered offer to close', (SECS + 4) * 1000).catch((e) => check(false, e.message));
  check((await tabState(page)).game.log.some((e) => e.k === 'offerExpired'), 'the log says it timed out');
  check(page.errors.length === 0, `no page errors (${page.errors.slice(0, 2).join(' | ')})`);
  bots.forEach((b) => b.ws.close());
  await page.context().close();
}

async function botTurn(page, bot) {
  const seat = bot.state.you;
  await until(async () => (await tabState(page)).game.turn.current === seat, `${bot.name}'s turn`);
  if ((await tabState(page)).game.turn.phase === 'roll') bot.send({ t: 'act', a: { type: 'roll' } });
  await until(async () => { const g = (await tabState(page)).game; return g.turn.phase === 'main' && !g.pending.length; }, `${bot.name} rolled`, 20000);
  bot.send({ t: 'act', a: { type: 'endTurn' } });
  await until(async () => (await tabState(page)).game.turn.current !== seat, `${bot.name} ended the turn`);
}

// Flaky links, a second tab, removing players, and a table that is gone.
async function checkConnection(browser) {
  // The lobby: the host removes a player who joined.
  console.log('\nConnection: lobby (vi)');
  {
    const page = await newTab(browser, 'desk', 'vi');
    await page.goto(base + '/');
    await page.locator('input[name=nickname]').fill('Host');
    await page.locator('.home-card button.primary').first().click();
    const code = await until(async () => (await tabState(page))?.room?.code, 'room');
    const bots = [new Bot('Stays'), new Bot('Goes')];
    for (const b of bots) { await b.open(); b.send({ t: 'join', code, name: b.name }); }
    await until(async () => (await tabState(page)).room.seats.length === 3, 'seats');
    await page.waitForTimeout(200);
    check(await page.locator('.seat-kick').count() === 2, 'host sees Remove next to the two guests');
    await shot(page, 'conn-lobby-kick');
    await page.locator('.seats li', { hasText: 'Goes' }).locator('.seat-kick').click();
    await until(async () => (await tabState(page)).room.seats.length === 2, 'seat removed').catch((e) => check(false, e.message));
    await until(() => bots[1].kicked, 'kicked notice').catch(() => {});
    check(!!bots[1].kicked, 'the removed guest is told');
    check(bots[0].state.room.seats.every((x) => x.name !== 'Goes'), 'the others see the seat go');
    bots.forEach((b) => b.ws.close());
    await page.context().close();
  }

  // A game: the tab is the host (seat 0) on its own turn.
  const { page, bots } = await startGame(browser, { label: 'conn', lang: 'vi', players: 3, settings: { theme: 'fantasy' } });
  const you = (await tabState(page)).you;
  const code = (await tabState(page)).room.code;

  console.log('\nConnection: a dropped socket');
  await page.evaluate(() => window.__hl.ws.close());
  await until(async () => (await sockState(page)) !== 1 || await page.locator('.banner').count() > 0, 'drop noticed', 3000).catch(() => {});
  await until(async () => (await sockState(page)) === 1 && (await page.locator('.banner').count()) === 0, 'back online', 15000).catch((e) => check(false, e.message));
  await until(() => page.evaluate(() => window.__hl.ws.gotState), 'the table on the new socket', 10000).catch((e) => check(false, e.message));
  const back = await tabState(page);
  check(back?.you === you && !!back?.game, 'back in the same seat with the game');

  console.log('\nConnection: a dead socket that still says open, found when the tab comes back');
  // Pings from this socket no longer reach the server, as when a phone wakes up on a dead link.
  await page.evaluate(() => { const s = window.__hl.ws; s.send = () => {}; window.__old = s; });
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await until(() => page.evaluate(() => window.__hl.ws !== window.__old && window.__hl.ws.readyState === 1), 'a fresh socket', 10000)
    .then(() => check(true, 'dead socket replaced within seconds'))
    .catch((e) => check(false, `dead socket replaced (${e.message})`));
  await until(() => page.evaluate(() => window.__hl.ws.gotState), 'the table on the fresh socket', 10000).catch((e) => check(false, e.message));

  console.log('\nConnection: the same table opened in a second tab');
  const tab2 = await page.context().newPage();
  tab2.errors = [];
  tab2.on('pageerror', (e) => tab2.errors.push(e.message));
  await tab2.goto(`${base}/?room=${code}`);
  await until(() => tab2.evaluate(() => window.__hl.state?.game != null), 'second tab in the game').catch((e) => check(false, e.message));
  await page.locator('.banner.replaced').waitFor({ timeout: 5000 }).then(() => check(true, 'first tab shows it was replaced'), () => check(false, 'first tab shows it was replaced'));
  await shot(page, 'conn-replaced');
  await page.waitForTimeout(3000);
  check(await tab2.evaluate(() => window.__hl.ws.readyState === 1 && window.__hl.state?.you != null), 'the tabs do not fight over the seat');
  const firstSock = await page.evaluate(() => ({ state: window.__hl.ws?.readyState, replaced: !!document.querySelector('.banner.replaced') }));
  check(firstSock.state !== 1, `the first tab stays disconnected (socket ${firstSock.state}, banner ${firstSock.replaced})`);
  await page.locator('.banner.replaced button').click();
  await until(async () => (await sockState(page)) === 1 && (await page.locator('.banner').count()) === 0, 'play here', 10000).catch((e) => check(false, e.message));
  await until(() => page.evaluate(() => window.__hl.ws.gotState), 'the table after Play here', 10000).catch((e) => check(false, e.message));
  await tab2.locator('.banner.replaced').waitFor({ timeout: 5000 }).then(() => check(true, 'Play here takes the seat back'), () => check(false, 'Play here takes the seat back'));
  check(tab2.errors.length === 0, `second tab: no page errors (${tab2.errors.slice(0, 2).join(' | ')})`);
  await tab2.close();

  console.log('\nConnection: the player whose turn it is drops; the host removes them');
  const [b1, b2] = bots;
  const s1 = b1.state.you;
  b1.ws.close();
  await until(async () => (await tabState(page)).room.seats[s1].online === false, 'offline mark');
  // End the tab's turn; the next turn may belong to the other bot first.
  if ((await tabState(page)).game.turn.current === you) {
    await tabSend(page, { t: 'act', a: { type: 'endTurn' } });
    await until(async () => (await tabState(page)).game.turn.current !== you, 'turn passed');
  }
  if ((await tabState(page)).game.turn.current === b2.state.you) await botTurn(page, b2);
  await until(async () => { const g = (await tabState(page)).game; return g.turn.current === s1 && !g.pending.length; }, 'the dropped player\'s turn', 20000);
  await page.waitForTimeout(300);
  check((await page.locator('.status-text').textContent()).includes('Bot1'), 'status says whose return it waits for');
  check(await page.locator('.status .status-btn').isVisible(), 'host gets Remove in the status bar');
  check(await page.locator(`.player[data-seat="${s1}"] .kick-btn`).isVisible(), 'and on the player card');
  await shot(page, 'conn-waiting');
  await page.locator('.status .status-btn').click();
  check(await page.locator('.modal[role=dialog]').isVisible(), 'removing asks first');
  await shot(page, 'conn-kick-confirm');
  await page.locator('.modal .modal-actions button.primary').click();
  await until(async () => (await tabState(page)).room.seats[s1].out === true, 'seat out').catch((e) => check(false, e.message));
  await page.waitForTimeout(300);
  check(await page.locator(`.player[data-seat="${s1}"] .offline.out`).isVisible(), 'their card says they left');
  await until(async () => (await tabState(page)).game.turn.current !== s1, 'the server plays their turn', 20000)
    .then(() => check(true, 'the game moves on without them'), (e) => check(false, e.message));
  if ((await tabState(page)).game.turn.current === b2.state.you) await botTurn(page, b2);
  await until(async () => (await tabState(page)).game.turn.current === you, 'back to the tab', 30000)
    .then(() => check(true, 'a full round comes back to the host'), (e) => check(false, e.message));
  check((await tabState(page)).game.log.some((e) => e.k === 'left'), 'the log says who left');

  // Phone: the same status and dialog fit the screen.
  await page.setViewportSize(VIEWS.tall);
  await page.waitForTimeout(400);
  await noSideScroll(page, 'phone after a removal');
  await shot(page, 'conn-phone');
  await page.setViewportSize(VIEWS.desk);

  console.log('\nConnection: the table is gone (as after a server restart)');
  await tabSend(page, { t: 'join', code: 'ZZZZZ', token: 'none' });
  await page.locator('.home-card').waitFor({ timeout: 5000 }).then(() => check(true, 'back to the home page'), () => check(false, 'back to the home page'));
  check(await page.locator('.toast').isVisible(), 'with a message saying why');
  check(!(await page.evaluate(() => location.search.includes('room'))), 'the address no longer holds the room');
  check(page.errors.length === 0, `no page errors (${page.errors.slice(0, 2).join(' | ')})`);
  b2.ws.close();
  await page.context().close();
}

// ---------------------------------------------------------------------------------- the 3D table

/**
 * The look is chosen in the lobby and stays for the whole game; the 3D board starts, takes keyboard and touch, and comes
 * back after the graphics context is lost. `flat` is a browser without WebGL: the same 3D table shows there in 2D.
 * Runs on software graphics, so it says nothing about speed.
 */
async function check3D(browser, flat) {
  console.log('\n3D table (desk and phone, vi)');
  const light = (page) => page.context().addInitScript(() => {
    localStorage.setItem('hl.3d.force', '1');
    localStorage.setItem('hl.3d.quality', 'low');
  });
  const page = await newTab(browser, 'desk', 'vi');
  await light(page);
  await page.goto(base + '/');
  check(await page.locator('.home-scene.live').waitFor({ timeout: 60000 }).then(() => true, () => false), 'home: the island is drawn live');
  await shot(page, '3d-home');
  await page.locator('input[name=nickname]').fill('Tester');
  await page.locator('.home-card button.primary').first().click();
  const room = await until(async () => (await tabState(page))?.room?.code, 'room');
  const look = async () => (await tabState(page)).room.settings.theme;
  check(await until(async () => (await look()) === 'diorama', 'the first look').catch(() => false), 'lobby: 3D is chosen from the start');
  for (const id of ['fantasy', 'diorama']) {
    await page.locator(`.look:has(input[value=${id}])`).click();
    check(await until(async () => (await look()) === id, id, 5000).catch(() => false), `lobby: the host can choose ${id}`);
  }
  await shot(page, '3d-lobby');
  await noSideScroll(page, '3D lobby');

  // A guest on a phone and one whose browser has no WebGL.
  const phone = await newTab(browser, 'tall', 'vi');
  await light(phone);
  const plain = await newTab(flat, 'desk', 'vi');
  for (const [p, name] of [[phone, 'Phone'], [plain, 'Plain']]) {
    await p.goto(`${base}/?room=${room}`);
    await p.locator('input[name=nickname]').fill(name);
    await p.locator('.home-card button.primary').first().click();
    await p.locator('.lobby').waitFor();
  }
  check(await phone.locator('.look input:not(:disabled)').count() === 0, 'lobby: a guest sees the look but cannot change it');
  await shot(phone, '3d-lobby-phone');
  await tabSend(page, { t: 'settings', settings: { ...(await tabState(page)).room.settings, taskTimeout: 30 } });
  await tabSend(page, { t: 'start' });
  for (const p of [page, phone]) await p.locator('.b3-stage.ready').waitFor({ timeout: 90000 });
  check(await page.locator('.look, .looks').count() === 0, 'in the game there is no way to switch the look');
  await plain.locator('svg.board').waitFor({ timeout: 10000 });
  check(await plain.evaluate(() => document.documentElement.dataset.theme) === 'fantasy', 'without WebGL the same table shows in 2D');
  await shot(plain, '3d-table-in-2d');

  // The opening: the desk seat by keyboard, the phone by touch, the plain one over its socket.
  const seats = [page, phone, plain];
  for (let i = 0; i < 18; i++) {
    const g = (await tabState(page)).game;
    if (g.turn.phase !== 'setup') break;
    const p = seats[g.turn.current];
    await until(async () => JSON.stringify((await tabState(p)).game.turn) === JSON.stringify(g.turn), 'the placing player sees the turn');
    const L = (await tabState(p)).game.legal;
    if (p === plain) {
      await tabSend(p, { t: 'act', a: g.turn.setupStep === 'settlement' ? { type: 'build', what: g.turn.setupKind, vertex: L.setupVertices[0] } : { type: 'build', what: 'road', edge: L.roads[0] } });
    } else if (p === page) {
      await p.locator('.b3-keys button').first().focus();
      await p.keyboard.press('Enter');
    } else {
      const spots = await p.locator('.b3-keys button').evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }));
      const [x, y] = spots.find(([a, b]) => a > 60 && a < 330 && b > 180 && b < 560) ?? spots[0];
      await p.touchscreen.tap(x, y);
      await p.locator('.b3-ask').waitFor({ timeout: 15000 });
      if (i < 3) await shot(p, '3d-phone-ask');
      check(JSON.stringify((await tabState(p)).game.turn) === JSON.stringify(g.turn), 'phone: the first tap only shows the piece');
      await p.locator('.b3-ask .primary').click();
    }
    await until(async () => JSON.stringify((await tabState(page)).game.turn) !== JSON.stringify(g.turn), 'the piece is placed', 30000);
  }
  check((await tabState(page)).game.turn.phase === 'roll', 'keyboard and touch place every opening piece');
  await shot(page, '3d-game');
  await noSideScroll(page, '3D desk');
  await fitsScreen(page, '3D desk');
  await noSideScroll(phone, '3D phone');
  await fitsScreen(phone, '3D phone');
  await shot(phone, '3d-game-phone');
  await page.evaluate(() => document.querySelector('.b3-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.waitForTimeout(500);
  check(await page.locator('.b3-stage.ready').waitFor({ timeout: 90000 }).then(() => true, () => false), 'the board comes back after the graphics context is lost');
  for (const p of seats) {
    check(p.errors.length === 0, `no page errors (${p.errors.slice(0, 2).join(' | ')})`);
    await p.context().close();
  }
}

// ---------------------------------------------------------------------------------- run

// ONLY=home,base,ck-sea,six,pirate,bridge,connection,fx,offer,3d runs a subset.
const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const want = (name) => !only || only.has(name);
// The 2D checks run without WebGL, where the 3D table is shown in 2D too.
const browser = await chromium.launch({ args: ['--disable-3d-apis'] });
const t0 = Date.now();
try {
  if (want('home')) {
    await checkHome(browser, 'desk', 'vi');
    await checkHome(browser, 'tall', 'en');
    await checkHome(browser, 'wide', 'vi');
  }
  if (want('base')) await checkGame(browser, { label: 'base', lang: 'vi', players: 3, tabs: 0, settings: { theme: 'fantasy' } });
  if (want('ck-sea')) await checkGame(browser, { label: 'ck-sea', lang: 'en', players: 4, tabs: 3, settings: { theme: 'flat', citiesKnights: true, seafarers: true, scenario: 'newShores' } });
  if (want('six')) await checkGame(browser, { label: 'six', lang: 'en', players: 6, tabs: 3, settings: { theme: 'fantasy', fishermen: true, specialBuild: false } });
  if (want('pirate')) {
    await checkPirate(browser, 'desk', 'en');
    await checkPirate(browser, 'tall', 'vi');
  }
  if (want('bridge')) await checkBridge(browser, 'tall', 'vi');
  if (want('connection')) await checkConnection(browser);
  if (want('offer')) await checkOffer(browser);
  if (want('fx')) {
    await checkFx(browser, 'desk', 'vi');
    await checkFx(browser, 'tall', 'en');
    await checkVolume(browser, 'desk', 'vi');
    await checkVolume(browser, 'tall', 'en');
  }
  if (want('3d')) {
    const gl = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    await check3D(gl, browser).finally(() => gl.close());
  }
} catch (e) {
  check(false, `run stopped: ${e.message}`);
} finally {
  await browser.close();
}
console.log(`\n${shots} screenshots in ${out}`);
console.log(failures.length ? `FAIL: ${failures.length} check(s)\n - ${failures.join('\n - ')}` : `PASS in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(failures.length ? 1 : 0);
