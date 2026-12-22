// Excavated finds (js/finds.js): an ArchaeoDig find register is read and checked, its finds become
// works of the game, a quick game deals them (mixed in, or every one), a campaign keeps them in the
// storeroom, saves with them replay exactly; and with nothing imported, every game is as it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import { playGame, STRATEGIES } from '../vendor/opencurator/src/simulate.js';
import { playCampaign, CAMPAIGN_STRATEGIES } from '../vendor/opencurator/src/simulate-campaign.js';
import { seedFrom } from '../vendor/opencurator/src/rng.js';
import {
  parseCollection, WORDS, say, ERAS, LIMITS, readCollections, writeCollections, withCollection, withoutCollection, allFinds,
  register, newQuickGame, saveQuick, loadQuick, quickDeck, newCampaignWith, saveCampaign, loadCampaignWith, prepareCampaign,
  findsHash, recordsOf, badgeHTML, excavationRows, isFind,
} from '../js/finds.js';

const dir = new URL('../game/', import.meta.url).pathname;
const engine = await engineFromDir(dir);
const W = engine.world;
const text = readFileSync(new URL('./fixtures/archaeodig-collection.json', import.meta.url), 'utf8');
const sample = JSON.parse(text);
const IDS = ['dig-bologna-medievale-F12', 'dig-gobekli-tepe-F3', 'dig-marzabotto-F5'];

/** A copy of the sample with one find changed by `f`. */
const variant = (f, k = 0) => { const d = structuredClone(sample); f(d.works[k], d); return d; };
/** A storage like localStorage, in memory; `full` refuses to keep anything. */
const memory = (full = false) => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { if (full) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k), m }; };

test('the ages the finds are dated into are those of data/artworks.json', () => {
  const doc = JSON.parse(readFileSync(new URL('../data/artworks.json', import.meta.url), 'utf8'));
  assert.deepEqual(ERAS, doc.vocabulary.era.map(([id, , a, b]) => [id, a, b]));
});

test('the sample register is read: three finds, their tags, images and excavation records', () => {
  const { collection: col, errors, warnings } = parseCollection(text, W);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.deepEqual(col.works.map((w) => w.id), IDS);
  assert.equal(col.title, sample.title);
  assert.equal(col.source.fictional, true);
  assert.match(col.id, /^reg-[0-9a-f]{8}$/);
  assert.equal(parseCollection(sample, W).collection.id, col.id, 'the same register, the same id');
  const [bo, gt] = col.works;
  assert.deepEqual(bo.tags, sample.works[0].tags);
  assert.ok(bo.image.startsWith('data:image/png;base64,'));
  assert.equal(bo.set, 'excavated');
  assert.equal(bo.source, 'archaeodig');
  assert.deepEqual(bo.provenance.flags, ['excavated']);
  assert.deepEqual(bo.excavation.coords, [3.5, 2, -1.25]);
  assert.equal(bo.excavation.recovered, 'in-situ');
  assert.equal(bo.excavation.us, '104');
  assert.equal(gt.excavation.coords, null);
  assert.equal(gt.excavation.recovered, 'sieve');
  assert.equal(gt.excavation.wikidata, 'Q1131377');
  assert.deepEqual(gt.excavation.date_range, [-9500, -8500]);
  assert.equal(gt.year, -9000);
  assert.ok(isFind(bo));
  // On the page: the ribbon (and the fiction), and the dig's record.
  assert.match(badgeHTML(bo, 'en'), /Excavated find.*Fictional reconstruction/);
  assert.match(badgeHTML(bo, 'it'), /Reperto di scavo.*Ricostruzione immaginaria/);
  const rows = Object.fromEntries(excavationRows(gt, 'en'));
  assert.match(rows.Site, /Göbekli Tepe.*wikidata\.org\/wiki\/Q1131377/);
  assert.match(rows.Position, /from the sieve/);
  assert.equal(rows.Dated, '9500 BC–8500 BC');
  assert.match(Object.fromEntries(excavationRows(bo, 'en')).Position, /x 3\.5 · y 2 · z −1\.25 m/);
  assert.match(Object.fromEntries(excavationRows(gt, 'it')).Posizione, /setaccio/);
});

