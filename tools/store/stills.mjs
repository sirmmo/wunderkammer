// The store's screenshots, from the live game (https://ingmmo.com/wunderkammer/), 1600 × 900 at
// 1.2× (1920 × 1080): a solo game on the seed cabinet-2147, played by OpenCurator's planner (it
// scores 254, "a wonder of the age"). The dealer's offer with every place's points; a richer
// cabinet late in the game, a line and a room completed; an artwork's card with its museum and
// Wikidata; the exhibition at the end with the score; and three phone screens (390 × 844 at 2×,
// touch), side by side on the game's paper, 1920 × 1080.
//
//   docker run --rm --network host -v $PWD:/w -w /w mcr.microsoft.com/playwright:v1.49.1-noble \
//     sh -c 'npm i --no-save playwright@1.49.1 >/dev/null && node tools/store/stills.mjs store'
import { mkdirSync, readFileSync } from 'node:fs';
import { planGame, openTitle, openGame, playMoves, imagesLoaded, ARGS } from './play.mjs';

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const OUT = process.argv[2] || 'store';
const WORK = process.env.WORK || '/tmp/wunderkammer-store';
mkdirSync(WORK, { recursive: true });
const b = await chromium.launch({ args: ARGS });

const desk = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2 });
const page = await desk.newPage();
page.on('pageerror', (e) => console.error('page:', e.message));
await openTitle(page);
const moves = await planGame(page);
const CARD = 'met-436575';   // El Greco, View of Toledo: on the plan from move 13
const at = (i) => moves[i];

/** Chooses moves[i]'s work and points at its place: the live preview. */
async function hover(i) {
  await page.evaluate((m) => window.__wunderkammer.select(m.work), at(i));
  await page.locator(`#plan .cell[data-cell="${at(i).cell}"]`).hover();
  await imagesLoaded(page);
  await page.waitForTimeout(1900);   // the last toast fades
}

await openGame(page);
// 1. The dealer's offer, eleven works hung: every empty place shows its points.
await playMoves(page, moves, 0, 11);
await hover(11);
await page.screenshot({ path: `${OUT}/screenshot-1-offer.png` });
console.log('1 offer', at(11));
// 2. Late in the game: a line, a room and a goal at once.
await page.mouse.move(5, 300);
await playMoves(page, moves, 11, 18);
await hover(18);
await page.screenshot({ path: `${OUT}/screenshot-2-cabinet.png` });
console.log('2 cabinet', at(18));
// 3. An artwork's card: El Greco's View of Toledo, with its museum and Wikidata.
await page.mouse.move(5, 300);
await page.evaluate((id) => { const g = window.__wunderkammer; g.ui.selected = null; g.ui.hover = null; g.openDetail(id); }, CARD);
await imagesLoaded(page);
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/screenshot-3-card.png` });
await page.keyboard.press('Escape');
// 4. The exhibition: the score, and the cabinet with the best of it outlined in gold.
await playMoves(page, moves, 18, 20);
await page.waitForSelector('#end:not([hidden])');
await imagesLoaded(page);
await page.waitForTimeout(1200);
await page.evaluate(() => { const s = document.scrollingElement; s.scrollTo(0, document.querySelector('#standings').getBoundingClientRect().top + s.scrollTop - 24); });
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/screenshot-4-end.png` });
await desk.close();

// 5. The phone: the offer and a place tapped, a work's card, the exhibition.
const phone = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await phone.newPage();
await openTitle(p);
await openGame(p);
await playMoves(p, moves, 0, 13);
await p.evaluate((m) => window.__wunderkammer.select(m.work), at(13));
await p.waitForTimeout(300);
await p.tap(`#plan .cell[data-cell="${at(13).cell}"]`);
await imagesLoaded(p);
await p.waitForTimeout(1900);
await p.screenshot({ path: `${WORK}/phone-1.png` });
await p.tap('#confirm-btn');
await p.waitForTimeout(400);
await p.evaluate((id) => window.__wunderkammer.openDetail(id), CARD);
await imagesLoaded(p);
await p.waitForTimeout(800);
await p.screenshot({ path: `${WORK}/phone-2.png` });
await p.evaluate(() => document.getElementById('detail').close());
await playMoves(p, moves, 14, 20);
await p.waitForSelector('#end:not([hidden])');
await imagesLoaded(p);
await p.waitForTimeout(1200);
await p.evaluate(() => { const s = document.scrollingElement; s.scrollTo(0, document.querySelector('.gallery').getBoundingClientRect().top + s.scrollTop - 12); });
await p.waitForTimeout(500);
await p.screenshot({ path: `${WORK}/phone-3.png` });
await phone.close();

// The sheet: the three phone screens on the game's laid paper, 1920 × 1080.
const shot = (n) => `data:image/png;base64,${readFileSync(`${WORK}/phone-${n}.png`).toString('base64')}`;
const sheet = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await sheet.setContent(`<body style="margin:0;width:1920px;height:1080px;overflow:hidden;display:flex;gap:110px;justify-content:center;align-items:center;
  background:radial-gradient(ellipse at 50% 45%, transparent 45%, rgba(90,55,25,.30) 100%), repeating-linear-gradient(90deg, transparent 0 38px, rgba(120,90,50,.06) 38px 39px), #f2e7cd">
  ${[1, 2, 3].map((n) => `<div style="padding:14px;border-radius:54px;background:linear-gradient(145deg,#3b261a,#120a05);box-shadow:0 30px 60px rgba(40,20,5,.45),0 6px 14px rgba(40,20,5,.4),inset 0 0 0 2px #6a4a26">
    <img src="${shot(n)}" style="display:block;width:438px;height:948px;border-radius:40px"></div>`).join('')}</body>`);
await sheet.waitForTimeout(500);
await sheet.screenshot({ path: `${OUT}/screenshot-5-phone.png` });
await b.close();
