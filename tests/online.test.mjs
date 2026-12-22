// Online play, as every browser in a room runs it: OpenCurator's table on the room's log, with
// Wunderkammer's game. The simultaneous draft and the hands passing; picks the clock overtakes;
// computer curators; mixed logs replayed to the same fingerprint; the campaign's turns taken at
// once by several museums, an auction between two people; and that the games played alone are
// what they were before (the quick game's fingerprints are in quick.test.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import { createTable, createCampaignTable, tableFrom, follow, autoPick, QUICK_OPS, CAMPAIGN_OPS, LONG_OPS } from '../vendor/opencurator/src/table.js';
import { playCampaign } from '../vendor/opencurator/src/simulate-campaign.js';

const engine = await engineFromDir(new URL('../game/', import.meta.url).pathname);
const W = engine.world;
const CABINETS = ['The Ashmolean', 'The Royal Kunstkammer', 'The Palazzo Poggi', 'The Kunsthaus'];
const empty = (t, s) => t.st.museums[s].cells.indexOf(null);

test('the draft online: everyone picks at once; the step hangs every pick and passes the hands', () => {
  const t = createTable(engine, { seed: 'room-1', players: CABINETS, humans: [0, 1, 2, 3] });
  for (let pick = 0; pick < W.draft.picks; pick++) {
    const hands = t.st.hands.map((h) => h.slice());
    assert.ok(hands.every((h) => h.length === W.draft.hand - pick));
    for (let s = 0; s < 4; s++) assert.ok(t.command({ op: 'hang', faction: s, work: hands[s][s % hands[s].length], at: empty(t, s), turn: t.st.turn }).ok);
    assert.equal(t.st.museums[0].cells.filter(Boolean).length, pick, 'nothing hung before the step');
    const r = t.step();
    assert.ok(r.picks.every((p) => p.how === 'chosen'));
    if (pick + 1 < W.draft.picks) {
      // Left in the first round: each seat holds what the seat before it left.
      for (let s = 0; s < 4; s++) assert.deepEqual(t.st.hands[s], hands[(s + 3) % 4].filter((x) => x !== r.picks[(s + 3) % 4].work));
    }
  }
  assert.equal(t.st.round, 1, 'the round is over: fresh hands');
  assert.equal(engine.passDirection(t.st), -1, 'passed to the right now');
  assert.ok(t.st.hands.every((h) => h.length === W.draft.hand));
});

test('picks the clock overtakes are made alike everywhere; late picks do not count', () => {
  const t = createTable(engine, { seed: 'room-clock', players: CABINETS.slice(0, 3) });
  const want = autoPick(engine, t.st, 2);
  t.command({ op: 'hang', faction: 0, work: t.st.hands[0][0], at: 0, turn: 0 });
  const r = t.step();
  assert.deepEqual(r.picks.map((p) => p.how), ['chosen', 'clock', 'clock']);
  assert.deepEqual(r.picks[2], { seat: 2, work: want.work, cell: want.cell, how: 'clock' });
  // The best-scoring move: no other move scores more now.
  const u = createTable(engine, { seed: 'room-clock', players: CABINETS.slice(0, 3) });
  let best = -Infinity;
  for (const w of u.st.hands[2]) for (let c = 0; c < 20; c++) best = Math.max(best, engine.preview(u.st, 2, w, c).delta);
  assert.equal(engine.preview(u.st, 2, want.work, want.cell).delta, best);
  assert.match(t.command({ op: 'hang', faction: 1, work: t.st.hands[1][0], at: 3, turn: 0 }).error, /another turn/);
});

test('computer curators play the simulator\'s strategies; a curator who leaves is replaced by the planner', () => {
  const t = createTable(engine, { seed: 'room-cpu', players: CABINETS, humans: [0, 1], computer: 'planner' });
  let k = 0;
  while (!t.over) {
    t.command({ op: 'hang', faction: 0, work: t.st.hands[0][0], at: empty(t, 0), turn: t.st.turn });
    if (t.humans.has(1)) t.command({ op: 'hang', faction: 1, work: t.st.hands[1][0], at: empty(t, 1), turn: t.st.turn });
    if (k === 6) t.command({ op: 'release', faction: 1 });
    const r = t.step();
    assert.equal(r.picks[2].how, 'computer');
    if (k > 6) assert.equal(r.picks[1].how, 'computer');
    k++;
  }
  assert.equal(k, 20);
  const stand = t.standings();
  assert.equal(stand.length, 4);
  // The planners beat a curator who always takes the first card into the first place.
  const planners = stand.filter((r) => r.seat >= 2).map((r) => r.total);
  assert.ok(Math.min(...planners) > stand.find((r) => r.seat === 0).total, JSON.stringify(stand.map((r) => [r.seat, r.total])));
});