test('a register that cannot be used is refused, and why is said in Italian and English', () => {
  const code = (x) => parseCollection(x, W).errors.map((e) => e.code);
  assert.deepEqual(code('{ not json'), ['not-json']);
  assert.deepEqual(code('[]'), ['not-collection']);
  assert.deepEqual(code({ ...sample, format: 'something-else' }), ['not-collection']);
  assert.deepEqual(code({ ...sample, version: 2 }), ['version']);
  assert.deepEqual(code({ ...sample, works: [] }), ['no-works']);
  assert.deepEqual(code({ ...sample, works: Array.from({ length: LIMITS.works + 1 }, (_, i) => ({ ...sample.works[0], id: `dig-x-${i}` })) }), ['too-many']);
  assert.deepEqual(code(' '.repeat(LIMITS.fileChars + 1)), ['too-big']);
  assert.deepEqual(code({ ...sample, works: [{ ...sample.works[0], id: 'met-1' }] }), ['none-valid']);
  // Every word in both languages, every problem filled in.
  assert.deepEqual(Object.keys(WORDS.it).sort(), Object.keys(WORDS.en).sort());
  const p = parseCollection({ ...sample, version: 7 }, W).errors[0];
  assert.match(say(p, 'en'), /version 7 of the format/);
  assert.match(say(p, 'it'), /versione 7 del formato/);
});

