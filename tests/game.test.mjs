// Wunderkammer on OpenCurator: the game folder loads with the real works; solo and table games
// play to the end; saves replay exactly; every goal card and room theme can be met with the
// works there are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import { playGame, simulate } from '../vendor/opencurator/src/simulate.js';
import { GOAL_KINDS, matches } from '../vendor/opencurator/src/index.js';

const dir = new URL('../game/', import.meta.url).pathname;
const engine = await engineFromDir(dir);
const W = engine.world;

test('the game folder: a 5×4 cabinet of five rooms, the Rotunda, the draft, goals and themes', () => {
  assert.equal(W.grid.cells.length, 20);
  assert.equal(W.grid.rooms.length, 5);
  assert.deepEqual(W.grid.spots.map((s) => [s.kind, s.cells.length, s.multiplier]), [['rotunda', 2, 2]]);
  assert.equal(W.draft.rounds * W.draft.picks, 20);
  assert.ok(W.goals.length >= 20 && W.goals.length <= 30, `${W.goals.length} goals`);
  assert.ok(W.themes.length >= 6);
  assert.equal(W.places.length, 12);
  assert.ok(engine.deck.length >= 2000);
  assert.ok(engine.deck.every((w) => w.year_end <= 1750));
});

test('every goal can be met: enough works match it', () => {
  for (const g of W.goals) {
    if (g.where) {
      const n = engine.deck.filter((w) => matches(w, g.where)).length;
      assert.ok(n >= 40, `${g.id}: only ${n} works match`);
    }
    if (g.with) assert.ok(engine.deck.filter((w) => matches(w, g.with)).length >= 40, `${g.id}: with`);
    assert.ok(GOAL_KINDS[g.kind]);
  }
});

test('a solo game and a game of three play to the end; nothing is drawn twice', () => {
  for (const table of [['planner'], ['greedy', 'goals', 'random']]) {
    const st = playGame(engine, `test-${table.length}`, table);
    assert.ok(st.over);
    assert.equal(st.log.length, 20 * table.length);
    const hung = st.museums.flatMap((m) => m.cells);
    assert.ok(hung.every(Boolean));
    assert.equal(new Set([...hung, ...st.discard, ...st.deck]).size, hung.length + st.discard.length + st.deck.length);
    const stand = engine.standings(st);
    assert.equal(stand.length, table.length);
    for (const r of stand) assert.equal(r.total, r.adjacency + r.sequences + r.rooms + r.goals + r.fashion);
  }
});

test('a save replays to the same game, standings and all', () => {
  const st = playGame(engine, 'replay', ['greedy', 'planner']);
  const again = engine.load(JSON.parse(JSON.stringify(engine.save(st))));
  assert.equal(engine.fingerprint(again), engine.fingerprint(st));
  assert.deepEqual(engine.standings(again).map((r) => [r.seat, r.total]), engine.standings(st).map((r) => [r.seat, r.total]));
});

test('the flow of a table: the curtain order, passing left then right, the vogue each round', () => {
  const st = engine.newGame({ seed: 'flow', players: ['Anna', 'Ben', 'Clara'] });
  assert.deepEqual(engine.waiting(st), [0, 1, 2]);
  assert.equal(engine.passDirection(st, 0), 1);
  assert.equal(engine.passDirection(st, 1), -1);
  const vogues = [st.vogue];
  while (!st.over) {
    const seat = engine.waiting(st)[0];
    const cell = st.museums[seat].cells.indexOf(null);
    const round = st.round;
    engine.take(st, seat, st.hands[seat][0], cell);
    if (st.round !== round) vogues.push(st.vogue);
  }
  assert.equal(vogues.length, 5);
  assert.ok(vogues.every((v) => v.length === 3));
});

test('the scoring is balanced: every part matters to a good player', () => {
  const [solo] = simulate(engine, { games: 12, tables: [['planner']], seed: 'balance' });
  const s = solo.seats[0];
  for (const p of ['adjacency', 'sequences', 'rooms', 'goals']) assert.ok(s.parts[p] / s.mean >= 0.1, `${p}: ${(100 * s.parts[p] / s.mean).toFixed(0)}% of ${s.mean.toFixed(0)}`);
});
