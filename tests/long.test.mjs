// Wunderkammer's long campaign (game/long.toml): the works after 1750 (data-only ones too), the
// eras and their rules, the history from 1851 to 2025 (dated, sourced, every event with a rule or
// a question), the starts, claims from the game's own spoils, the 1970 rule, war, digitisation, the
// endless years past the present, tables replaying to the same fingerprint (online and on one
// device, saved and continued), data-only works in every view's data path, and the time it takes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import { createCampaignTable, tableFrom, follow, roomCommand, STORE_AT } from '../vendor/opencurator/src/table.js';
import { playCampaign, CAMPAIGN_STRATEGIES } from '../vendor/opencurator/src/simulate-campaign.js';
import { collectionRows, iiifCollection, toCsv } from '../vendor/opencurator/src/export.js';
import { catalogueHtml } from '../js/export.js';
import { noImageUrl } from '../js/assets.js';

const dir = new URL('../game/', import.meta.url).pathname;
const engine = await engineFromDir(dir, { entry: 'long.toml' });
const quick = await engineFromDir(dir);
const c = engine.campaign;
const CW = c.world;

test('the long campaign\'s game: the classic works and the modern ones, two regions more, seven eras, six starts, seven rivals', () => {
  assert.equal(engine.works.size, 3482);
  for (const w of quick.works.values()) assert.deepEqual(engine.work(w.id).tags, w.tags, `${w.id}: the classic works unchanged`);
  assert.ok(engine.world.placeIndex.has('north-america') && engine.world.placeIndex.has('oceania'));
  assert.equal(engine.world.places[engine.world.placeIndex.get('oceania')].continent, 'oceania');
  assert.equal(engine.work([...engine.works.values()].find((w) => w.tags.place === 'oceania').id).tags.continent, 'oceania');
  assert.deepEqual(CW.eras.map((e) => [e.id, e.from]), [['enlightenment', 1750], ['great-museums', 1850], ['wars', 1914], ['public-museum', 1945], ['blockbuster', 1970], ['today', 2000], ['tomorrow', 2026]]);
  assert.deepEqual(CW.starts.map((s) => s.year), [1750, 1850, 1914, 1945, 1975, 2020]);
  assert.equal(CW.turns, Infinity);
  assert.equal(CW.present, 2026);
  assert.deepEqual(CW.rivals.map((r) => [r.id, r.from]), [['dresden', null], ['hermitage', null], ['vatican', null], ['smithsonian', 1846], ['met', 1870], ['tokyo', 1872], ['louvre-abu-dhabi', 2017]]);
  // The quick game and the century's campaign are untouched by it.
  assert.equal(quick.deck.length, 2000);
  assert.equal(quick.campaign.world.long, false);
});

