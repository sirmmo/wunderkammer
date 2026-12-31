// The terms of service and the privacy policy (terms.html, privacy.html): real pages at lasting
// addresses (Discord's Developer Portal links them), each in English and Italian, linked from the
// game, carried by every build and kept offline.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const PAGES = ['terms.html', 'privacy.html'];

test('each page is whole in English and in Italian, section for section, and dated', () => {
  for (const f of PAGES) {
    const html = read(f);
    assert.match(html, /^<!doctype html>/i, f);
    const en = html.match(/<article[^>]*data-lang="en"[\s\S]*?<\/article>/)?.[0];
    const it = html.match(/<article[^>]*data-lang="it"[\s\S]*?<\/article>/)?.[0];
    assert.ok(en && it, `${f}: both languages`);
    const ids = (a, l) => [...a.matchAll(/<h2 id="([a-z]+)-([a-z-]+)"/g)].map((m) => { assert.equal(m[1], l); return m[2]; });
    assert.deepEqual(ids(en, 'en'), ids(it, 'it'), `${f}: the same sections`);
    assert.ok(ids(en, 'en').length >= 6, f);
    assert.match(en, /Last updated 31 December 2026/);
    assert.match(it, /Ultimo aggiornamento: 31 dicembre 2026/);
    assert.match(html, /<script src="js\/legal\.js"><\/script>/, `${f}: picks its language`);
    assert.match(html, /href="index\.html"/, `${f}: back to the game`);
    assert.match(html, /github\.com\/sirmmo\/wunderkammer\/issues/, `${f}: the contact`);
    // No e-mail address anywhere (the contact address is left for the author to fill in).
    assert.doesNotMatch(html.replace(/<!--[\s\S]*?-->/g, ''), /mailto:|[\w.+-]+@[\w-]+\.[a-z]{2,}/i, `${f}: no e-mail address`);
    assert.doesNotMatch(html, /[\w.+-]+@(gmail|openhistorymap)\./i, f);
    // Internal links to sections point at sections that exist.
    for (const m of html.matchAll(/href="#((?:en|it)-[a-z-]+)"/g)) assert.match(html, new RegExp(`id="${m[1]}"`), `${f}: #${m[1]}`);
  }
});

test('the game links them, every build carries them, and the offline copy keeps them', () => {
  const index = read('index.html');
  for (const f of PAGES) {
    assert.ok(index.split(`href="${f}"`).length - 1 >= 3, `index.html links ${f} on the title page and in the menus`);
    assert.match(read('sw.js'), new RegExp(`'${f.replace('.', '\\.')}'`), `sw.js keeps ${f}`);
    assert.match(read('tools/assemble.sh'), new RegExp(`\\b${f.replace('.', '\\.')}\\b`), `the builds carry ${f}`);
  }
  assert.match(read('sw.js'), /'js\/legal\.js'/);
  assert.match(read('README.md'), /https:\/\/ingmmo\.com\/wunderkammer\/terms\.html/);
  assert.match(read('README.md'), /https:\/\/ingmmo\.com\/wunderkammer\/privacy\.html/);
});

test('the privacy policy says what the code does', () => {
  const p = read('privacy.html');
  // The keys the game keeps in the browser.
  for (const k of ['wunderkammer.game', 'wunderkammer.campaign', 'wunderkammer.long', 'wunderkammer.name', 'wunderkammer.guide', 'wunderkammer.finds', 'wunderkammer.token', 'wunderkammer.discord.']) {
    assert.ok(p.includes(k), k);
  }
  for (const [f, k] of [['js/main.js', 'wunderkammer.game'], ['js/campaign.js', 'wunderkammer.campaign'], ['js/campaign.js', 'wunderkammer.long'], ['js/online.js', 'wunderkammer.name'],
    ['js/guide.js', 'wunderkammer.guide'], ['js/finds.js', 'wunderkammer.finds'], ['js/net.js', 'wunderkammer.token'], ['js/activity.js', 'wunderkammer.discord.']]) {
    assert.ok(read(f).includes(`'${k}`) || read(f).includes(`\`${k}`), `${f} has ${k}`);
  }
  // The scope the Activity asks for, and the name that signs a cabinet.
  assert.match(read('js/activity.js'), /scope: \['identify'\]/);
  assert.match(p, /<code>identify<\/code>/);
  // The room server it names is the one the game connects to.
  assert.match(read('js/net.js'), /wss:\/\/lilienstern\.fantasymaps\.org\/ws/);
  assert.match(p, /lilienstern\.fantasymaps\.org/);
  // Wavedash hears only the loading progress and that the game is ready.
  const wd = read('js/wavedash.js');
  assert.deepEqual([...new Set([...wd.matchAll(/call\('(\w+)'/g)].map((m) => m[1]))].sort(), ['init', 'updateLoadProgressZeroToOne']);
});

test('no class name of the pages looks like an advertisement to an ad blocker', () => {
  const adLike = /(^|[-_.])ads?($|[-_.])|^ad|ad[-_]|[-_]ad$|banner|sponsor/i;
  for (const f of [...PAGES, 'index.html']) {
    for (const m of read(f).matchAll(/class="([^"]+)"/g)) for (const n of m[1].split(/\s+/)) assert.ok(!adLike.test(n), `${f}: ${n}`);
  }
});
