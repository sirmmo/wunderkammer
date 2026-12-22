// The quick game is unchanged by the campaign: the same seeds deal, play and score exactly as they
// did before phase 2 (fingerprints recorded with the phase 1 engine, opencurator 55b8999). The
// curated tag corrections (data/overrides.tsv, 22 Dec 2026) changed only cabinet-1748's state
// fingerprint, through the Salon's taste: its deal, play, totals and save are the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineFromDir } from '../vendor/opencurator/src/node.js';
import { playGame } from '../vendor/opencurator/src/simulate.js';

const engine = await engineFromDir(new URL('../game/', import.meta.url).pathname);

const GOLDEN = {
  'golden-solo': { table: ['planner'], fp: 'c2977e1a', totals: [[0, 255]], save: '3b062528' },
  'golden-3': { table: ['greedy', 'goals', 'random'], fp: '4ca5a8fe', totals: [[0, 176], [1, 163], [2, 63]], save: '090fac44' },
  'cabinet-1748': { table: ['planner', 'planner'], fp: '7f8e93f6', totals: [[0, 188], [1, 167]], save: 'e330ce5b' },
};

test('the quick game plays exactly as it did before the campaign', () => {
  for (const [seed, g] of Object.entries(GOLDEN)) {
    const st = playGame(engine, seed, g.table);
    assert.equal(engine.fingerprint(st), g.fp, seed);
    assert.deepEqual(engine.standings(st).map((r) => [r.seat, r.total]), g.totals, seed);
    assert.equal(engine.fingerprint(engine.save(st)), g.save, seed);
  }
  assert.equal(engine.fingerprint(engine.newGame({ seed: 'cabinet-1748', players: ['You'] })), '3e0d4409');
});

test('the quick game\'s GlassBox has none of the campaign\'s maps, units or rules', () => {
  const gb = engine.game.gb;
  assert.ok(!gb.maps.some((m) => /^(Movement|Risk)/.test(m.id)));
  assert.equal(gb.units.length, 0);
  assert.equal(gb.unitRules.length, 0);
  assert.deepEqual(gb.mapRules.map((r) => r.name), ['grand-tour', 'chinoiserie']);
});