test('each find is checked: bad ones are dropped, unknown ages and subjects mapped, bad images left out; all reported', () => {
  const warn = (d) => { const r = parseCollection(d, W); return { ids: r.collection?.works.map((w) => w.id) || [], codes: r.warnings.map((x) => x.code), r }; };
  let x = warn(variant((w) => { w.id = 'bologna-F12'; }));
  assert.deepEqual(x.codes, ['bad-id']);
  assert.equal(x.ids.length, 2);
  x = warn(variant((w, d) => { d.works.push(structuredClone(d.works[0])); }));
  assert.deepEqual(x.codes, ['duplicate']);
  x = warn(variant((w) => { w.tags.culture = 'atlantean'; }));
  assert.deepEqual(x.codes, ['unknown-tag']);
  assert.match(say(x.r.warnings[0], 'en'), /culture "atlantean" is not in Wunderkammer's vocabulary/);
  x = warn(variant((w) => { w.tags.era = 'medieval'; }));
  assert.deepEqual(x.codes, ['mapped-era']);
  assert.equal(x.r.collection.works[0].tags.era, 'renaissance', 'the year 1400 is the Renaissance');
  x = warn(variant((w) => { w.tags.subject = 'rubbish'; }));
  assert.deepEqual(x.codes, ['mapped-subject']);
  assert.equal(x.r.collection.works[0].tags.subject, 'everyday');
  x = warn(variant((w) => { w.year_end = 1800; w.year = 1790; }));
  assert.deepEqual(x.codes, ['late']);
  assert.equal(x.ids.length, 2);
  x = warn(variant((w) => { delete w.excavation; }));
  assert.deepEqual(x.codes, ['no-excavation']);
  for (const bad of ['data:image/jpeg;base64,AAAA', 'javascript:alert(1)', 'https://example.org/a.png', `data:image/png;base64,${'A'.repeat(LIMITS.image)}`, 'data:image/svg+xml,<svg onload=alert(1)>']) {
    x = warn(variant((w) => { w.image = bad; }));
    assert.deepEqual(x.codes, ['image-dropped'], bad.slice(0, 30));
    assert.equal(x.r.collection.works[0].image, null);
  }
  x = warn(variant((w) => { w.excavation.wikidata = '"><script>'; w.excavation.coords = [1, 'a', 2]; w.source_url = 'javascript:x'; w.title = 'A\u0000sherd'; }));
  const w = x.r.collection.works[0];
  assert.equal(w.excavation.wikidata, '');
  assert.equal(w.excavation.coords, null);
  assert.equal(w.source_url, '');
  assert.equal(w.title, 'A sherd');
});

test('the registers are kept in the browser, replaced when imported again, removed; a full browser is said so', () => {
  const s = memory();
  assert.deepEqual(readCollections(s), []);
  const col = parseCollection(text, W).collection;
  let r = withCollection([], col, '2026-12-07');
  assert.equal(r.replaced, false);
  assert.equal(writeCollections(r.list, s), null);
  assert.equal(readCollections(s)[0].imported, '2026-12-07');
  r = withCollection(readCollections(s), col);
  assert.equal(r.replaced, true);
  assert.equal(r.list.length, 1);
  assert.equal(allFinds(r.list).length, 3);
  const many = Array.from({ length: LIMITS.collections }, (_, i) => ({ ...col, id: `reg-${i}`, works: [] }));
  assert.equal(withCollection(many, col).error.code, 'too-many-collections');
  assert.deepEqual(writeCollections(r.list, memory(true)), { code: 'quota' });
  writeCollections(withoutCollection(readCollections(s), col.id), s);
  assert.deepEqual(readCollections(s), []);
  assert.equal(s.m.size, 0);
  assert.deepEqual(readCollections({ getItem: () => { throw new Error('denied'); } }), []);
});

test('the finds become works of the game: tags, the continent, scored as any work', async () => {
  const e = await engineFromDir(dir);
  const recs = parseCollection(text, W).collection.works;
  register(e, recs);
  const w = e.work('dig-gobekli-tepe-F3');
  assert.equal(w.tags.continent, 'asia');
  assert.equal(e.work('dig-marzabotto-F5').tags.continent, 'europe');
  assert.ok(!e.deck.some((x) => x.id.startsWith('dig-')), 'the deck is untouched');
});

/** A quick game with finds, played to the end by the simulator's strategies. */
function playWith(e, seed, strategies, recs, mode) {
  const st = newQuickGame(e, { seed, players: strategies.map((s, i) => `${s}-${i + 1}`) }, recs, mode);
  const rs = strategies.map((s, i) => ({ rng: seedFrom(`${seed}/${i}/${s}`) }));
  const dealt = new Set();
  while (!st.over) {
    for (const h of st.hands) for (const id of h) dealt.add(id);
    for (const seat of e.waiting(st)) {
      const m = STRATEGIES[strategies[seat]](e, st, seat, rs[seat]);
      e.take(st, seat, m.work, m.cell);
    }
  }
  return { st, dealt };
}

test('a quick game with a dig\'s deck deals every find; with them mixed in, they are in the deck; saves replay exactly', async () => {
  const e = await engineFromDir(dir);
  const recs = parseCollection(text, W).collection.works;
  // Alone: the deck is exactly the eighty works a solo game deals, the three finds among them.
  const deck = quickDeck(e, IDS, 'dig', { seed: 'dig-1', players: ['You'] });
  assert.equal(deck.length, 80);
  assert.equal(new Set(deck).size, 80);
  assert.deepEqual(quickDeck(e, IDS, 'dig', { seed: 'dig-1', players: ['You'] }), deck, 'the same seed, the same deck');
  const { st, dealt } = playWith(e, 'dig-1', ['planner'], recs, 'dig');
  assert.ok(st.over);
  for (const id of IDS) assert.ok(dealt.has(id), `${id} is dealt`);
  assert.deepEqual(st.setup.finds, { mode: 'dig', ids: IDS, hash: findsHash(recs) });
  assert.equal(e.standings(st)[0].total, e.score(st, 0).total);
  const saved = JSON.parse(JSON.stringify(saveQuick(e, st, recs)));
  assert.equal(saved.finds.length, 3);
  assert.ok(saved.finds.every((w) => !('image' in w)), 'a save keeps no images');
  // Replayed on another engine (a new page), with the register still kept, and after it was removed.
  const e2 = await engineFromDir(dir);
  const kept = [{ id: 'reg-x', works: recs }];
  const again = loadQuick(e2, saved, kept);
  assert.equal(e2.fingerprint(again.st), e.fingerprint(st));
  assert.ok(again.records[0].image.startsWith('data:image/png'));
  const bare = loadQuick(await engineFromDir(dir), saved, []);
  assert.equal(e2.fingerprint(bare.st), e.fingerprint(st));
  assert.equal(bare.records[0].image, null);
  // A save whose finds were altered does not replay.
  const bad = structuredClone(saved);
  bad.finds[0].tags.culture = 'chinese';
  assert.throws(() => recordsOf(bad, kept), /not those it was played with/);
  // A table of three, the finds mixed in among the 2,000.
  const t = playWith(e, 'mix-3', ['greedy', 'goals', 'random'], recs, 'mix');
  assert.equal(t.st.deck.length + t.st.discard.length + t.st.museums.flatMap((m) => m.cells).length, engine.deck.length + 3);
  const t2 = loadQuick(e2, JSON.parse(JSON.stringify(saveQuick(e, t.st, recs))), []);
  assert.equal(e2.fingerprint(t2.st), e.fingerprint(t.st));
  // A dig's deck at a table of four: 112 works, every find dealt.
  const four = playWith(e, 'dig-4', ['greedy', 'greedy', 'random', 'goals'], recs, 'dig');
  for (const id of IDS) assert.ok(four.dealt.has(id));
});

test('a campaign with the finds: they wait in the first museum\'s storeroom, excavated; hung, they count; it replays', async () => {
  const e = await engineFromDir(dir);
  const c = e.campaign;
  const recs = parseCollection(text, W).collection.works;
  const st = newCampaignWith(e, { seed: 'finds-c', players: ['The Museum'], timeline: 'history' }, recs);
  const m = st.museums[0];
  for (const id of IDS) {
    assert.ok(m.store.includes(id), `${id} is stored`);
    assert.equal(m.prov[id].how, 'excavated');
    assert.equal(st.held[id], 0);
    assert.ok(Number.isFinite(c.fame(st, id).points));
    assert.ok(Number.isFinite(c.value(st, id)));
  }
  assert.ok(st.museums.slice(1).every((r) => !r.store.some((id) => id.startsWith('dig-')) && !r.cells.some((id) => id && id.startsWith('dig-'))));
  // Hang a find, then play twelve turns as a careful curator would.
  const before = c.quality(st, 0).quality;
  c.apply(st, { seat: 0, type: 'hang', work: IDS[0], cell: m.cells.indexOf(null) });
  assert.ok(m.cells.includes(IDS[0]));
  assert.notEqual(c.quality(st, 0).quality, before);
  const r = { rng: seedFrom('finds-c') };
  for (let turn = 0; turn < 12 && !st.over; turn++) {
    CAMPAIGN_STRATEGIES.careful(c, st, 0, r);
    c.apply(st, { seat: 0, type: 'end' });
  }
  // Nobody else ever holds a find: they are never on the market.
  for (const id of IDS) assert.ok(st.held[id] === 0 || !(id in st.held), id);
  const saved = JSON.parse(JSON.stringify(saveCampaign(e, st, recs)));
  assert.equal(saved.finds.length, 3);
  const e2 = await engineFromDir(dir);
  const again = loadCampaignWith(e2, saved, []);
  assert.equal(e2.campaign.fingerprint(again.st), c.fingerprint(st));
});

test('the long campaign takes them too, from a snapshot or replayed', async () => {
  const e = await engineFromDir(dir, { entry: 'long.toml' });
  const recs = parseCollection(text, W).collection.works;
  const st = newCampaignWith(e, { seed: 'finds-l', players: ['The Museum'], timeline: 'history', start: '1850' }, recs);
  for (const id of IDS) assert.ok(st.museums[0].store.includes(id));
  assert.deepEqual([...e.campaign.provenance(st, 0, IDS[1])], ['excavated', 'clean']);
  const r = { rng: seedFrom('finds-l') };
  for (let turn = 0; turn < 4; turn++) { CAMPAIGN_STRATEGIES.careful(e.campaign, st, 0, r); e.campaign.apply(st, { seat: 0, type: 'end' }); }
  const saved = JSON.parse(JSON.stringify({ ...saveCampaign(e, st, recs), state: st }));
  const e2 = await engineFromDir(dir, { entry: 'long.toml' });
  assert.equal(prepareCampaign(e2, saved, []).length, 3);
  assert.ok(e2.campaign.works.get(IDS[0]));
  assert.equal(e2.campaign.fingerprint(loadCampaignWith(e2, saved, []).st), e.campaign.fingerprint(st));
});

test('with nothing imported, or finds known but not chosen, every game is as it was', async () => {
  const e = await engineFromDir(dir);
  const recs = parseCollection(text, W).collection.works;
  // The finds made known to the engine and its campaign, as the page does when they are imported.
  register(e, recs);
  newCampaignWith(e, { seed: 'warm', players: ['M'] }, recs);
  const GOLDEN = {
    'golden-solo': { table: ['planner'], fp: 'c2977e1a', save: '3b062528' },
    'golden-3': { table: ['greedy', 'goals', 'random'], fp: '4ca5a8fe', save: '090fac44' },
    'cabinet-1748': { table: ['planner', 'planner'], fp: '7f8e93f6', save: 'e330ce5b' }, // re-recorded with data/overrides.tsv
  };
  for (const [seed, g] of Object.entries(GOLDEN)) {
    const st = playGame(e, seed, g.table);
    assert.equal(e.fingerprint(st), g.fp, seed);
    assert.equal(e.fingerprint(saveQuick(e, st, recs)), g.save, `${seed}: a save without finds is the engine's`);
    assert.equal(e.fingerprint(loadQuick(e, saveQuick(e, st, recs), []).st), g.fp, `${seed}: and loads as before`);
    assert.ok(!('finds' in st.setup));
  }
  assert.equal(e.fingerprint(e.newGame({ seed: 'cabinet-1748', players: ['You'] })), '3e0d4409');
  // A campaign without finds: the same as on an engine that has never seen them.
  const plain = playCampaign((await engineFromDir(dir)).campaign, 'wk-replay', ['careful']);
  const known = playCampaign(e.campaign, 'wk-replay', ['careful']);
  assert.equal(e.campaign.fingerprint(known), e.campaign.fingerprint(plain));
  assert.deepEqual(saveCampaign(e, known, recs), e.campaign.save(known));
  assert.equal(loadCampaignWith(e, e.campaign.save(known)).st.log.length, known.log.length);
});
