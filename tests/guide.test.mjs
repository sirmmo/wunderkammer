// The in-line guide (js/guide.js): its words in English and Italian with the same keys, its
// setting kept in the browser, its steps for each phase, and that it never touches the game: the
// state, the saves and the fingerprints are the same with the guide read at every move as without.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import { WORDS, TERMS, TOURS, PREFS, t, parts, readPrefs, writePrefs, quickView, campaignView, guideModel, current, tourDone } from '../js/guide.js';

const engine = await engineFromDir(new URL('../game/', import.meta.url).pathname);
const c = engine.campaign;

/** A localStorage stand-in. */
function store(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}

const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const marks = (s) => [...s.matchAll(/\{\?(\w+)\}/g)].map((m) => m[1]).sort();

test('the guide speaks English and Italian, with the same keys, values and "?" marks', () => {
  const en = Object.keys(WORDS.en).sort();
  const it = Object.keys(WORDS.it).sort();
  assert.deepEqual(it, en);
  for (const k of en) {
    assert.ok(WORDS.en[k].trim() && WORDS.it[k].trim(), `${k}: a text in both`);
    assert.deepEqual(vars(WORDS.it[k]), vars(WORDS.en[k]), `${k}: the same {values}`);
    assert.deepEqual(marks(WORDS.it[k]), marks(WORDS.en[k]), `${k}: the same "?"`);
    for (const m of marks(WORDS.en[k])) assert.ok(TERMS.includes(m), `${k}: "?" ${m} is a term`);
    if (WORDS.en[k].length > 12 && !/^[\d{}·\s?.,:a-z-]+$/i.test(WORDS.it[k])) assert.notEqual(WORDS.it[k], WORDS.en[k], `${k}: translated`);
  }
  for (const k of TERMS) for (const L of ['en', 'it']) {
    assert.ok(WORDS[L][`term.${k}.h`], `${L} term.${k}.h`);
    assert.ok(WORDS[L][`term.${k}`]?.length > 40, `${L} term.${k}`);
  }
  assert.equal(t('it', 'quick.title', { r: 'II', rs: 'IV', p: 3, ps: 5 }), 'Round II di IV · scelta 3 di 5');
  assert.equal(t('fr', 'ui.show'), 'Show', 'another language falls back to English');
  assert.deepEqual(parts('Hang it. {?neighbours} Then {?rooms}'), [{ text: 'Hang it.' }, { term: 'neighbours' }, { text: ' Then' }, { term: 'rooms' }]);
});

test('every key the steps and the walkthrough use is in both languages', () => {
  const used = new Set();
  const note = (m) => { used.add(m.title.key); for (const l of m.lines) used.add(l.key); for (const s of m.steps) used.add(s.key); };
  const st = engine.newGame({ seed: 'guide-keys', players: ['Anna', 'Ben'] });
  const ui = { seat: 0, viewing: 0, selected: null, pending: null, swap: null };
  for (const o of [{}, { touch: true }, { online: true, picked: true }, { finds: true }, { screen: 'end' }]) note(guideModel(quickView(engine, st, ui, o)));
  note(guideModel(quickView(engine, st, { ...ui, swap: [] })));
  note(guideModel(quickView(engine, st, { ...ui, viewing: 1 })));
  const solo = engine.newGame({ seed: 'guide-keys', players: ['You'] });
  solo.round = 1;
  note(guideModel(quickView(engine, solo, ui)));
  st.round = 1; st.pick = 0;
  note(guideModel(quickView(engine, st, ui)));
  const cs = c.newCampaign({ seed: 'guide-keys', players: ['M'], fair: true });
  const cui = { tab: 'museum', selected: null };
  for (const o of [{}, { ended: true }, { chosen: true }, { local: true }, { long: true, era: 'The age of cabinets' }, { screen: 'c-end' }, { long: true, screen: 'c-end' }, { finds: true }]) note(guideModel(campaignView(cs, cui, o), { questions: true }));
  cs.fair.open = false;
  for (const o of [{}, { ended: true }, { local: true }, { long: true }]) note(guideModel(campaignView(cs, cui, o), { questions: true }));
  cs.museums[0].cells.fill('x');
  note(guideModel(campaignView(cs, cui, {})));
  for (const tour of Object.values(TOURS)) for (const s of tour) for (const k of [s.key, s.soloKey, s.fairKey].filter(Boolean)) used.add(k);
  for (const k of used) for (const L of ['en', 'it']) assert.ok(WORDS[L][k], `${L}: ${k}`);
  assert.ok(used.size > 35, `${used.size} keys used`);
});

