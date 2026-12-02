// Records the store's preview video from the live game (https://ingmmo.com/wunderkammer/),
// 1280 × 720, with Playwright's video and a drawn pointer. A first, unrecorded browser plays the
// planner's game on cabinet-2147 to its tenth work and keeps the page's save; the recording then
// opens the title page, continues that game, drags works onto the plan (every place shows its
// points; the one under the pointer, why), a line and a goal forming, the card of El Greco's View of
// Toledo with its museum and Wikidata, the last picks, and the exhibition with the score.
//
//   docker run --rm --network host -v $PWD:/w -w /w mcr.microsoft.com/playwright:v1.49.1-noble \
//     sh -c 'npm i --no-save playwright@1.49.1 >/dev/null && node tools/store/video.mjs store/preview.webm'
import { copyFileSync, rmSync, mkdirSync } from 'node:fs';
import { planGame, openTitle, openGame, playMoves, imagesLoaded, preload, ARGS, BASE } from './play.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const OUT = process.argv[2] || 'store/preview.webm';
const WORK = process.env.WORK || '/tmp/wunderkammer-store';
const FROM = 10;   // works already hung when the recording continues the game
mkdirSync(`${WORK}/vid`, { recursive: true });
const b = await chromium.launch({ args: ARGS });

// The game so far, kept in the page's own save.
const prep = await b.newContext({ viewport: { width: 1280, height: 720 } });
const pp = await prep.newPage();
await openTitle(pp);
const moves = await planGame(pp);
await openGame(pp);
await playMoves(pp, moves, 0, FROM);
await pp.waitForTimeout(300);
await prep.storageState({ path: `${WORK}/state.json` });
await prep.close();

const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, storageState: `${WORK}/state.json`, recordVideo: { dir: `${WORK}/vid`, size: { width: 1280, height: 720 } } });
await ctx.addInitScript(() => {
  // No flash of the fallback fonts: the page fades in once its own have loaded.
  const hide = document.createElement('style');
  hide.textContent = 'html{background:#f2e7cd} body{opacity:0;transition:opacity .3s}';
  // (the init script runs before the document has its root element)
  if (document.documentElement) document.documentElement.append(hide);
  else new MutationObserver((_, o) => { if (document.documentElement) { document.documentElement.append(hide); o.disconnect(); } }).observe(document, { childList: true });
  addEventListener('load', () => document.fonts.ready.then(() => setTimeout(() => { document.body.style.opacity = '1'; }, 30)));
  // A visible pointer (recordings have none).
  addEventListener('DOMContentLoaded', () => {
    const c = document.createElement('div');
    c.innerHTML = '<svg width="30" height="30" viewBox="0 0 30 30"><path d="M3 2 L3 24 L9 18 L13 27 L17 25 L13 16 L21 16 Z" fill="#fff" stroke="#2a1a12" stroke-width="2" stroke-linejoin="round"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '-40px', top: '-40px', zIndex: 2147483647, pointerEvents: 'none', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.5))' });
    const put = () => (document.querySelector('dialog[open]') || document.body).append(c);
    document.body.append(c);
    new MutationObserver(put).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    const at = (e) => { if (e.clientX || e.clientY) { c.style.left = `${e.clientX - 3}px`; c.style.top = `${e.clientY - 2}px`; } };
    for (const t of ['mousemove', 'pointermove']) addEventListener(t, at, true);
  });
});
// A first page, not kept, fills this context's cache with the works' packs.
const warm = await ctx.newPage();
await openTitle(warm);
await preload(warm, moves.flatMap((m) => m.hand));
await warm.close();
await rmSync(await warm.video().path(), { force: true });
const page = await ctx.newPage();
await page.setContent('<html style="background:#f2e7cd"><body></body></html>');   // not a white first frame
const t0 = Date.now();
const mark = (what) => console.log(((Date.now() - t0) / 1000).toFixed(1), what);
const box = async (sel) => page.locator(sel).first().boundingBox();
const center = async (sel) => { const r = await box(sel); return [r.x + r.width / 2, r.y + Math.min(r.height / 2, 70)]; };
const glide = async (sel, steps = 14) => { const [x, y] = await center(sel); await page.mouse.move(x, y, { steps }); };
const card = (i) => `#hand .card[data-work="${moves[i].work}"]`;
const cell = (c) => `#plan .cell[data-cell="${c}"]`;
const empties = () => page.evaluate(() => window.__wunderkammer.state.museums[0].cells.flatMap((x, c) => (x === null ? [c] : [])));