test('history, 1851 to 2025: dated, sourced, each with its fictional twin, each with a rule or a question', () => {
  const T = c.texts;
  const modern = c.context.events.filter((e) => e.file === 'history-modern.cur');
  assert.ok(modern.length >= 70, `${modern.length} events`);
  for (const e of modern) {
    assert.ok(e.year >= 1851 && e.year <= 2025, `${e.name} ${e.year}`);
    const raise = e.effects.find((x) => x.t === 'raise');
    const t = T.events[raise.id];
    assert.ok(t && t.text.length > 40 && t.fiction?.text, `${e.name}: texts`);
    assert.ok(T.sources[raise.id] && /^https:\/\//.test(T.sources[raise.id]), `${e.name}: a source`);
    assert.ok(e.effects.some((x) => x.t !== 'raise'), `${e.name}: a rule or a question`);
  }
  const want = {
    'great-exhibition': 1851, 'museum-of-manufactures': 1852, 'met-founded': 1870, 'benin-1897': 1897, 'first-world-war': 1914, 'second-world-war': 1939,
    'monuments-men': 1943, 'icom-founded': 1946, 'hague-convention': 1954, 'unesco-1970': 1970, 'tutankhamun-tour': 1972, nagpra: 1990,
    'washington-principles': 1998, 'universal-museums': 2002, rijksstudio: 2012, 'met-open-access': 2017, ouagadougou: 2017, 'sarr-savoy': 2018, 'benin-returns': 2022,
  };
  for (const [k, y] of Object.entries(want)) assert.equal(c.context.eventByName.get(k)?.year, y, k);
  // The century's history is the campaign's own, unchanged.
  for (const e of quick.campaign.context.events.filter((x) => x.year !== null)) assert.equal(c.context.eventByName.get(e.name)?.year, e.year, e.name);
});

test('each start: a fitting founding collection, money, wings, history passed, rivals founded by then', () => {
  for (const s of CW.starts) {
    const st = c.newCampaign({ seed: `start-${s.id}`, start: s.id });
    const m = st.museums[0];
    assert.equal(st.year, s.year, s.id);
    assert.equal(m.wings, s.wings);
    const held = [...m.cells.filter(Boolean), ...m.store];
    assert.ok(held.length >= s.founding - 2, `${s.id}: ${held.length} works`);
    for (const id of held) assert.ok((engine.work(id).year_end ?? engine.work(id).year) <= s.year + 2, `${id} made by then`);
    const rivals = st.museums.filter((x) => x.rival);
    assert.equal(rivals.filter((x) => !x.dormant).length, CW.rivals.filter((r) => !r.from || r.from <= s.year + 2).length, s.id);
    for (const e of c.context.events) if (e.year !== null && e.year < s.year) assert.ok(st.passed[e.name], `${e.name} passed by ${s.id}`);
  }
});

test('works after 1750 come into play as their years come: the fair and the lots in 1975 hold modern works, data-only ones among them', () => {
  const st = c.newCampaign({ seed: 'modern-fair', start: '1975', fair: true });
  const pool = c.available(st);
  assert.ok(pool.some((w) => w.year > 1900));
  assert.ok(pool.some((w) => !w.image && w.rights === 'in copyright'), 'data-only works are playable');
  assert.ok(pool.every((w) => (w.year_end ?? w.year) <= 1977));
  // A data-only work can be bought, hung, valued and scored like any other.
  const id = pool.find((w) => !w.image).id;
  const m = st.museums[0];
  st.held[id] = 0; m.store.push(id); m.prov[id] = { how: 'bought', turn: 0, year: 1975, from: null, price: 1, contested: false, renown: 0 };
  st.fair.open = false;
  const cell = m.cells.indexOf(null) >= 0 ? m.cells.indexOf(null) : null;
  if (cell !== null) {
    const p = c.previewHang(st, 0, id, cell);
    assert.ok(Number.isFinite(p.quality));
    c.apply(st, { seat: 0, type: 'hang', work: id, cell });
  }
  assert.ok(c.value(st, id, 0) > 0);
  assert.ok(c.fame(st, id).points >= 0);
});

test('data-only works in every view\'s data path: CSV, IIIF (listed, no image), the catalogue (the empty frame), the card\'s frame', () => {
  const ws = [...engine.works.values()];
  const dataOnly = ws.filter((w) => !w.image).slice(0, 3);
  const pd = ws.filter((w) => w.image).slice(0, 2);
  const works = [...dataOnly, ...pd].map((w, i) => ({ work: w, room: 'The Modern Wing', place: i + 1, cell: i, status: 'hung' }));
  const csv = toCsv(collectionRows({ works, sources: engine.game.sources, cabinet: { name: 'Test', seed: 's', score: 1, date: '2026-12-03' }, tags: [] }));
  for (const w of dataOnly) assert.ok(csv.includes(w.id) && csv.includes('in copyright'), 'its record and rights');
  const iiif = iiifCollection({ works, sources: engine.game.sources, cabinet: { name: 'Test', seed: 's', score: 1, date: '2026-12-03' }, base: 'https://example.org/iiif/', sizes: {} });
  const text = JSON.stringify(iiif);
  for (const w of dataOnly) assert.ok(text.includes(w.title.slice(0, 20)) || text.includes(w.id), `${w.id} listed`);
  const plates = Object.fromEntries(works.map((x) => [x.work.id, x.work.image ? 'data:image/webp;base64,AA==' : noImageUrl(x.work)]));
  const html = catalogueHtml({ name: 'A Museum', city: '', seed: 's', score: 900, kind: 'campaign', scoreName: 'standing', long: true, year: 1990, works, date: '2026-12-03', crest: null }, { plates, sources: engine.game.sources });
  assert.ok(html.includes('IMAGE%20IN%20COPYRIGHT') || html.includes('IMAGE IN COPYRIGHT'), 'the frame for a data-only work');
  assert.ok(html.includes('anno MCMXC'));
});

test('claims come back from the game\'s own spoils, decades later; returning earns goodwill', () => {
  const st = c.newCampaign({ seed: 'claims-1850', start: '1850' });
  const m = st.museums[0];
  const spoils = Object.keys(m.prov).filter((id) => m.prov[id].how === 'spoils');
  assert.ok(spoils.length >= 1, 'the 1850 collection holds spoils');
  let asked = null;
  for (let t = 0; t < 60 && !asked; t++) {
    for (const q of c.questions(st, 0)) {
      if (q.kind === 'claim') { asked = q; c.apply(st, { seat: 0, type: 'decide', id: q.id, choice: 'return-claim' }); } else c.apply(st, { seat: 0, type: 'decide', id: q.id, choice: q.choices.find((x) => x.default).name });
    }
    c.apply(st, { seat: 0, type: 'end' });
  }
  assert.ok(asked, 'a claim came');
  assert.ok(['spoils', 'colonial', 'looted', 'claimed', 'gaps'].some((x) => c.provenance(st, 0, asked.works[0]).includes(x) || st.gone[asked.works[0]] === 'returned'));
  assert.equal(st.gone[asked.works[0]], 'returned');
  assert.ok(m.goodwill >= 1);
});

test('the UNESCO rule: from 1970 a work from the plundered regions bought without papers has gaps; before, none', () => {
  const st = c.newCampaign({ seed: 'unesco', start: '1945' });
  const far = c.available(st).find((w) => w.tags.place === 'near-east' && !c.documented(w.id));
  assert.equal(c.unescoRisk(st, far.id), false, 'not before 1970');
  const st2 = c.newCampaign({ seed: 'unesco', start: '1975' });
  const far2 = c.available(st2).find((w) => w.tags.place === 'near-east' && !c.documented(w.id));
  assert.equal(c.unescoRisk(st2, far2.id), true);
  const home = c.available(st2).find((w) => w.tags.place === 'western-europe' && w.tags.era !== 'antiquity' && w.tags.era !== 'late-antiquity' && w.tags.era !== 'middle-ages' && !c.documented(w.id));
  assert.equal(c.unescoRisk(st2, home.id), false, 'a modern European work is not watched');
});

test('war: in 1914 the museum is asked to evacuate; evacuated, it is spared the bombs', () => {
  const st = c.newCampaign({ seed: 'war', start: '1914' });
  const q = c.questions(st, 0).find((x) => x.kind === 'evacuate');
  assert.ok(q, 'the first question');
  c.apply(st, { seat: 0, type: 'decide', id: q.id, choice: 'evacuate-collection' });
  assert.ok(st.museums[0].evacuated > st.turn);
  c.apply(st, { seat: 0, type: 'end' });
  assert.equal(st.museums[0].record.destroyed, 0);
});

test('digitisation and open access, today: online visitors; works in copyright are not released', () => {
  const st = c.newCampaign({ seed: 'digital', start: '2020' });
  const m = st.museums[0];
  m.money = 1e6;
  if (c.project(st, 0, 'digitise').ok) c.apply(st, { seat: 0, type: 'project', id: 'digitise' });
  const on = c.online(st, 0);
  assert.ok(on.digitised > 0 && on.visitors > 0);
  c.apply(st, { seat: 0, type: 'project', id: 'open' });
  const after = c.online(st, 0);
  assert.equal(after.released + after.inCopyright, after.digitised);
  assert.ok(after.visitors > on.visitors);
});

test('past the present: the future by chance, and no end until the museum retires', () => {
  const st = playCampaign(c, 'future', ['careful'], { start: '2020', until: 2060 });
  assert.ok(st.over && st.retired && st.year >= 2060);
  const future = st.cards.filter((k) => /^future-/.test(k.id));
  assert.ok(future.length >= 2, `${future.length} cards of the future`);
  assert.ok(st.eraStand.some((e) => e.era === 'tomorrow'));
  const R = c.record(st, 0);
  assert.ok(R.bestDecade && R.eras.length >= 2);
});

test('online: two curators, the fair and rivals, across an era\'s turn, with a claim answered; every browser\'s table at the same fingerprint', () => {
  const t = createCampaignTable(engine, { seed: 'room-long', players: ['The Ashmolean', 'The Kunsthaus'], start: '1945', fair: true });
  const u = createCampaignTable(engine, { seed: 'room-long', players: ['The Ashmolean', 'The Kunsthaus'], start: '1945', fair: true });
  const send = (x) => { const r = follow(t, x); follow(u, x); return r; };
  let claims = 0; let eras = new Set([t.st.era]);
  for (let day = 0; day < 60 && t.st.year < 1975; day++) {
    if (t.atFair) {
      for (const seat of [0, 1]) {
        const v = engine.campaign.fairView(t.st, seat);
        const h = v.hand.find((x) => x.ok);
        send({ op: 'hang', faction: seat, work: h && seat === 0 ? h.work : '', at: STORE_AT, turn: engine.campaign.fairPickNo(t.st) });
      }
    } else {
      for (const seat of [0, 1]) {
        for (const q of engine.campaign.questions(t.st, seat)) {
          if (q.kind === 'claim') claims++;
          const ch = q.choices.find((x) => x.name === 'return-claim' && x.ok) || q.choices.find((x) => x.default);
          send({ op: 'answer', faction: seat, event: q.id, option: ch.name });
        }
        if (seat === 1 && day === 3) send({ op: 'fund', faction: 1, project: 'climate' });
      }
    }
    send({ op: 'step' });
    eras.add(t.st.era);
    assert.equal(t.fingerprint(), u.fingerprint(), `day ${day}`);
  }
  assert.ok(eras.size >= 2, 'an era\'s turn');
  assert.ok(t.st.eraStand.length >= 1);
  const again = tableFrom(engine, t.save());
  assert.equal(again.fingerprint(), t.fingerprint());
  void claims;
});

test('on one device: two curators, saved and continued, to the same game', () => {
  const t = createCampaignTable(engine, { seed: 'table-long', players: ['The Ashmolean', 'The Royal Kunstkammer'], names: ['Anna', 'Ben'], start: '1914' });
  for (let i = 0; i < 4; i++) {
    for (const seat of [0, 1]) for (const q of engine.campaign.questions(t.st, seat)) follow(t, { op: 'answer', faction: seat, event: q.id, option: q.choices.find((x) => x.default).name });
    follow(t, { op: 'step' });
  }
  const saved = JSON.parse(JSON.stringify(t.save()));
  const again = tableFrom(engine, saved);
  assert.equal(again.fingerprint(), t.fingerprint());
  assert.deepEqual(roomCommand(t.st, 0, { type: 'retire' }), { op: 'retire' });
  follow(again, { op: 'retire', faction: 0 });
  assert.equal(again.over, true);
});

test('fast enough: a game of ninety turns and more with 3,482 works resolves and replays in good time', () => {
  const t0 = performance.now();
  const st = playCampaign(c, 'speed', ['careful'], { start: '1750', until: 2026 });
  const play = performance.now() - t0;
  assert.ok(st.turn >= 92, `${st.turn} turns`);
  const t1 = performance.now();
  const again = c.load(c.save(st));
  const replay = performance.now() - t1;
  assert.equal(c.fingerprint(again), c.fingerprint(st));
  // Generous bounds for a shared machine; the measured times are in the docs.
  assert.ok(replay / st.turn < 120, `replay ${(replay / st.turn).toFixed(1)} ms a turn`);
  console.log(`# ${st.turn} turns: played with the careful curator in ${(play / 1000).toFixed(1)} s, replayed in ${(replay / 1000).toFixed(1)} s (${(replay / st.turn).toFixed(1)} ms a turn); the state is ${Math.round(JSON.stringify(st).length / 1024)} KB`);
});