test('the switch: on by default, kept in the browser, and a broken or missing store is no harm', () => {
  const s = store();
  assert.deepEqual(readPrefs(s), { on: true, toured: { quick: false, campaign: false }, open: false });
  writePrefs({ on: false, toured: { quick: true, campaign: false }, open: true }, s);
  assert.deepEqual(JSON.parse(s.getItem(PREFS)), { on: false, toured: { quick: true, campaign: false }, open: true });
  assert.deepEqual(readPrefs(s), { on: false, toured: { quick: true, campaign: false }, open: true });
  writePrefs({ ...readPrefs(s), on: true }, s);
  assert.equal(readPrefs(s).on, true);
  assert.equal(readPrefs(store({ [PREFS]: '{not json' })).on, true);
  assert.equal(readPrefs(store({ [PREFS]: '"off"' })).on, true);
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(readPrefs(broken).on, true);
  assert.doesNotThrow(() => writePrefs({ on: false }, broken));
  assert.equal(readPrefs(null).on, true);
  // Only the guide's own key is written.
  assert.deepEqual([...s.m.keys()], [PREFS]);
});

test('a pick: choose, then hang; the steps tick as the curator acts, and the phases change with the page', () => {
  const st = engine.newGame({ seed: 'guide-pick', players: ['You'] });
  const ui = { seat: 0, viewing: 0, selected: null, pending: null, swap: null };
  let m = guideModel(quickView(engine, st, ui));
  assert.equal(m.phase, 'pick');
  assert.deepEqual(m.steps.map((s) => s.key), ['quick.choose', 'quick.hang', 'quick.room']);
  assert.equal(current(m).key, 'quick.choose');
  assert.equal(m.lines[0].key, 'quick.solo');
  assert.equal(m.lines[0].vars.target, engine.world.solo.target);
  m = guideModel(quickView(engine, st, { ...ui, selected: st.hands[0][0] }, { touch: true }));
  assert.equal(m.steps[0].done, true);
  assert.equal(current(m).key, 'quick.hang.touch');
  assert.equal(guideModel(quickView(engine, st, { ...ui, swap: [] })).phase, 'rehang');
  assert.equal(guideModel(quickView(engine, st, ui, { screen: 'end' })).phase, 'end');
  // A new round says so; at a table, which way the hands pass.
  const two = engine.newGame({ seed: 'guide-pick', players: ['Anna', 'Ben'] });
  two.round = 1; two.pick = 0;
  m = guideModel(quickView(engine, two, ui));
  assert.equal(m.steps[0].key, 'quick.round.pass');
  assert.equal(m.steps[0].vars.dir, 'right');
  assert.equal(guideModel(quickView(engine, two, { ...ui, viewing: 1 })).phase, 'visit');
  assert.equal(guideModel(quickView(engine, two, ui, { online: true, picked: true })).phase, 'wait');
  // The walkthrough's first steps end with the curator's own moves.
  const v0 = quickView(engine, st, ui);
  assert.equal(tourDone(TOURS.quick[0], v0, v0), false);
  assert.equal(tourDone(TOURS.quick[0], quickView(engine, st, { ...ui, selected: 'x' }), v0), true);
  assert.equal(tourDone(TOURS.quick[1], { ...v0, hung: 1 }, v0), true);
});

test('the campaign: the fair first, then the turn; the steps follow the storeroom, the bids, the expeditions and the questions', () => {
  const st = c.newCampaign({ seed: 'guide-camp', players: ['M'], fair: true });
  const ui = { tab: 'museum', selected: null };
  let m = guideModel(campaignView(st, ui));
  assert.equal(m.phase, 'fair');
  const hand = st.fair.hands[st.fair.seats.indexOf(0)];
  m = guideModel(campaignView(st, { ...ui, selected: hand[0] }));
  assert.equal(m.steps[0].done, true);
  const plain = c.newCampaign({ seed: 'guide-camp', players: ['M'] });
  const mem = { questions: plain.pending.some((q) => q.seat === 0) };
  m = guideModel(campaignView(plain, ui), mem);
  assert.equal(m.phase, 'turn');
  assert.equal(m.steps[0].key, 'camp.hang');
  assert.equal(m.steps[0].vars.n, plain.museums[0].store.length);
  assert.equal(m.steps.at(-1).key, 'camp.end');
  assert.equal(m.steps.find((s) => s.key === 'camp.bid').show.tab, 'auction');
  assert.equal(guideModel(campaignView(plain, ui, { local: true })).steps.at(-1).key, 'camp.end.table');
  assert.equal(guideModel(campaignView(plain, ui, { ended: true })).phase, 'cwait');
  assert.equal(guideModel(campaignView(plain, ui, { screen: 'c-end' })).phase, 'cend');
  // Questions answered stay on the list, ticked, for the rest of the turn.
  const q = guideModel({ ...campaignView(plain, ui), questions: 0 }, { questions: true }).steps.find((s) => s.key === 'camp.questions');
  assert.ok(q && q.done);
});

