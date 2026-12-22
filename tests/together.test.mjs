// The campaign played together, and the dealers' fair, with Wunderkammer's works: the fair (hands
// from the works nobody holds and made by the turn's end, picks paid at the dealers' price and hung
// or stored, passing, money), the campaign at one table (two to four curators passing the device:
// the same table as online, saved and continued), the online table with the fair (mixed logs
// replayed to the same fingerprint), and the title page and the online dialog that lead to them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import { createCampaignTable, tableFrom, follow, roomCommand, STORE_AT } from '../vendor/opencurator/src/table.js';
import { playCampaign } from '../vendor/opencurator/src/simulate-campaign.js';

const engine = await engineFromDir(new URL('../game/', import.meta.url).pathname);
const c = engine.campaign;
const F = c.world.fair;
const CABINETS = ['The Ashmolean', 'The Royal Kunstkammer', 'The Palazzo Poggi', 'The Kunsthaus'];
const FAIR = 'the dealers\' fair';

test('the fair\'s numbers: hands of four, three picks, a markup, cheaper as a hand is passed on', () => {
  assert.equal(F.hand, 4);
  assert.equal(F.picks, 3);
  assert.ok(F.markup > 1 && F.markup <= 2, `markup ${F.markup}`);
  assert.ok(F.discount > 0 && F.discount < 0.5);
  assert.equal(F.rivals, 1, 'the rivals draft too');
});

test('the fair alone: the curator and the three rivals draft; prices, money, hung or stored, a pass', () => {
  const st = c.newCampaign({ seed: 'wk-fair', players: ['The Museum'], fair: true });
  assert.deepEqual(st.fair.seats, [0, 1, 2, 3]);
  const [, last] = c.turnYears(0);
  for (const id of st.fair.hands.flat()) {
    const w = c.works.get(id);
    assert.ok((w.year_end ?? w.year) <= last, 'the year filter');
    assert.equal(st.held[id], 'fair');
  }
  const m = st.museums[0];
  const v = c.fairView(st, 0);
  assert.equal(v.hand.length, 4);
  const a = v.hand.find((h) => h.ok);
  assert.equal(a.price, Math.round(c.value(st, a.work) * F.markup));
  const money = m.money;
  c.apply(st, { seat: 0, type: 'fair', work: a.work, cell: 5 });
  assert.equal(m.cells[5], a.work, 'hung at once');
  assert.equal(m.money, money - a.price, 'paid');
  assert.equal(m.prov[a.work].from, FAIR);
  assert.equal(st.fair.taken.filter((x) => x.pick === 0).length, 4, 'every museum picked, the rivals with the curator');
  const b = c.fairView(st, 0).hand.find((h) => h.ok);
  assert.equal(b.price, Math.round(c.value(st, b.work) * F.markup * (1 - F.discount)), 'cheaper, passed on once');
  c.apply(st, { seat: 0, type: 'fair', work: b.work, cell: null });
  assert.ok(m.store.includes(b.work), 'stored');
  const left = st.fair.hands[0].slice();
  const before = m.money;
  c.apply(st, { seat: 0, type: 'fair', work: null });
  assert.equal(m.money, before, 'a pass costs nothing');
  assert.equal(st.fair.open, false);
  for (const id of left) assert.equal(st.held[id], undefined, 'what nobody took is back in the market');
  // What the museum cannot pay for, it cannot take.
  const st2 = c.newCampaign({ seed: 'wk-poor', fair: true });
  st2.museums[0].money = 10;
  const h = c.fairView(st2, 0).hand[0];
  assert.equal(h.ok, false);
  assert.throws(() => c.apply(st2, { seat: 0, type: 'fair', work: h.work, cell: null }), /costs/);
});

test('the solo campaign without the fair is untouched: no trace of it; with it, whole campaigns play and replay', () => {
  const st = c.newCampaign({ seed: 'wk-plain' });
  assert.equal(st.fair, undefined);
  assert.equal(JSON.stringify(c.save(st)).includes('fair'), false);
  // Re-recorded with the curated tag corrections of data/overrides.tsv (were d15e42ab, c01b08f6, 843529fb).
  const GOLDEN = { 'careful-a': 'ab2c7b5c', 'spoiler-b': '0148b2a4', 'seller-a': '15639884' };
  for (const [seed, fp] of Object.entries(GOLDEN)) assert.equal(c.fingerprint(playCampaign(c, seed, [seed.split('-')[0]])), fp, seed);
  const f = playCampaign(c, 'wk-fair-whole', ['careful'], { fair: true });
  assert.ok(f.over && f.final.length === 4);
  const bought = Object.values(f.museums[0].prov).filter((p) => p.from === FAIR).length;
  assert.ok(bought > 0, 'the careful curator bought at the fair');
  assert.equal(c.fingerprint(c.load(JSON.parse(JSON.stringify(c.save(f))))), c.fingerprint(f));
});