/** Drags moves[i]'s card onto the plan, passing over `via` places first (their points show). */
async function drag(i, via = [], hold = 700) {
  await glide(card(i), 12);
  await page.waitForTimeout(220);
  await page.mouse.down();
  for (const c of via) { const [x, y] = await center(cell(c)); await page.mouse.move(x, y, { steps: 12 }); await page.waitForTimeout(260); }
  const [x, y] = await center(cell(moves[i].cell));
  await page.mouse.move(x, y, { steps: 14 });
  await page.waitForTimeout(hold);
  await page.mouse.up();
  await page.waitForTimeout(650);
}

/** Picks moves[i] with two clicks: the card, then its place. */
async function click(i, steps = 8, pause = 160) {
  await glide(card(i), steps);
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(pause);
  await glide(cell(moves[i].cell), steps);
  await page.waitForTimeout(pause);
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(pause + 120);
}

// The title page, with the game to continue.
await page.goto(BASE);
await page.waitForFunction(() => window.__wunderkammer?.engine && !document.getElementById('resume').hidden);
await page.evaluate(() => document.fonts.ready);
await page.mouse.move(900, 640);
mark('title');
// The pictures on the plan and in the next two hands while the title page shows, the rest meanwhile
// (from the warm cache): no frame waits for one.
const t1 = Date.now();
await preload(page, moves.slice(FROM + 2).flatMap((m) => m.hand), { wait: false });
await preload(page, [...moves.slice(0, FROM).map((m) => m.work), ...moves.slice(FROM, FROM + 2).flatMap((m) => m.hand)]);
await page.waitForTimeout(Math.max(0, 1000 - (Date.now() - t1)));
await glide('#resume', 12);
await page.waitForTimeout(150);
await page.click('#resume');
await page.waitForSelector('#play:not([hidden])');
await imagesLoaded(page);
mark('cabinet');
await page.waitForTimeout(350);
// Two works dragged onto the plan, past other places: lines form, a goal is met.
const empty = await empties();
const pass = (i, n) => empty.filter((c) => c !== moves[i].cell).slice(0, n);
await drag(FROM, pass(FROM, 2), 650);
mark(`hung ${FROM} +${moves[FROM].delta}`);
await drag(FROM + 1, [pass(FROM + 1, 4)[3]], 1100);
mark(`hung ${FROM + 1} +${moves[FROM + 1].delta}`);
await click(FROM + 2);
mark(`hung ${FROM + 2}`);
await drag(FROM + 3, [], 800);
mark(`hung ${FROM + 3}: View of Toledo`);
// Its card: the museum, the Wikidata item.
await glide(cell(moves[FROM + 3].cell), 12);
await page.waitForTimeout(250);
await page.mouse.down(); await page.mouse.up();
await page.waitForSelector('#detail[open]');
await imagesLoaded(page);
await page.waitForTimeout(500);
await glide('#detail .links a:first-child', 16);
await page.waitForTimeout(800);
await glide('#detail .links a:nth-child(2)', 8);
await page.waitForTimeout(700);
mark('card');
await glide('#detail .close', 12);
await page.mouse.down(); await page.mouse.up();
await page.waitForTimeout(300);
// The last picks, quickly.
for (let i = FROM + 4; i < moves.length; i++) await click(i, 5, 90);
mark('last pick');
await page.waitForSelector('#end:not([hidden])');
await imagesLoaded(page);
await page.mouse.move(1180, 360, { steps: 6 });
mark('exhibition');
await page.waitForTimeout(1700);
for (let k = 0; k < 14; k++) { await page.mouse.wheel(0, 45); await page.waitForTimeout(50); }
await page.waitForTimeout(1100);
for (let k = 0; k < 16; k++) { await page.mouse.wheel(0, 45); await page.waitForTimeout(50); }
await page.waitForTimeout(1100);
mark('end');
const video = page.video();
await ctx.close();
copyFileSync(await video.path(), OUT);
rmSync(await video.path());
console.log(OUT);
await b.close();