/** Plays a solo game, choosing the first work of each hand for the first empty place; `look` is called at every move. */
function playQuick(seed, look) {
  const st = engine.newGame({ seed, players: ['You'] });
  const ui = { seat: 0, viewing: 0, selected: null, pending: null, swap: null };
  while (!st.over) {
    look?.(st, ui);
    const id = st.hands[0][0];
    look?.(st, { ...ui, selected: id, pending: 0 });
    engine.take(st, 0, id, st.museums[0].cells.indexOf(null));
  }
  look?.(st, ui);
  return st;
}

test('the guide never touches a game: the state, the save and the fingerprint are the same with it as without', () => {
  const fresh = engine.newGame({ seed: 'cabinet-1748', players: ['You'] });
  guideModel(quickView(engine, fresh, { seat: 0, viewing: 0, selected: fresh.hands[0][0], pending: 3, swap: null }, { touch: true }));
  assert.equal(engine.fingerprint(fresh), '3e0d4409', 'the recorded fingerprint of a new game');
  let looks = 0;
  const seen = playQuick('guide-untouched', (st, ui) => {
    const before = JSON.stringify(st);
    for (const o of [{}, { touch: true }, { screen: 'end' }, { online: true, picked: true }]) {
      const v = quickView(engine, st, ui, o);
      guideModel(v);
      tourDone(TOURS.quick[0], v, v);
    }
    assert.equal(JSON.stringify(st), before);
    looks++;
  });
  const bare = playQuick('guide-untouched');
  assert.ok(looks > 40);
  assert.equal(engine.fingerprint(seen), engine.fingerprint(bare));
  assert.equal(engine.fingerprint(engine.save(seen)), engine.fingerprint(engine.save(bare)));
  assert.deepEqual(engine.standings(seen), engine.standings(bare));
});

/** A few turns of a campaign: every stored work hung while there is room, the fair passed, the turn ended. */
function playCampaign(setup, turns, look) {
  const st = c.newCampaign(setup);
  const ui = { tab: 'museum', selected: null };
  for (let n = 0; n < turns && !st.over; n++) {
    while (st.fair && st.fair.open && st.fair.seats.includes(0)) {
      look?.(st, ui);
      c.apply(st, { seat: 0, type: 'fair', work: null });
    }
    look?.(st, ui);
    const m = st.museums[0];
    for (const id of m.store.slice()) {
      const cell = m.cells.indexOf(null);
      if (cell < 0) break;
      look?.(st, { ...ui, selected: id });
      c.apply(st, { seat: 0, type: 'hang', work: id, cell });
    }
    look?.(st, { ...ui, tab: 'auction' });
    c.apply(st, { seat: 0, type: 'end' });
  }
  return st;
}

test('the guide never touches a campaign: alone, with the fair, the same state and fingerprint', () => {
  for (const setup of [{ seed: 'guide-c1', players: ['M'] }, { seed: 'guide-c2', players: ['M'], fair: true }]) {
    let looks = 0;
    const seen = playCampaign(setup, 4, (st, ui) => {
      const before = JSON.stringify(st);
      for (const o of [{}, { local: true }, { ended: true }, { chosen: true }, { screen: 'c-end' }]) {
        const v = campaignView(st, ui, o);
        guideModel(v, { questions: true });
        tourDone(TOURS.campaign[0], v, v);
      }
      assert.equal(JSON.stringify(st), before);
      looks++;
    });
    const bare = playCampaign(setup, 4);
    assert.ok(looks > 8, `${looks} looks`);
    assert.equal(c.fingerprint(seen), c.fingerprint(bare), setup.seed);
    assert.equal(JSON.stringify(c.save(seen)), JSON.stringify(c.save(bare)), setup.seed);
  }
});

test('no class, id or file of the guide looks like an advertisement to an ad blocker', () => {
  const ui = readFileSync(new URL('../js/guide-ui.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const names = new Set(['guide.js', 'guide-ui.js']);
  for (const m of ui.matchAll(/(?:class|id): [`'"]([^`'"]+)[`'"]/g)) for (const n of m[1].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/)) if (n) names.add(n);
  for (const m of ui.matchAll(/'(gd-[\w-]+)'/g)) names.add(m[1]);
  for (const m of css.matchAll(/[.#]((?:gd|guide)[\w-]*)/g)) names.add(m[1]);
  for (const m of html.matchAll(/id="(gd-[\w-]+)"/g)) names.add(m[1]);
  assert.ok(names.size > 20, `${names.size} names`);
  const adLike = /(^|[-_.])ads?($|[-_.])|^ad|ad[-_]|[-_]ad$|banner|sponsor/i;
  for (const n of names) assert.ok(!adLike.test(n), `${n} looks like an advertisement`);
});