/** One season at a table, as the page plays it on one device: each curator's fair picks, then each one's turn. */
function season(t, k) {
  const { st } = t;
  const people = [...t.humans].sort((a, b) => a - b);
  while (t.atFair) {
    for (const s of people) {
      const v = c.fairView(st, s);
      const h = v.hand.find((x) => x.ok);
      const cell = st.museums[s].cells.indexOf(null);
      const cmd = (s + k + v.pick) % 3 === 0 || !h ? { type: 'fair', work: null } : { type: 'fair', work: h.work, cell: (s + v.pick) % 2 && cell >= 0 ? cell : null };
      assert.ok(t.command({ ...roomCommand(st, s, cmd), faction: s }).ok);
    }
    t.step();
  }
  for (const s of people) {
    const m = st.museums[s];
    for (const id of m.store.slice(0, 3)) { const cell = m.cells.indexOf(null); if (cell >= 0) t.command({ ...roomCommand(st, s, { type: 'hang', work: id, cell }), faction: s }); }
    for (const q of c.questions(st, s)) t.command({ ...roomCommand(st, s, { type: 'decide', id: q.id, choice: q.choices.find((x) => x.ok).name }), faction: s });
    if (st.lots[0] && m.money > st.lots[0].reserve + 50) t.command({ ...roomCommand(st, s, { type: 'bid', lot: 0, amount: st.lots[0].reserve + 10 * s }), faction: s });
  }
  t.step();
}

test('pass and play: three curators at one table with the fair; saved and continued, the same game', () => {
  const t = createCampaignTable(engine, { seed: 'wk-table', players: CABINETS.slice(0, 3), names: ['Anna', 'Ben', 'Clara'], fair: true, computer: 'careful' });
  assert.deepEqual([...t.humans], [0, 1, 2]);
  for (let k = 0; k < 4; k++) season(t, k);
  assert.equal(t.st.turn, 4);
  // The page's save: the table's own (setup and log), with what the page keeps beside it.
  const saved = JSON.parse(JSON.stringify({ engine: 'opencurator', mode: 'campaign-table', v: 1, game: engine.world.id, ...t.save(), done: [0], seen: { 0: 3 }, turnSeen: { 0: 4 } }));
  assert.equal(saved.kind, 'campaign');
  assert.equal(saved.setup.fair, true);
  assert.deepEqual(saved.setup.names, ['Anna', 'Ben', 'Clara']);
  const u = tableFrom(engine, saved);
  assert.equal(u.fingerprint(), t.fingerprint());
  assert.equal(u.nameOf(1), 'Ben');
  // Both go on alike.
  season(t, 4); season(u, 4);
  assert.equal(u.fingerprint(), t.fingerprint());
  // A pick chosen and not yet made is in the save too: the curators after it pick on.
  const s0 = c.fairView(t.st, 0).hand.find((x) => x.ok);
  assert.ok(t.atFair);
  t.command({ ...roomCommand(t.st, 0, { type: 'fair', work: s0 ? s0.work : null, cell: null }), faction: 0 });
  assert.ok(t.fairChosen[0]);
  const w = tableFrom(engine, JSON.parse(JSON.stringify(t.save())));
  assert.deepEqual(w.fairChosen, t.fairChosen);
  assert.equal(w.fingerprint(), t.fingerprint());
});

test('pass and play keeps its own save slot: the solo campaign is not overwritten', () => {
  const js = readFileSync(new URL('../js/campaign.js', import.meta.url), 'utf8');
  const solo = /const SAVE = '([^']+)'/.exec(js)[1];
  const table = /const SAVE_TABLE = '([^']+)'/.exec(js)[1];
  const long = /const SAVE_LONG = '([^']+)'/.exec(js)[1];
  const longTable = /const SAVE_LONG_TABLE = '([^']+)'/.exec(js)[1];
  assert.equal(new Set([solo, table, long, longTable]).size, 4, 'four slots: the century and the long campaign, alone and at a table');
  assert.match(js, /const key = c\.long \? SAVE_LONG_TABLE : SAVE_TABLE;[\s\S]{0,200}localStorage\.setItem\(key,/);
  assert.match(js, /if \(online\) return;\s+\/\/ online, the room keeps the game/, 'the solo save is not written while a table plays');
});

