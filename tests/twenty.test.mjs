// Twenty cabinets: the deal and the passing at 8, 12 and 20 with the real works (hands of seven, four
// rounds of five picks, all made by 1750, none twice); the goal cards and the Salon's vogue with
// many players; tables of two to four dealing and playing exactly as before; the automatic
// hand-over after two missed picks, the same from the log; the cabinets; the time a step and a
// reload take; and the exports' contents (CSV columns and escaping, JSON, IIIF, the catalogue).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import { createTable, tableFrom, follow } from '../vendor/opencurator/src/table.js';
import { collectionRows, collectionJson, toCsv, iiifCollection, iiifProblems, ownFacets } from '../vendor/opencurator/src/export.js';
import { CABINETS, SHAPES, MAX_ONLINE, MAX_LOCAL } from '../js/cabinets.js';
import { catalogueHtml } from '../js/export.js';

const engine = await engineFromDir(new URL('../game/', import.meta.url).pathname);
const W = engine.world;
const D = W.draft;
const names = (n) => CABINETS.slice(0, n).map((c) => c.name);
const empty = (t, s) => t.st.museums[s].cells.indexOf(null);

test('twenty cabinets, each a real collection with its city, colour and crest; shapes and letters tell them apart', () => {
  assert.equal(CABINETS.length, 20);
  assert.equal(MAX_ONLINE, 20);
  assert.equal(MAX_LOCAL, 8);
  assert.deepEqual(CABINETS.slice(0, 4).map((c) => [c.name, c.city, c.colour, c.crest]), [
    ['The Ashmolean', 'Oxford', '#2e4a7a', 'O'], ['The Royal Kunstkammer', 'Copenhagen', '#7c1f28', 'C'],
    ['The Palazzo Poggi', 'Bologna', '#9a6a1c', 'B'], ['The Kunsthaus', 'Kassel', '#3d6a5c', 'K'],
  ], 'the first four as they always were');
  for (const k of ['name', 'colour', 'crest']) assert.equal(new Set(CABINETS.map((c) => c[k])).size, 20, `${k}s differ`);
  assert.ok(CABINETS.every((c) => SHAPES.includes(c.shape) && c.city && /^#[0-9a-f]{6}$/.test(c.colour) && c.name.length <= 40 && c.crest.length <= 2));
  // Colours close to each other never share a shape.
  const lab = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  for (let i = 0; i < 20; i++) {
    for (let j = i + 1; j < 20; j++) {
      const d = Math.hypot(...lab(CABINETS[i].colour).map((v, k) => v - lab(CABINETS[j].colour)[k]));
      if (d < 45) assert.notEqual(CABINETS[i].shape, CABINETS[j].shape, `${CABINETS[i].name} and ${CABINETS[j].name}`);
    }
  }
});

test('the deal at 8, 12 and 20: hands of seven passed left then right, all made by 1750, nothing twice', () => {
  assert.ok(engine.deck.length >= 20 * D.hand * D.rounds, `${engine.deck.length} works for ${20 * D.hand * D.rounds}`);
  for (const n of [8, 12, 20]) {
    const t = createTable(engine, { seed: `twenty-${n}`, players: names(n), humans: [0, 1, 2], computer: 'greedy' });
    const dealt = new Set();
    while (!t.over) {
      if (t.st.pick === 0) {
        assert.ok(t.st.hands.every((h) => h.length === D.hand));
        for (const h of t.st.hands) for (const w of h) { assert.ok(!dealt.has(w), `${w} dealt twice`); dealt.add(w); }
        assert.equal(t.st.vogue.length, 3, 'the Salon\'s vogue, three tags');
      }
      const before = t.st.hands.map((h) => h.slice());
      const dir = engine.passDirection(t.st);
      for (const s of [0, 1, 2]) t.command({ op: 'hang', faction: s, work: t.st.hands[s].at(-1), at: empty(t, s), turn: t.st.turn });
      const pick = t.st.pick;
      const r = t.step();
      if (pick + 1 < D.picks) for (let s = 0; s < n; s++) assert.deepEqual(t.st.hands[s], before[(s - dir + n) % n].filter((w) => w !== r.picks[(s - dir + n) % n].work));
    }
    assert.equal(dealt.size, n * D.hand * D.rounds);
    const hung = t.st.museums.flatMap((m) => m.cells);
    assert.equal(hung.length, n * 20);
    assert.ok(hung.every(Boolean));
    assert.equal(new Set(hung).size, hung.length);
    assert.ok(hung.every((id) => (engine.work(id).year_end ?? engine.work(id).year) <= 1750));
    assert.equal(t.st.vogueHistory.length, 4);
    // The goal cards score for every cabinet alike: each met where its works are.
    const stand = t.standings();
    assert.equal(stand.length, n);
    for (const r of stand) {
      assert.equal(r.total, r.adjacency + r.sequences + r.rooms + r.goals + r.fashion);
      assert.equal(r.score.goalScores.length, t.st.goals.length);
    }
    assert.ok(stand.some((r) => r.goals > 0), `${n}: someone meets a goal`);
  }
});

test('tables of two to four deal and play exactly as before (fingerprints recorded with wunderkammer 31211ce)', () => {
  // table-2 and table-4 re-recorded with the curated tag corrections of data/overrides.tsv (were
  // dbf1a086 and f8ea0c7d); the deals are the same.
  const GOLDEN = { 'deal-2': 'a20475c1', 'table-2': '2ed486df', 'deal-3': '211e63d1', 'table-3': 'cbbd734b', 'deal-4': '46025c5f', 'table-4': '45bf17f2' };
  for (const n of [2, 3, 4]) {
    assert.equal(engine.fingerprint(engine.newGame({ seed: `deal-${n}`, players: names(n) })), GOLDEN[`deal-${n}`]);
    const t = createTable(engine, { seed: `table-${n}`, players: names(n), humans: [0], computer: 'planner' });
    while (!t.over) { t.command({ op: 'hang', faction: 0, work: t.st.hands[0][0], at: empty(t, 0), turn: t.st.turn }); t.step(); }
    assert.equal(engine.fingerprint(t.st), GOLDEN[`table-${n}`]);
  }
});

test('two missed picks: the computer takes the seat over, alike in every browser; picking again, claim and wake give it back', () => {
  const setup = { seed: 'twenty-away', players: names(20), humans: [0, 1, 2, 3, 4, 5], computer: 'planner' };
  const t = createTable(engine, setup);
  const fps = [];
  let k = 0;
  while (!t.over) {
    for (const s of [0, 1, 2, 3, 4, 5]) {
      // Seat 1 is away for picks 2 to 6, then picks; seat 2 misses 3 and 4 and comes back by a claim at 6;
      // seat 3 misses every other pick; seat 4 misses 10 and 11 and the host wakes it at 12.
      const away = (s === 1 && k >= 2 && k <= 6) || (s === 2 && k >= 3 && k <= 5) || (s === 3 && k % 2) || (s === 4 && (k === 10 || k === 11 || k === 12));
      if (!away) t.command({ op: 'hang', faction: s, work: t.st.hands[s][0], at: empty(t, s), turn: t.st.turn });
    }
    if (k === 6) t.command({ op: 'claim', faction: 2 });
    if (k === 12) t.command({ op: 'wake', faction: 0, seat: 4 });
    const r = t.step();
    fps.push(t.fingerprint());
    if (k === 3) assert.deepEqual(r.handed, [1]);
    if (k === 4) assert.deepEqual(r.handed, [2]);
    if (k === 4) assert.equal(r.picks[1].how, 'auto');
    if (k === 11) assert.deepEqual(r.handed, [4]);
    k++;
  }
  assert.ok(!t.isAuto(1) && !t.isAuto(2) && !t.isAuto(3), 'back by picking, by a claim; never two in a row');
  assert.ok(!t.isAuto(4), 'woken by the host');
  const u = createTable(engine, setup);
  const seen = [];
  for (const c of t.log) { follow(u, c); if (c.op === 'step') seen.push(u.fingerprint()); }
  assert.deepEqual(seen, fps);
});

test('twenty seats stay quick: every step, and the whole game rebuilt from the log at pick 20', () => {
  const setup = { seed: 'twenty-speed', players: names(20), humans: [0, 1, 2, 3, 4, 5], computer: 'planner' };
  const t = createTable(engine, setup);
  const times = [];
  while (!t.over) {
    for (const s of setup.humans) t.command({ op: 'hang', faction: s, work: t.st.hands[s][0], at: empty(t, s), turn: t.st.turn });
    const a = performance.now();
    t.step();
    t.fingerprint();
    times.push(performance.now() - a);
  }
  const a = performance.now();
  const u = tableFrom(engine, JSON.parse(JSON.stringify(t.save())));
  const reload = performance.now() - a;
  assert.equal(u.fingerprint(), t.fingerprint());
  console.log(`# 20 seats (14 planners): steps ${times.map((x) => x.toFixed(0)).join(' ')} ms; slowest ${Math.max(...times).toFixed(0)} ms; reload ${reload.toFixed(0)} ms`);
  assert.ok(Math.max(...times.slice(1)) < 250, 'a step well under a quarter of a second here');
  assert.ok(reload < 1500);
});

// ------------------------------------------------------------------------------------- exports

const published = JSON.parse(readFileSync(new URL('../data/export/wunderkammer-artworks.json', import.meta.url), 'utf8'));
const pubHead = readFileSync(new URL('../data/export/wunderkammer-artworks.csv', import.meta.url), 'utf8').split(/\r?\n/)[0].split(',');
const sources = engine.game.sources;

function cabinet() {
  const t = createTable(engine, { seed: 'export-1', players: names(3), humans: [], computer: 'planner' });
  while (!t.over) t.step();
  const G = W.grid;
  const cells = t.st.museums[0].cells;
  return {
    name: 'The Green Vault', city: 'Dresden', seed: 'export-1', score: t.standings().find((r) => r.seat === 0).total, date: '2026-12-03', crest: 4, kind: 'quick', place: 1, of: 3, grid: G, cells,
    works: cells.map((id, i) => ({ work: engine.work(id), room: G.rooms[G.cells[i].room].name, place: i + 1, cell: i, status: 'hung' })),
  };
}

test('the CSV: the published dataset\'s columns and citations, where each work hangs, a BOM, quoting', () => {
  const cab = cabinet();
  const rows = collectionRows({ works: cab.works, sources, cabinet: cab, tags: ownFacets(W) });
  const csv = toCsv(rows);
  assert.ok(csv.startsWith('﻿cabinet,cabinet_city,seed,score,date_exported,number,status,room,place,'));
  const head = csv.slice(1).split('\r\n')[0].split(',');
  assert.deepEqual(head.slice(9), pubHead, 'after the cabinet\'s columns, exactly the published record');
  for (const r of rows) {
    const p = published.find((x) => x.id === r.id);
    for (const k of pubHead) assert.equal(String(r[k]), String(p[k]), `${r.id}: ${k}`);
  }
  assert.equal(rows.length, 20);
  assert.ok(rows.every((r) => r.cabinet === 'The Green Vault' && r.room && r.place >= 1));
  // A field with a comma, a quote or a line break is quoted; a spreadsheet splits the rest at the commas.
  const tricky = rows.find((r) => /[",]/.test(r.title) || /[",]/.test(r.maker) || /[",]/.test(r.credit));
  assert.ok(tricky);
  const line = csv.split('\r\n').find((l) => l.startsWith(`The Green Vault,Dresden,export-1,${cab.score},2026-12-03,${tricky.number},`));
  assert.ok(line.includes(`"${String(tricky.credit).replace(/"/g, '""')}"`) || line.includes(`"${String(tricky.title).replace(/"/g, '""')}"`) || line.includes(`"${String(tricky.maker).replace(/"/g, '""')}"`));
});

test('the JSON and the IIIF collection: every work\'s record; Presentation 3; the Met\'s works listed with links', () => {
  const cab = cabinet();
  const j = collectionJson({ works: cab.works, sources, cabinet: cab, tags: ownFacets(W) });
  assert.equal(j.works.length, 20);
  assert.equal(j.works[0].citation, published.find((x) => x.id === j.works[0].id).citation);
  const col = iiifCollection({ works: cab.works, sources, cabinet: cab, base: 'https://ingmmo.com/wunderkammer/iiif/' });
  assert.deepEqual(iiifProblems(col), []);
  const iiifable = cab.works.filter((x) => /artic\.edu\/iiif|iiif\.micr\.io|wikimedia\.org/.test(x.work.image_url)).length;
  assert.equal(col.items.length, iiifable);
  const met = cab.works.filter((x) => x.work.source === 'met');
  assert.equal(col.metadata.filter((m) => /^No\. \d+: /.test(m.label.en[0])).length, cab.works.length - iiifable);
  if (met.length) assert.ok(col.metadata.some((m) => m.value.en[0].includes('metmuseum.org')));
  // Every image service is the museum's own.
  for (const m of col.items) {
    const body = m.items[0].items[0].items[0].body;
    assert.ok(/^https:\/\/(www\.artic\.edu\/iiif\/2\/|iiif\.micr\.io\/|upload\.wikimedia\.org\/)/.test(body.id), body.id);
  }
});

test('the catalogue: a title page, an entry for each work by room, the sources and licences; a print stylesheet', () => {
  const cab = cabinet();
  for (const paper of ['A4', 'letter']) {
    const html = catalogueHtml(cab, { sources, paper });
    assert.match(html, new RegExp(`@page \\{ size: ${paper}`));
    assert.match(html, /<p class="t-name">The Green Vault<\/p>/);
    assert.match(html, /<svg [^>]*aria-label="The Green Vault's crest"/);
    assert.equal((html.match(/<article class="lot">/g) || []).length, 20);
    for (const r of W.grid.rooms) assert.ok(html.includes(`<h2 class="room">${r.name}</h2>`), r.name);
    assert.match(html, /Of the Sources, and the Licences/);
    assert.match(html, /break-inside: avoid/);
    for (const x of cab.works) assert.ok(html.includes(`No. ${cab.works.indexOf(x) + 1}.`));
  }
});
