// Wunderkammer's campaign, 1750 to 1850: the game folder's campaign loads with its history, its
// wings, rivals and texts; the history's chains keep their order when the timeline is shuffled;
// fame is explained; whole campaigns play to the end and replay exactly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import { playCampaign } from '../vendor/opencurator/src/simulate-campaign.js';

const engine = await engineFromDir(new URL('../game/', import.meta.url).pathname);
const c = engine.campaign;
const CW = c.world;

test('the campaign: a century in turns of three years, four wings to build, three rivals', () => {
  assert.equal(CW.start, 1750);
  assert.equal(CW.end, 1850);
  assert.ok(CW.turns >= 25 && CW.turns <= 40, `${CW.turns} turns`);
  assert.equal(CW.wings.length, 5);
  const st = c.newCampaign({ seed: 'wings' });
  const prices = c.wingPrices(st, 0);
  for (let i = 1; i < prices.length; i++) assert.ok(prices[i].cost >= 2.5 * prices[i - 1].cost, 'each wing far dearer than the last');
  assert.equal(st.museums.length, 4);
  assert.deepEqual(st.museums.slice(1).map((m) => m.rival), ['dresden', 'hermitage', 'vatican']);
  // The first wing is the quick game's cabinet, scored the same way.
  assert.deepEqual(c.planFor(1).grid.edges, engine.world.grid.edges);
});

test('the history: dated events from 1750 to 1848, each with a sober text and a fictional twin', () => {
  const dated = c.context.events.filter((e) => e.year !== null);
  assert.ok(dated.length >= 30, `${dated.length} dated events`);
  const texts = c.texts.events;
  for (const e of dated) {
    const raise = e.effects.find((x) => x.t === 'raise');
    assert.ok(raise, `${e.name} raises a card`);
    const t = texts[raise.id];
    assert.ok(t.title && t.text.length > 60, `${e.name}: a text`);
    assert.ok(t.fiction && t.fiction.title && t.fiction.text, `${e.name}: a fictional twin`);
  }
  const want = { 'british-museum-opens': 1759, 'uffizi-opens': 1769, 'pio-clementino': 1771, 'louvre-opens': 1793, 'italian-campaign': 1796, restitutions: 1815, 'egyptian-campaign': 1798, 'rosetta-found': 1799, elgin: 1801, 'elgin-marbles-bought': 1816, 'national-gallery': 1824, 'altes-museum': 1830, herculaneum: 1757, 'grand-tour': 1750 };
  for (const [k, y] of Object.entries(want)) assert.equal(c.context.eventByName.get(k)?.year, y, k);
});

test('the randomised timeline keeps causes before their consequences', () => {
  const chains = c.context.events.filter((e) => e.after);
  for (const seed of ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'r8']) {
    const st = c.newCampaign({ seed, timeline: 'random' });
    for (const e of chains) assert.ok(st.years[e.name] >= st.years[e.after], `${seed}: ${e.after} ${st.years[e.after]} before ${e.name} ${st.years[e.name]}`);
    assert.ok(st.cards.every((x) => x.fiction));
  }
});

test('fame is explained: its points are the sum of its reasons, from the data', () => {
  const st = c.newCampaign({ seed: 'fame' });
  let famous = 0;
  for (const w of c.works.values()) {
    const f = c.fame(st, w.id);
    assert.equal(f.points, f.why.reduce((a, b) => a + b.points, 0));
    if (w.maker !== 'unknown') assert.ok(f.why.some((x) => x.k === 'maker'));
    if (f.points >= 4) famous++;
  }
  assert.ok(famous > 100 && famous < 1500, `${famous} works with fame 4 or more`);
});

test('a campaign plays to 1850 and replays exactly; history, a ranking and an epilogue', () => {
  const st = playCampaign(c, 'wk-replay', ['careful']);
  assert.ok(st.over);
  assert.equal(st.final.length, 4);
  assert.ok(st.cards.some((x) => x.id === 'louvre-opens'));
  const ep = c.epilogue(st, 0);
  assert.deepEqual(ep.map((x) => x.part), ['rank', 'conduct', 'collection', 'building']);
  for (const x of ep) assert.ok(!/\{\w+\}/.test(x.text), x.text);
  for (const card of st.cards) { const t = c.cardText(st, card); assert.ok(t.title && !/\{\w+\}/.test(t.text), `${card.id}: ${t.text}`); }
  const again = c.load(JSON.parse(JSON.stringify(c.save(st))));
  assert.equal(c.fingerprint(again), c.fingerprint(st));
});

test('the balance: every active path beats doing nothing, and none runs away from the rivals', () => {
  const score = (s, seed) => playCampaign(c, seed, [s]).final;
  for (const seed of ['bal-1', 'bal-2']) {
    const idle = score('idle', seed).find((r) => r.seat === 0).standing;
    for (const s of ['careful', 'collector', 'spoiler']) {
      const f = score(s, seed);
      const me = f.find((r) => r.seat === 0).standing;
      const rival = Math.max(...f.filter((r) => r.seat !== 0).map((r) => r.standing));
      assert.ok(me > idle, `${s} ${me} > idle ${idle}`);
      assert.ok(me < rival * 2 && rival < me * 2.5, `${s} ${me} against the best rival ${rival}`);
    }
  }
});