test('a mixed log (picks, swaps, names, the clock, seats changing hands) replays to the same fingerprint', () => {
  const setup = { seed: 'room-mixed', players: CABINETS, humans: [0, 1, 2], computer: 'goals' };
  const t = createTable(engine, setup);
  const fps = [];
  let k = 0;
  while (!t.over) {
    if (k === 0) { t.command({ op: 'sign', faction: 0, name: 'Anna' }); t.command({ op: 'sign', faction: 1, name: 'Ben' }); }
    t.command({ op: 'hang', faction: 0, work: t.st.hands[0].at(-1), at: empty(t, 0), turn: t.st.turn });
    if (k % 4 !== 3) t.command({ op: 'hang', faction: 1, work: t.st.hands[1][0], at: empty(t, 1), turn: t.st.turn });
    if (k % 2) t.command({ op: 'hang', faction: 2, work: t.st.hands[2][1] ?? t.st.hands[2][0], at: 19 - (t.st.museums[2].cells.slice().reverse().indexOf(null)), turn: t.st.turn });
    if (k === 5) t.command({ op: 'swap', faction: 1, a: 0, b: 1 });
    if (k === 8) t.command({ op: 'release', faction: 2 });
    if (k === 11) t.command({ op: 'claim', faction: 3 });
    t.step();
    fps.push(t.fingerprint());
    k++;
  }
  const u = createTable(engine, setup);
  const seen = [];
  for (const c of t.log) { follow(u, c); if (c.op === 'step') seen.push(u.fingerprint()); }
  assert.deepEqual(seen, fps);
  assert.equal(tableFrom(engine, JSON.parse(JSON.stringify(t.save()))).fingerprint(), t.fingerprint());
  assert.equal(t.nameOf(1), 'Ben');
  assert.equal(t.nameOf(3), 'The Kunsthaus');
  assert.equal(t.st.museums[1].swaps, 0);
});

test('the campaign online: two museums\' turns at once, an auction between them, the turn resolved once', () => {
  const setup = { seed: 'room-museum', players: CABINETS.slice(0, 2), timeline: 'history', rivals: 3 };
  const t = createCampaignTable(engine, setup);
  const { st } = t;
  assert.deepEqual(st.museums.map((m) => m.name), [...CABINETS.slice(0, 2), 'The Electoral Cabinets, Dresden', 'The Hermitage, St Petersburg', 'The Vatican Museums, Rome']);
  const lot = st.lots[0];
  t.command({ op: 'bid', faction: 0, lot: 0, amount: lot.reserve + 50 });
  t.command({ op: 'bid', faction: 1, lot: 0, amount: lot.reserve + 500 });
  for (const s of [0, 1]) for (const id of st.museums[s].store.slice(0, 4)) t.command({ op: 'hang', faction: s, work: id, at: st.museums[s].cells.indexOf(null) });
  assert.equal(st.museums[0].cells.filter(Boolean).length, 4, 'commands apply as they come');
  const r = t.step();
  assert.equal(st.turn, 1);
  assert.equal(r.year, 1750);
  const res = st.lastLots[0].result;
  const rivalTop = Math.max(0, ...lot.rivals.map((x) => x.max));
  if (rivalTop < lot.reserve + 500) {
    assert.equal(res.seat, 1, 'the higher of the two people');
    assert.ok(res.price <= lot.reserve + 500 && res.price >= Math.max(lot.reserve + 50, rivalTop));
    assert.equal(st.museums[1].prov[lot.work].how, 'bought');
  }
  // Six more turns; then another browser, following the same log, is in the same state.
  const fps = [t.fingerprint()];
  for (let k = 0; k < 6; k++) {
    for (const s of [0, 1]) {
      const m = st.museums[s];
      if (m.store.length && m.cells.includes(null)) t.command({ op: 'hang', faction: s, work: m.store[0], at: m.cells.indexOf(null) });
      for (const q of engine.campaign.questions(st, s)) t.command({ op: 'answer', faction: s, event: q.id, option: q.choices.find((x) => x.ok).name });
    }
    if (k === 1) t.command({ op: 'expedition', faction: 0, region: 'southern-europe', mode: 'permit' });
    if (k === 1) t.command({ op: 'expedition', faction: 1, region: 'southern-europe', mode: 'permit' });
    if (k === 3) t.command({ op: 'release', faction: 1 });
    t.step();
    fps.push(t.fingerprint());
  }
  const u = createCampaignTable(engine, setup);
  const seen = [];
  for (const c of t.log) { follow(u, c); if (c.op === 'step') seen.push(u.fingerprint()); }
  assert.deepEqual(seen, fps);
  // No work is held twice: the shared regions' finds went to one museum each.
  const held = st.museums.flatMap((m) => [...m.cells.filter(Boolean), ...m.store, ...m.loans.map((l) => l.work)]);
  assert.equal(new Set(held).size, held.length);
});

test('the campaign alone plays as it did before online play (fingerprints recorded with opencurator 7398461)', () => {
  const c = engine.campaign;
  // Re-recorded with the curated tag corrections of data/overrides.tsv (were d15e42ab, c01b08f6, 843529fb).
  const GOLDEN = { 'careful-a': 'ab2c7b5c', 'spoiler-b': '0148b2a4', 'seller-a': '15639884' };
  for (const [seed, fp] of Object.entries(GOLDEN)) assert.equal(c.fingerprint(playCampaign(c, seed, [seed.split('-')[0]])), fp, seed);
});

test('the room server takes every op the tables send (when the Lilienstern checkout is beside this one)', { skip: !existsSync(new URL('../../../lilienstern/crates/lilienstern-server/src/room.rs', import.meta.url)) }, () => {
  const rs = readFileSync(new URL('../../../lilienstern/crates/lilienstern-server/src/room.rs', import.meta.url), 'utf8');
  const ops = new Map([...rs.matchAll(/\("([a-z]+)", &\[([^\]]*)\]\)/g)].map((m) => [m[1], [...m[2].matchAll(/"(\w+)"/g)].map((x) => x[1])]));
  for (const op of [...QUICK_OPS, ...CAMPAIGN_OPS, ...LONG_OPS]) assert.ok(ops.has(op), `the server lacks ${op}`);
  assert.deepEqual(ops.get('fund'), ['project']);
  assert.deepEqual(ops.get('retire'), []);
  assert.deepEqual(ops.get('hang'), ['work', 'at', 'turn']);
  assert.deepEqual(ops.get('bid'), ['lot', 'amount']);
  assert.deepEqual(ops.get('answer'), ['event', 'option']);
});
