// Renders Wunderkammer's store covers with Playwright (Chromium): tools/store/art/cover.html →
// store/cover.png (1920 × 1080), itch-cover.html → store/itch-cover.png (630 × 500) and
// itch-banner.html → store/itch-banner.png (960 × 300 at 2×, 1920 × 600) and itch-banner-960.png. It needs
// the repository served over HTTP (for the fonts and the works' images):
//
//   python3 -m http.server 8851 --bind 127.0.0.1 &
//   docker run --rm --network host -v $PWD:/w -w /w mcr.microsoft.com/playwright:v1.49.1-noble \
//     sh -c 'npm i --no-save playwright@1.49.1 >/dev/null && node tools/store/render-art.mjs http://127.0.0.1:8851/ store'
//
// PLAYWRIGHT=<path to playwright's index.mjs> uses a copy installed elsewhere.
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:8851/';
const out = process.argv[3] || 'store';
const only = process.argv[4];
const browser = await chromium.launch();
for (const [src, file, width, height, scale = 1] of [['cover.html', 'cover.png', 1920, 1080], ['itch-cover.html', 'itch-cover.png', 630, 500],
  ['itch-banner.html', 'itch-banner.png', 960, 300, 2], ['itch-banner.html', 'itch-banner-960.png', 960, 300]]) {
  if (only && !src.startsWith(only)) continue;
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  page.on('pageerror', (e) => console.error(src, e.message));
  await page.goto(new URL(`tools/store/art/${src}`, base).href);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 30000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${file}`, clip: { x: 0, y: 0, width, height } });
  console.log(`${out}/${file}`);
  await page.close();
}
await browser.close();