test('the online table with the fair: picks, passes, the clock, storage, seats changing hands; mixed logs replay to the same fingerprint', () => {
  const setup = { seed: 'room-fair', players: CABINETS.slice(0, 3), humans: [0, 1, 2], timeline: 'history', rivals: 3, fair: true };
  const t = createCampaignTable(engine, setup);
  const { st } = t;
  const fps = [];
  let k = 0;
  const hows = new Set();
  while (st.turn < 5) {
    if (t.atFair) {
      // Anna picks the first she can pay for, hung; Ben stores one or passes; Clara is left to the clock now and then.
      const a = c.fairView(st, 0).hand.find((x) => x.ok);
      if (a) t.command({ op: 'hang', faction: 0, work: a.work, at: st.museums[0].cells.indexOf(null), turn: c.fairPickNo(st) });
      t.command({ op: 'hang', faction: 1, work: k % 2 ? '' : c.fairView(st, 1).hand[0].work, at: STORE_AT, turn: c.fairPickNo(st) });
      if (k % 3 && t.humans.has(2)) t.command({ op: 'hang', faction: 2, work: '', at: STORE_AT, turn: c.fairPickNo(st) });
    } else {
      for (const s of [0, 1]) {
        const m = st.museums[s];
        if (m.store.length && m.cells.includes(null)) t.command({ op: 'hang', faction: s, work: m.store[0], at: m.cells.indexOf(null) });
        for (const q of c.questions(st, s)) t.command({ op: 'answer', faction: s, event: q.id, option: q.choices.find((x) => x.ok).name });
      }
      if (st.lots[0]) for (const s of [0, 1]) t.command({ op: 'bid', faction: s, lot: 0, amount: st.lots[0].reserve + 25 * s });
    }
    if (k === 5) t.command({ op: 'release', faction: 2 });
    if (k === 11) t.command({ op: 'claim', faction: 2 });
    const r = t.step();
    if (r.fair) for (const p of r.picks) hows.add(p.how);
    fps.push(t.fingerprint());
    k++;
  }
  assert.deepEqual([...hows].sort(), ['chosen', 'clock', 'computer', 'rival']);
  assert.ok(st.museums[1].store.some((id) => st.museums[1].prov[id].from === FAIR), 'stored from the fair');
  const u = createCampaignTable(engine, setup);
  const seen = [];
  for (const x of t.log) { follow(u, x); if (x.op === 'step') seen.push(u.fingerprint()); }
  assert.deepEqual(seen, fps);
  assert.equal(tableFrom(engine, JSON.parse(JSON.stringify(t.save()))).fingerprint(), t.fingerprint());
  const held = st.museums.flatMap((m) => [...m.cells.filter(Boolean), ...m.store, ...m.loans.map((l) => l.work)]);
  assert.equal(new Set(held).size, held.length, 'no work held twice');
});

test('findable: the title page sets up the campaign together; the online dialog chooses between the draft and the campaign', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const dialog = html.slice(html.indexOf('<dialog id="o-setup"'), html.indexOf('</dialog>', html.indexOf('<dialog id="o-setup"')));
  // The dialog's choice, each kind with its own settings.
  assert.match(dialog, /name="o-kind" value="quick"[^>]*>\s*<span><b>The draft<\/b>/);
  assert.match(dialog, /name="o-kind" value="campaign"[^>]*>\s*<span><b>The campaign<\/b>/);
  for (const id of ['o-cseats', 'o-rivals', 'o-timeline', 'o-fair', 'o-tpace']) assert.match(dialog, new RegExp(`(class="[^"]*o-camp[^"]*"[^>]*>[\\s\\S]{0,400}(id|name)="${id}")|((id|name)="${id}"[\\s\\S]{0,80}o-camp)`), `${id} is a campaign setting`);
  for (const id of ['o-seats', 'o-style', 'o-pace']) assert.match(dialog, new RegExp(`o-quick[\\s\\S]{0,900}(id|name)="${id}"`), `${id} is the draft's`);
  assert.match(dialog, /id="o-fair" checked/, 'the fair is on by default online');
  // The title page: no need to choose the campaign first to reach it online.
  assert.match(html, /each on their own device: the draft or the campaign/);
  const online = readFileSync(new URL('../js/online.js', import.meta.url), 'utf8');
  assert.match(online, /input\[name=o-kind\][^\n]*addEventListener\('change', syncKind\)/);
  assert.match(online, /const kind = dialogKind\(\);\s+const camp = isCampaign\(kind\);/, 'the room\'s kind is the dialog\'s choice');
  assert.match(dialog, /name="o-kind" value="long"[^>]*>\s*<span><b>The long campaign<\/b>/);
  // One device: two to four museums, the fair, its own continue.
  for (const id of ['c-fair', 'c-names', 'c-resume-table']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /name="c-players" value="4"/);
  // The help says how to play the campaign together.
  const help = html.slice(html.indexOf('id="campaign-rules"'), html.indexOf('</details>', html.indexOf('id="campaign-rules"')));
  assert.match(help, /Together on one device/);
  assert.match(help, /<b>Online<\/b> \(<i>Play online…<\/i>, then <i>The campaign<\/i>\)/);
  assert.match(help, /dealers' fair/);
});
